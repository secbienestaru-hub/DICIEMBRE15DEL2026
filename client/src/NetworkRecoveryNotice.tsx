import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalization } from "./localization";
import { comedorUrl } from "./urls";

type ConnectionState = "connected" | "checking" | "offline" | "server-unavailable" | "restored";

export function NetworkRecoveryNotice() {
  const queryClient = useQueryClient();
  const { t } = useLocalization();
  const [state, setState] = useState<ConnectionState>("connected");

  useEffect(() => {
    let active = true;
    let failed = false;
    let controller: AbortController | undefined;
    let restoreTimer: number | undefined;

    async function checkConnection() {
      if (!navigator.onLine) {
        failed = true;
        setState("offline");
        return;
      }

      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      try {
        const response = await fetch(comedorUrl("api/health"), {
          cache: "no-store",
          credentials: "same-origin",
          signal: requestController.signal
        });
        if (!response.ok) throw new Error("Health check failed");
        const health = await response.json() as { status?: string };
        if (health.status !== "ok") throw new Error("Application service unavailable");
        if (!active) return;

        const recovered = failed;
        failed = false;
        setState(recovered ? "restored" : "connected");
        if (recovered) {
          await queryClient.invalidateQueries({ refetchType: "active" });
          if (restoreTimer !== undefined) window.clearTimeout(restoreTimer);
          restoreTimer = window.setTimeout(() => setState("connected"), 5000);
        }
      } catch {
        if (!active || requestController.signal.aborted) return;
        failed = true;
        setState(navigator.onLine ? "server-unavailable" : "offline");
      }
    }

    const handleOnline = () => {
      setState("checking");
      void checkConnection();
    };
    const handleOffline = () => {
      failed = true;
      setState("offline");
    };
    const handleResume = () => {
      if (document.visibilityState === "visible") void checkConnection();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);
    const interval = window.setInterval(handleResume, 10_000);
    void checkConnection();

    return () => {
      active = false;
      controller?.abort();
      window.clearInterval(interval);
      if (restoreTimer !== undefined) window.clearTimeout(restoreTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [queryClient]);

  if (state === "connected") return null;

  const message = {
    checking: "Conexión detectada; comprobando el sistema.",
    offline: "Sin conexión. Conservá esta pestaña abierta: los formularios no se envían hasta que vuelva la conexión.",
    "server-unavailable": "El servidor o la base de datos no responde. Conservá esta pestaña abierta; se reintentará la conexión.",
    restored: "Conexión restablecida. Actualizando la información; las operaciones no se reenvían automáticamente."
  }[state];

  return <aside className={`network-recovery-notice network-recovery-notice--${state}`} role="status" aria-live="polite" aria-atomic="true">
    <span className="network-recovery-indicator" aria-hidden="true" />
    <span>{t(message)}</span>
  </aside>;
}
