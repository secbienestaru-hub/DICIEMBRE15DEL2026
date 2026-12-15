import { createHash, randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

export async function writeAudit(
  connection: PoolConnection,
  entry: {
    actorId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string;
    outcome?: "SUCCESS" | "DENIED" | "FAILURE";
    metadata?: Record<string, string | number | boolean | null>;
  }
): Promise<void> {
  const metadata = { ...entry.metadata };
  if (entry.actorId && !metadata.actorRole) {
    const [actors] = await connection.execute<RowDataPacket[]>(
      "SELECT role FROM users WHERE id = ? LIMIT 1",
      [entry.actorId]
    );
    if (actors[0]?.role) metadata.actorRole = String(actors[0].role);
  }
  await connection.execute(
    `INSERT INTO audit_logs (id, actor_id, action, resource_type, resource_id, outcome, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      randomUUID(), entry.actorId, entry.action, entry.resourceType, entry.resourceId ?? null,
      entry.outcome ?? "SUCCESS", Object.keys(metadata).length ? JSON.stringify(metadata) : null
    ]
  );

  try {
    const payload = JSON.stringify({
      actorId: entry.actorId,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId ?? null,
      outcome: entry.outcome ?? "SUCCESS",
      metadata
    });
    const payloadHash = createHash("sha256").update(payload).digest("hex");
    const [previous] = await connection.execute<RowDataPacket[]>(
      "SELECT event_hash AS eventHash FROM audit_event_chain ORDER BY created_at DESC, id DESC LIMIT 1 FOR UPDATE"
    );
    const previousHash = String(previous[0]?.eventHash ?? "0".repeat(64));
    const eventHash = createHash("sha256").update(`${previousHash}:${payloadHash}`).digest("hex");
    await connection.execute(
      `INSERT INTO audit_event_chain
       (id, previous_hash, event_hash, actor_id, action, resource_type, resource_id, payload_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), previousHash, eventHash, entry.actorId, entry.action, entry.resourceType,
       entry.resourceId ?? null, payloadHash]
    );
  } catch (error) {
    if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "ER_NO_SUCH_TABLE") {
      throw error;
    }
  }
}
