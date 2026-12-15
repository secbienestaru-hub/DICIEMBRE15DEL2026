import { describe, expect, it } from "vitest";
import {
  authorizeDigitalAgentAction, delegationScopesForAgent, digitalAgentDelegationMaxDays,
  isDigitalAgentDelegationExpiryAllowed
} from "./digital-agents";

describe("digital agents", () => {
  it("permite consultas de solo lectura al Administrador Digital", () => {
    expect(authorizeDigitalAgentAction({
      agentType: "ADMINISTRADOR", status: "ACTIVO", action: "CHECK", resource: "notification"
    }).allowed).toBe(true);
  });

  it("requiere autorización humana para reintentar notificaciones", () => {
    expect(authorizeDigitalAgentAction({
      agentType: "ADMINISTRADOR", status: "ACTIVO", action: "RETRY_NOTIFICATION", resource: "notification"
    }).allowed).toBe(false);
  });

  it("bloquea operaciones en modo detenido", () => {
    expect(authorizeDigitalAgentAction({
      agentType: "SUPERVISOR", status: "DETENIDO", action: "CHECK", resource: "payments"
    }).allowed).toBe(false);
  });

  it("requiere autorización humana para abrir incidentes", () => {
    expect(authorizeDigitalAgentAction({
      agentType: "SUPERVISOR", status: "ACTIVO", action: "OPEN_INCIDENT", resource: "payment"
    }).allowed).toBe(false);
  });

  it("allows only read and check actions in read-only mode", () => {
    expect(authorizeDigitalAgentAction({
      agentType: "SUPERVISOR", status: "SOLO_LECTURA", action: "READ", resource: "menu"
    }).allowed).toBe(true);
    expect(authorizeDigitalAgentAction({
      agentType: "SUPERVISOR", status: "SOLO_LECTURA", action: "OPEN_INCIDENT", resource: "system"
    }).allowed).toBe(false);
  });

  it("limits delegations to explicit read-only scopes and withholds finance scope from the administrator agent", () => {
    expect(delegationScopesForAgent("SUPERVISOR")).toContain("FINANCE_SUMMARY");
    expect(delegationScopesForAgent("ADMINISTRADOR")).not.toContain("FINANCE_SUMMARY");
    expect(delegationScopesForAgent("ADMINISTRADOR")).toContain("PAYMENT_SUMMARY");
  });

  it("accepts only future delegation expirations within the 30-day limit", () => {
    const now = Date.UTC(2026, 11, 10);
    expect(isDigitalAgentDelegationExpiryAllowed(new Date(now + 1), now)).toBe(true);
    expect(isDigitalAgentDelegationExpiryAllowed(new Date(now + digitalAgentDelegationMaxDays * 86_400_000), now)).toBe(true);
    expect(isDigitalAgentDelegationExpiryAllowed(new Date(now + (digitalAgentDelegationMaxDays + 1) * 86_400_000), now)).toBe(false);
    expect(isDigitalAgentDelegationExpiryAllowed(new Date(now), now)).toBe(false);
  });
});
