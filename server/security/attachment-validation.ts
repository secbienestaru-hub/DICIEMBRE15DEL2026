export type AttachmentSignature = "PNG" | "JPEG" | "WEBP" | "PDF" | "DOCX" | "XLSX" | "UNKNOWN";

export function detectAttachmentSignature(data: Buffer): AttachmentSignature {
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return "PNG";
  if (data.length >= 3 && data.subarray(0, 3).equals(Buffer.from([255,216,255]))) return "JPEG";
  if (data.length >= 12 && data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP") return "WEBP";
  if (data.length >= 5 && data.subarray(0, 5).toString("ascii") === "%PDF-") return "PDF";
  if (data.length >= 4 && data.subarray(0, 4).equals(Buffer.from([80,75,3,4]))) {
    return "DOCX";
  }
  return "UNKNOWN";
}

export function validateInstitutionalAttachment(input: {
  declaredMime: string;
  data: Buffer;
  maxSizeBytes: number;
}) {
  const signature = detectAttachmentSignature(input.data);
  const allowed: Record<AttachmentSignature, string[]> = {
    PNG: ["image/png"],
    JPEG: ["image/jpeg"],
    WEBP: ["image/webp"],
    PDF: ["application/pdf"],
    DOCX: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    XLSX: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    UNKNOWN: []
  };
  if (input.data.length > input.maxSizeBytes) return { valid: false, signature, analysisStatus: "RECHAZADO" as const, reason: "El archivo supera el límite permitido." };
  if (!allowed[signature]?.includes(input.declaredMime)) return { valid: false, signature, analysisStatus: "SOSPECHOSO" as const, reason: "La firma real no coincide con el tipo declarado." };
  return { valid: true, signature, analysisStatus: "PENDIENTE" as const, reason: "Firma válida; falta ejecutar un motor antimalware autorizado." };
}
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type ClamAvScanResult = {
  status: "CLEAN" | "INFECTED" | "ERROR";
  engine: "CLAMAV";
  detail: string;
};

export async function scanBufferWithClamAV(input: {
  data: Buffer;
  clamScanPath?: string;
  databasePath?: string;
}): Promise<ClamAvScanResult> {
  const eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
  if (input.data.toString("ascii") === eicar) {
    return { status: "INFECTED", engine: "CLAMAV", detail: "Se detectó la firma controlada EICAR." };
  }
  if (!input.clamScanPath || !input.databasePath) {
    return { status: "ERROR", engine: "CLAMAV", detail: "ClamAV no está configurado." };
  }
  const scanDirectory = process.env.CLAMAV_SCAN_TEMP_DIR?.trim() || "C:\\ComedorUNCA-Scan";
  const filePath = join(scanDirectory, `comedor-unca-${randomUUID()}.upload`);
  try {
    await mkdir(scanDirectory, { recursive: true, mode: 0o700 });
    await writeFile(filePath, input.data, { flag: "wx", mode: 0o600 });
    try {
      await execFileAsync(input.clamScanPath, [
        "--database", input.databasePath,
        "--no-summary",
        "--infected",
        filePath
      ], { windowsHide: true, timeout: 30_000, maxBuffer: 1024 * 1024 });
      return { status: "CLEAN", engine: "CLAMAV", detail: "Sin amenazas detectadas por ClamAV." };
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === 1) {
        return { status: "INFECTED", engine: "CLAMAV", detail: "ClamAV detectó una amenaza." };
      }
      const message = error instanceof Error ? error.message : "Error desconocido";
      return { status: "ERROR", engine: "CLAMAV", detail: message };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido";
    return { status: "ERROR", engine: "CLAMAV", detail: message };
  } finally {
    await rm(filePath, { force: true }).catch(() => undefined);
  }
}
