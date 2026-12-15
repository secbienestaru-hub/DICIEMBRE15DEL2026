import { describe, expect, it } from "vitest";
import {
  foodCreditDocumentMaxBytes,
  isValidFoodCreditDocument,
  sanitizeFoodCreditDocumentName
} from "./food-credit-evidence";

function createDocxArchive(): Buffer {
  const entries = ["[Content_Types].xml", "word/document.xml"];
  const localRecords: Buffer[] = [];
  const centralRecords: Buffer[] = [];
  let localOffset = 0;

  for (const fileName of entries) {
    const name = Buffer.from(fileName);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(name.length, 26);
    localRecords.push(localHeader, name);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralRecords.push(centralHeader, name);
    localOffset += localHeader.length + name.length;
  }

  const centralDirectory = Buffer.concat(centralRecords);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localRecords, centralDirectory, endRecord]);
}

describe("food credit evidence validation", () => {
  it("recognizes supported file signatures and rejects mismatched content", () => {
    expect(isValidFoodCreditDocument(Buffer.from([0xff, 0xd8, 0xff]), "image/jpeg")).toBe(true);
    expect(isValidFoodCreditDocument(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/png")).toBe(true);
    expect(isValidFoodCreditDocument(Buffer.from("RIFF0000WEBP"), "image/webp")).toBe(true);
    expect(isValidFoodCreditDocument(Buffer.from("%PDF-1.7\n"), "application/pdf")).toBe(true);
    expect(isValidFoodCreditDocument(Buffer.from("%PDF-1.7\n"), "image/png")).toBe(false);
    expect(isValidFoodCreditDocument(Buffer.from("not a document"), "application/pdf")).toBe(false);
    const oversizedPdf = Buffer.alloc(foodCreditDocumentMaxBytes + 1);
    Buffer.from("%PDF-").copy(oversizedPdf);
    expect(isValidFoodCreditDocument(oversizedPdf, "application/pdf")).toBe(false);
  });

  it("requires a valid ZIP directory containing the DOCX package entries", () => {
    const docx = createDocxArchive();
    const invalidZip = Buffer.from("PK\u0003\u0004[Content_Types].xmlword/document.xml");

    expect(isValidFoodCreditDocument(docx, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
    expect(isValidFoodCreditDocument(invalidZip, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(false);
  });

  it("removes path components and forces the extension for the detected type", () => {
    expect(sanitizeFoodCreditDocumentName("C:\\fakepath\\constancia.exe", "application/pdf")).toBe("constancia.pdf");
    expect(sanitizeFoodCreditDocumentName("../", "image/png")).toBe("documentacion.png");
  });
});
