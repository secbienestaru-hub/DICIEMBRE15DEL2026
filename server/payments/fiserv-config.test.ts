import { describe, expect, it } from "vitest";
import { loadFiservConfig } from "./fiserv-config";

describe("loadFiservConfig", () => {
  it("keeps Fiserv disabled by default and selects the documented certification host", () => {
    expect(loadFiservConfig({})).toMatchObject({
      enabled: false,
      environment: "certification",
      apiBaseUrl: "https://connect-cert.latam.fiservapis.com/qr-latam-api/v1",
      apiKey: null,
      webhookUrl: null
    });
  });

  it("does not require or expose credentials while disabled", () => {
    expect(loadFiservConfig({ FISERV_API_KEY: "local-placeholder" })).toMatchObject({
      enabled: false,
      apiKey: "local-placeholder"
    });
  });

  it("rejects enabled configuration with missing values without echoing secrets", () => {
    let errorMessage = "";
    try {
      loadFiservConfig({
        FISERV_ENABLED: "true",
        FISERV_API_KEY: "must-not-appear-in-error"
      });
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }
    expect(errorMessage).toContain("FISERV_API_KEY_HEADER");
    expect(errorMessage).not.toContain("must-not-appear-in-error");
  });

  it("requires secure webhook and production API URLs", () => {
    const base = {
      FISERV_ENABLED: "true",
      FISERV_API_KEY: "test-key",
      FISERV_API_KEY_HEADER: "X-Test-Key",
      FISERV_BRANCH_ID: "branch",
      FISERV_CASHIER_CODE: "cashier"
    };
    expect(() => loadFiservConfig({ ...base, FISERV_WEBHOOK_URL: "http://example.test/hook" }))
      .toThrow("FISERV_WEBHOOK_URL debe usar HTTPS.");
    expect(() => loadFiservConfig({
      ...base,
      FISERV_ENVIRONMENT: "production",
      FISERV_WEBHOOK_URL: "https://example.test/hook"
    })).toThrow("FISERV_API_BASE_URL es obligatoria para el ambiente de producción.");
    expect(() => loadFiservConfig({
      ...base,
      FISERV_WEBHOOK_URL: "https://example.test/hook",
      FISERV_API_BASE_URL: "http://provider.example.test/api"
    })).toThrow("FISERV_API_BASE_URL debe usar HTTPS");
  });

  it("rejects reserved authorization header names", () => {
    expect(() => loadFiservConfig({
      FISERV_ENABLED: "true",
      FISERV_API_KEY: "test-key",
      FISERV_API_KEY_HEADER: "Cookie",
      FISERV_BRANCH_ID: "branch",
      FISERV_CASHIER_CODE: "cashier",
      FISERV_WEBHOOK_URL: "https://example.test/hook"
    })).toThrow("FISERV_API_KEY_HEADER no puede ser un encabezado HTTP reservado.");
  });
});
