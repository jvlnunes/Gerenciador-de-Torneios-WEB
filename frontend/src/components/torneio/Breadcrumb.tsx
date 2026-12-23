import { Link, useLocation, useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/services/utils";

const ROTULOS: Record<string, string> = {
  partidas: "Partidas",
  times: "Times",
  fases: "Fases",
  racha: "Racha",
  classificacao: "Classificação",
  estatisticas: "Estatísticas",
  configuracoes: "Configurações",
};

export function TorneioBreadcrumb({
  nomeTorneio,
  nomeTime,
}: {
  nomeTorneio?: string;
  nomeTime?: string;
}) {
  const { torneioId, timeId } = useParams();
  const { pathname } = useLocation();

  if (!torneioId) return null;

  const base = `/torneios/${torneioId}`;
  const segmentos = pathname.slice(base.length).split("/").filter(Boolean);
  const itens: { label: string; to?: string }[] = [
    { label: "Torneios", to: torneioId.startsWith("web-") || torneioId.startsWith("cb260027-") || sessionStorage.getItem("origemPublica") === torneioId ? "/torneios/publicos" : "/torneios" },
    { label: nomeTorneio ?? "Torneio", to: base },
  ];

  if (timeId) {
    itens.push({ label: ROTULOS.times, to: `${base}/times` });
    itens.push({ label: nomeTime ?? "Time" });
  } else if (segmentos.length > 0) {
    const secao = segmentos[0];
    itens.push({ label: ROTULOS[secao] ?? secao, to: `${base}/${secao}` });
  }

  return (
    <nav aria-label="Caminho" className="flex min-w-0 items-center gap-1 text-sm">
      {itens.map((item, index) => {
        const ultimo = index === itens.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
            {item.to && !ultimo ? (
              <Link
                to={item.to}
                className="truncate text-muted-foreground transition-colors hover:text-primary"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={cn(
                  "truncate font-semibold",
                  ultimo ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
