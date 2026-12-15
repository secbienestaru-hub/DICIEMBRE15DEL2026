import { describe, expect, it } from "vitest";
import { loadCocineroLlmConfig } from "./cocinero-llm-config";

describe("CocineroIA institutional model configuration", () => {
  it("keeps the provider disabled unless explicitly enabled", () => {
    expect(loadCocineroLlmConfig({}, "development")).toBeNull();
    expect(loadCocineroLlmConfig({ COCINEROIA_LLM_ENABLED: "false" }, "development")).toBeNull();
    expect(() => loadCocineroLlmConfig({ COCINEROIA_LLM_ENABLED: "treu" }, "development"))
      .toThrow("solo puede ser true o false");
  });

  it("fails closed when enabled without every required setting", () => {
    expect(() => loadCocineroLlmConfig({
      COCINEROIA_LLM_ENABLED: "true",
      COCINEROIA_LLM_BASE_URL: "https://ai.institucion.example/v1"
    }, "production")).toThrow("COCINEROIA_LLM_ENABLED requiere");
  });

  it("requires HTTPS outside local development and rejects credentials in the URL", () => {
    const config = {
      COCINEROIA_LLM_ENABLED: "true",
      COCINEROIA_LLM_BASE_URL: "http://ai.institucion.example/v1",
      COCINEROIA_LLM_MODEL: "institutional-model",
      COCINEROIA_LLM_API_KEY: "not-a-real-secret"
    };
    expect(() => loadCocineroLlmConfig(config, "production")).toThrow("debe usar HTTPS");
    expect(() => loadCocineroLlmConfig({
      ...config,
      COCINEROIA_LLM_BASE_URL: "https://user:pass@ai.institucion.example/v1"
    }, "production")).toThrow("no puede incluir credenciales");
  });

  it("normalizes an approved HTTPS endpoint without exposing its key", () => {
    const config = loadCocineroLlmConfig({
      COCINEROIA_LLM_ENABLED: "true",
      COCINEROIA_LLM_BASE_URL: "https://ai.institucion.example/v1/",
      COCINEROIA_LLM_MODEL: "institutional-model",
      COCINEROIA_LLM_API_KEY: "not-a-real-secret"
    }, "production");

    expect(config).toMatchObject({
      baseUrl: "https://ai.institucion.example/v1",
      model: "institutional-model"
    });
    expect(config?.apiKey).toBe("not-a-real-secret");
  });
});
