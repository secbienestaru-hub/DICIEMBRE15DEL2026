export const foodCreditDocumentMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
] as const;

export type FoodCreditDocumentMimeType = (typeof foodCreditDocumentMimeTypes)[number];

export const foodCreditDocumentMaxBytes = 5 * 1024 * 1024;

const fileExtensions: Record<FoodCreditDocumentMimeType, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx"
};

export function isFoodCreditDocumentMimeType(value: string): value is FoodCreditDocumentMimeType {
  return foodCreditDocumentMimeTypes.includes(value as FoodCreditDocumentMimeType);
}

function containsDocxPackageEntries(data: Buffer): boolean {
  const endRecordSize = 22;
  const searchStart = Math.max(0, data.length - endRecordSize - 0xffff);
  let endRecordOffset = -1;

  for (let offset = data.length - endRecordSize; offset >= searchStart; offset -= 1) {
    if (data.readUInt32LE(offset) !== 0x06054b50) continue;
    const commentLength = data.readUInt16LE(offset + 20);
    if (offset + endRecordSize + commentLength === data.length) {
      endRecordOffset = offset;
      break;
    }
  }
  if (endRecordOffset < 0 || data.readUInt16LE(endRecordOffset + 4) !== 0 ||
      data.readUInt16LE(endRecordOffset + 6) !== 0 ||
      data.readUInt16LE(endRecordOffset + 8) !== data.readUInt16LE(endRecordOffset + 10)) return false;

  const entryCount = data.readUInt16LE(endRecordOffset + 10);
  const directorySize = data.readUInt32LE(endRecordOffset + 12);
  const directoryOffset = data.readUInt32LE(endRecordOffset + 16);
  const directoryEnd = directoryOffset + directorySize;
  if (entryCount < 2 || entryCount > 10000 || directoryEnd !== endRecordOffset) return false;

  let offset = directoryOffset;
  let hasContentTypes = false;
  let hasDocumentXml = false;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > directoryEnd || data.readUInt32LE(offset) !== 0x02014b50) return false;
    const flags = data.readUInt16LE(offset + 8);
    const compressionMethod = data.readUInt16LE(offset + 10);
    const compressedSize = data.readUInt32LE(offset + 20);
    const nameLength = data.readUInt16LE(offset + 28);
    const extraLength = data.readUInt16LE(offset + 30);
    const commentLength = data.readUInt16LE(offset + 32);
    const localHeaderOffset = data.readUInt32LE(offset + 42);
    const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (nameLength === 0 || entryEnd > directoryEnd || (flags & 1) !== 0 ||
        (compressionMethod !== 0 && compressionMethod !== 8) ||
        compressedSize === 0xffffffff || localHeaderOffset >= directoryOffset ||
        localHeaderOffset + 30 > data.length || data.readUInt32LE(localHeaderOffset) !== 0x04034b50) return false;

    const fileName = data.toString("utf8", offset + 46, offset + 46 + nameLength);
    const localNameLength = data.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = data.readUInt16LE(localHeaderOffset + 28);
    const localNameStart = localHeaderOffset + 30;
    const localDataStart = localNameStart + localNameLength + localExtraLength;
    if (localDataStart + compressedSize > directoryOffset ||
        data.toString("utf8", localNameStart, localNameStart + localNameLength) !== fileName) return false;

    hasContentTypes ||= fileName === "[Content_Types].xml";
    hasDocumentXml ||= fileName === "word/document.xml";
    offset = entryEnd;
  }

  return offset === directoryEnd && hasContentTypes && hasDocumentXml;
}

export function isValidFoodCreditDocument(data: Buffer, mimeType: string): mimeType is FoodCreditDocumentMimeType {
  if (!data.length || data.length > foodCreditDocumentMaxBytes || !isFoodCreditDocumentMimeType(mimeType)) return false;

  if (mimeType === "image/png") {
    return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  }
  if (mimeType === "application/pdf") {
    return data.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  return containsDocxPackageEntries(data);
}

export function sanitizeFoodCreditDocumentName(fileName: string, mimeType: FoodCreditDocumentMimeType): string {
  const leafName = fileName.split(/[\\/]/).pop() ?? "";
  const cleanedName = leafName
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .trim()
    .replace(/[. ]+$/g, "");
  const baseName = cleanedName.replace(/\.[^.]*$/, "").trim().slice(0, 120) || "documentacion";
  return `${baseName}${fileExtensions[mimeType]}`;
}

export function foodCreditDocumentExtension(mimeType: string): string | null {
  return isFoodCreditDocumentMimeType(mimeType) ? fileExtensions[mimeType] : null;
}
