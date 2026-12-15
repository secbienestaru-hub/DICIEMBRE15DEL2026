import { useState } from "react";
import { CircleDollarSign, FileText, Plus } from "lucide-react";
import { trpc } from "./trpc";
import { SectionIntro } from "./SectionIntro";

export function InstitutionalCreditsPage({ userRole }: { userRole: string }) {
  const credits = trpc.institutionalCredits.list.useQuery();
  const create = trpc.institutionalCredits.create.useMutation({
    onSuccess: () => void credits.refetch()
  });
  const [selectedId, setSelectedId] = useState("");
  const detail = trpc.institutionalCredits.detail.useQuery(
    { expedientId: selectedId || "00000000-0000-4000-8000-000000000000" },
    { enabled: Boolean(selectedId) }
  );
  const addBeneficiary = trpc.institutionalCredits.addBeneficiary.useMutation({
    onSuccess: () => void detail.refetch()
  });
  const addDocument = trpc.institutionalCredits.addDocument.useMutation({
    onSuccess: () => void detail.refetch()
  });
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [documentType, setDocumentType] = useState("RESOLUCION");
  const [documentName, setDocumentName] = useState("");
  const [documentBase64, setDocumentBase64] = useState("");
  const [documentMime, setDocumentMime] = useState<"application/pdf" | "application/vnd.openxmlformats-officedocument.wordprocessingml.document" | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" | "image/png" | "image/jpeg" | "image/webp">("application/pdf");
  const [form, setForm] = useState({
    code: "", name: "", financingEntity: "", responsibleOrganization: "",
    fundOrigin: "", fundingNature: "", authorizedAmount: "", responsibleUserId: ""
  });

  return (
    <section className="page-section institutional-credits-page">
      <SectionIntro
        eyebrow="CRÉDITOS Y FINANCIACIÓN"
        title="Expedientes financieros institucionales"
        description="Control separado de fondos autorizados, recibidos, comprometidos, utilizados y disponibles."
        icon={<CircleDollarSign size={24} />}
      />
      {credits.error && <div className="notice-message danger">No se pudieron consultar los expedientes.</div>}
      {credits.data && (
        <div className="overview-grid">
          {credits.data.map((credit) => (
            <article className="overview-card" key={credit.id}>
              <div className="card-top">
                <span className="card-icon card-icon-peach"><CircleDollarSign size={20} /></span>
                <span className="card-meta">{credit.code}</span>
              </div>
              <strong>{credit.name}</strong>
              <p>{credit.financingEntity}</p>
              <p>Autorizado: {credit.currency} {String(credit.authorizedAmount)}</p>
              <p>Recibido: {credit.currency} {String(credit.receivedAmount)}</p>
              <p>Disponible: {credit.currency} {String(credit.availableAmount)}</p>
              <span className="status-pill">{credit.approvalStatus}</span>
              <button type="button" className="secondary-button" onClick={() => setSelectedId(credit.id)}>
                Abrir expediente
              </button>
            </article>
          ))}
        </div>
      )}
      {detail.data && (
        <div className="panel-card">
          <h3>Expediente {detail.data.expedient.code}</h3>
          <p>{detail.data.expedient.name}</p>
          <div className="overview-grid">
            <article className="overview-card"><strong>{String(detail.data.expedient.authorizedAmount)}</strong><p>Autorizado</p></article>
            <article className="overview-card"><strong>{String(detail.data.expedient.receivedAmount)}</strong><p>Recibido</p></article>
            <article className="overview-card"><strong>{String(detail.data.expedient.committedAmount)}</strong><p>Comprometido</p></article>
            <article className="overview-card"><strong>{String(detail.data.expedient.usedAmount)}</strong><p>Utilizado</p></article>
          </div>

          <div className="form-grid">
            <label className="field-control">
              <span>ID del beneficiario</span>
              <input value={beneficiaryId} onChange={(event) => setBeneficiaryId(event.target.value)} />
            </label>
            <button
              type="button"
              className="secondary-button"
              disabled={!beneficiaryId || addBeneficiary.isPending}
              onClick={() => addBeneficiary.mutate({ expedientId: selectedId, userId: beneficiaryId })}
            >
              Vincular beneficiario
            </button>
          </div>

          <h4>Beneficiarios</h4>
          {detail.data.beneficiaries.length === 0 ? <p>No hay beneficiarios vinculados.</p> : (
            <ul>{detail.data.beneficiaries.map((beneficiary) => <li key={beneficiary.userId}>{beneficiary.person} — DNI {String(beneficiary.dni ?? "")}</li>)}</ul>
          )}

          <h4>Movimientos</h4>
          {detail.data.movements.map((movement) => (
            <p key={movement.id}>{String(movement.createdAt)} — {movement.movementType}: {String(movement.amount)} {movement.currency} — {String(movement.reference ?? "")}</p>
          ))}

          <h4>Documentación versionada</h4>
          {detail.data.documents.map((document) => (
            <p key={document.id}>v{document.version} — {document.originalName} — SHA-256 {document.sha256} — {document.analysisStatus}</p>
          ))}

          <div className="form-grid">
            <label className="field-control">
              <span>Tipo documental</span>
              <input value={documentType} onChange={(event) => setDocumentType(event.target.value)} />
            </label>
            <label className="field-control">
              <span>Nombre original</span>
              <input value={documentName} onChange={(event) => setDocumentName(event.target.value)} />
            </label>
            <label className="field-control">
              <span>Tipo MIME</span>
              <select value={documentMime} onChange={(event) => setDocumentMime(event.target.value as typeof documentMime)}>
                <option value="application/pdf">PDF</option>
                <option value="application/vnd.openxmlformats-officedocument.wordprocessingml.document">DOCX</option>
                <option value="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">XLSX</option>
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/webp">WebP</option>
              </select>
            </label>
            <label className="field-control">
              <span>Archivo (máx. 5 MB)</span>
              <input type="file" accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp" onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setDocumentName(file.name);
                const reader = new FileReader();
                reader.onload = () => {
                  const result = String(reader.result ?? "");
                  setDocumentBase64(result.includes(",") ? result.split(",")[1] : "");
                };
                reader.readAsDataURL(file);
              }} />
            </label>
          </div>
          <button
            type="button"
            className="primary-button"
            disabled={!documentName || !documentBase64 || addDocument.isPending}
            onClick={() => addDocument.mutate({
              expedientId: selectedId,
              originalName: documentName,
              documentType,
              mimeType: documentMime,
              dataBase64: documentBase64
            })}
          >
            Adjuntar versión limpia
          </button>
          <button type="button" className="secondary-button" onClick={() => {
            const rows = [
              ["expediente", "codigo", "autorizado", "recibido", "comprometido", "utilizado", "disponible"],
              [detail.data.expedient.id, detail.data.expedient.code, detail.data.expedient.authorizedAmount,
               detail.data.expedient.receivedAmount, detail.data.expedient.committedAmount,
               detail.data.expedient.usedAmount, detail.data.expedient.availableAmount]
            ];
            const csv = "\uFEFF" + rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = `expediente-${detail.data.expedient.code}.csv`;
            link.click();
            URL.revokeObjectURL(url);
          }}>Descargar CSV</button>
          <button type="button" className="secondary-button" onClick={() => window.print()}>Imprimir / PDF</button>
        </div>
      )}
      {userRole === "SUPERVISOR" && (
        <div className="panel-card">
          <h3><Plus size={18} /> Nuevo expediente</h3>
          <div className="form-grid">
            {([
              ["code", "Código"],
              ["name", "Denominación"],
              ["financingEntity", "Entidad financiadora"],
              ["responsibleOrganization", "Organismo responsable"],
              ["fundOrigin", "Origen de fondos"],
              ["fundingNature", "Naturaleza"],
              ["authorizedAmount", "Importe autorizado"],
              ["responsibleUserId", "ID responsable"]
            ] as const).map(([key, label]) => (
              <label className="field-control" key={key}>
                <span>{label}</span>
                <input
                  value={form[key]}
                  onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            className="primary-button"
            disabled={create.isPending}
            onClick={() => create.mutate({ ...form, currency: "ARS" })}
          >
            <FileText size={16} /> Crear expediente
          </button>
        </div>
      )}
    </section>
  );
}
