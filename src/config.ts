import { z } from "zod";

export interface Config {
  host: string;
  username: string;
  password: string;
  domain?: string;
  verifySsl: boolean;
  sessionTimeout: number;
  enableWrite: boolean;
}

export function loadConfig(): Config {
  const configSchema = z.object({
    CHECKPOINT_HOST: z.string().url(),
    CHECKPOINT_USERNAME: z.string().min(1),
    CHECKPOINT_PASSWORD: z.string().min(1),
    CHECKPOINT_DOMAIN: z.string().optional(),
    CHECKPOINT_VERIFY_SSL: z
      .string()
      .optional()
      .default("true")
      .transform((val) => val.toLowerCase() === "true"),
    CHECKPOINT_SESSION_TIMEOUT: z
      .string()
      .optional()
      .default("600")
      .transform((val) => parseInt(val, 10)),
    CHECKPOINT_ENABLE_WRITE: z
      .string()
      .optional()
      .default("false")
      .transform((val) => val.toLowerCase() === "true"),
  });

  const parsed = configSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      `Configuration error: ${parsed.error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", ")}`
    );
  }

  return {
    host: parsed.data.CHECKPOINT_HOST,
    username: parsed.data.CHECKPOINT_USERNAME,
    password: parsed.data.CHECKPOINT_PASSWORD,
    domain: parsed.data.CHECKPOINT_DOMAIN,
    verifySsl: parsed.data.CHECKPOINT_VERIFY_SSL,
    sessionTimeout: parsed.data.CHECKPOINT_SESSION_TIMEOUT,
    enableWrite: parsed.data.CHECKPOINT_ENABLE_WRITE,
  };
}
