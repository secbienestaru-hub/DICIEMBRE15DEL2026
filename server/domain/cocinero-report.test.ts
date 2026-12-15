import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createCocineroCsvReport, serializeCocineroCsv } from "./cocinero-report";

describe("CocineroIA verifiable CSV reports", () => {
  it("quotes fields, protects spreadsheet formulas, and uses UTF-8 BOM with semicolon separators", () => {
    const csv = serializeCocineroCsv([
      ["Módulo", "Indicador", "Valor"],
      ["Menú", "Título; original", '=1+1']
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Título; original"');
    expect(csv).toContain("\"'=1+1\"");
    expect(csv).toContain("\r\n");
  });

  it("returns a downloadable artifact whose hash matches its exact bytes", () => {
    const report = createCocineroCsvReport({
      type: "OPERATIONS",
      title: "Informe operativo",
      generatedAt: "2026-12-10T03:00:00.000Z",
      actorRole: "ADMINISTRADOR_LOCAL",
      period: "Últimos 30 días",
      sources: ["reservations"],
      rows: [["reservations", "Pendientes", "PENDIENTE", 2, "", "", "Solo agregados"]]
    });
    const bytes = Buffer.from(report.contentBase64, "base64");

    expect(report.filename).toBe("cocineroia-operations-2026-12-10.csv");
    expect(report.rowCount).toBe(1);
    expect(report.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect(bytes.toString("utf8")).toContain("ADMINISTRADOR_LOCAL");
  });
});
