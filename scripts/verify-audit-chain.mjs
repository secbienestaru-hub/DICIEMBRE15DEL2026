import { createHash } from "node:crypto";
import mysql from "mysql2/promise";
import "dotenv/config";

const host = process.env.DB_HOST || "127.0.0.1";
const port = Number(process.env.DB_PORT || 3306);
const user = process.env.DB_USER || "root";
const password = process.env.DB_PASSWORD || "";
const database = process.env.DB_NAME || "basecomedorunca2026";

const connection = await mysql.createConnection({
  host,
  port,
  user,
  password,
  database,
  charset: "utf8mb4"
});

try {
  const [rows] = await connection.execute(
    `SELECT id, previous_hash AS previousHash, event_hash AS eventHash, payload_hash AS payloadHash
     FROM audit_event_chain
     ORDER BY created_at ASC, id ASC`
  );
  let previous = "0".repeat(64);
  let valid = true;
  let firstInvalidId = null;
  for (const row of rows) {
    if (String(row.previousHash) !== previous) {
      valid = false;
      firstInvalidId = String(row.id);
      break;
    }
    const expected = createHash("sha256")
      .update(`${previous}:${String(row.payloadHash)}`)
      .digest("hex");
    if (String(row.eventHash) !== expected) {
      valid = false;
      firstInvalidId = String(row.id);
      break;
    }
    previous = String(row.eventHash);
  }
  console.log(JSON.stringify({
    status: valid ? "PASS" : "FAIL",
    database,
    events: rows.length,
    verifiedAt: new Date().toISOString(),
    firstInvalidId
  }));
  if (!valid) process.exitCode = 1;
} finally {
  await connection.end();
}
