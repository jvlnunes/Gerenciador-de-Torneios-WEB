import { cn } from "@/services/utils";
import type { PlayerStat } from "../../utils/usePlayerStats";

export interface TimeStat {
  timeId: string;
  nomeTime: string;
  logoTime?: string | null;
  saques: number;
  ataques: number;
  bloqueios: number;
  totalPontos: number;
  totalErros: number;
  eficiencia: number;
}

interface LeaderStat {
  id: string;
  nome: string;
  detalhe: string;
  saques: number;
  ataques: number;
  bloqueios: number;
  totalPontos: number;
  totalErros: number;
  eficiencia: number;
}

const STAT_COLS: { key: keyof Pick<LeaderStat, "totalPontos" | "saques" | "ataques" | "bloqueios" | "totalErros" | "eficiencia">; label: string; color: string; icon: string }[] = [
  { key: "totalPontos", label: "Total Pts", color: "text-primary", icon: "🏆" },
  { key: "saques", label: "Saques", color: "text-blue-600", icon: "🏐" },
  { key: "ataques", label: "Ataques", color: "text-orange-600", icon: "⚡" },
  { key: "bloqueios", label: "Bloqueios", color: "text-purple-600", icon: "🛡️" },
  { key: "totalErros", label: "Erros", color: "text-red-500", icon: "✕" },
  { key: "eficiencia", label: "Efic. %", color: "text-emerald-600", icon: "📊" },
];

function LideresGrid({ stats }: { stats: LeaderStat[] }) {
  const getTop3 = (key: (typeof STAT_COLS)[number]["key"]) =>
    [...stats].sort((a, b) => b[key] - a[key]).slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {STAT_COLS.map((col) => {
        const top3 = getTop3(col.key);
        if (top3[0]?.[col.key] === 0) return null;

        return (
          <div key={col.key} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <span className="text-xl">{col.icon}</span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{col.label}</h3>
            </div>
            <div className="space-y-2">
              {top3.map((entry, idx) => (
                <div key={entry.id} className="flex items-center justify-between rounded-lg bg-muted/30 p-2 text-sm">
                  <span className="w-5 text-xs font-bold">{idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"}</span>
                  <div className="min-w-0 flex-1 px-2">
                    <p className="truncate text-xs font-bold text-foreground">{entry.nome}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{entry.detalhe}</p>
                  </div>
                  <span className={cn("font-black", col.color)}>
                    {entry[col.key]}{col.key === "eficiencia" ? "%" : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function EstatisticasLideres({ stats }: { stats: PlayerStat[] }) {
  return (
    <LideresGrid
      stats={stats.map((stat) => ({
        id: stat.jogadorId,
        nome: stat.nomeJogador,
        detalhe: stat.nomeTime,
        totalPontos: stat.totalPontos,
        saques: stat.saques,
        ataques: stat.ataques,
        bloqueios: stat.bloqueios,
        totalErros: stat.totalErros,
        eficiencia: stat.eficiencia,
      }))}
    />
  );
}

export function EstatisticasLideresTimes({ stats }: { stats: TimeStat[] }) {
  return (
    <LideresGrid
      stats={stats.map((stat) => ({
        id: stat.timeId,
        nome: stat.nomeTime,
        detalhe: "Desempenho do time",
        totalPontos: stat.totalPontos,
        saques: stat.saques,
        ataques: stat.ataques,
        bloqueios: stat.bloqueios,
        totalErros: stat.totalErros,
        eficiencia: stat.eficiencia,
      }))}
    />
  );
}
