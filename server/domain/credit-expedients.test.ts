import { describe, expect, it } from "vitest";
import { applyCreditMovement, reconcileCredit } from "./credit-expedients";

describe("credit expedients", () => {
  it("distingue autorizado, recibido, comprometido y utilizado", () => {
    const result = reconcileCredit({ authorized: 100000, received: 60000, committed: 20000, used: 10000 });
    expect(result.valid).toBe(true);
    expect(result.availableCents).toBe(30000);
    expect(result.available).toBe("300.00");
  });

  it("rechaza comprometidos o utilizados que superen fondos recibidos", () => {
    expect(reconcileCredit({ authorized: 100000, received: 20000, committed: 30000, used: 10000 }).valid).toBe(false);
    expect(reconcileCredit({ authorized: 100000, received: 50000, committed: 30000, used: 40000 }).valid).toBe(false);
  });

  it("permite recepción y compromiso solo en secuencia válida", () => {
    const received = applyCreditMovement({ authorized: 100000, received: 0, committed: 0, used: 0 }, "RECEPCION", "500.00");
    expect(received.received).toBe(50000);
    const committed = applyCreditMovement(received, "COMPROMISO", "200.00");
    expect(committed.committed).toBe(20000);
  });

  it("rechaza movimientos que producen saldos negativos", () => {
    expect(() => applyCreditMovement(
      { authorized: 100000, received: 10000, committed: 0, used: 0 },
      "COMPROMISO",
      "200.00"
    )).toThrow();
  });
});
