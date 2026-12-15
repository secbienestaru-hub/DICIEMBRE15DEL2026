export type DigitalAgentType = "SUPERVISOR" | "ADMINISTRADOR";
export type DigitalAgentStatus = "ACTIVO" | "SOLO_LECTURA" | "SUSPENDIDO" | "DETENIDO";
export const digitalAgentDelegationScopes = [
  "HEALTH_CHECK",
  "RESERVATION_SUMMARY",
  "PAYMENT_SUMMARY",
  "NOTIFICATION_SUMMARY",
  "FINANCE_SUMMARY",
  "INCIDENT_SUMMARY"
] as const;
export type DigitalAgentDelegationScope = (typeof digitalAgentDelegationScopes)[number];
export const digitalAgentDelegationMaxDays = 30;

export function isDigitalAgentDelegationExpiryAllowed(expiresAt: string | Date, now = Date.now()): boolean {
  const timestamp = expiresAt instanceof Date ? expiresAt.getTime() : Date.parse(expiresAt);
  return Number.isFinite(timestamp) &&
    timestamp > now &&
    timestamp <= now + digitalAgentDelegationMaxDays * 24 * 60 * 60 * 1000;
}

export function delegationScopesForAgent(agentType: DigitalAgentType): readonly DigitalAgentDelegationScope[] {
  if (agentType === "SUPERVISOR") return digitalAgentDelegationScopes;
  return ["HEALTH_CHECK", "RESERVATION_SUMMARY", "PAYMENT_SUMMARY", "NOTIFICATION_SUMMARY", "INCIDENT_SUMMARY"];
}

export type DigitalAgentActionInput = {
  agentType: DigitalAgentType;
  status: DigitalAgentStatus;
  action: "READ" | "CHECK" | "RETRY_NOTIFICATION" | "OPEN_INCIDENT" | "EMERGENCY_STOP";
  resource: string;
};

export function authorizeDigitalAgentAction(input: DigitalAgentActionInput): { allowed: boolean; reason: string } {
  if (input.status === "DETENIDO" || input.status === "SUSPENDIDO") {
    return { allowed: false, reason: "El agente está detenido o suspendido." };
  }
  if (input.action === "EMERGENCY_STOP") return { allowed: true, reason: "La detención de emergencia está autorizada." };
  if (input.action === "READ" || input.action === "CHECK") {
    return { allowed: true, reason: "Acción dentro del alcance técnico limitado." };
  }
  return { allowed: false, reason: "La acción requiere autorización humana y no puede ejecutarse autónomamente." };
}
