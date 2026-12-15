import type * as ExcelJS from "exceljs";

export type ExcelCell = string | number | boolean | null | undefined;

export interface BrandedReportLogo {
  source: string;
  column: number;
  maxWidth: number;
  maxHeight: number;
}

export interface BrandedReportXlsx {
  title: string;
  generatedAt: string;
  logos: readonly BrandedReportLogo[];
  metadata: readonly (readonly [string, string])[];
  summary: readonly (readonly [string, number])[];
  columns: readonly string[];
  rows: readonly (readonly ExcelCell[])[];
}

export async function downloadXlsx(
  filename: string,
  sheetName: string,
  rows: readonly (readonly ExcelCell[])[]
): Promise<void> {
  const workbook = await createWorkbook();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
  for (const row of rows) sheet.addRow([...row]);
  const headerIndex = Math.max(0, rows.findIndex((row) =>
    ["Nombre", "Pago", "SERVICIO"].includes(String(row[0] ?? ""))
  ));
  sheet.views = [{ state: "frozen", ySplit: headerIndex + 1 }];
  const header = sheet.getRow(headerIndex + 1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF25634B" } };
  sheet.columns = rows[0]?.map((_, index) => {
    const longest = rows.reduce((width, row) => Math.max(width, String(row[index] ?? "").length), 10);
    return { width: Math.min(longest + 2, 42) };
  }) ?? [];
  if (rows[headerIndex]?.length) {
    sheet.autoFilter = {
      from: { row: headerIndex + 1, column: 1 },
      to: { row: sheet.rowCount, column: rows[headerIndex].length }
    };
  }
  await saveWorkbook(workbook, filename);
}

export async function downloadBrandedReportXlsx(
  filename: string,
  sheetName: string,
  report: BrandedReportXlsx
): Promise<void> {
  const workbook = await createWorkbook();
  workbook.creator = "Sistema de Comedor UNCA";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
  const columnCount = Math.max(report.columns.length, 1);

  sheet.columns = report.columns.map((_, index) => {
    const baseWidth = [20, 20, 14, 34, 24, 21, 19, 21][index] ?? 20;
    const longest = report.rows.reduce((width, row) =>
      Math.max(width, String(row[index] ?? "").length), report.columns[index].length);
    return { width: Math.min(Math.max(baseWidth, longest + 2), index === 3 ? 38 : 32) };
  });

  sheet.addRow([report.title]);
  sheet.mergeCells(1, 1, 1, columnCount);
  const titleRow = sheet.getRow(1);
  titleRow.height = 32;
  titleRow.font = { bold: true, size: 17, color: { argb: "FFFFFFFF" } };
  titleRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF174A36" } };
  titleRow.alignment = { vertical: "middle", horizontal: "center" };

  for (let row = 2; row <= 5; row += 1) sheet.getRow(row).height = 18;

  for (const [label, value] of report.metadata) {
    const rowIndex = sheet.rowCount + 1;
    sheet.addRow([label, value]);
    sheet.mergeCells(rowIndex, 2, rowIndex, columnCount);
    const labelCell = sheet.getCell(rowIndex, 1);
    labelCell.font = { bold: true, color: { argb: "FF315B46" } };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEAF2EC" } };
    sheet.getCell(rowIndex, 2).alignment = { vertical: "middle" };
  }

  const summaryTitleRowIndex = sheet.rowCount + 1;
  sheet.addRow(["Resumen"]);
  sheet.mergeCells(summaryTitleRowIndex, 1, summaryTitleRowIndex, columnCount);
  const summaryTitle = sheet.getRow(summaryTitleRowIndex);
  summaryTitle.height = 22;
  summaryTitle.font = { bold: true, color: { argb: "FF174A36" } };
  summaryTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCEBE0" } };

  for (let index = 0; index < report.summary.length; index += 4) {
    const summaryRow = sheet.addRow([]);
    for (let pair = 0; pair < 4; pair += 1) {
      const item = report.summary[index + pair];
      if (!item) continue;
      const labelColumn = pair * 2 + 1;
      const valueColumn = labelColumn + 1;
      summaryRow.getCell(labelColumn).value = item[0];
      summaryRow.getCell(valueColumn).value = item[1];
      summaryRow.getCell(labelColumn).font = { bold: true, color: { argb: "FF315B46" } };
      summaryRow.getCell(labelColumn).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEAF2EC" } };
      summaryRow.getCell(valueColumn).font = { bold: true, color: { argb: "FF174A36" } };
      summaryRow.getCell(valueColumn).alignment = { horizontal: "center" };
    }
  }

  sheet.addRow([]);
  const tableHeaderRow = sheet.rowCount + 1;
  const header = sheet.addRow([...report.columns]);
  header.height = 24;
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF25634B" } };
  header.alignment = { vertical: "middle", wrapText: true };

  for (const [index, values] of report.rows.entries()) {
    const row = sheet.addRow([...values]);
    row.alignment = { vertical: "middle" };
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = { bottom: { style: "hair", color: { argb: "FFD8E1DB" } } };
      if (index % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F7F4" } };
      }
    });
  }

  sheet.views = [{ state: "frozen", ySplit: 5 }];
  sheet.autoFilter = {
    from: { row: tableHeaderRow, column: 1 },
    to: { row: sheet.rowCount, column: report.columns.length }
  };
  sheet.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
  };
  sheet.pageSetup.printTitlesRow = `${tableHeaderRow}:${tableHeaderRow}`;

  const images = await Promise.all(report.logos.map(async (logo) => ({
    ...logo,
    png: await loadPngData(logo.source)
  })));
  for (const logo of images) {
    const scale = Math.min(logo.maxWidth / logo.png.width, logo.maxHeight / logo.png.height);
    const imageId = workbook.addImage({
      base64: logo.png.dataUrl,
      extension: "png"
    });
    sheet.addImage(imageId, {
      tl: { col: logo.column, row: 1.2 },
      ext: { width: logo.png.width * scale, height: logo.png.height * scale }
    });
  }

  await saveWorkbook(workbook, filename);
}

async function loadPngData(source: string): Promise<{ dataUrl: string; width: number; height: number }> {
  const response = await fetch(source);
  if (!response.ok) throw new Error(`No se pudo cargar un logo institucional (${response.status}).`);

  const objectUrl = URL.createObjectURL(await response.blob());
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("No se pudo procesar un logo institucional."));
      image.src = objectUrl;
    });

    const scale = Math.min(300 / image.naturalWidth, 120 / image.naturalHeight, 1);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar un logo institucional para Excel.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function saveWorkbook(workbook: ExcelJS.Workbook, filename: string): Promise<void> {
  const file = await workbook.xlsx.writeBuffer();
  const blob = new Blob([file], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function createWorkbook(): Promise<ExcelJS.Workbook> {
  const { Workbook } = await import("exceljs");
  return new Workbook();
}
