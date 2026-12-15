import { readFile, writeFile } from "node:fs/promises";
import "dotenv/config";
import { decryptBackupData } from "./backup-crypto.mjs";

const [source, destination] = process.argv.slice(2);
const keyHex = process.env.BACKUP_ENCRYPTION_KEY?.trim();
if (!source || !destination) {
  throw new Error("Uso: node scripts/decrypt-backup.mjs <archivo.aes256gcm> <archivo-destino>");
}
if (!keyHex) {
  throw new Error("Configurá BACKUP_ENCRYPTION_KEY desde un gestor seguro antes de descifrar.");
}

const encrypted = await readFile(source);
const cleartext = decryptBackupData(encrypted, keyHex);
await writeFile(destination, cleartext, { flag: "wx", mode: 0o600 });
console.log(JSON.stringify({
  status: "PASS",
  source,
  destination,
  bytes: cleartext.length
}));
