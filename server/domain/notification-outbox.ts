import { createHash, randomUUID } from "node:crypto";

export type OutboxStatus = "PENDIENTE" | "ENVIADA" | "FALLIDA" | "CANCELADA";

export function buildNotificationEventId(prefix: string, resourceId: string, state: string): string {
  const normalized = `${prefix}:${resourceId}:${state}`;
  return createHash("sha256").update(normalized).digest("hex");
}

export function createOutboxEntry(input: {
  userId: string;
  eventId: string;
  title: string;
  body: string;
}) {
  return {
    id: randomUUID(),
    channel: "IN_APP" as const,
    status: "PENDIENTE" as OutboxStatus,
    attempts: 0,
    nextAttemptAt: null,
    ...input
  };
}

export function canRetryOutbox(status: OutboxStatus, attempts: number, maxAttempts = 5): boolean {
  return status === "FALLIDA" && attempts < maxAttempts;
}
