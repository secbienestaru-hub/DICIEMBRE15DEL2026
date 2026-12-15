import { z } from "zod";
import type { FiservConfig } from "./fiserv-config";

const qrResponseSchema = z.object({
  qr: z.string().trim().min(1).max(16_384)
}).passthrough();

const createOrderResponseSchema = z.object({
  paymentOrderUUID: z.string().uuid()
}).passthrough();

const paymentOrderResponseSchema = z.object({
  reference: z.string().min(1).max(191),
  amount: z.union([z.number().finite(), z.string().min(1)]),
  status: z.object({
    id: z.string().min(1).max(40),
    description: z.string().optional()
  }).passthrough(),
  payments: z.array(z.object({
    amount: z.union([z.number().finite(), z.string().min(1)]).optional(),
    status: z.object({
      id: z.string().min(1).max(40)
    }).passthrough().optional()
  }).passthrough()).optional()
}).passthrough();

export type FiservPaymentOrder = z.infer<typeof paymentOrderResponseSchema>;

export class FiservApiError extends Error {
  constructor(
    readonly statusCode: number | null,
    readonly code: "HTTP_ERROR" | "INVALID_RESPONSE" | "NOT_CONFIGURED"
  ) {
    super(code === "HTTP_ERROR"
      ? `Fiserv rechazó la solicitud (HTTP ${statusCode}).`
      : code === "INVALID_RESPONSE"
        ? "Fiserv devolvió una respuesta con formato no válido."
        : "La integración Fiserv no está habilitada.");
    this.name = "FiservApiError";
  }
}

export type FiservFetch = (input: URL, init: RequestInit) => Promise<Response>;

export type CreateFiservOrderInput = {
  reference: string;
  amountCents: number;
  expirationTime: number | string;
};

export class FiservPaymentClient {
  constructor(
    private readonly config: FiservConfig,
    private readonly fetcher: FiservFetch = fetch
  ) {}

  async getCashierQr(): Promise<string> {
    const config = this.requireEnabledConfig();
    const path = `/sucursal/${encodeURIComponent(config.branchId!)}/caja/${encodeURIComponent(config.cashierCode!)}/qr`;
    const payload = await this.request("GET", path, undefined);
    return this.parse(qrResponseSchema, payload).qr;
  }

  async createCashierOrder(input: CreateFiservOrderInput): Promise<string> {
    const config = this.requireEnabledConfig();
    if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error("El importe de la orden Fiserv debe ser positivo y estar expresado en centavos.");
    }
    if (!/^[\p{L}\p{N}._/-]{3,191}$/u.test(input.reference)) {
      throw new Error("La referencia de la orden Fiserv no tiene un formato permitido.");
    }
    if ((typeof input.expirationTime === "number" &&
        (!Number.isSafeInteger(input.expirationTime) || input.expirationTime <= 0)) ||
        (typeof input.expirationTime === "string" &&
          (input.expirationTime.trim().length === 0 || input.expirationTime.length > 100))) {
      throw new Error("El vencimiento de la orden Fiserv debe coincidir con el formato definido por el proveedor.");
    }

    const payload = await this.request("POST", "/payment-orders-managment/payment-order-cashier", {
      cashierCode: config.cashierCode,
      expirationTime: input.expirationTime,
      items: [{ quantity: 1, unitPrice: Number((input.amountCents / 100).toFixed(2)) }],
      reference: input.reference,
      notificationURL: config.webhookUrl
    });
    return this.parse(createOrderResponseSchema, payload).paymentOrderUUID;
  }

  async getPaymentOrder(uuid: string): Promise<FiservPaymentOrder> {
    this.requireEnabledConfig();
    if (!z.string().uuid().safeParse(uuid).success) throw new Error("El identificador de orden Fiserv no es válido.");
    const query = new URLSearchParams({ uuid });
    const payload = await this.request("GET", `/operations-managment/payment-order?${query.toString()}`, undefined);
    return this.parse(paymentOrderResponseSchema, payload);
  }

  private requireEnabledConfig(): FiservConfig & {
    apiKey: string;
    apiKeyHeader: string;
    apiBaseUrl: string;
    branchId: string;
    cashierCode: string;
    webhookUrl: string;
  } {
    const { enabled, apiKey, apiKeyHeader, apiBaseUrl, branchId, cashierCode, webhookUrl } = this.config;
    if (!enabled || !apiKey || !apiKeyHeader || !apiBaseUrl || !branchId || !cashierCode || !webhookUrl) {
      throw new FiservApiError(null, "NOT_CONFIGURED");
    }
    return { ...this.config, apiKey, apiKeyHeader, apiBaseUrl, branchId, cashierCode, webhookUrl };
  }

  private async request(method: "GET" | "POST", path: string, body: unknown): Promise<unknown> {
    const config = this.requireEnabledConfig();
    const baseUrl = config.apiBaseUrl.endsWith("/") ? config.apiBaseUrl : `${config.apiBaseUrl}/`;
    const url = new URL(path.replace(/^\//, ""), baseUrl);
    const headers = new Headers({
      Accept: "application/json",
      [config.apiKeyHeader]: `${config.apiKeyPrefix}${config.apiKey}`
    });
    if (body !== undefined) headers.set("Content-Type", "application/json");

    const response = await this.fetcher(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000)
    });
    if (!response.ok) throw new FiservApiError(response.status, "HTTP_ERROR");
    try {
      return await response.json() as unknown;
    } catch {
      throw new FiservApiError(response.status, "INVALID_RESPONSE");
    }
  }

  private parse<T>(schema: z.ZodType<T>, payload: unknown): T {
    const result = schema.safeParse(payload);
    if (!result.success) throw new FiservApiError(null, "INVALID_RESPONSE");
    return result.data;
  }
}
