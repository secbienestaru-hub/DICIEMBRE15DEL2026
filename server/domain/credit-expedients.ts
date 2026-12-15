export type CreditAmounts = {
  authorized: number;
  received: number;
  committed: number;
  used: number;
};

export type CreditMovementType = "AUTORIZACION" | "RECEPCION" | "COMPROMISO" | "UTILIZACION" | "AJUSTE" | "DEVOLUCION" | "ANULACION" | "CIERRE";

export function parseCreditCents(value: string | number): number {
  const text = String(value).trim();
  const negative = text.startsWith("-");
  const normalized = text.replace(/^\-/, "").replace(/[^\d.]/g, "");
  const [integer = "0", fraction = ""] = normalized.split(".");
  const cents = Number(integer || "0") * 100 + Number((fraction + "00").slice(0, 2));
  return negative ? -cents : cents;
}

export function creditCentsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

export function reconcileCredit(amounts: CreditAmounts, allowInstitutionalNegative = false) {
  const authorized = amounts.authorized;
  const received = amounts.received;
  const committed = amounts.committed;
  const used = amounts.used;
  const available = received - committed - used;
  const inconsistencies: string[] = [];

  if ([authorized, received, committed, used].some((value) => value < 0)) inconsistencies.push("Los importes no pueden ser negativos.");
  if (received > authorized) inconsistencies.push("El importe recibido supera el importe autorizado.");
  if (committed > received) inconsistencies.push("El importe comprometido supera el importe recibido.");
  if (used > committed) inconsistencies.push("El importe utilizado supera el importe comprometido.");
  if (available < 0 && !allowInstitutionalNegative) inconsistencies.push("El saldo disponible no puede ser negativo.");

  return {
    availableCents: available,
    available: creditCentsToDecimal(available),
    valid: inconsistencies.length === 0,
    inconsistencies
  };
}

export function applyCreditMovement(amounts: CreditAmounts, movement: CreditMovementType, rawAmount: string | number) {
  const amount = parseCreditCents(rawAmount);
  if (amount < 0 && movement !== "AJUSTE" && movement !== "DEVOLUCION" && movement !== "ANULACION") {
    throw new Error("El importe del movimiento debe ser positivo.");
  }

  const next = { ...amounts };
  if (movement === "AUTORIZACION") next.authorized += amount;
  if (movement === "RECEPCION") next.received += amount;
  if (movement === "COMPROMISO") next.committed += amount;
  if (movement === "UTILIZACION") next.used += amount;
  if (movement === "DEVOLUCION") next.received -= amount;
  if (movement === "ANULACION" || movement === "AJUSTE") {
    throw new Error("Los ajustes y anulaciones requieren una operación compensatoria explícita.");
  }

  for (const key of ["authorized", "received", "committed", "used"] as const) {
    if (next[key] < 0) throw new Error(`El movimiento produciría un ${key} negativo.`);
  }

  const reconciliation = reconcileCredit(next);
  if (!reconciliation.valid) throw new Error(reconciliation.inconsistencies.join(" "));
  return next;
}
