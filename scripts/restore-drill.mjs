import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import "dotenv/config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const host = process.env.DB_HOST || "127.0.0.1";
const port = process.env.DB_PORT || "3306";
const user = process.env.DB_USER || "root";
const password = process.env.DB_PASSWORD || "";
const database = process.env.DB_NAME || "basecomedorunca2026";
const mysql = "C:\\xampp\\mysql\\bin\\mysql.exe";
const mysqldump = "C:\\xampp\\mysql\\bin\\mysqldump.exe";
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(root, "Backup");
const backupPath = path.join(backupDir, `restore-drill-${stamp}.sql`);
const tempDatabase = `restore_drill_${stamp.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24)}`;

function run(command, args, input) {
  const result = spawnSync(command, args, {
    cwd: root,
    input,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 20
  });
  if (result.status !== 0) {
    throw new Error(`${path.basename(command)} falló: ${String(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout.trim();
}

await mkdir(backupDir, { recursive: true });

run(mysqldump, [
  `--host=${host}`, `--port=${port}`, `--user=${user}`,
  ...(password ? [`--password=${password}`] : []),
  "--databases", database, "--routines", "--triggers", "--events",
  "--single-transaction", "--skip-lock-tables", "--hex-blob", `-r${backupPath}`
]);

const backup = await readFile(backupPath);
const sha256 = createHash("sha256").update(backup).digest("hex");
const restoreScript = backup.toString("utf8").replaceAll(database, tempDatabase);
const restorePath = path.join(backupDir, `restore-drill-${stamp}.input.sql`);
await writeFile(restorePath, restoreScript, "utf8");

try {
  run(mysql, [
    `--host=${host}`, `--port=${port}`, `--user=${user}`,
    ...(password ? [`--password=${password}`] : []),
    "-e", `CREATE DATABASE ${tempDatabase} CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`
  ]);
  run(mysql, [
    `--host=${host}`, `--port=${port}`, `--user=${user}`,
    ...(password ? [`--password=${password}`] : []),
    `--database=${tempDatabase}`
  ], restoreScript);

  const tableCount = Number(run(mysql, [
    `--host=${host}`, `--port=${port}`, `--user=${user}`,
    ...(password ? [`--password=${password}`] : []),
    "--batch", "--skip-column-names", "-e",
    `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${tempDatabase}'`
  ]));

  const migrationEnv = {
    ...process.env,
    DB_HOST: host,
    DB_PORT: port,
    DB_USER: user,
    DB_PASSWORD: password,
    DB_NAME: tempDatabase
  };
  const migration = spawnSync("cmd.exe", ["/d", "/s", "/c", "npm run db:migrate"], {
    cwd: root,
    env: migrationEnv,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 1024 * 1024 * 20
  });
  if (migration.status !== 0) {
    const detail = migration.error
      ? String(migration.error.message)
      : String(migration.stderr || migration.stdout || "sin salida").trim();
    throw new Error(`Migración temporal falló: ${detail}`);
  }

  const expectedTables = Number(run(mysql, [
    `--host=${host}`, `--port=${port}`, `--user=${user}`,
    ...(password ? [`--password=${password}`] : []),
    "--batch", "--skip-column-names", "-e",
    `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${tempDatabase}'`
  ]));

  const report = {
    status: "PASS",
    generatedAt: new Date().toISOString(),
    sourceDatabase: database,
    temporaryDatabase: tempDatabase,
    backupPath,
    sha256,
    backupBytes: backup.length,
    restoredTables: tableCount,
    migratedTables: expectedTables
  };
  const reportPath = path.join(backupDir, `restore-drill-${stamp}.report.json`);
  await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report));
} finally {
  run(mysql, [
    `--host=${host}`, `--port=${port}`, `--user=${user}`,
    ...(password ? [`--password=${password}`] : []),
    "-e", `DROP DATABASE IF EXISTS ${tempDatabase}`
  ]);
  await rm(restorePath, { force: true });
}
