import { createContext, useContext, useState } from "react";
import { RefreshCw, CloudCheck, CloudAlert, Download } from "lucide-react";
import { Button } from "./ui/button";

export const SyncContext = createContext({ status: "", recebido: false });
export function SyncButton() {
  const { status, recebido } = useContext(SyncContext);
  const [manual, setManual] = useState(false);
  const ocupado = status === "Enviando…" || status === "Sincronizando…";
  const ok = status === "Em dia";
  const mostrar = recebido || ocupado || (!ok && !!status) || manual;
  const texto = recebido ? "Atualizar tela" : status || "Sincronizar";
  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={recebido ? texto : "Sincronizar"}
        title={texto}
        disabled={ocupado}
        onClick={() => {
          if (recebido) {
            location.reload();
            return;
          }
          setManual(true);
          window.setTimeout(() => setManual(false), 3500);
          window.dispatchEvent(new Event("sincronizar"));
        }}
      >
        {recebido ? (
          <Download className="size-4 text-primary" />
        ) : ocupado ? (
          <RefreshCw className="size-4 animate-spin text-primary" />
        ) : ok ? (
          <CloudCheck className="size-5 text-emerald-600" />
        ) : status ? (
          <CloudAlert className="size-5 text-amber-600" />
        ) : (
          <RefreshCw className="size-4" />
        )}
      </Button>
      <div role="status" aria-live="polite">
        {mostrar && (
          <span className="pointer-events-none absolute top-full right-0 mt-1 max-w-[55vw] w-max rounded-md border bg-popover px-2 py-1 text-xs font-medium text-popover-foreground shadow-sm">
            {texto}
          </span>
        )}
      </div>
    </div>
  );
}
