import { createHash } from "node:crypto";

export type CocineroReportRow = readonly [
  module: string,
  metric: string,
  status: string,
  count: number,
  amount: string,
  currency: string,
  note: string
];

type CsvCell = string | number | null;

export function serializeCocineroCsv(rows: readonly (readonly CsvCell[])[]): string {
  const body = rows.map((row) => row.map((value) => {
    let text = value == null ? "" : String(value);
    if (typeof value === "string" && /^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll("\"", "\"\"")}"`;
  }).join(";")).join("\r\n");
  return `\uFEFF${body}\r\n`;
}

export function createCocineroCsvReport(input: {
  type: "OPERATIONS" | "FINANCIAL";
  title: string;
  generatedAt: string;
  actorRole: string;
  period: string;
  sources: readonly string[];
  rows: readonly CocineroReportRow[];
}) {
  const csv = serializeCocineroCsv([
    ["Informe", input.title],
    ["Generado (UTC)", input.generatedAt],
    ["Rol solicitante", input.actorRole],
    ["Período", input.period],
    ["Fuentes", input.sources.join(", ")],
    [],
    ["Módulo", "Indicador", "Estado", "Cantidad", "Importe registrado", "Moneda", "Alcance / observación"],
    ...input.rows
  ]);
  const bytes = Buffer.from(csv, "utf8");
  const date = input.generatedAt.slice(0, 10).replace(/[^0-9-]/g, "") || "reporte";

  return {
    filename: `cocineroia-${input.type.toLocaleLowerCase("en-US")}-${date}.csv`,
    contentBase64: bytes.toString("base64"),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    generatedAt: input.generatedAt,
    rowCount: input.rows.length,
    sources: [...input.sources]
  };
}
