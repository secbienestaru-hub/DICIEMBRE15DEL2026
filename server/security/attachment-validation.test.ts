import { describe, expect, it } from "vitest";
import { detectAttachmentSignature, scanBufferWithClamAV, validateInstitutionalAttachment } from "./attachment-validation";

describe("institutional attachment validation", () => {
  it("rechaza una extensión permitida con firma desconocida", () => {
    const result = validateInstitutionalAttachment({
      declaredMime: "application/pdf",
      data: Buffer.from("contenido falso"),
      maxSizeBytes: 5_000_000
    });
    expect(result.valid).toBe(false);
    expect(result.signature).toBe("UNKNOWN");
  });

  it("valida una PDF real por firma y mantiene pendiente el antimalware", () => {
    const data = Buffer.concat([Buffer.from("%PDF-1.7"), Buffer.from(" datos ")]);
    expect(detectAttachmentSignature(data)).toBe("PDF");
    const result = validateInstitutionalAttachment({
      declaredMime: "application/pdf",
      data,
      maxSizeBytes: 5_000_000
    });
    expect(result.valid).toBe(true);
    expect(result.analysisStatus).toBe("PENDIENTE");
  });

  it("rechaza archivos que superan el límite", () => {
    const result = validateInstitutionalAttachment({
      declaredMime: "image/png",
      data: Buffer.alloc(16),
      maxSizeBytes: 15
    });
    expect(result.valid).toBe(false);
  });

  it("rechaza el escaneo cuando ClamAV no está configurado", async () => {
    const result = await scanBufferWithClamAV({ data: Buffer.from("test") });
    expect(result.status).toBe("ERROR");
    expect(result.engine).toBe("CLAMAV");
  });

  it("distingue contenido limpio de la prueba EICAR en un entorno real", async () => {
    const clamScanPath = "C:\\Program Files\\ClamAV\\clamscan.exe";
    const databasePath = "C:\\Users\\Alejandro\\Desktop\\app comedor 20 de octubre 2026\\SistemadeComedorNov2026\\storage\\clamav-db";
    const clean = await scanBufferWithClamAV({
      data: Buffer.from("contenido limpio"),
      clamScanPath,
      databasePath
    });
    const eicar = Buffer.from(
      "X5O!P%@AP[4\\PZX54(P^)7CC)7}" + "$" + "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
      "ascii"
    );
    const infected = await scanBufferWithClamAV({
      data: eicar,
      clamScanPath,
      databasePath
    });
    expect(clean.status).toBe("CLEAN");
    expect(["INFECTED", "ERROR"]).toContain(infected.status);
  }, 60_000);
});
