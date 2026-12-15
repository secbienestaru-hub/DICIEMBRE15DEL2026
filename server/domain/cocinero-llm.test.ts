import { describe, expect, it, vi } from "vitest";
import { selectCocineroTool } from "./cocinero-llm";

const config = {
  baseUrl: "https://ai.institucion.example/v1",
  model: "institutional-model",
  apiKey: "not-a-real-secret"
};

describe("CocineroIA institutional tool selection", () => {
  it("selects only a registered tool and sends no database result to the model", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "menu_published_list", arguments: "{}" } }] } }]
    }), { status: 200 }));

    await expect(selectCocineroTool(config, "¿Qué menú hay?", "es", fetcher))
      .resolves.toMatchObject({
        toolId: "menu.published.list",
        toolName: "menu_published_list",
        arguments: {}
      });
    const request = JSON.parse(String(fetcher.mock.calls[0][1]?.body)) as {
      messages: Array<{ role: string; content: string }>;
      tools: Array<{ function: { name: string } }>;
    };
    expect(request.messages).toHaveLength(2);
    expect(request.messages[1].content).toBe("¿Qué menú hay?");
    expect(request.tools.some((tool) => tool.function.name === "menu_published_list")).toBe(true);
    expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({ Authorization: "Bearer not-a-real-secret" });
  });

  it("returns no tool for a natural-language answer without a function call", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [] } }]
    }), { status: 200 }));

    await expect(selectCocineroTool(config, "Hola", "es", fetcher)).resolves.toBeNull();
  });

  it("allows module summaries and strictly validated action proposals only", async () => {
    const moduleOverview = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "module_overview", arguments: "{\"module\":\"TODOS\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "estado de todos los módulos", "es", moduleOverview))
      .resolves.toMatchObject({
        toolId: "modules.overview",
        toolName: "module_overview",
        arguments: { module: "TODOS" }
      });

    const unsafeArgs = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "reservation_create_proposal", arguments: "{\"date\":\"mañana\",\"service\":\"ALMUERZO\",\"userId\":\"other\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "reservar", "es", unsafeArgs))
      .rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("requires human-readable identifiers for own-record action proposals", async () => {
    const cancellation = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "reservation_cancel_proposal", arguments: "{\"date\":\"2027-01-15\",\"service\":\"ALMUERZO\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "Cancelá mi reserva del 15 de enero para el almuerzo", "es", cancellation))
      .resolves.toMatchObject({
        toolId: "reservations.cancel.proposal",
        arguments: { date: "2027-01-15", service: "ALMUERZO" }
      });

    const inventedId = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "reservation_cancel_proposal", arguments: "{\"id\":\"00000000-0000-4000-8000-000000000000\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "Cancelá mi reserva", "es", inventedId))
      .rejects.toMatchObject({ code: "INVALID_RESPONSE" });

    const notification = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "notification_mark_read_proposal", arguments: "{\"title\":\"Reserva confirmada\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "Marcá la notificación Reserva confirmada como leída", "es", notification))
      .resolves.toMatchObject({
        toolId: "notifications.mark_read.proposal",
        arguments: { title: "Reserva confirmada" }
      });
  });

  it("rejects unregistered tools and non-empty arguments", async () => {
    const unknownTool = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "arbitrary_sql", arguments: "{}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "consulta", "es", unknownTool))
      .rejects.toMatchObject({ code: "UNSUPPORTED_TOOL" });

    const argumentedTool = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { name: "menu_published_list", arguments: "{\"sql\":\"DROP\"}" } }] } }]
    }), { status: 200 }));
    await expect(selectCocineroTool(config, "consulta", "es", argumentedTool))
      .rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
