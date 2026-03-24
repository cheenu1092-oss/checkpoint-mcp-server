import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { CheckPointClient, CheckPointError } from "../src/client.js";
import { Config } from "../src/config.js";

// ---------------------------------------------------------------------------
// Test configuration
// ---------------------------------------------------------------------------
const baseConfig: Config = {
  host: "https://checkpoint.example.com",
  username: "admin",
  password: "secret",
  verifySsl: true,
  sessionTimeout: 600,
  enableWrite: false,
};

// ---------------------------------------------------------------------------
// Fetch mock helpers
// ---------------------------------------------------------------------------
function mockFetchOnce(body: unknown, status = 200) {
  const response = {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(JSON.stringify(body)),
  };
  vi.mocked(fetch).mockResolvedValueOnce(response as unknown as Response);
  return response;
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------
describe("CheckPointClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------------------
  // login()
  // -------------------------------------------------------------------------
  describe("login()", () => {
    it("sends credentials and stores the returned session ID", async () => {
      mockFetchOnce({ sid: "session-abc-123", uid: "sess-uid" });

      const client = new CheckPointClient(baseConfig);
      await client.login();

      expect(fetch).toHaveBeenCalledOnce();
      const [url, options] = vi.mocked(fetch).mock.calls[0];
      expect(url).toBe("https://checkpoint.example.com/web_api/login");
      expect(options?.method).toBe("POST");

      const requestBody = JSON.parse(options?.body as string);
      expect(requestBody.user).toBe("admin");
      expect(requestBody.password).toBe("secret");
    });

    it("includes domain when configured", async () => {
      mockFetchOnce({ sid: "sid-with-domain" });

      const configWithDomain: Config = { ...baseConfig, domain: "Global" };
      const client = new CheckPointClient(configWithDomain);
      await client.login();

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[0][1]?.body as string
      );
      expect(body.domain).toBe("Global");
    });

    it("includes session-timeout when configured", async () => {
      mockFetchOnce({ sid: "sid-timeout" });

      const client = new CheckPointClient(baseConfig);
      await client.login();

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[0][1]?.body as string
      );
      expect(body["session-timeout"]).toBe(600);
    });
  });

  // -------------------------------------------------------------------------
  // logout()
  // -------------------------------------------------------------------------
  describe("logout()", () => {
    it("calls the logout endpoint with the active session ID", async () => {
      // login then logout
      mockFetchOnce({ sid: "active-session" });
      mockFetchOnce({ message: "OK" });

      const client = new CheckPointClient(baseConfig);
      await client.login();
      await client.logout();

      expect(fetch).toHaveBeenCalledTimes(2);
      const [url] = vi.mocked(fetch).mock.calls[1];
      expect(url).toBe("https://checkpoint.example.com/web_api/logout");
    });

    it("clears the session ID after logout so subsequent requests re-login", async () => {
      mockFetchOnce({ sid: "first-session" });
      mockFetchOnce({ message: "OK" }); // logout
      mockFetchOnce({ sid: "second-session" }); // auto re-login
      mockFetchOnce({ name: "my-host" }); // show-host

      const client = new CheckPointClient(baseConfig);
      await client.login();
      await client.logout();
      await client.show("host", { name: "my-host" });

      // Third call should be a new login
      const thirdCallUrl = vi.mocked(fetch).mock.calls[2][0] as string;
      expect(thirdCallUrl).toContain("login");
    });

    it("is a no-op when not logged in", async () => {
      const client = new CheckPointClient(baseConfig);
      await expect(client.logout()).resolves.toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // publish()
  // -------------------------------------------------------------------------
  describe("publish()", () => {
    it("calls the publish endpoint", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ "task-id": "task-123" });

      const client = new CheckPointClient(baseConfig);
      const result = await client.publish();

      expect(result).toEqual({ "task-id": "task-123" });
      const publishCall = vi.mocked(fetch).mock.calls[1];
      expect(publishCall[0]).toContain("publish");
    });
  });

  // -------------------------------------------------------------------------
  // discard()
  // -------------------------------------------------------------------------
  describe("discard()", () => {
    it("calls the discard endpoint", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "OK" });

      const client = new CheckPointClient(baseConfig);
      const result = await client.discard();

      expect(result).toEqual({ message: "OK" });
      const discardCall = vi.mocked(fetch).mock.calls[1];
      expect(discardCall[0]).toContain("discard");
    });
  });

  // -------------------------------------------------------------------------
  // show()
  // -------------------------------------------------------------------------
  describe("show()", () => {
    it("calls the correct show-<type> endpoint", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ name: "web-01", "ip-address": "10.0.0.1" });

      const client = new CheckPointClient(baseConfig);
      const result = await client.show("host", { name: "web-01" });

      expect(result).toMatchObject({ name: "web-01" });
      const url = vi.mocked(fetch).mock.calls[1][0] as string;
      expect(url).toContain("show-host");
    });

    it("passes params as the request body", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({});

      const client = new CheckPointClient(baseConfig);
      await client.show("network", { name: "internal", details: "full" });

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[1][1]?.body as string
      );
      expect(body.name).toBe("internal");
      expect(body.details).toBe("full");
    });
  });

  // -------------------------------------------------------------------------
  // showAll() — pagination
  // -------------------------------------------------------------------------
  describe("showAll()", () => {
    it("returns all objects across multiple pages", async () => {
      // auto-login
      mockFetchOnce({ sid: "s1" });
      // page 1: 2 items, total 3
      mockFetchOnce({ objects: [{ name: "h1" }, { name: "h2" }], total: 3 });
      // page 2: 1 item
      mockFetchOnce({ objects: [{ name: "h3" }], total: 3 });

      const client = new CheckPointClient(baseConfig);
      const results = await client.showAll("hosts");

      expect(results).toHaveLength(3);
      expect(results[0].name).toBe("h1");
      expect(results[2].name).toBe("h3");
    });

    it("returns empty array when response has no objects", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ objects: [], total: 0 });

      const client = new CheckPointClient(baseConfig);
      const results = await client.showAll("hosts");

      expect(results).toEqual([]);
    });

    it("handles array responses directly", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce([{ name: "gw-01" }, { name: "gw-02" }]);

      const client = new CheckPointClient(baseConfig);
      const results = await client.showAll("gateways-and-servers");

      expect(results).toHaveLength(2);
    });
  });

  // -------------------------------------------------------------------------
  // add()
  // -------------------------------------------------------------------------
  describe("add()", () => {
    it("calls the add-<type> endpoint with the data", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ uid: "new-uid", name: "web-02", "ip-address": "10.0.0.2" });

      const client = new CheckPointClient(baseConfig);
      const result = await client.add("host", {
        name: "web-02",
        "ip-address": "10.0.0.2",
      });

      expect(result).toMatchObject({ name: "web-02" });
      const url = vi.mocked(fetch).mock.calls[1][0] as string;
      expect(url).toContain("add-host");

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[1][1]?.body as string
      );
      expect(body["ip-address"]).toBe("10.0.0.2");
    });
  });

  // -------------------------------------------------------------------------
  // set()
  // -------------------------------------------------------------------------
  describe("set()", () => {
    it("calls the set-<type> endpoint with the data", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ uid: "existing-uid", name: "web-02-renamed" });

      const client = new CheckPointClient(baseConfig);
      const result = await client.set("host", {
        name: "web-02",
        "new-name": "web-02-renamed",
      });

      expect(result).toMatchObject({ name: "web-02-renamed" });
      const url = vi.mocked(fetch).mock.calls[1][0] as string;
      expect(url).toContain("set-host");
    });
  });

  // -------------------------------------------------------------------------
  // delete()
  // -------------------------------------------------------------------------
  describe("delete()", () => {
    it("calls delete-<type> with name when given a string identifier", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "OK" });

      const client = new CheckPointClient(baseConfig);
      await client.delete("host", "web-02");

      const url = vi.mocked(fetch).mock.calls[1][0] as string;
      expect(url).toContain("delete-host");

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[1][1]?.body as string
      );
      expect(body.name).toBe("web-02");
    });

    it("calls delete-<type> with object identifier when given an object", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "OK" });

      const client = new CheckPointClient(baseConfig);
      await client.delete("host", { uid: "some-uid-abc" });

      const body = JSON.parse(
        vi.mocked(fetch).mock.calls[1][1]?.body as string
      );
      expect(body.uid).toBe("some-uid-abc");
    });
  });

  // -------------------------------------------------------------------------
  // Error handling
  // -------------------------------------------------------------------------
  describe("error handling", () => {
    it("throws CheckPointError on non-2xx response with JSON body", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "Object not found", code: "generic_err" }, 404);

      const client = new CheckPointClient(baseConfig);
      await expect(client.show("host", { name: "ghost" })).rejects.toThrow(
        CheckPointError
      );
    });

    it("includes the status code in the CheckPointError", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "Unauthorized" }, 401);

      const client = new CheckPointClient(baseConfig);
      try {
        await client.show("session");
        expect.fail("Expected error");
      } catch (err) {
        expect(err).toBeInstanceOf(CheckPointError);
        expect((err as CheckPointError).statusCode).toBe(401);
      }
    });

    it("uses the message field from the error JSON body", async () => {
      mockFetchOnce({ sid: "s1" }); // auto-login
      mockFetchOnce({ message: "Specific API error message", code: "err" }, 400);

      const client = new CheckPointClient(baseConfig);
      try {
        await client.show("host", { name: "bad" });
        expect.fail("Expected error");
      } catch (err) {
        expect((err as Error).message).toBe("Specific API error message");
      }
    });
  });

  // -------------------------------------------------------------------------
  // Auto-login
  // -------------------------------------------------------------------------
  describe("auto-login", () => {
    it("calls login() automatically on the first request if no session exists", async () => {
      mockFetchOnce({ sid: "auto-session" }); // implicit login
      mockFetchOnce({ objects: [], total: 0 }); // actual request

      const client = new CheckPointClient(baseConfig);
      // No explicit login call — request() should trigger it
      await client.show("hosts", {});

      expect(fetch).toHaveBeenCalledTimes(2);
      const firstUrl = vi.mocked(fetch).mock.calls[0][0] as string;
      expect(firstUrl).toContain("login");
    });

    it("does NOT call login() again when a session is already active", async () => {
      mockFetchOnce({ sid: "manual-session" }); // explicit login
      mockFetchOnce({ objects: [], total: 0 }); // first request
      mockFetchOnce({ objects: [], total: 0 }); // second request

      const client = new CheckPointClient(baseConfig);
      await client.login();
      await client.show("hosts", {});
      await client.show("networks", {});

      // Should be exactly 3 calls: login + 2 shows
      expect(fetch).toHaveBeenCalledTimes(3);
    });
  });
});
