import { describe, expect, it, vi } from "vitest";
import { FiservApiError, FiservPaymentClient, type FiservFetch } from "./fiserv-client";
import type { FiservConfig } from "./fiserv-config";

const enabledConfig: FiservConfig = {
  enabled: true,
  environment: "certification",
  apiKey: "test-secret",
  apiKeyHeader: "X-Test-Key",
  apiKeyPrefix: "Token ",
  branchId: "branch 1",
  cashierCode: "cashier/2",
  webhookUrl: "https://payments.example.test/api/payments/fiserv/webhook",
  apiBaseUrl: "https://provider.example.test/qr-latam-api/v1"
};

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
}

describe("FiservPaymentClient", () => {
  it("requests the static cashier QR using configured server-only credentials", async () => {
    let requestUrl = "";
    let requestHeaders: Headers | undefined;
    const fetcher: FiservFetch = vi.fn(async (url, init) => {
      requestUrl = url.toString();
      requestHeaders = new Headers(init.headers);
      return response({ qr: "provider-static-qr" });
    });
    const client = new FiservPaymentClient(enabledConfig, fetcher);

    await expect(client.getCashierQr()).resolves.toBe("provider-static-qr");
    expect(requestUrl).toBe("https://provider.example.test/qr-latam-api/v1/sucursal/branch%201/caja/cashier%2F2/qr");
    expect(requestHeaders?.get("X-Test-Key")).toBe("Token test-secret");
  });

  it("creates an order bound to the exact cent amount without treating it as paid", async () => {
    let requestBody: Record<string, unknown> | undefined;
    const orderId = "9cfe5f40-8e53-4be4-8aac-8149d69f9be2";
    const fetcher: FiservFetch = vi.fn(async (_url, init) => {
      requestBody = JSON.parse(String(init.body)) as Record<string, unknown>;
      return response({ paymentOrderUUID: orderId });
    });
    const client = new FiservPaymentClient(enabledConfig, fetcher);

    await expect(client.createCashierOrder({
      reference: "unca-payment-123",
      amountCents: 12550,
      expirationTime: 600
    })).resolves.toBe(orderId);
    expect(requestBody).toMatchObject({
      cashierCode: "cashier/2",
      expirationTime: 600,
      items: [{ quantity: 1, unitPrice: 125.5 }],
      reference: "unca-payment-123",
      notificationURL: enabledConfig.webhookUrl
    });
  });

  it("queries order state by UUID and validates the provider response", async () => {
    const fetcher: FiservFetch = vi.fn(async (url) => {
      expect(url.searchParams.get("uuid")).toBe("9cfe5f40-8e53-4be4-8aac-8149d69f9be2");
      return response({
        reference: "unca-payment-123",
        amount: 125.5,
        status: { id: "P", description: "Paid" },
        payments: [{ amount: 125.5, status: { id: "D" } }]
      });
    });
    const client = new FiservPaymentClient(enabledConfig, fetcher);

    await expect(client.getPaymentOrder("9cfe5f40-8e53-4be4-8aac-8149d69f9be2"))
      .resolves.toMatchObject({ status: { id: "P" } });
  });

  it("does not include provider response bodies in HTTP errors", async () => {
    const fetcher: FiservFetch = vi.fn(async () => new Response("sensitive provider detail", { status: 500 }));
    const client = new FiservPaymentClient(enabledConfig, fetcher);

    await expect(client.getCashierQr()).rejects.toMatchObject({
      statusCode: 500,
      code: "HTTP_ERROR",
      message: "Fiserv rechazó la solicitud (HTTP 500)."
    });
  });

  it("fails closed when disabled and rejects invalid amounts", async () => {
    const fetcher: FiservFetch = vi.fn(async () => response({ qr: "unused" }));
    const disabled = new FiservPaymentClient({ ...enabledConfig, enabled: false }, fetcher);
    await expect(disabled.getCashierQr()).rejects.toBeInstanceOf(FiservApiError);
    expect(fetcher).not.toHaveBeenCalled();

    const enabled = new FiservPaymentClient(enabledConfig, fetcher);
    await expect(enabled.createCashierOrder({
      reference: "unca-payment-123",
      amountCents: 0,
      expirationTime: 600
    })).rejects.toThrow("debe ser positivo");
  });
});
