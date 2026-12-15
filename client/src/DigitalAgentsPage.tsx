import { useState, type FormEvent } from "react";
import { Activity, Clock3, KeyRound, Octagon, Pause, Play, ShieldCheck } from "lucide-react";
import { trpc } from "./trpc";
import { SectionIntro } from "./SectionIntro";
import { useLocalization } from "./localization";
import "./digital-agents.css";

type DigitalAgentsPageProps = {
  canControl: boolean;
};

const delegationScopeValues = [
  "HEALTH_CHECK",
  "RESERVATION_SUMMARY",
  "PAYMENT_SUMMARY",
  "NOTIFICATION_SUMMARY",
  "FINANCE_SUMMARY",
  "INCIDENT_SUMMARY"
] as const;
type DelegationScope = (typeof delegationScopeValues)[number];

function localDateTimeInput(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function parseDelegationScope(value: string): DelegationScope {
  return delegationScopeValues.find((scope) => scope === value) ?? "HEALTH_CHECK";
}

export function DigitalAgentsPage({ canControl }: DigitalAgentsPageProps) {
  const { t } = useLocalization();
  const status = trpc.digitalAgents.status.useQuery(undefined, { refetchInterval: 30_000 });
  const stop = trpc.digitalAgents.emergencyStop.useMutation({
    onSuccess: () => void status.refetch()
  });
  const setMode = trpc.digitalAgents.setMode.useMutation({
    onSuccess: () => void status.refetch()
  });
  const delegate = trpc.digitalAgents.delegate.useMutation({
    onSuccess: () => {
      setDelegationReason("");
      void status.refetch();
    }
  });
  const revokeDelegation = trpc.digitalAgents.revokeDelegation.useMutation({
    onSuccess: () => {
      setDelegationReason("");
      void status.refetch();
    }
  });
  const [reason, setReason] = useState("");
  const [delegationAgentId, setDelegationAgentId] = useState("");
  const [delegationScope, setDelegationScope] = useState<DelegationScope>("HEALTH_CHECK");
  const [delegationExpiry, setDelegationExpiry] = useState(() => localDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
  const [delegationReason, setDelegationReason] = useState("");

  const delegationScopes: Array<{ value: DelegationScope; label: string }> = [
    { value: "HEALTH_CHECK", label: t("Estado del servicio") },
    { value: "RESERVATION_SUMMARY", label: t("Resumen de reservas") },
    { value: "PAYMENT_SUMMARY", label: t("Resumen de pagos") },
    { value: "NOTIFICATION_SUMMARY", label: t("Resumen de notificaciones") },
    { value: "FINANCE_SUMMARY", label: t("Ajustes y devoluciones (solo Supervisor)") },
    { value: "INCIDENT_SUMMARY", label: t("Resumen de incidentes") }
  ];
  const selectedAgent = status.data?.agents.find((agent) => agent.id === delegationAgentId);
  const canDelegateToSelectedAgent = selectedAgent &&
    (selectedAgent.status === "ACTIVO" || selectedAgent.status === "SOLO_LECTURA");
  const availableDelegationScopes = selectedAgent?.agentType === "ADMINISTRADOR"
    ? delegationScopes.filter((scope) => scope.value !== "FINANCE_SUMMARY")
    : delegationScopes;

  function statusLabel(value: string) {
    const labels: Record<string, string> = {
      ACTIVO: t("Activo"),
      SOLO_LECTURA: t("Solo lectura"),
      SUSPENDIDO: t("Suspendido"),
      DETENIDO: t("Detenido por emergencia")
    };
    return labels[value] ?? value;
  }

  function submitDelegation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expiresAt = new Date(delegationExpiry);
    if (!selectedAgent || !canDelegateToSelectedAgent || Number.isNaN(expiresAt.getTime())) return;
    delegate.mutate({
      agentId: selectedAgent.id,
      scope: delegationScope,
      expiresAt: expiresAt.toISOString(),
      reason: delegationReason
    });
  }

  function scopeLabel(value: string) {
    return delegationScopes.find((scope) => scope.value === value)?.label ?? value;
  }

  return (
    <section className="page-section digital-agents-page">
      <SectionIntro
        eyebrow={t("GOBERNANZA DIGITAL")}
        title={t("Supervisor y Administrador Digital")}
        description={t("Estado operativo y actividad auditada. Los cambios de modo y la detención de emergencia requieren una persona Supervisora.")}
        icon={<ShieldCheck size={24} />}
      />
      {status.isLoading && <div className="notice-message" role="status">{t("Consultando agentes…")}</div>}
      {status.error && <div className="notice-message danger" role="alert">{t("No se pudieron consultar los agentes digitales.")}</div>}
      {(stop.error || setMode.error || delegate.error || revokeDelegation.error) && (
        <div className="notice-message danger" role="alert">
          {(stop.error ?? setMode.error ?? delegate.error ?? revokeDelegation.error)?.message}
        </div>
      )}
      {!canControl && (
        <div className="notice-message" role="status">
          {t("Vista de solo lectura: la administración local puede consultar estados; los controles son exclusivos del Supervisor.")}
        </div>
      )}
      {status.data && (
        <>
          <div className="overview-grid digital-agent-metrics">
            <article className="overview-card">
              <strong>{String(status.data.metrics.pendingPayments ?? 0)}</strong>
              <p>{t("Pagos pendientes")}</p>
            </article>
            <article className="overview-card">
              <strong>{String(status.data.metrics.failedNotifications ?? 0)}</strong>
              <p>{t("Notificaciones fallidas")}</p>
            </article>
            {("openAdjustments" in status.data.metrics) && (
              <article className="overview-card">
                <strong>{String(status.data.metrics.openAdjustments ?? 0)}</strong>
                <p>{t("Devoluciones/ajustes abiertos")}</p>
              </article>
            )}
            <article className="overview-card">
              <strong>{String(status.data.metrics.openIncidents ?? 0)}</strong>
              <p>{t("Incidentes abiertos")}</p>
            </article>
            {("auditedOperations" in status.data.metrics) && (
              <article className="overview-card">
                <strong>{String(status.data.metrics.auditedOperations ?? 0)}</strong>
                <p>{t("Operaciones auditadas")}</p>
              </article>
            )}
          </div>

          <div className="overview-grid digital-agent-identities">
            {status.data.agents.map((agent) => (
              <article className="overview-card" key={agent.id}>
                <div className="card-top">
                  <span className="card-icon card-icon-blue">
                    {agent.agentType === "SUPERVISOR" ? <ShieldCheck size={20} /> : <Activity size={20} />}
                  </span>
                  <span className="card-meta">{agent.agentType}</span>
                </div>
                <strong>{agent.name}</strong>
                <p>{t("Estado")}: <b>{statusLabel(agent.status)}</b></p>
                {agent.status === "DETENIDO" && agent.emergencyStoppedAt && (
                  <p>{t("Detenido")}: {String(agent.emergencyStoppedAt)}</p>
                )}
                {canControl && agent.status !== "DETENIDO" && (
                  <div className="digital-agent-controls">
                    {agent.status === "ACTIVO" ? (
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={reason.trim().length < 5 || setMode.isPending}
                        onClick={() => setMode.mutate({ agentId: agent.id, status: "SUSPENDIDO", reason })}
                      >
                        <Pause size={16} /> {t("Pausar")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={reason.trim().length < 5 || setMode.isPending}
                        onClick={() => setMode.mutate({ agentId: agent.id, status: "ACTIVO", reason })}
                      >
                        <Play size={16} /> {t("Reanudar")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="secondary-button danger-button"
                      disabled={reason.trim().length < 5 || stop.isPending}
                      onClick={() => {
                        if (window.confirm(t("¿Detener este agente de emergencia? Las comprobaciones periódicas cesarán, y la recuperación requerirá un procedimiento separado."))) {
                          stop.mutate({ agentId: agent.id, reason });
                        }
                      }}
                    >
                      <Octagon size={16} /> {t("Detener emergencia")}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>

          <section className="panel-card digital-delegations">
            <div className="digital-delegations-heading">
              <span className="card-icon card-icon-blue"><KeyRound size={19} /></span>
              <div>
                <h3>{t("Delegaciones de lectura")}</h3>
                <p>{t("Cada alcance tiene vencimiento, motivo y revocación auditada. No se delegan acciones que modifiquen datos.")}</p>
              </div>
            </div>
            {canControl && (
              <form className="digital-delegation-form" onSubmit={submitDelegation}>
                <label className="field-control">
                  <span>{t("Agente digital")}</span>
                  <select value={delegationAgentId} onChange={(event) => {
                    setDelegationAgentId(event.target.value);
                    setDelegationScope("HEALTH_CHECK");
                  }} required>
                    <option value="">{t("Seleccionar agente")}</option>
                    {status.data.agents.map((agent) => (
                      <option value={agent.id} key={agent.id} disabled={agent.status === "DETENIDO" || agent.status === "SUSPENDIDO"}>
                        {agent.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-control">
                  <span>{t("Alcance de lectura")}</span>
                  <select value={delegationScope} onChange={(event) => setDelegationScope(parseDelegationScope(event.target.value))} required>
                    {availableDelegationScopes.map((scope) => <option value={scope.value} key={scope.value}>{scope.label}</option>)}
                  </select>
                </label>
                <label className="field-control">
                  <span>{t("Vigencia hasta (máximo 30 días)")}</span>
                  <span className="digital-delegation-expiry"><Clock3 size={16} aria-hidden="true" /><input type="datetime-local" value={delegationExpiry} onChange={(event) => setDelegationExpiry(event.target.value)} required /></span>
                </label>
                <label className="field-control">
                  <span>{t("Motivo de la delegación (mínimo 5 caracteres)")}</span>
                  <input value={delegationReason} onChange={(event) => setDelegationReason(event.target.value)} minLength={5} maxLength={500} required />
                </label>
                <button type="submit" className="primary-button" disabled={!canDelegateToSelectedAgent || delegationReason.trim().length < 5 || delegate.isPending}>
                  {t("Conceder delegación")}
                </button>
              </form>
            )}
            <div className="digital-delegation-list">
              {status.data.delegations.length === 0 ? (
                <p>{t("No hay delegaciones registradas.")}</p>
              ) : status.data.delegations.map((delegation) => {
                const active = delegation.isActive === true || Number(delegation.isActive) === 1;
                return (
                  <article className="digital-delegation-item" key={delegation.id}>
                    <div>
                      <strong>{delegation.agentName} · {scopeLabel(delegation.scope)}</strong>
                      <p>{t("Vence")}: {String(delegation.expiresAt)} · {active ? t("Vigente") : delegation.revokedAt ? t("Revocada") : t("Vencida")}</p>
                      <small>{delegation.reason}</small>
                    </div>
                    {canControl && active && (
                      <button
                        type="button"
                        className="secondary-button danger-button"
                        disabled={delegationReason.trim().length < 5 || revokeDelegation.isPending}
                        onClick={() => {
                          if (window.confirm(t("¿Revocar esta delegación? Las comprobaciones se detendrán después de la lectura periódica en curso."))) {
                            revokeDelegation.mutate({ delegationId: delegation.id, reason: delegationReason });
                          }
                        }}
                      >
                        <Octagon size={15} /> {t("Revocar")}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
            {!canControl && <p className="digital-delegation-readonly">{t("La consulta de delegaciones es de solo lectura para este rol.")}</p>}
            {canControl && status.data.delegations.some((delegation) => delegation.isActive === true || Number(delegation.isActive) === 1) && (
              <p className="digital-delegation-revoke-note">{t("Para revocar una delegación vigente, escribí un motivo de al menos 5 caracteres en el campo del formulario.")}</p>
            )}
          </section>

          {canControl && (
            <label className="field-control digital-agent-reason">
              <span>{t("Motivo obligatorio para cambiar el modo o detener un agente (mínimo 5 caracteres)")}</span>
              <input value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={500} required />
            </label>
          )}

          <div className="panel-card">
            <h3>{t("Actividad reciente")}</h3>
            {status.data.actions.length === 0 ? (
              <p>{t("No existen acciones registradas.")}</p>
            ) : (
              <div className="table-shell">
                <table>
                  <thead><tr><th>{t("Acción")}</th><th>{t("Recurso")}</th><th>{t("Resultado")}</th><th>{t("Fecha")}</th></tr></thead>
                  <tbody>
                    {status.data.actions.map((action) => (
                      <tr key={action.id}>
                        <td>{action.action}</td>
                        <td>{action.resourceType}{action.resourceId ? ` / ${action.resourceId}` : ""}</td>
                        <td>{action.outcome}</td>
                        <td>{String(action.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
