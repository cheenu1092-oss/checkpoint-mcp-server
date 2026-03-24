import { Config } from "./config.js";

export class CheckPointError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: unknown
  ) {
    super(message);
    this.name = "CheckPointError";
  }
}

export class CheckPointClient {
  private sessionId?: string;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  /**
   * Login and create a session
   */
  async login(): Promise<void> {
    const body: Record<string, unknown> = {
      user: this.config.username,
      password: this.config.password,
    };

    if (this.config.domain) {
      body.domain = this.config.domain;
    }

    if (this.config.sessionTimeout) {
      body["session-timeout"] = this.config.sessionTimeout;
    }

    const response = await this.request("POST", "login", body, false);
    this.sessionId = response.sid;
  }

  /**
   * Logout and discard the session
   */
  async logout(): Promise<void> {
    if (!this.sessionId) return;

    try {
      await this.request("POST", "logout", {});
    } finally {
      this.sessionId = undefined;
    }
  }

  /**
   * Publish changes (commit)
   */
  async publish(): Promise<unknown> {
    return this.request("POST", "publish", {});
  }

  /**
   * Discard uncommitted changes
   */
  async discard(): Promise<unknown> {
    return this.request("POST", "discard", {});
  }

  /**
   * Make a raw API request
   */
  async request(
    method: string,
    endpoint: string,
    body?: Record<string, unknown>,
    requireSession = true
  ): Promise<any> {
    if (requireSession && !this.sessionId) {
      await this.login();
    }

    const url = `${this.config.host}/web_api/${endpoint}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (this.sessionId) {
      headers["X-chkp-sid"] = this.sessionId;
    }

    const options: RequestInit = {
      method,
      headers,
    };

    if (body && (method === "POST" || method === "PUT")) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      let errorBody: unknown;

      try {
        errorBody = await response.json();
        if (
          typeof errorBody === "object" &&
          errorBody !== null &&
          "message" in errorBody
        ) {
          errorMessage = (errorBody as any).message;
        }
      } catch {
        errorMessage = await response.text();
      }

      throw new CheckPointError(errorMessage, response.status, errorBody);
    }

    return response.json();
  }

  /**
   * Show objects (generic query)
   */
  async show(
    objectType: string,
    params?: Record<string, unknown>
  ): Promise<unknown> {
    return this.request("POST", `show-${objectType}`, params || {});
  }

  /**
   * Show multiple objects with pagination
   */
  async showAll(
    objectType: string,
    params?: Record<string, unknown>
  ): Promise<any[]> {
    const results: any[] = [];
    let offset = 0;
    const limit = 500;

    while (true) {
      const response = await this.request("POST", `show-${objectType}`, {
        ...params,
        limit,
        offset,
      });

      if (response.objects && Array.isArray(response.objects)) {
        results.push(...response.objects);
      } else if (Array.isArray(response)) {
        results.push(...response);
      }

      if (!response.total || results.length >= response.total) {
        break;
      }

      offset += limit;
    }

    return results;
  }

  /**
   * Add an object (generic create)
   */
  async add(
    objectType: string,
    data: Record<string, unknown>
  ): Promise<unknown> {
    return this.request("POST", `add-${objectType}`, data);
  }

  /**
   * Set (update) an object
   */
  async set(
    objectType: string,
    data: Record<string, unknown>
  ): Promise<unknown> {
    return this.request("POST", `set-${objectType}`, data);
  }

  /**
   * Delete an object
   */
  async delete(
    objectType: string,
    identifier: string | Record<string, unknown>
  ): Promise<unknown> {
    const body =
      typeof identifier === "string" ? { name: identifier } : identifier;
    return this.request("POST", `delete-${objectType}`, body);
  }
}
