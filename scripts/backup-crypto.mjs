import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const HEADER = Buffer.from("COMEDORUNCA1", "ascii");
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

function parseKey(keyHex) {
  if (!keyHex || !/^[a-fA-F0-9]{64}$/.test(keyHex)) {
    throw new Error("BACKUP_ENCRYPTION_KEY debe contener 64 caracteres hexadecimales.");
  }
  return Buffer.from(keyHex, "hex");
}

export function encryptBackupData(cleartext, keyHex) {
  const key = parseKey(keyHex);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(cleartext), cipher.final()]);
  return Buffer.concat([HEADER, iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptBackupData(encrypted, keyHex) {
  const key = parseKey(keyHex);
  const minimumLength = HEADER.length + IV_LENGTH + TAG_LENGTH;
  if (encrypted.length < minimumLength || !encrypted.subarray(0, HEADER.length).equals(HEADER)) {
    throw new Error("El archivo no tiene un encabezado de respaldo reconocido.");
  }

  const ivStart = HEADER.length;
  const tagStart = ivStart + IV_LENGTH;
  const ciphertextStart = tagStart + TAG_LENGTH;
  const decipher = createDecipheriv("aes-256-gcm", key, encrypted.subarray(ivStart, tagStart));
  decipher.setAuthTag(encrypted.subarray(tagStart, ciphertextStart));
  return Buffer.concat([decipher.update(encrypted.subarray(ciphertextStart)), decipher.final()]);
}
