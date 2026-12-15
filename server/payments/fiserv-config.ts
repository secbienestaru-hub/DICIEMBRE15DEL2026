import { z } from "zod";

const certificationBaseUrl = "https://connect-cert.latam.fiservapis.com/qr-latam-api/v1";
const forbiddenHeaders = new Set([
  "connection", "content-length", "cookie", "host", "set-cookie", "transfer-encoding"
]);

const emptyAsUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const environmentSchema = z.object({
  FISERV_ENABLED: z.enum(["true", "false"]).default("false"),
  FISERV_ENVIRONMENT: z.enum(["certification", "production"]).default("certification"),
  FISERV_API_KEY: z.preprocess(emptyAsUndefined, z.string().trim().min(1).max(4096).optional()),
  FISERV_API_KEY_HEADER: z.preprocess(
    emptyAsUndefined,
    z.string().trim().regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/).optional()
  ),
  FISERV_API_KEY_PREFIX: z.string().max(100).default(""),
  FISERV_BRANCH_ID: z.preprocess(emptyAsUndefined, z.string().trim().min(1).max(80).optional()),
  FISERV_CASHIER_CODE: z.preprocess(emptyAsUndefined, z.string().trim().min(1).max(80).optional()),
  FISERV_WEBHOOK_URL: z.preprocess(emptyAsUndefined, z.string().url().optional()),
  FISERV_API_BASE_URL: z.preprocess(emptyAsUndefined, z.string().url().optional())
});

export type FiservConfig = {
  enabled: boolean;
  environment: "certification" | "production";
  apiKey: string | null;
  apiKeyHeader: string | null;
  apiKeyPrefix: string;
  branchId: string | null;
  cashierCode: string | null;
  webhookUrl: string | null;
  apiBaseUrl: string | null;
};

export function loadFiservConfig(environment: Record<string, string | undefined>): FiservConfig {
  const parsed = environmentSchema.parse(environment);
  const enabled = parsed.FISERV_ENABLED === "true";
  const apiBaseUrl = parsed.FISERV_API_BASE_URL ??
    (parsed.FISERV_ENVIRONMENT === "certification" ? certificationBaseUrl : null);

  if (enabled) {
    const required = [
      ["FISERV_API_KEY", parsed.FISERV_API_KEY],
      ["FISERV_API_KEY_HEADER", parsed.FISERV_API_KEY_HEADER],
      ["FISERV_BRANCH_ID", parsed.FISERV_BRANCH_ID],
      ["FISERV_CASHIER_CODE", parsed.FISERV_CASHIER_CODE],
      ["FISERV_WEBHOOK_URL", parsed.FISERV_WEBHOOK_URL]
    ] as const;
    const missing = required.filter(([, value]) => !value).map(([name]) => name);
    if (missing.length) {
      throw new Error(`Fiserv está habilitado pero faltan variables requeridas: ${missing.join(", ")}.`);
    }

    if (forbiddenHeaders.has(parsed.FISERV_API_KEY_HEADER!.toLowerCase())) {
      throw new Error("FISERV_API_KEY_HEADER no puede ser un encabezado HTTP reservado.");
    }
    if (parsed.FISERV_WEBHOOK_URL!.startsWith("https://") === false) {
      throw new Error("FISERV_WEBHOOK_URL debe usar HTTPS.");
    }
    if (!apiBaseUrl) {
      throw new Error("FISERV_API_BASE_URL es obligatoria para el ambiente de producción.");
    }
    const parsedApiBaseUrl = new URL(apiBaseUrl);
    if (parsedApiBaseUrl.protocol !== "https:" || parsedApiBaseUrl.username || parsedApiBaseUrl.password ||
        parsedApiBaseUrl.search || parsedApiBaseUrl.hash) {
      throw new Error("FISERV_API_BASE_URL debe usar HTTPS y no incluir credenciales, parámetros ni fragmentos.");
    }
  }

  return {
    enabled,
    environment: parsed.FISERV_ENVIRONMENT,
    apiKey: parsed.FISERV_API_KEY ?? null,
    apiKeyHeader: parsed.FISERV_API_KEY_HEADER ?? null,
    apiKeyPrefix: parsed.FISERV_API_KEY_PREFIX,
    branchId: parsed.FISERV_BRANCH_ID ?? null,
    cashierCode: parsed.FISERV_CASHIER_CODE ?? null,
    webhookUrl: parsed.FISERV_WEBHOOK_URL ?? null,
    apiBaseUrl
  };
}
