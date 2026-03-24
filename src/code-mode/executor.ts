import { CheckPointClient } from "../client.js";

export interface ExecutorContext {
  client: CheckPointClient;
  enableWrite: boolean;
}

export interface ExecutorSuccess {
  success: true;
  result: unknown;
}

export interface ExecutorFailure {
  success: false;
  error: string;
}

export type ExecutorResult = ExecutorSuccess | ExecutorFailure;

/**
 * Evaluate user-supplied JavaScript code with a CheckPointClient instance
 * and an enableWrite flag injected as local variables.
 *
 * The code runs inside an AsyncFunction so it may use await at the top level.
 * It should return the value it wants surfaced to the caller, or call
 * client.* methods and let the last expression be the return value.
 *
 * Security note: This executes arbitrary JS in the Node.js process. It is
 * intended for trusted operator/developer use only, not for untrusted input.
 */
export async function executeCheckPointCode(
  code: string,
  context: ExecutorContext
): Promise<ExecutorResult> {
  try {
    // AsyncFunction gives us top-level await support without requiring a
    // module-level async wrapper in the user code.
    // eslint-disable-next-line no-new-func
    const fn = new Function(
      "client",
      "enableWrite",
      `return (async () => { ${code} })()`
    );

    const result = await fn(context.client, context.enableWrite);
    return { success: true, result };
  } catch (err) {
    const message =
      err instanceof Error
        ? `${err.name}: ${err.message}${err.stack ? `\n${err.stack}` : ""}`
        : String(err);
    return { success: false, error: message };
  }
}
