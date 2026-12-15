import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { decryptBackupData, encryptBackupData } from "./backup-crypto.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backupDir = path.join(root, "Backup");
const snapshotDir = path.join(backupDir, "master-snapshot");
const keyHex = process.env.BACKUP_ENCRYPTION_KEY?.trim();
if (!keyHex || !/^[a-fA-F0-9]{64}$/.test(keyHex)) {
  throw new Error("Configurá BACKUP_ENCRYPTION_KEY con 64 caracteres hexadecimales.");
}

const restore = spawnSync(process.execPath, ["scripts/restore-drill.mjs"], {
  cwd: root,
  env: process.env,
  encoding: "utf8",
  windowsHide: true,
  maxBuffer: 1024 * 1024 * 20
});
if (restore.error) throw restore.error;
if (restore.status !== 0) {
  throw new Error(`La verificación de restauración falló: ${String(restore.stderr || restore.stdout).trim()}`);
}

const reportLine = restore.stdout.trim().split(/\r?\n/).reverse().find((line) => line.startsWith('{"status":"PASS"'));
if (!reportLine) throw new Error("La prueba de restauración no devolvió un informe PASS.");
const restoreReport = JSON.parse(reportLine);
if (
  restoreReport.status !== "PASS" ||
  !Number.isInteger(restoreReport.restoredTables) ||
  restoreReport.restoredTables < 1 ||
  restoreReport.migratedTables < restoreReport.restoredTables
) {
  throw new Error("La restauración completa y sus migraciones no quedaron verificadas.");
}

const databaseDumpPath = path.resolve(restoreReport.backupPath);
const relativeDumpPath = path.relative(backupDir, databaseDumpPath);
if (relativeDumpPath.startsWith("..") || path.isAbsolute(relativeDumpPath)) {
  throw new Error("El volcado generado quedó fuera de Backup/.");
}

const environmentPath = path.join(root, ".env");
const databaseOutput = path.join(snapshotDir, "database.sql.aes256gcm");
const environmentOutput = path.join(snapshotDir, "environment.env.aes256gcm");
await mkdir(snapshotDir, { recursive: true });

async function encryptFile(source, destination) {
  const cleartext = await readFile(source);
  const encrypted = encryptBackupData(cleartext, keyHex);
  const recovered = decryptBackupData(encrypted, keyHex);
  if (!recovered.equals(cleartext)) throw new Error(`No se pudo verificar el cifrado de ${path.basename(source)}.`);

  const temporary = `${destination}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, encrypted, { flag: "wx", mode: 0o600 });
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
  return {
    bytes: cleartext.length,
    sha256: createHash("sha256").update(cleartext).digest("hex"),
    encryptedBytes: encrypted.length
  };
}

const database = await encryptFile(databaseDumpPath, databaseOutput);
const environment = await encryptFile(environmentPath, environmentOutput);
if (database.sha256 !== restoreReport.sha256 || database.bytes !== restoreReport.backupBytes) {
  throw new Error("El volcado cifrado no coincide con el respaldo verificado.");
}

const packagedReport = {
  status: "PASS",
  generatedAt: restoreReport.generatedAt,
  database: {
    sha256: database.sha256,
    bytes: database.bytes,
    restoredTables: restoreReport.restoredTables,
    migratedTables: restoreReport.migratedTables
  },
  encryptedEnvironment: {
    sha256: environment.sha256,
    bytes: environment.bytes
  },
  encryption: "AES-256-GCM",
  keyIncluded: false
};
const reportPath = path.join(snapshotDir, "restore-report.json");
const reportTemporary = `${reportPath}.${process.pid}.tmp`;
try {
  await writeFile(reportTemporary, JSON.stringify(packagedReport, null, 2), { flag: "wx", mode: 0o600 });
  await rename(reportTemporary, reportPath);
} finally {
  await rm(reportTemporary, { force: true });
}

const originalReport = databaseDumpPath.replace(/\.sql$/i, ".report.json");
await rm(databaseDumpPath, { force: true });
await rm(originalReport, { force: true });

console.log(JSON.stringify({
  status: "PASS",
  snapshotDir,
  databaseBytes: database.bytes,
  environmentBytes: environment.bytes,
  restoredTables: restoreReport.restoredTables,
  migratedTables: restoreReport.migratedTables,
  generatedAt: restoreReport.generatedAt
}));
