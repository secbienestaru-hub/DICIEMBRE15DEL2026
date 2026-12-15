import { useEffect, useState, type ChangeEvent } from "react";
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileClock,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { moneyCentsToDecimal, parseMoneyToCents } from "../../shared/finance";
import {
  paymentMethodLabels,
  paymentMethodValues,
  type PaymentMethod,
} from "../../shared/payment-methods";
import type { AuthUser } from "../../server/trpc";
import { downloadCsv } from "./csv";
import { downloadXlsx, type ExcelCell } from "./excel";
import { trpc } from "./trpc";
import { comedorUrl } from "./urls";
import { useLocalization } from "./localization";
import { SectionIntro } from "./SectionIntro";

type FinancePageProps = {
  user: Pick<AuthUser, "id" | "role">;
  canCashManage: boolean;
  canReconcile: boolean;
  canExport: boolean;
  canAdjust: boolean;
  canManageBankAccount: boolean;
};

const financialStatuses = [
  "SIN_EVENTO",
  "PENDIENTE",
  "ACREDITADO",
  "DIFERENCIA",
] as const;
const paymentStatuses = [
  "PENDIENTE",
  "APROBADO",
  "RECHAZADO",
  "REEMBOLSADO",
] as const;

function formatMoneyValue(value: unknown, currency: string, locale: string) {
  const numberLocale = locale === "es-419" ? "es-AR" : locale;
  return `${currency} ${Number(value ?? 0).toLocaleString(numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatLocalizedDate(value: unknown, locale: string, includeTime = false) {
  const raw = String(value ?? "");
  const date = new Date(raw.length === 10 ? `${raw}T12:00:00` : raw);
  if (Number.isNaN(date.getTime())) return raw;
  return includeTime ? date.toLocaleString(locale) : date.toLocaleDateString(locale);
}

export function FinancePage({
  user,
  canCashManage,
  canReconcile,
  canExport,
  canAdjust,
  canManageBankAccount,
}: FinancePageProps) {
  const { locale, t } = useLocalization();
  const formatMoney = (value: unknown, currency = "ARS") =>
    formatMoneyValue(value, currency, locale);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    dateFrom: "",
    dateTo: "",
    service: "",
    person: "",
    paymentId: "",
    reservationId: "",
    method: "",
    paymentStatus: "",
    financialStatus: "",
    reviewerId: "",
    cashShiftId: "",
    amountFrom: "",
    amountTo: "",
  });
  const [cashUserId, setCashUserId] = useState("");
  const [cashReservationIds, setCashReservationIds] = useState<string[]>([]);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [cashNote, setCashNote] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0.00");
  const [openingNote, setOpeningNote] = useState("");
  const [countedCash, setCountedCash] = useState("");
  const [closeNote, setCloseNote] = useState("");
  const [selectedPaymentId, setSelectedPaymentId] = useState("");
  const [adjustmentPaymentId, setAdjustmentPaymentId] = useState("");
  const [adjustmentType, setAdjustmentType] = useState<
    "DEVOLUCION" | "AJUSTE" | "ANULACION"
  >("DEVOLUCION");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [executionReference, setExecutionReference] = useState("");
  const [receipt, setReceipt] = useState<{
    receiptNumber: number;
    amount: string;
    currency: string;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [exportMode, setExportMode] = useState<"CSV" | "XLSX" | "PRINT">("CSV");
  const utils = trpc.useUtils();
  const bankAccount = trpc.payments.bankAccount.useQuery();
  const paymentQr = trpc.payments.bankQr.useQuery(undefined, { enabled: canManageBankAccount });
  const [paymentQrPending, setPaymentQrPending] = useState(false);
  const [paymentQrError, setPaymentQrError] = useState("");
  const [bankAccountForm, setBankAccountForm] = useState({
    bankName: "",
    accountHolder: "",
    taxId: "",
    accountType: "",
    accountNumber: "",
    cbu: "",
    alias: "",
  });
  useEffect(() => {
    if (bankAccount.data) setBankAccountForm({ ...bankAccount.data });
  }, [bankAccount.data]);
  const updateBankAccount = trpc.payments.updateBankAccount.useMutation({
    onSuccess: async () => {
      setNotice(t("Los datos de la cuenta institucional se guardaron y auditaron."));
      await utils.payments.bankAccount.invalidate();
    },
  });
  async function uploadPaymentQr(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setPaymentQrError("");
    setNotice("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size === 0 || file.size > 1024 * 1024) {
      setPaymentQrError(t("Seleccioná el archivo oficial del QR en formato PNG, JPEG o WebP de hasta 1 MB."));
      input.value = "";
      return;
    }
    setPaymentQrPending(true);
    try {
      const response = await fetch(comedorUrl("api/payments/bank-qr"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": file.type },
        body: file
      });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error ?? t("No se pudo guardar el QR oficial."));
      }
      setNotice(t("El QR oficial de transferencia se guardó y auditó."));
      await utils.payments.bankQr.invalidate();
    } catch (error) {
      setPaymentQrError(error instanceof Error ? error.message : t("No se pudo guardar el QR oficial."));
    } finally {
      setPaymentQrPending(false);
      input.value = "";
    }
  }
  async function removePaymentQr() {
    setPaymentQrPending(true);
    setPaymentQrError("");
    setNotice("");
    try {
      const response = await fetch(comedorUrl("api/payments/bank-qr"), { method: "DELETE", credentials: "include" });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw new Error(result.error ?? t("No se pudo quitar el QR oficial."));
      }
      setNotice(t("El QR oficial de transferencia se quitó."));
      await utils.payments.bankQr.invalidate();
    } catch (error) {
      setPaymentQrError(error instanceof Error ? error.message : t("No se pudo quitar el QR oficial."));
    } finally {
      setPaymentQrPending(false);
    }
  }
  const filterInput = {
    page,
    pageSize: 50,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    service: filters.service ? filters.service as "ALMUERZO" | "CENA" : undefined,
    person: filters.person || undefined,
    paymentId: filters.paymentId || undefined,
    reservationId: filters.reservationId || undefined,
    method: filters.method
      ? (filters.method as PaymentMethod | "EFECTIVO")
      : undefined,
    paymentStatus: filters.paymentStatus
      ? (filters.paymentStatus as (typeof paymentStatuses)[number])
      : undefined,
    financialStatus: filters.financialStatus
      ? (filters.financialStatus as (typeof financialStatuses)[number])
      : undefined,
    reviewerId: filters.reviewerId || undefined,
    cashShiftId: filters.cashShiftId || undefined,
    amountFrom: filters.amountFrom || undefined,
    amountTo: filters.amountTo || undefined,
  };
  const transactions = trpc.finance.transactions.useQuery(filterInput);
  const summary = trpc.finance.summary.useQuery({
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
  });
  const detail = trpc.finance.detail.useQuery(
    { id: selectedPaymentId || "00000000-0000-4000-8000-000000000000" },
    { enabled: Boolean(selectedPaymentId) },
  );
  const adjustmentDetail = trpc.finance.detail.useQuery(
    { id: adjustmentPaymentId || "00000000-0000-4000-8000-000000000000" },
    { enabled: Boolean(adjustmentPaymentId) },
  );
  const shifts = trpc.finance.cashShifts.useQuery(undefined, {
    enabled: canCashManage,
    refetchInterval: 15_000,
  });
  const cashReceivables = trpc.finance.cashReceivables.useQuery(undefined, {
    enabled: canCashManage,
  });
  const exportFinancial = trpc.finance.export.useMutation({
    onSuccess: (report) => {
      setExportedReport(report);
      const rows: ExcelCell[][] = [
        [t("Informe de conciliación financiera"), t("Generado"), report.generatedAt],
        [t("Período de pagos"), `${report.filters.dateFrom ?? t("Sin límite")} — ${report.filters.dateTo ?? t("Sin límite")}`],
        [t("Servicio"), report.filters.service ? t(report.filters.service) : t("Todos")],
        [t("Pagos incluidos"), report.totals.payments],
        [t("Importe esperado"), report.totals.expectedAmount],
        [t("Importe declarado"), report.totals.declaredAmount],
        [t("Importe acreditado"), report.totals.accreditedAmount],
        [t("Pendientes"), report.totals.pending],
        [t("Rechazados"), report.totals.rejected],
        [t("Reembolsados"), report.totals.refunded],
        [t("Diferencias"), report.totals.differences],
        [t("Pagos agrupados sin imputación verificable para este servicio"), report.totals.unallocatedForService],
        [],
        [t("Pago"), t("Persona"), t("DNI"), t("Servicios"), t("Reservas"), t("Medio"), t("Referencia"), t("Esperado"), t("Declarado"), t("Acreditado"), t("Estado de pago"), t("Estado financiero")]
      ];
      rows.push(...report.rows.map((row) => [
        String(row.id), String(row.person), String(row.dni ?? ""), String(row.services ?? ""),
        String(row.reservationIds ?? ""), t(String(row.method)), String(row.reference),
        String(row.expectedAmount ?? ""), String(row.declaredAmount ?? ""), String(row.accreditedAmount ?? ""),
        t(String(row.paymentStatus)), t(String(row.financialStatus ?? "SIN_EVENTO"))
      ]));
      const filename = `conciliacion-financiera-${report.filters.dateFrom ?? "inicio"}-${report.filters.dateTo ?? "actual"}${report.filters.service ? `-${report.filters.service.toLowerCase()}` : ""}`;
      if (exportMode === "CSV") downloadCsv(`${filename}.csv`, rows);
      if (exportMode === "XLSX") void downloadXlsx(`${filename}.xlsx`, t("Conciliación"), rows);
      if (exportMode === "PRINT") window.setTimeout(() => window.print(), 100);
    }
  });
  type FinancialExport = NonNullable<typeof exportFinancial.data>;
  const [exportedReport, setExportedReport] = useState<FinancialExport | null>(null);
  const requestAdjustment = trpc.finance.requestAdjustment.useMutation({
    onSuccess: async () => {
      setAdjustmentAmount("");
      setAdjustmentReason("");
      setNotice(t("La solicitud quedó pendiente de autorización del Supervisor."));
      await utils.finance.detail.invalidate();
      await utils.finance.transactions.invalidate();
    },
  });
  const reviewAdjustment = trpc.finance.reviewAdjustment.useMutation({
    onSuccess: async () => {
      setNotice(t("La decisión del Supervisor quedó registrada y auditada."));
      await utils.finance.detail.invalidate();
      await utils.finance.transactions.invalidate();
      await utils.finance.summary.invalidate();
    },
  });
  const executeAdjustment = trpc.finance.recordAdjustmentExecution.useMutation({
    onSuccess: async () => {
      setExecutionReference("");
      setNotice(t(
        "La ejecución fue registrada con su referencia; solo ahora aparece como realizada.",
      ));
      await utils.finance.detail.invalidate();
      await utils.finance.transactions.invalidate();
      await utils.finance.summary.invalidate();
    },
  });
  const openCashShift = trpc.finance.openCashShift.useMutation({
    onSuccess: async () => {
      setNotice(t("Caja abierta."));
      await utils.finance.cashShifts.invalidate();
    },
  });
  const registerCash = trpc.finance.registerCash.useMutation({
    onSuccess: async (result) => {
      setReceipt({
        receiptNumber: result.receiptNumber,
        amount: result.amount,
        currency: result.currency,
      });
      setCashReservationIds([]);
      setReceivedAmount("");
      setCashNote("");
      await utils.finance.transactions.invalidate();
      await utils.finance.summary.invalidate();
      await utils.finance.cashShifts.invalidate();
      await utils.finance.cashReceivables.invalidate();
    },
  });
  const closeCashShift = trpc.finance.closeCashShift.useMutation({
    onSuccess: async (result) => {
      setNotice(
        t("Caja cerrada. Teórico {expected} · contado {counted} · diferencia {difference}.")
          .replace("{expected}", formatMoney(result.expectedCash))
          .replace("{counted}", formatMoney(result.countedCash))
          .replace("{difference}", formatMoney(result.difference)),
      );
      setCountedCash("");
      setCloseNote("");
      await utils.finance.cashShifts.invalidate();
      await utils.finance.summary.invalidate();
    },
  });
  const reviewDifference = trpc.finance.reviewCashDifference.useMutation({
    onSuccess: async () => {
      setNotice(t("La diferencia quedó revisada y auditada."));
      await utils.finance.cashShifts.invalidate();
    },
  });
  const voidReceipt = trpc.finance.voidCashReceipt.useMutation({
    onSuccess: async () => {
      setNotice(t("El recibo se anuló con motivo y registro compensatorio."));
      await utils.finance.transactions.invalidate();
      await utils.finance.summary.invalidate();
      await utils.finance.cashShifts.invalidate();
      await utils.finance.cashReceivables.invalidate();
    },
  });

  const records = transactions.data?.rows ?? [];
  const openShift = (shifts.data ?? []).find(
    (shift) => shift.status === "ABIERTA" && String(shift.openedBy) === user.id,
  );
  const selectedUserReservations = (cashReceivables.data ?? []).filter(
    (reservation) => String(reservation.userId) === cashUserId,
  );
  const selectedReservations = selectedUserReservations.filter((reservation) =>
    cashReservationIds.includes(String(reservation.reservationId)),
  );
  const expectedCashCents = selectedReservations.reduce((sum, reservation) => {
    const cents = parseMoneyToCents(String(reservation.amount));
    return cents === null ? sum : sum + cents;
  }, 0);
  const expectedCash = moneyCentsToDecimal(expectedCashCents);
  const adjustmentData = adjustmentDetail.data!;

  function toggleCashReservation(id: string) {
    setCashReservationIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  return (
    <>
      <SectionIntro
        eyebrow={t("CONTROL FINANCIERO")}
        title={t("Conciliación financiera")}
        description={t("Separá importes esperados, declarados, documentados y efectivamente acreditados.")}
        icon={<Wallet size={21} />}
      />
      <section
        className="metric-grid finance-summary-grid"
        aria-label={t("Resumen financiero")}
      >
        <article className="metric-card finance-metric finance-metric-expected">
          <span className="finance-metric-icon"><Wallet size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Saldo esperado")}</span>
          <strong>{formatMoney(summary.data?.expectedOutstanding)}</strong>
          <small>{t("Reservas pendientes o rechazadas")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-declared">
          <span className="finance-metric-icon"><CircleDollarSign size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Declarado pendiente")}</span>
          <strong>{formatMoney(summary.data?.declaredPending)}</strong>
          <small>{t("Sin acreditación confirmada")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-documented">
          <span className="finance-metric-icon"><FileSpreadsheet size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Documentado pendiente")}</span>
          <strong>{formatMoney(summary.data?.documentedPending)}</strong>
          <small>{t("Comprobante revisado, dinero pendiente")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-accredited">
          <span className="finance-metric-icon"><CheckCircle2 size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Acreditado")}</span>
          <strong>{formatMoney(summary.data?.accreditedTotal)}</strong>
          <small>{t("Verificación explícita registrada")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-refunded">
          <span className="finance-metric-icon"><RotateCcw size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Devoluciones ejecutadas")}</span>
          <strong>{formatMoney(summary.data?.executedRefunds)}</strong>
          <small>{t("Solo con ejecución documentada")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-cash">
          <span className="finance-metric-icon"><Banknote size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Efectivo confirmado")}</span>
          <strong>{formatMoney(summary.data?.confirmedCash)}</strong>
          <small>{t("Recibos confirmados en caja")}</small></div>
        </article>
        <article className="metric-card finance-metric finance-metric-history">
          <span className="finance-metric-icon"><FileClock size={19} aria-hidden="true" /></span>
          <div className="finance-metric-copy"><span>{t("Histórico por revisar")}</span>
          <strong>{String(summary.data?.legacyApprovedForReview ?? 0)}</strong>
          <small>{t("Pagos aprobados antes del registro financiero")}</small></div>
        </article>
      </section>

      {canManageBankAccount && (
        <section className="surface-card form-panel">
          <div className="surface-heading">
            <div>
              <span className="eyebrow">{t("CONFIGURACIÓN DE COBROS")}</span>
              <h3>{t("Cuenta institucional Banco Nación")}</h3>
            </div>
          </div>
          {bankAccount.error && <div className="inline-error">{bankAccount.error.message}</div>}
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              void updateBankAccount.mutateAsync(bankAccountForm);
            }}
          >
            <label className="field">{t("Entidad bancaria")}<input required maxLength={100} value={bankAccountForm.bankName} onChange={(event) => setBankAccountForm({ ...bankAccountForm, bankName: event.target.value })} /></label>
            <label className="field">{t("Titular")}<input required maxLength={100} value={bankAccountForm.accountHolder} onChange={(event) => setBankAccountForm({ ...bankAccountForm, accountHolder: event.target.value })} /></label>
            <label className="field">{t("CUIT")}<input required inputMode="numeric" pattern="[0-9]{2}-[0-9]{8}-[0-9]" value={bankAccountForm.taxId} onChange={(event) => setBankAccountForm({ ...bankAccountForm, taxId: event.target.value })} /></label>
            <label className="field">{t("Tipo de cuenta")}<input required maxLength={100} value={bankAccountForm.accountType} onChange={(event) => setBankAccountForm({ ...bankAccountForm, accountType: event.target.value })} /></label>
            <label className="field">{t("Número de cuenta")}<input required inputMode="numeric" pattern="[0-9]{6,20}" value={bankAccountForm.accountNumber} onChange={(event) => setBankAccountForm({ ...bankAccountForm, accountNumber: event.target.value })} /></label>
            <label className="field">{t("CBU")}<input required inputMode="numeric" pattern="[0-9]{22}" maxLength={22} value={bankAccountForm.cbu} onChange={(event) => setBankAccountForm({ ...bankAccountForm, cbu: event.target.value })} /></label>
            <label className="field">{t("Alias")}<input required maxLength={20} pattern="[A-Za-z0-9.]{6,20}" value={bankAccountForm.alias} onChange={(event) => setBankAccountForm({ ...bankAccountForm, alias: event.target.value })} /></label>
            <button className="button button-primary" disabled={updateBankAccount.isPending}>
              {updateBankAccount.isPending ? t("Guardando…") : t("Guardar cuenta bancaria")}
            </button>
          </form>
          {updateBankAccount.error && <div className="inline-error">{updateBankAccount.error.message}</div>}
          <div className="payment-qr-admin">
            <h4>{t("QR oficial de pago")}</h4>
            <p className="section-copy">{t("Cargá la imagen oficial provista por la entidad bancaria. No se genera un QR de pago a partir del alias o CBU.")}</p>
            <label className="field">{t("Imagen QR (PNG, JPEG o WebP; máximo 1 MB)")}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={paymentQrPending} onChange={(event) => void uploadPaymentQr(event)} /></label>
            {paymentQr.isLoading ? <p className="section-copy">{t("Consultando QR configurado…")}</p> : paymentQr.error ? <div className="inline-error" role="alert">{paymentQr.error.message}</div> : paymentQr.data ? <div className="payment-qr-admin-preview"><img src={comedorUrl(`api/payments/bank-qr?v=${encodeURIComponent(paymentQr.data)}`)} alt={t("QR oficial de transferencia cargado")} /><button type="button" className="button button-secondary" disabled={paymentQrPending} onClick={() => void removePaymentQr()}>{paymentQrPending ? t("Quitando…") : t("Quitar QR")}</button></div> : <p className="notice-message" role="status">{t("Todavía no hay un QR oficial cargado. La sección de pagos lo mostrará después de configurarlo.")}</p>}
            {paymentQrError && <div className="inline-error" role="alert">{paymentQrError}</div>}
          </div>
          {notice && <div className="notice-message" role="status">{notice}</div>}
          <p className="section-copy">{t("Solo se almacenan y muestran los datos de cobro y el QR oficial. La acreditación sigue requiriendo la verificación financiera existente.")}</p>
        </section>
      )}

      <section className="surface-card catalog-tools finance-filters">
        <div className="surface-heading">
          <div>
            <span className="eyebrow">{t("BÚSQUEDA Y FILTROS")}</span>
            <h3>{t("Operaciones financieras")}</h3>
          </div>
          {canExport && (
            <div className="report-actions no-print">
              {(["CSV", "XLSX", "PRINT"] as const).map((mode) => (
                <button
                  key={mode}
                  className="button button-secondary"
                  type="button"
                  disabled={exportFinancial.isPending}
                  onClick={() => {
                    setExportMode(mode);
                    void exportFinancial.mutateAsync({
                      dateFrom: filters.dateFrom || undefined,
                      dateTo: filters.dateTo || undefined,
                      service: filters.service ? filters.service as "ALMUERZO" | "CENA" : undefined
                    });
                  }}
                >
                  {exportFinancial.isPending && exportMode === mode ? t("Preparando…") :
                    mode === "CSV" ? <><Download size={15} /> {t("Exportar CSV")}</> :
                      mode === "XLSX" ? <><FileSpreadsheet size={15} /> {t("Exportar Excel")}</> :
                        <><Printer size={15} /> {t("Imprimir / PDF")}</>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="form-grid">
          <label className="field">
            {t("Desde")}
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, dateFrom: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Hasta")}
            <input
              type="date"
              value={filters.dateTo}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, dateTo: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Servicio")}
            <select
              value={filters.service}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, service: event.target.value });
              }}
            >
              <option value="">{t("Todos")}</option>
              <option value="ALMUERZO">{t("Almuerzo")}</option>
              <option value="CENA">{t("Cena")}</option>
            </select>
          </label>
          <label className="field">
            {t("Persona")}
            <input
              value={filters.person}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, person: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Pago")}
            <input
              value={filters.paymentId}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, paymentId: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Reserva UUID")}
            <input
              value={filters.reservationId}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, reservationId: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Medio")}
            <select
              value={filters.method}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, method: event.target.value });
              }}
            >
              <option value="">{t("Todos")}</option>
              {paymentMethodValues.map((method) => (
                <option key={method} value={method}>
                  {t(paymentMethodLabels[method])}
                </option>
              ))}
              <option value="EFECTIVO">{t("Efectivo")}</option>
            </select>
          </label>
          <label className="field">
            {t("Estado de pago")}
            <select
              value={filters.paymentStatus}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, paymentStatus: event.target.value });
              }}
            >
              <option value="">{t("Todos")}</option>
              {paymentStatuses.map((status) => (
                <option key={status}>{t(status)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("Acreditación")}
            <select
              value={filters.financialStatus}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, financialStatus: event.target.value });
              }}
            >
              <option value="">{t("Todos")}</option>
              {financialStatuses.map((status) => (
                <option key={status}>{t(status)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("Responsable UUID")}
            <input
              value={filters.reviewerId}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, reviewerId: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Caja UUID")}
            <input
              value={filters.cashShiftId}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, cashShiftId: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Importe desde")}
            <input
              inputMode="decimal"
              value={filters.amountFrom}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, amountFrom: event.target.value });
              }}
            />
          </label>
          <label className="field">
            {t("Importe hasta")}
            <input
              inputMode="decimal"
              value={filters.amountTo}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, amountTo: event.target.value });
              }}
            />
          </label>
        </div>
        {exportFinancial.error && (
          <div className="inline-error">{exportFinancial.error.message}</div>
        )}
      </section>

      {exportedReport && (
        <section className="surface-card form-panel report-print finance-report-print">
          <div className="surface-heading">
            <div>
              <span className="eyebrow">{t("INFORME FINANCIERO")}</span>
              <h2>{t("Conciliación financiera")}</h2>
              <p>
                {t("Generado")} {new Date(exportedReport.generatedAt).toLocaleString(locale)} ·
                {t("Período")} {exportedReport.filters.dateFrom ?? t("sin límite")} — {exportedReport.filters.dateTo ?? t("sin límite")} ·
                {t("Servicio")} {exportedReport.filters.service ? t(exportedReport.filters.service) : t("todos")}
              </p>
            </div>
            <button className="button button-secondary no-print" onClick={() => window.print()}><Printer size={15} /> {t("Imprimir / Guardar PDF")}</button>
          </div>
          <div className="finance-report-totals">
            <p>{t("Pagos")}: <strong>{exportedReport.totals.payments}</strong></p>
            <p>{t("Esperado")}: <strong>{formatMoney(exportedReport.totals.expectedAmount)}</strong></p>
            <p>{t("Declarado")}: <strong>{formatMoney(exportedReport.totals.declaredAmount)}</strong></p>
            <p>{t("Acreditado")}: <strong>{formatMoney(exportedReport.totals.accreditedAmount)}</strong></p>
            <p>{t("Pendientes")}: <strong>{exportedReport.totals.pending}</strong></p>
            <p>{t("Rechazados")}: <strong>{exportedReport.totals.rejected}</strong></p>
            <p>{t("Reembolsados")}: <strong>{exportedReport.totals.refunded}</strong></p>
            <p>{t("Diferencias")}: <strong>{exportedReport.totals.differences}</strong></p>
            {exportedReport.totals.unallocatedForService > 0 && <p>{t("Pagos agrupados sin imputación verificable para este servicio")}: <strong>{exportedReport.totals.unallocatedForService}</strong></p>}
          </div>
          {!exportedReport.rows.length ? <p>{t("No hay operaciones para estos filtros.")}</p> : <div className="table-wrap"><table>
            <thead><tr><th>{t("Pago")}</th><th>{t("Persona")}</th><th>{t("DNI")}</th><th>{t("Servicios")}</th><th>{t("Reservas")}</th><th>{t("Medio")}</th><th>{t("Referencia")}</th><th>{t("Esperado")}</th><th>{t("Declarado")}</th><th>{t("Acreditado")}</th><th>{t("Estado pago")}</th><th>{t("Estado financiero")}</th></tr></thead>
            <tbody>{exportedReport.rows.map((row) => <tr key={String(row.id)}>
              <td>{String(row.id)}</td><td>{String(row.person)}</td><td>{String(row.dni ?? "—")}</td>
              <td>{String(row.services ?? "—")}</td><td>{String(row.reservationIds ?? "—")}</td>
              <td>{t(String(row.method))}</td><td>{String(row.reference)}</td>
              <td>{row.expectedAmount == null ? "—" : formatMoney(row.expectedAmount, String(row.currency))}</td>
              <td>{row.declaredAmount == null ? t("Sin imputación verificable") : formatMoney(row.declaredAmount, String(row.currency))}</td>
              <td>{row.accreditedAmount == null ? "—" : formatMoney(row.accreditedAmount, String(row.currency))}</td>
              <td>{t(String(row.paymentStatus))}</td><td>{t(String(row.financialStatus ?? "SIN_EVENTO"))}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>
      )}

      <section className="surface-card table-card">
        <div className="surface-heading">
          <div>
            <span className="eyebrow">{t("DETALLE DE OPERACIONES")}</span>
            <h3>{t("Pagos e imputaciones")}</h3>
          </div>
          <span className="row-count">
            {transactions.data?.total ?? 0} {t("operaciones")}
          </span>
        </div>
        {transactions.isLoading ? (
          <div className="loading-rows">
            <span className="spinner" />
          </div>
        ) : transactions.error ? (
          <div className="inline-error">{transactions.error.message}</div>
        ) : !records.length ? (
          <div className="empty-state">
            <span>
              <Search size={22} />
            </span>
            <h3>{t("Sin operaciones")}</h3>
            <p>{t("No hay pagos para estos filtros.")}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("PERSONA / PAGO")}</th>
                  <th>{t("MEDIO / REFERENCIA")}</th>
                  <th>{t("ESPERADO")}</th>
                  <th>{t("DECLARADO")}</th>
                  <th>{t("DOCUMENTADO")}</th>
                  <th>{t("ACREDITADO")}</th>
                  <th>{t("ESTADO")}</th>
                  {canAdjust && <th>{t("AJUSTES")}</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((row) => (
                  <tr key={String(row.id)}>
                    <td>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setSelectedPaymentId(String(row.id))}
                      >
                        <strong>
                          {String(row.firstName)} {String(row.lastName)}
                        </strong>
                      </button>
                      <small>{String(row.id)}</small>
                      <small>
                        {String(row.reservationIds ?? t("Sin reserva vinculada"))}
                      </small>
                    </td>
                    <td>
                      {t(String(row.method))}
                      <small>{String(row.reference)}</small>
                    </td>
                    <td>
                      {formatMoney(row.expectedAmount, String(row.currency))}
                    </td>
                    <td>
                      {formatMoney(row.declaredAmount, String(row.currency))}
                    </td>
                    <td>
                      {row.documentedAmount == null
                        ? "—"
                        : formatMoney(
                            row.documentedAmount,
                            String(row.currency),
                          )}
                    </td>
                    <td>
                      {row.accreditedAmount == null
                        ? "—"
                        : formatMoney(
                            row.accreditedAmount,
                            String(row.currency),
                          )}
                    </td>
                    <td>
                      <span className="finance-event-label">
                        {t(String(
                          row.latestFinanceEvent ??
                            (row.paymentStatus === "APROBADO"
                              ? "HISTÓRICO_POR_REVISAR"
                              : "PENDIENTE"),
                        ))}
                      </span>
                    </td>
                    {canAdjust && (
                      <td>
                        <button
                          className="table-action"
                          onClick={() => {
                            setAdjustmentPaymentId(String(row.id));
                            setAdjustmentType("DEVOLUCION");
                            setAdjustmentAmount("");
                            setAdjustmentReason("");
                          }}
                        >
                          {t("Ajuste / devolución")}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="catalog-pagination">
          <span>
            {t("Página")} {page} · {transactions.data?.total ?? 0} {t("resultados")}
          </span>
          <div>
            <button
              className="icon-button"
              aria-label={t("Página anterior")}
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={t("Página siguiente")}
              disabled={page * 50 >= (transactions.data?.total ?? 0)}
              onClick={() => setPage((current) => current + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      {canCashManage && (
        <section className="surface-card table-card finance-cash-section">
          <div className="surface-heading">
            <div>
              <span className="eyebrow">{t("EFECTIVO")}</span>
              <h3>{t("Caja y jornada")}</h3>
            </div>
            <Wallet size={20} aria-hidden="true" />
          </div>
          {(shifts.data ?? [])
            .filter(
              (shift) => shift.status === "ABIERTA" || shift.difference != null,
            )
            .map((shift) => (
              <article className="finance-shift-row" key={String(shift.id)}>
                <div>
                  <strong>
                    {t(String(shift.status))} · {String(shift.openerFirstName)}{" "}
                    {String(shift.openerLastName)}
                  </strong>
                  <small>
                    {String(shift.id)} · {t("Apertura")} {formatLocalizedDate(shift.openedAt, locale, true)}
                  </small>
                  <small>
                    {t("Inicial")} {formatMoney(shift.openingBalance)} · {t("ingresos confirmados")} {formatMoney(shift.totalCash)}
                  </small>
                  {shift.status === "CERRADA" && (
                    <small>
                      {t("Teórico")} {formatMoney(shift.expectedCash)} · {t("contado")}{" "}
                      {formatMoney(shift.countedCash)} · {t("diferencia")}{" "}
                      {formatMoney(shift.difference)}
                    </small>
                  )}
                </div>
                {shift.status === "ABIERTA" &&
                  (String(shift.openedBy) === user.id || canReconcile) && (
                    <form
                      className="finance-inline-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void closeCashShift.mutateAsync({
                          id: String(shift.id),
                          countedCash,
                          note: closeNote || undefined,
                        });
                      }}
                    >
                      <label className="field">
                        {t("Efectivo contado")}
                        <input
                          required
                          inputMode="decimal"
                          value={countedCash}
                          onChange={(event) =>
                            setCountedCash(event.target.value)
                          }
                        />
                      </label>
                      <label className="field">
                        {t("Observación")}
                        <textarea
                          maxLength={1000}
                          value={closeNote}
                          onChange={(event) => setCloseNote(event.target.value)}
                        />
                      </label>
                      <button
                        className="button button-primary"
                        disabled={closeCashShift.isPending}
                      >
                        {t("Cerrar caja")}
                      </button>
                    </form>
                  )}
                {shift.status === "CERRADA" &&
                  Number(shift.difference) !== 0 &&
                  !shift.reviewedAt &&
                  canReconcile && (
                    <button
                      className="table-action"
                      onClick={() => {
                        const note = window.prompt(
                          t("Motivo de revisión de la diferencia (mínimo 5 caracteres):"),
                        );
                        if (note)
                          void reviewDifference.mutate({
                            id: String(shift.id),
                            note,
                          });
                      }}
                    >
                      {t("Revisar diferencia")}
                    </button>
                  )}
                {shift.reviewedAt && (
                  <span className="finance-reviewed">
                    <CheckCircle2 size={15} /> {t("Revisada por Supervisor")}
                  </span>
                )}
              </article>
            ))}
          {!openShift && (
            <form
              className="admin-form admin-form-inline"
              onSubmit={(event) => {
                event.preventDefault();
                void openCashShift.mutate({
                  openingBalance,
                  note: openingNote || undefined,
                });
              }}
            >
              <label className="field">
                {t("Saldo inicial contado")}
                <input
                  required
                  inputMode="decimal"
                  value={openingBalance}
                  onChange={(event) => setOpeningBalance(event.target.value)}
                />
              </label>
              <label className="field">
                {t("Observación de apertura")}
                <textarea
                  maxLength={1000}
                  value={openingNote}
                  onChange={(event) => setOpeningNote(event.target.value)}
                />
              </label>
              <button
                className="button button-primary"
                disabled={openCashShift.isPending}
              >
                {t("Abrir caja")}
              </button>
            </form>
          )}
          {openShift && (
            <form
              className="admin-form finance-cash-receipt-form"
              onSubmit={(event) => {
                event.preventDefault();
                void registerCash.mutateAsync({
                  userId: cashUserId,
                  reservationIds: cashReservationIds,
                  receivedAmount,
                  note: cashNote || undefined,
                });
              }}
            >
              <h4>
                <Banknote size={17} /> {t("Registrar efectivo")}
              </h4>
              <label className="field">
                {t("Persona")}
                <select
                  required
                  value={cashUserId}
                  onChange={(event) => {
                    setCashUserId(event.target.value);
                    setCashReservationIds([]);
                    setReceivedAmount("");
                  }}
                >
                  <option value="">{t("Seleccionar persona")}</option>
                  {Array.from(
                    new Map(
                      (cashReceivables.data ?? []).map((row) => [
                        String(row.userId),
                        `${String(row.firstName)} ${String(row.lastName)} · ${String(row.dni ?? t("sin DNI"))}`,
                      ]),
                    ).entries(),
                  ).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="finance-reservation-options">
                {selectedUserReservations.map((row) => (
                  <label key={String(row.reservationId)}>
                    <input
                      type="checkbox"
                      checked={cashReservationIds.includes(
                        String(row.reservationId),
                      )}
                      onChange={() =>
                        toggleCashReservation(String(row.reservationId))
                      }
                    />
                    <span>
                      {formatLocalizedDate(row.serviceDate, locale)} · {t(String(row.service))} ·{" "}
                      {formatMoney(row.amount, String(row.currency))}
                    </span>
                  </label>
                ))}
              </div>
              <div className="finance-cash-expected">
                <span>{t("Importe esperado seleccionado")}</span>
                <strong>{formatMoney(expectedCash)}</strong>
              </div>
              <label className="field">
                {t("Efectivo recibido")}
                <input
                  required
                  inputMode="decimal"
                  value={receivedAmount}
                  onChange={(event) => setReceivedAmount(event.target.value)}
                />
              </label>
              <label className="field">
                {t("Observación")}
                <textarea
                  maxLength={1000}
                  value={cashNote}
                  onChange={(event) => setCashNote(event.target.value)}
                />
              </label>
              <button
                className="button button-primary"
                disabled={
                  registerCash.isPending ||
                  !cashUserId ||
                  !cashReservationIds.length
                }
              >
                {registerCash.isPending
                  ? t("Registrando…")
                  : t("Confirmar recepción y emitir recibo")}
              </button>
            </form>
          )}
          {openCashShift.error && (
            <div className="form-error">{openCashShift.error.message}</div>
          )}
          {registerCash.error && (
            <div className="form-error">{registerCash.error.message}</div>
          )}
          {closeCashShift.error && (
            <div className="form-error">{closeCashShift.error.message}</div>
          )}
          {reviewDifference.error && (
            <div className="form-error">{reviewDifference.error.message}</div>
          )}
          {voidReceipt.error && (
            <div className="form-error">{voidReceipt.error.message}</div>
          )}
        </section>
      )}

      {notice && (
        <div className="notice-message" role="status">
          {notice}
        </div>
      )}
      {receipt && (
        <div className="modal-backdrop">
          <section
            className="modal-card cash-receipt-print"
            role="dialog"
            aria-modal="true"
            aria-label={t("Recibo de efectivo")}
          >
            <div className="modal-head">
              <h2>{t("Recibo de efectivo")}</h2>
              <button
                className="icon-button"
                onClick={() => setReceipt(null)}
                aria-label={t("Cerrar")}
              >
                <X size={18} />
              </button>
            </div>
            <div className="cash-receipt-paper">
              <strong>COMEDOR UNIVERSITARIO UNCA</strong>
              <h3>
                {t("RECIBO N.º")} {String(receipt.receiptNumber).padStart(8, "0")}
              </h3>
              <p>{t("Recepción de efectivo confirmada")}</p>
              <strong>{formatMoney(receipt.amount, receipt.currency)}</strong>
              <small>
                {t("La caja y el responsable quedan identificados en el sistema.")}
              </small>
              <a href={comedorUrl(`api/cash/receipts/${receipt.receiptNumber}`)} target="_blank" rel="noreferrer">{t("Verificar recibo")}</a>
            </div>
            <button
              className="button button-primary button-full"
              onClick={() => window.print()}
            >
              {t("Imprimir recibo")}
            </button>
          </section>
        </div>
      )}

      {selectedPaymentId && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedPaymentId("");
          }}
        >
          <section
            className="modal-card finance-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("Detalle financiero")}
          >
            <div className="modal-head">
              <h2>{t("Historial financiero")}</h2>
              <button
                className="icon-button"
                onClick={() => setSelectedPaymentId("")}
                aria-label={t("Cerrar")}
              >
                <X size={18} />
              </button>
            </div>
            {detail.isLoading ? (
              <div className="loading-rows">
                <span className="spinner" />
              </div>
            ) : detail.error ? (
              <div className="inline-error">{detail.error.message}</div>
            ) : (
              detail.data && (
                <div className="finance-detail-content">
                  <div className="finance-detail-identity">
                    <strong>
                      {String(detail.data.payment.firstName)}{" "}
                      {String(detail.data.payment.lastName)}
                    </strong>
                    <span>
                      {String(detail.data.payment.email)} ·{" "}
                      {String(detail.data.payment.dni ?? t("sin DNI"))}
                    </span>
                    <code>{String(detail.data.payment.id)}</code>
                  </div>
                  <h3>{t("Importe por reserva")}</h3>
                  <div className="finance-detail-list">
                    {detail.data.reservations.map((row) => (
                      <div key={String(row.id)}>
                        <span>
                          {formatLocalizedDate(row.serviceDate, locale)} · {t(String(row.service))} ·{" "}
                          {String(row.id)}
                        </span>
                        <strong>
                          {formatMoney(
                            row.expectedAmount,
                            String(row.currency),
                          )}
                        </strong>
                      </div>
                    ))}
                  </div>
                  {detail.data.cashReceipts.length > 0 && (
                    <>
                      <h3>{t("Recibos de efectivo")}</h3>
                      <div className="finance-detail-list">
                        {detail.data.cashReceipts.map((item) => (
                          <div key={String(item.id)}>
                            <span>
                              {t("Recibo")}{" "}
                              {String(item.receiptNumber).padStart(8, "0")} ·{" "}
                              {t(String(item.status))} · {t("caja")}{" "}
                              {String(item.cashShiftId)}
                              {item.voidReason
                                ? ` · ${String(item.voidReason)}`
                                : ""}
                            </span>
                            <strong>
                              {formatMoney(item.amount, String(item.currency))}
                            </strong>
                            {canReconcile && item.status === "CONFIRMADO" && (
                              <button
                                className="table-action danger-action"
                                onClick={() => {
                                  const reason = window.prompt(
                                    t("Motivo de anulación del recibo (mínimo 5 caracteres):"),
                                  );
                                  if (reason)
                                    voidReceipt.mutate({
                                      id: String(item.id),
                                      reason,
                                    });
                                }}
                              >
                                {t("Anular recibo")}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  <h3>{t("Eventos auditables")}</h3>
                  <ol className="finance-event-list">
                    {detail.data.events.map((event) => (
                      <li key={String(event.id)}>
                        <div>
                          <strong>{t(String(event.eventType))}</strong>
                          <span>
                            {formatLocalizedDate(event.createdAt, locale, true)} · {String(event.actorId)}
                          </span>
                          {event.reference && (
                            <small>{t("Ref.")} {String(event.reference)}</small>
                          )}
                          {event.note && <small>{String(event.note)}</small>}
                        </div>
                        {event.amount != null && (
                          <strong>
                            {formatMoney(event.amount, String(event.currency))}
                          </strong>
                        )}
                      </li>
                    ))}
                  </ol>
                  <h3>{t("Comprobantes presentados")}</h3>
                  {detail.data.evidence.length ? (
                    <ul className="finance-evidence-list">
                      {detail.data.evidence.map((item) => (
                        <li key={String(item.id)}>
                          <a
                            href={comedorUrl(`api/payments/${encodeURIComponent(selectedPaymentId)}/evidence/${encodeURIComponent(String(item.id))}`)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {String(item.reference)} · {formatLocalizedDate(item.createdAt, locale, true)}{" "}
                            ·{" "}
                            {formatMoney(
                              item.declaredAmount,
                              String(item.currency),
                            )}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="section-copy">
                      {t("No hay comprobantes históricos archivados para este pago.")}
                    </p>
                  )}
                </div>
              )
            )}
          </section>
        </div>
      )}
    </>
  );
  {
    adjustmentPaymentId && (
      <div
        className="modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAdjustmentPaymentId("");
        }}
      >
        <section
          className="modal-card finance-detail-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("Ajustes y devoluciones")}
        >
          <div className="modal-head">
            <h2>{t("Ajustes y devoluciones")}</h2>
            <button
              className="icon-button"
              onClick={() => setAdjustmentPaymentId("")}
              aria-label={t("Cerrar")}
            >
              <X size={18} />
            </button>
          </div>
          {adjustmentDetail.isLoading ? (
            <div className="loading-rows">
              <span className="spinner" />
            </div>
          ) : adjustmentDetail.error ? (
            <div className="inline-error">{adjustmentDetail.error?.message}</div>
          ) : (
            adjustmentData && (
              <div className="finance-detail-content">
                <div className="finance-detail-identity">
                  <strong>
                    {String(adjustmentData.payment.firstName)}{" "}
                    {String(adjustmentData.payment.lastName)}
                  </strong>
                  <code>{String(adjustmentData.payment.id)}</code>
                </div>
                <h3>{t("Solicitar registro")}</h3>
                <p className="section-copy">
                  {t("Solicitar o autorizar una devolución no confirma que el dinero haya sido transferido. La ejecución requiere una referencia institucional verificable.")}
                </p>
                <form
                  className="modal-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void requestAdjustment.mutateAsync({
                      paymentReferenceId: adjustmentPaymentId,
                      adjustmentType,
                      amount: adjustmentAmount,
                      reason: adjustmentReason,
                    });
                  }}
                >
                  <label className="field">
                    {t("Tipo")}
                    <select
                      value={adjustmentType}
                      onChange={(event) =>
                        setAdjustmentType(
                          event.target.value as typeof adjustmentType,
                        )
                      }
                    >
                      <option value="DEVOLUCION">{t("Devolución")}</option>
                      <option value="AJUSTE">{t("Ajuste")}</option>
                      <option value="ANULACION">{t("Anulación")}</option>
                    </select>
                  </label>
                  <label className="field">
                    {t("Importe")}
                    <input
                      required
                      inputMode="decimal"
                      pattern="[0-9]{1,8}([.][0-9]{1,2})?"
                      value={adjustmentAmount}
                      onChange={(event) =>
                        setAdjustmentAmount(event.target.value)
                      }
                    />
                  </label>
                  <label className="field">
                    {t("Motivo")}
                    <textarea
                      required
                      minLength={5}
                      maxLength={1000}
                      value={adjustmentReason}
                      onChange={(event) =>
                        setAdjustmentReason(event.target.value)
                      }
                    />
                  </label>
                  <button
                    className="button button-secondary button-full"
                    disabled={requestAdjustment.isPending}
                  >
                    {requestAdjustment.isPending
                      ? t("Enviando…")
                      : t("Solicitar ajuste")}
                  </button>
                </form>
                {detail.data?.events.some(
                  (event) => event.eventType === "ACREDITACION_CONFIRMADA",
                ) ? null : (
                  <div className="notice-message" role="status">
                    {t("No hay acreditación financiera confirmada; la solicitud será rechazada por el servidor.")}
                  </div>
                )}
                {adjustmentData.adjustments.length > 0 && (
                  <>
                    <h3>{t("Historial de ajustes")}</h3>
                    <div className="finance-detail-list">
                      {adjustmentData.adjustments.map((item) => (
                        <div key={String(item.id)}>
                          <span>
                            {t(String(item.adjustmentType))} ·{" "}
                            {t(String(item.status))} · {String(item.reason)}
                            <small>
                              {item.executionReference
                                ? `${t("Ref. ejecución")} ${String(item.executionReference)}`
                                : t("Sin ejecución registrada")}
                            </small>
                          </span>
                          <strong>
                            {formatMoney(item.amount, String(item.currency))}
                          </strong>
                          {canAdjust && item.status === "SOLICITADA" && (
                            <span className="table-actions">
                              <button
                                className="table-action"
                                onClick={() =>
                                  void reviewAdjustment.mutate({
                                    id: String(item.id),
                                    decision: "AUTORIZADA",
                                  })
                                }
                              >
                                {t("Autorizar")}
                              </button>
                              <button
                                className="table-action danger-action"
                                onClick={() =>
                                  void reviewAdjustment.mutate({
                                    id: String(item.id),
                                    decision: "RECHAZADA",
                                  })
                                }
                              >
                                {t("Rechazar")}
                              </button>
                            </span>
                          )}
                          {canAdjust && item.status === "AUTORIZADA" && (
                            <span className="finance-inline-form">
                              <label className="field">
                                {t("Referencia de ejecución")}
                                <input
                                  required
                                  minLength={3}
                                  maxLength={191}
                                  value={executionReference}
                                  onChange={(event) =>
                                    setExecutionReference(event.target.value)
                                  }
                                />
                              </label>
                              <button
                                className="table-action"
                                disabled={
                                  executeAdjustment.isPending ||
                                  !executionReference.trim()
                                }
                                onClick={() =>
                                  void executeAdjustment.mutate({
                                    id: String(item.id),
                                    executionReference,
                                  })
                                }
                              >
                                {t("Registrar ejecución verificada")}
                              </button>
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {requestAdjustment.error && (
                  <div className="form-error">
                    {requestAdjustment.error?.message}
                  </div>
                )}
                {reviewAdjustment.error && (
                  <div className="form-error">
                    {reviewAdjustment.error?.message}
                  </div>
                )}
                {executeAdjustment.error && (
                  <div className="form-error">
                    {executeAdjustment.error?.message}
                  </div>
                )}
              </div>
            )
          )}
        </section>
      </div>
    );
  }
}
