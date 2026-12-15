import { describe, expect, it } from "vitest";
import { buildNotificationEventId, canRetryOutbox, createOutboxEntry } from "./notification-outbox";

describe("notification outbox", () => {
  it("genera claves determinísticas para evitar duplicados", () => {
    expect(buildNotificationEventId("PAYMENT", "p1", "CONFIRMADO"))
      .toBe(buildNotificationEventId("PAYMENT", "p1", "CONFIRMADO"));
  });

  it("crea una entrada pendiente con id único", () => {
    const entry = createOutboxEntry({ userId: "u1", eventId: "e1", title: "Pago", body: "Confirmado" });
    expect(entry.status).toBe("PENDIENTE");
    expect(entry.attempts).toBe(0);
  });

  it("limita reintentos seguros", () => {
    expect(canRetryOutbox("FALLIDA", 4)).toBe(true);
    expect(canRetryOutbox("FALLIDA", 5)).toBe(false);
    expect(canRetryOutbox("ENVIADA", 1)).toBe(false);
  });
});
