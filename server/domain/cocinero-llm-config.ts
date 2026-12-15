export type CocineroLlmConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
};

export function loadCocineroLlmConfig(
  env: Record<string, string | undefined>,
  environment: string
): CocineroLlmConfig | null {
  const enabled = env.COCINEROIA_LLM_ENABLED?.trim().toLowerCase();
  if (!enabled || enabled === "false") return null;
  if (enabled !== "true") throw new Error("COCINEROIA_LLM_ENABLED solo puede ser true o false.");

  const baseUrl = env.COCINEROIA_LLM_BASE_URL?.trim();
  const model = env.COCINEROIA_LLM_MODEL?.trim();
  const apiKey = env.COCINEROIA_LLM_API_KEY?.trim();
  if (!baseUrl || !model || !apiKey) {
    throw new Error("COCINEROIA_LLM_ENABLED requiere COCINEROIA_LLM_BASE_URL, COCINEROIA_LLM_MODEL y COCINEROIA_LLM_API_KEY.");
  }

  let endpoint: URL;
  try {
    endpoint = new URL(baseUrl);
  } catch {
    throw new Error("COCINEROIA_LLM_BASE_URL debe ser una URL válida.");
  }

  const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(endpoint.hostname);
  if (endpoint.protocol !== "https:" && !(environment !== "production" && endpoint.protocol === "http:" && isLoopback)) {
    throw new Error("El endpoint institucional CocineroIA debe usar HTTPS; HTTP solo se permite en loopback durante desarrollo.");
  }
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error("COCINEROIA_LLM_BASE_URL no puede incluir credenciales, parámetros ni fragmentos.");
  }
  if (model.length > 200 || apiKey.length > 4096) {
    throw new Error("La configuración del modelo CocineroIA excede el tamaño permitido.");
  }

  return {
    baseUrl: endpoint.href.replace(/\/+$/, ""),
    model,
    apiKey
  };
}
