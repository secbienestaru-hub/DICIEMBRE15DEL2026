import { useRef, useState, type FormEvent } from "react";
import { ArrowUp, Bot, Download, Sparkles } from "lucide-react";
import { trpc } from "./trpc";
import { SectionIntro } from "./SectionIntro";
import { useLocalization } from "./localization";
import type { Role } from "../../shared/domain";
import "./cocinero-assistant.css";

type Message = {
  id: string;
  sender: "assistant" | "user";
  content: string;
  proposal?: {
    action: "RESERVATION_CREATE" | "RESERVATION_CANCEL" | "WAITLIST_JOIN" | "WAITLIST_CANCEL" |
      "INCIDENT_CREATE" | "KITCHEN_PRODUCTION" | "NOTIFICATION_MARK_READ" | "SCHOLARSHIP_REQUEST";
    payload?: unknown;
    label: string;
  };
  tool?: {
    id: string;
    source: string;
    mode: "READ_ONLY";
    status: "SUCCESS" | "DENIED";
    executedAt: string;
    records: number;
  };
};

const cocineroActionLabels: Record<NonNullable<Message["proposal"]>["action"], string> = {
  RESERVATION_CREATE: "Crear una reserva",
  RESERVATION_CANCEL: "Cancelar una reserva propia",
  WAITLIST_JOIN: "Unirse a la lista de espera",
  WAITLIST_CANCEL: "Cancelar una entrada propia de lista de espera",
  INCIDENT_CREATE: "Crear un incidente para revisión",
  KITCHEN_PRODUCTION: "Registrar producción de cocina",
  NOTIFICATION_MARK_READ: "Marcar una notificación propia como leída",
  SCHOLARSHIP_REQUEST: "Enviar una solicitud de beca para revisión humana"
};

type CocineroReportArtifact = {
  filename: string;
  contentBase64: string;
  sha256: string;
  generatedAt: string;
  rowCount: number;
  sources: string[];
};

function downloadReportFile(report: CocineroReportArtifact) {
  const bytes = Uint8Array.from(window.atob(report.contentBase64), (character) => character.charCodeAt(0));
  const file = new Blob([bytes], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = report.filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function classifyReportRequest(message: string): "OPERATIONS" | "FINANCIAL" | "UNSUPPORTED" | null {
  const normalized = message.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es-AR");
  if (!/\b(informe|informes|reporte|reportes|report)\b/.test(normalized)) return null;
  if (/\b(credito|creditos|auditoria|auditorias|expediente|expedientes|documental)\b/.test(normalized)) return "UNSUPPORTED";
  if (/\b(financiero|financiera|finanzas|pago|pagos|devolucion|devoluciones|ajuste|ajustes)\b/.test(normalized)) return "FINANCIAL";
  return "OPERATIONS";
}

export function CocineroAssistantPage({ role }: { role: Role }) {
  const { t, locale } = useLocalization();
  const ask = trpc.cocineroAssistant.ask.useMutation();
  const executeAction = trpc.cocineroAssistant.executeAction.useMutation();
  const providerStatus = trpc.cocineroAssistant.status.useQuery();
  const [lastReport, setLastReport] = useState<CocineroReportArtifact | null>(null);
  const reportMutation = trpc.cocineroAssistant.generateReport.useMutation({
    onSuccess: (report) => {
      setLastReport(report);
      downloadReportFile(report);
    }
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [useInstitutionalModel, setUseInstitutionalModel] = useState(false);
  const messageSequence = useRef(0);

  function addMessage(sender: Message["sender"], content: string, tool?: Message["tool"], proposal?: Message["proposal"]) {
    const id = `${Date.now()}-${messageSequence.current++}`;
    setMessages((current) => [...current, { id, sender, content, tool, proposal }]);
  }

  function generateReport(type: "OPERATIONS" | "FINANCIAL") {
    setLastReport(null);
    reportMutation.mutate({ type });
  }

  function submitMessage(text: string, visibleText = text) {
    const message = text.trim();
    if (!message || ask.isPending || reportMutation.isPending || executeAction.isPending) return;
    addMessage("user", visibleText.trim());
    setDraft("");
    const reportType = classifyReportRequest(message);
    if (reportType === "UNSUPPORTED") {
      addMessage("assistant", t("CocineroIA todavía no genera archivos de créditos, auditoría o expedientes; no voy a inventar datos. Los informes disponibles son operativo y financiero."));
      return;
    }
    if (reportType) {
      reportMutation.mutate({ type: reportType }, {
        onSuccess: (report) => addMessage(
          "assistant",
          `${t("Se generó el archivo")} ${report.filename}. ${t("Fuentes")}: ${report.sources.join(", ")}. SHA-256: ${report.sha256}.`
        ),
        onError: (error) => addMessage("assistant", `${t("No pude completar la consulta.")} ${error.message}`)
      });
      return;
    }
    ask.mutate({
      message,
      language: locale.startsWith("en-") ? "en" : "es",
      useInstitutionalModel: useInstitutionalModel && Boolean(providerStatus.data?.institutionalModelAvailable)
    }, {
      onSuccess: (result) => addMessage(
        "assistant",
        result.answer,
        "tool" in result ? result.tool : undefined,
        "proposal" in result ? result.proposal : undefined
      ),
      onError: (error) => addMessage("assistant", `${t("No pude completar la consulta.")} ${error.message}`)
    });
  }

  function confirmProposal(message: Message) {
    if (!message.proposal || executeAction.isPending) return;
    if (message.proposal.payload === undefined) {
      addMessage("assistant", t("La propuesta no contiene datos válidos y no se ejecutó ningún cambio."));
      return;
    }
    executeAction.mutate({
      action: message.proposal.action,
      payload: message.proposal.payload,
      language: locale.startsWith("en-") ? "en" : "es"
    }, {
      onSuccess: (result) => setMessages((current) => current.map((item) =>
        item.id === message.id ? { ...item, content: result.answer, proposal: undefined } : item
      )),
      onError: (error) => addMessage("assistant", `${t("No pude completar la consulta.")} ${error.message}`)
    });
  }

  function cancelProposal(message: Message) {
    setMessages((current) => current.map((item) =>
      item.id === message.id
        ? { ...item, content: `${item.content}\n${t("No se ejecutó ningún cambio.")}`, proposal: undefined }
        : item
    ));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitMessage(draft);
  }

  const canGenerateReports = role === "SUPERVISOR" || role === "ADMINISTRADOR_LOCAL";
  const isStudent = role === "ALUMNO";
  const isCommunityRole = role === "DOCENTE" || role === "NO_DOCENTE" || role === "INVITADO_ESPECIAL";

  return (
    <section className="page-section cocinero-page">
      <SectionIntro
        eyebrow={t("ASISTENTE DIGITAL INSTITUCIONAL")}
        title="CocineroIA"
        description={t("Herramientas institucionales conectadas, consultas autorizadas e informes verificables con trazabilidad.")}
        icon={<Bot size={24} />}
      />
      <div className="cocinero-layout">
        <section className="cocinero-chat-card" aria-label={t("Conversación con CocineroIA")}>
          <div className="cocinero-chat-heading">
            <div className="cocinero-avatar" aria-hidden="true">
              <svg viewBox="0 0 100 100" focusable="false">
                <defs>
                  <linearGradient id="chef-metal" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#f4fff8" />
                    <stop offset=".24" stopColor="#a8c9bc" />
                    <stop offset=".49" stopColor="#f4fff8" />
                    <stop offset=".72" stopColor="#718b83" />
                    <stop offset="1" stopColor="#d7f0e2" />
                  </linearGradient>
                  <linearGradient id="chef-jade" x1="0" x2=".85" y1="0" y2="1">
                    <stop offset="0" stopColor="#c8ffe1" />
                    <stop offset=".3" stopColor="#38c78e" />
                    <stop offset=".68" stopColor="#08785c" />
                    <stop offset="1" stopColor="#063e38" />
                  </linearGradient>
                  <linearGradient id="chef-glass" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#193b3c" />
                    <stop offset=".55" stopColor="#071c22" />
                    <stop offset="1" stopColor="#123a35" />
                  </linearGradient>
                  <radialGradient id="chef-lens" cx=".28" cy=".18" r=".9">
                    <stop offset="0" stopColor="#b6ffe5" stopOpacity=".96" />
                    <stop offset=".34" stopColor="#54e9b5" stopOpacity=".42" />
                    <stop offset="1" stopColor="#0d5549" stopOpacity="0" />
                  </radialGradient>
                  <filter id="chef-shadow" x="-.3" y="-.3" width="1.6" height="1.7">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" />
                    <feOffset dy="2" />
                    <feComponentTransfer>
                      <feFuncA type="linear" slope=".28" />
                    </feComponentTransfer>
                    <feMerge>
                      <feMergeNode />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <ellipse cx="51" cy="85" rx="28" ry="7" fill="#031410" opacity=".6" />
                <path d="M25 67h50l8 17H17z" fill="url(#chef-jade)" stroke="#d4f7e5" strokeOpacity=".7" strokeWidth="1.5" />
                <path d="M37 69h26l5 12H32z" fill="url(#chef-metal)" opacity=".92" />
                <path d="M29 77h43" fill="none" stroke="#f4fff8" strokeOpacity=".75" strokeWidth="1.3" />
                <g filter="url(#chef-shadow)">
                  <path d="M23 36c-7-4-7-15 1-19 1-8 12-11 19-6 5-8 18-7 22 2 9-3 17 4 15 13 7 3 8 12 1 17H22c-5-2-5-6 1-7z" fill="url(#chef-metal)" stroke="#f1fff8" strokeWidth="1.6" />
                  <path d="M31 19c5-5 10-5 14-1m11-2c5-2 9 0 11 4" fill="none" stroke="#fff" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
                  <path d="M25 31h50v31c0 9-7 16-16 16H41c-9 0-16-7-16-16z" fill="url(#chef-jade)" stroke="#d8ffed" strokeWidth="1.8" />
                  <path d="M31 39c0-4 3-7 7-7h24c4 0 7 3 7 7v17c0 7-5 12-12 12H43c-7 0-12-5-12-12z" fill="url(#chef-glass)" stroke="#a9f3d1" strokeWidth="1.4" />
                  <path d="M32 40c7-6 20-8 35-5v7c-12-2-23 0-35 6z" fill="url(#chef-lens)" />
                  <path d="M40 48c2.6-3 6.2-3 8.8 0m3.3 0c2.6-3 6.2-3 8.8 0" fill="none" stroke="#b8ffe0" strokeWidth="2.6" strokeLinecap="round" />
                  <circle cx="50" cy="58" r="2" fill="#eafff3" />
                  <path d="M39 61c4 2.8 17 2.8 22 0" fill="none" stroke="#43d49e" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M27 46h4m38 0h4" stroke="#f0fff7" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="50" cy="73" r="2.8" fill="#b9ffe0" stroke="#14745c" strokeWidth="1" />
                </g>
                <path d="M22 33c3-2 5-3 8-3m39 0c3 0 6 1 9 3" fill="none" stroke="#fff" strokeOpacity=".64" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M79 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ddf8a6" />
              </svg>
            </div>
            <div className="cocinero-heading-copy">
              <span className="cocinero-live-label">
                <span />{providerStatus.data?.institutionalModelAvailable
                  ? t("IA institucional disponible")
                  : t("Asistente local activo")}
              </span>
              <h2>{t("¿En qué puedo ayudarte?")}</h2>
              <p>{isStudent
                ? t("Reservas, pagos, becas y menú publicado.")
                : isCommunityRole
                  ? t("Menú publicado y precios vigentes.")
                  : t("Consultas de menú, reservas propias y resúmenes autorizados.")}</p>
            </div>
            <div className="cocinero-heading-badge" aria-hidden="true">
              <Sparkles size={18} />
              <span>UNCA · BIENESTAR</span>
            </div>
          </div>

          <div className={`cocinero-message-list${messages.length === 0 ? " is-empty" : ""}`} aria-live="polite" aria-relevant="additions">
            {messages.length === 0 && (
              <div className="cocinero-empty-state">
                <span className="cocinero-empty-kicker">{t("CENTRO DE ASISTENCIA")}</span>
                <h3>{t("Tu comedor. Todo conectado.")}</h3>
                <p>{t("Puedo consultar información permitida por tu rol. Escribí una pregunta o elegí una consulta sugerida.")}</p>
                <div className="cocinero-capability-strip" role="list" aria-label={t("Áreas conectadas")}>
                  <span role="listitem"><i />{t("Operación")}</span>
                  <span role="listitem"><i />{t("Reservas")}</span>
                  <span role="listitem"><i />{t("Cocina")}</span>
                  <span role="listitem"><i />{t("Informes")}</span>
                </div>
              </div>
            )}
            {messages.map((message) => (
              <article className={`cocinero-message ${message.sender}`} key={message.id}>
                <span className="cocinero-message-label">{message.sender === "assistant" ? t("CocineroIA") : t("Vos")}</span>
                <p>{message.content}</p>
                {message.tool && (
                  <div className={`cocinero-tool-call ${message.tool.status.toLowerCase()}`} role="status">
                    <strong>{message.tool.status === "SUCCESS" ? t("Herramienta del sistema ejecutada") : t("Herramienta bloqueada por permisos")}</strong>
                    <span>{message.tool.id} · {message.tool.source} · {t("Solo lectura")} · {message.tool.records} {t("registros")}</span>
                    <time dateTime={message.tool.executedAt}>{new Date(message.tool.executedAt).toLocaleString(locale)}</time>
                  </div>
                )}
                {message.proposal && (
                  <div className="cocinero-action-proposal" role="group" aria-label={t("Propuesta pendiente de confirmación")}>
                    <strong>{t("Propuesta pendiente de confirmación")}: {t(cocineroActionLabels[message.proposal.action])}</strong>
                    <pre>{JSON.stringify(message.proposal.payload, null, 2)}</pre>
                    <div>
                      <button type="button" onClick={() => confirmProposal(message)} disabled={executeAction.isPending}>
                        {executeAction.isPending ? t("Procesando…") : t("Confirmar acción")}
                      </button>
                      <button type="button" className="secondary" onClick={() => cancelProposal(message)} disabled={executeAction.isPending}>
                        {t("Cancelar propuesta")}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            {(ask.isPending || reportMutation.isPending || executeAction.isPending) && (
              <p className="cocinero-typing" role="status">
                {reportMutation.isPending
                  ? t("Generando informe…")
                  : executeAction.isPending
                    ? t("Procesando…")
                    : t("Consultando información autorizada…")}
              </p>
            )}
          </div>

          <div className="cocinero-suggestions" aria-label={t("Consultas sugeridas")}>
            {isStudent ? (
              <>
                <button type="button" onClick={() => submitMessage("¿Cómo hago una reserva?", t("¿Cómo hago una reserva?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Cómo reservar")}</button>
                <button type="button" onClick={() => submitMessage("¿Cuál es el alias o CBU para pagar?", t("¿Cuál es el alias o CBU para pagar?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Alias y CBU")}</button>
                <button type="button" onClick={() => submitMessage("¿Tengo beca y cómo solicito una?", t("¿Tengo beca y cómo solicito una?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Condición de beca")}</button>
                <button type="button" onClick={() => submitMessage("¿Qué menú hay esta semana?", t("¿Qué menú hay esta semana?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Menú semanal")}</button>
                <button type="button" onClick={() => submitMessage("¿Hubo cambios en el menú?", t("¿Hubo cambios en el menú?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Cambios del menú")}</button>
              </>
            ) : isCommunityRole ? (
              <>
                <button type="button" onClick={() => submitMessage("¿Qué menú hay esta semana?", t("¿Qué menú hay esta semana?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Menú semanal")}</button>
                <button type="button" onClick={() => submitMessage("¿Cuánto cuesta el almuerzo?", t("¿Cuánto cuesta el almuerzo?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Precio vigente")}</button>
                {role === "INVITADO_ESPECIAL" && (
                  <button type="button" onClick={() => submitMessage("Estoy sin cuenta, ¿cómo me registro?", t("Estoy sin cuenta, ¿cómo me registro?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Cómo registrarme")}</button>
                )}
              </>
            ) : (
              <>
                <button type="button" onClick={() => submitMessage("Dame un resumen general de todos los módulos", t("Estado de todos los módulos"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Estado de todos los módulos")}</button>
                <button type="button" onClick={() => submitMessage("¿Qué menú está publicado?", t("¿Qué menú está publicado?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Ver menú")}</button>
                <button type="button" onClick={() => submitMessage("¿Cuántas reservas pendientes hay?", t("¿Cuántas reservas pendientes hay?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Reservas pendientes")}</button>
                <button type="button" onClick={() => submitMessage("¿Qué puede hacer CocineroIA?", t("¿Qué puede hacer CocineroIA?"))} disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}>{t("Qué puede hacer")}</button>
              </>
            )}
          </div>

          <form className="cocinero-composer" onSubmit={handleSubmit}>
            {providerStatus.data?.institutionalModelAvailable && (
              <label className="cocinero-model-toggle">
                <input
                  type="checkbox"
                  checked={useInstitutionalModel}
                  onChange={(event) => setUseInstitutionalModel(event.target.checked)}
                  disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}
                />
                <span>{t("Usar IA institucional (envía esta consulta al endpoint configurado)")}</span>
              </label>
            )}
            <label className="sr-only" htmlFor="cocinero-message">{t("Escribí tu consulta")}</label>
            <input
              id="cocinero-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("Escribí una consulta…")}
              maxLength={500}
              autoComplete="off"
              disabled={ask.isPending || reportMutation.isPending || executeAction.isPending}
            />
            <button type="submit" aria-label={t("Enviar consulta")} disabled={!draft.trim() || ask.isPending || reportMutation.isPending || executeAction.isPending}>
              <ArrowUp size={19} aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
      {canGenerateReports && (
        <section className="cocinero-tools-card" aria-labelledby="cocinero-reports-title">
          <div className="cocinero-tools-heading">
            <span className="cocinero-tools-eyebrow">{t("CENTRO DE INFORMES")}</span>
            <h2 id="cocinero-reports-title">{t("Informes con datos verificables")}</h2>
            <p>{t("Cada archivo se genera en el servidor desde módulos autorizados, incluye sus fuentes y queda registrado con huella SHA-256.")}</p>
          </div>
          <div className="cocinero-report-actions">
            {role === "ADMINISTRADOR_LOCAL" && (
              <button type="button" onClick={() => generateReport("OPERATIONS")} disabled={reportMutation.isPending}>
                <Download size={17} aria-hidden="true" />
                {reportMutation.isPending ? t("Generando informe…") : t("Necesito tu ayuda, por favor")}
              </button>
            )}
            {role === "SUPERVISOR" && (
              <>
                <button type="button" onClick={() => generateReport("FINANCIAL")} disabled={reportMutation.isPending}>
                  <Download size={17} aria-hidden="true" />
                  {reportMutation.isPending ? t("Generando informe…") : t("Necesito que por favor supervisemos")}
                </button>
                <button type="button" className="secondary" onClick={() => generateReport("OPERATIONS")} disabled={reportMutation.isPending}>
                  <Download size={17} aria-hidden="true" />
                  {t("Generar informe operativo")}
                </button>
              </>
            )}
          </div>
          {reportMutation.error && <p className="cocinero-report-error" role="alert">{t("No pude completar la consulta.")} {reportMutation.error.message}</p>}
          {lastReport && (
            <div className="cocinero-report-result" role="status">
              <div>
                <strong>{lastReport.filename}</strong>
                <span>{t("Generado")}: {new Date(lastReport.generatedAt).toLocaleString(locale)} · {lastReport.rowCount} {t("registros")}</span>
                <span>{t("Fuentes")}: {lastReport.sources.join(", ")}</span>
                <code>SHA-256: {lastReport.sha256}</code>
              </div>
              <button type="button" onClick={() => downloadReportFile(lastReport)}>
                <Download size={16} aria-hidden="true" /> {t("Descargar informe")}
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
