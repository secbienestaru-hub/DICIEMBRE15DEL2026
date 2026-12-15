import { useMemo, useState, type FormEvent } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { userReportCategoryLabels, summarizeUserReport } from "../../shared/user-report";
import { downloadCsv } from "./csv";
import { downloadBrandedReportXlsx, type ExcelCell } from "./excel";
import { brandAssets } from "./branding";
import { SectionIntro } from "./SectionIntro";
import { useLocalization } from "./localization";
import { trpc } from "./trpc";

const institutionLogos = [
  { src: brandAssets.comedorLogo, alt: "Logotipo del Comedor Universitario de la UNCA", label: "Comedor Universitario" },
  { src: brandAssets.uncaWordmark, alt: "Identidad institucional de la Universidad Nacional de Catamarca", label: "Universidad Nacional de Catamarca" },
  { src: brandAssets.bienestarLogo, alt: "Logotipo de la Secretaría de Bienestar Universitario", label: "Secretaría de Bienestar Universitario" }
] as const;

const roleLabels: Record<string, string> = {
  ALUMNO: "Alumno",
  DOCENTE: "Docente",
  NO_DOCENTE: "No docente",
  INVITADO_ESPECIAL: "Invitado",
  ADMINISTRADOR_LOCAL: "Administrador local",
  SUPERVISOR: "Supervisor"
};
const scholarshipLabels: Record<string, string> = {
  SIN_BECA: "Sin beca",
  MEDIA_BECA: "Media beca",
  BECA_COMPLETA: "Beca completa"
};
const statusLabels: Record<string, string> = {
  PENDING: "Pendiente",
  ACTIVE: "Activa",
  SUSPENDED: "Suspendida"
};

export function UsersReportPage() {
  const { locale, t } = useLocalization();
  const [filters, setFilters] = useState({
    dateFrom: "", dateTo: "", role: "", scholarshipType: "", status: "", search: ""
  });
  const [excelPending, setExcelPending] = useState(false);
  const [excelError, setExcelError] = useState("");
  const report = trpc.administration.usersReport.useMutation();
  const rows = (report.data?.rows ?? []).map((row) => ({
    ...row,
    role: String(row.role),
    scholarshipType: row.scholarshipType == null ? null : String(row.scholarshipType)
  }));
  const summary = useMemo(() => summarizeUserReport(rows), [rows]);
  const reportRows: ExcelCell[][] = [
    [t("Informe de usuarios"), t("Generado"), report.data ? new Date(report.data.generatedAt).toLocaleString(locale) : ""],
    [t("Período de registro"), `${filters.dateFrom || t("Sin límite")} — ${filters.dateTo || t("Sin límite")}`],
    [t("Rol"), filters.role ? t(roleLabels[filters.role]) : t("Todos")],
    [t("Beca"), filters.scholarshipType ? t(scholarshipLabels[filters.scholarshipType]) : t("Todas")],
    [t("Estado"), filters.status ? t(statusLabels[filters.status]) : t("Todos")],
    [t("Total de usuarios"), summary.total],
    ...Object.entries(summary.categories).map(([category, total]) => [
      t(userReportCategoryLabels[category as keyof typeof userReportCategoryLabels]), total
    ]),
    [],
    [t("Nombre"), t("Apellido"), t("DNI"), t("Correo"), t("Perfil"), t("Beca"), t("Estado de cuenta"), t("Fecha de registro")],
    ...rows.map((row) => [
      String(row.firstName), String(row.lastName), String(row.dni ?? ""), String(row.email),
      t(roleLabels[String(row.role)] ?? String(row.role)),
      row.scholarshipType ? t(scholarshipLabels[String(row.scholarshipType)] ?? String(row.scholarshipType)) : t("No aplica"),
      t(statusLabels[String(row.status)] ?? String(row.status)),
      new Date(String(row.createdAt)).toLocaleString(locale)
    ])
  ];

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    report.mutate({
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      role: filters.role ? filters.role as "ALUMNO" | "DOCENTE" | "NO_DOCENTE" | "INVITADO_ESPECIAL" | "ADMINISTRADOR_LOCAL" | "SUPERVISOR" : undefined,
      scholarshipType: filters.scholarshipType ? filters.scholarshipType as "SIN_BECA" | "MEDIA_BECA" | "BECA_COMPLETA" : undefined,
      status: filters.status ? filters.status as "PENDING" | "ACTIVE" | "SUSPENDED" : undefined,
      search: filters.search.trim() || undefined
    });
  }

  const filename = `informe-usuarios-${filters.dateFrom || "inicio"}-${filters.dateTo || "actual"}`;

  async function exportExcel() {
    if (!report.data) return;
    setExcelError("");
    setExcelPending(true);
    try {
      await downloadBrandedReportXlsx(`${filename}.xlsx`, "Usuarios", {
        title: t("Informe de usuarios"),
        generatedAt: new Date(report.data.generatedAt).toLocaleString(locale),
        logos: [
          { source: brandAssets.comedorLogo, column: 0.25, maxWidth: 84, maxHeight: 76 },
          { source: brandAssets.uncaWordmark, column: 2.2, maxWidth: 220, maxHeight: 76 },
          { source: brandAssets.bienestarLogo, column: 6.3, maxWidth: 76, maxHeight: 76 }
        ],
        metadata: [
          [t("Generado"), new Date(report.data.generatedAt).toLocaleString(locale)],
          [t("Período de altas"), `${filters.dateFrom || t("Sin límite")} — ${filters.dateTo || t("Sin límite")}`],
          [t("Perfil"), filters.role ? t(roleLabels[filters.role]) : t("Todos")],
          [t("Beca"), filters.scholarshipType ? t(scholarshipLabels[filters.scholarshipType]) : t("Todas")],
          [t("Estado de cuenta"), filters.status ? t(statusLabels[filters.status]) : t("Todos")]
        ],
        summary: [
          [t("Total de usuarios"), summary.total],
          ...Object.entries(summary.categories).map(([category, total]) => [
            t(userReportCategoryLabels[category as keyof typeof userReportCategoryLabels]), total
          ] as const)
        ],
        columns: [t("Nombre"), t("Apellido"), t("DNI"), t("Correo"), t("Perfil"), t("Beca"), t("Estado de cuenta"), t("Fecha de registro")],
        rows: rows.map((row) => [
          String(row.firstName), String(row.lastName), String(row.dni ?? ""), String(row.email),
          t(roleLabels[String(row.role)] ?? String(row.role)),
          row.scholarshipType ? t(scholarshipLabels[String(row.scholarshipType)] ?? String(row.scholarshipType)) : t("No aplica"),
          t(statusLabels[String(row.status)] ?? String(row.status)),
          new Date(String(row.createdAt)).toLocaleString(locale)
        ])
      });
    } catch (error) {
      const details = error instanceof Error ? error.message : "Error inesperado.";
      setExcelError(`${t("No se pudo generar el Excel:")} ${details}`);
    } finally {
      setExcelPending(false);
    }
  }

  return <section className="users-report-page">
    <SectionIntro
      eyebrow={t("INFORMES ADMINISTRATIVOS")}
      title={t("Informes de usuarios")}
      description={t("Consultá perfiles y becas según los datos registrados. Las becas reflejan aprobaciones vigentes al cierre del período o al día de generación.")}
      icon={<FileSpreadsheet size={21} />}
    />
    <section className="surface-card form-panel no-print">
      <form className="admin-form" onSubmit={generate}>
        <div className="form-grid">
          <label className="field">{t("Desde")}<input type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} /></label>
          <label className="field">{t("Hasta")}<input type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} /></label>
          <label className="field">{t("Perfil")}<select value={filters.role} onChange={(event) => setFilters({ ...filters, role: event.target.value })}><option value="">{t("Todos")}</option>{Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
          <label className="field">{t("Beca")}<select value={filters.scholarshipType} onChange={(event) => setFilters({ ...filters, scholarshipType: event.target.value })}><option value="">{t("Todas")}</option>{Object.entries(scholarshipLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
          <label className="field">{t("Estado de cuenta")}<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">{t("Todos")}</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
          <label className="field">{t("Buscar")}<input maxLength={100} value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder={t("Nombre, DNI o correo")} /></label>
        </div>
        <button className="button button-primary" disabled={report.isPending}>{report.isPending ? t("Generando…") : t("Generar informe")} <Download size={16} /></button>
        {report.error && <p className="form-error" role="alert">{report.error.message}</p>}
      </form>
    </section>
    {report.data && <section className="surface-card form-panel report-print users-report-result">
      <div className="users-report-brand" aria-label="Identidad institucional">
        {institutionLogos.map((logo) => <figure key={logo.src}>
          <img src={logo.src} alt={t(logo.alt)} />
          <figcaption>{t(logo.label)}</figcaption>
        </figure>)}
      </div>
      <div className="surface-heading"><div><span className="eyebrow">{t("RESULTADO")}</span><h2>{t("Informe de usuarios")}</h2><p>{t("Generado")}: {new Date(report.data.generatedAt).toLocaleString(locale)} · {t("Período de altas")}: {filters.dateFrom || t("sin límite")} — {filters.dateTo || t("sin límite")}</p></div>
        <div className="report-actions no-print">
          <button className="button button-secondary" onClick={() => downloadCsv(`${filename}.csv`, reportRows)}><Download size={15} /> {t("CSV")}</button>
          <button className="button button-secondary" onClick={() => void exportExcel()} disabled={excelPending}><FileSpreadsheet size={15} /> {excelPending ? t("Preparando Excel…") : "Excel"}</button>
          <button className="button button-secondary" onClick={() => window.print()}><Printer size={15} /> {t("Imprimir / PDF")}</button>
        </div>
      </div>
      {excelError && <p className="inline-error users-report-export-error" role="alert">{excelError}</p>}
      <div className="metric-grid users-report-totals">
        <article className="metric-card"><span>{t("Total de usuarios")}</span><strong>{summary.total}</strong></article>
        {Object.entries(summary.categories).map(([category, count]) => <article className="metric-card" key={category}><span>{t(userReportCategoryLabels[category as keyof typeof userReportCategoryLabels])}</span><strong>{count}</strong></article>)}
      </div>
      {!rows.length ? <p className="catalog-status">{t("No hay usuarios para los filtros seleccionados.")}</p> : <div className="table-wrap users-report-table-wrap"><table className="users-report-table">
        <thead><tr><th>{t("Nombre")}</th><th>{t("Apellido")}</th><th>{t("DNI")}</th><th>{t("Correo")}</th><th>{t("Perfil")}</th><th>{t("Beca")}</th><th>{t("Estado")}</th><th>{t("Fecha de alta")}</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={String(row.id)}>
          <td>{String(row.firstName)}</td><td>{String(row.lastName)}</td><td>{String(row.dni ?? "—")}</td>
          <td>{String(row.email)}</td><td>{t(roleLabels[String(row.role)] ?? String(row.role))}</td>
          <td>{row.scholarshipType ? t(scholarshipLabels[String(row.scholarshipType)] ?? String(row.scholarshipType)) : t("No aplica")}</td>
          <td>{t(statusLabels[String(row.status)] ?? String(row.status))}</td>
          <td>{new Date(String(row.createdAt)).toLocaleDateString(locale)}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>}
  </section>;
}
