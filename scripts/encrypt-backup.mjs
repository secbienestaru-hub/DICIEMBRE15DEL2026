import { createHash } from "node:crypto";
import { readFile, readdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { encryptBackupData } from "./backup-crypto.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backupDir = path.join(root, "Backup");
const argument = process.argv[2];
const keyHex = process.env.BACKUP_ENCRYPTION_KEY?.trim();
if (!keyHex || !/^[a-fA-F0-9]{64}$/.test(keyHex)) {
  throw new Error("Configurá BACKUP_ENCRYPTION_KEY con 64 caracteres hexadecimales antes de cifrar.");
}

let source;
if (argument) {
  source = path.isAbsolute(argument) ? argument : path.join(root, argument);
} else {
  const files = await readdir(backupDir);
  const candidates = (await Promise.all(files
    .filter((name) => /^restore-drill-.*\.sql$/.test(name) || /^basecomedorunca2026-pre-0030-.*\.sql$/.test(name))
    .map(async (name) => ({ name, ...await stat(path.join(backupDir, name)) }))))
    .sort((left, right) => right.mtimeMs - left.mtimeMs);
  if (!candidates.length) throw new Error("No encontré un respaldo SQL elegible.");
  source = path.join(backupDir, candidates[0].name);
}

const cleartext = await readFile(source);
const output = encryptBackupData(cleartext, keyHex);
const destination = `${source}.aes256gcm`;
await writeFile(destination, output, { mode: 0o600 });
const sha256 = createHash("sha256").update(output).digest("hex");
console.log(JSON.stringify({
  status: "PASS",
  source,
  destination,
  sourceBytes: cleartext.length,
  encryptedBytes: output.length,
  sha256,
  algorithm: "AES-256-GCM",
  generatedAt: new Date().toISOString()
}));
