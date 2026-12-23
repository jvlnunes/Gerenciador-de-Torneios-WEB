import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { Torneio } from "@/services/api/interfaces";
import { Loader2, BarChart3 } from "lucide-react";
import { cn } from "@/services/utils";
import { usePlayerStats } from "./utils/usePlayerStats";
import {
  EstatisticasLideres,
  EstatisticasLideresTimes,
  type TimeStat,
} from "./components/Estatisticas/Lideres";
import { EstatisticasTabelaCompleta } from "./components/Estatisticas/TabelaCompleta";
import { EstatisticasPorPartida } from "./components/Estatisticas/PorPartida";

interface TorneioCtx {
  torneio: Torneio;
  torneioId: string;
  liveCount: number;
}

type AbaPrincipal = "times" | "jogadores";
type SubAbaJogador = "lideres" | "tabela" | "partida";

const ABAS_PRINCIPAIS: { id: AbaPrincipal; label: string }[] = [
  { id: "times", label: "Times" },
  { id: "jogadores", label: "Jogadores" },
];

const ABAS_JOGADORES: { id: SubAbaJogador; label: string }[] = [
  { id: "lideres", label: "Líderes Individuais" },
  { id: "tabela", label: "Tabela Completa" },
  { id: "partida", label: "Por Partida" },
];

export default function TorneioEstatisticas() {
  const { torneio, torneioId } = useOutletContext<TorneioCtx>();
  const { stats, times, funcoes, loading } = usePlayerStats(torneioId);
  const [abaPrincipal, setAbaPrincipal] = useState<AbaPrincipal>("times");
  const [subAba, setSubAba] = useState<SubAbaJogador>("lideres");
  const [funcaoSelecionada, setFuncaoSelecionada] = useState("todas");
  const funcaoAplicada = funcoes.includes(funcaoSelecionada) ? funcaoSelecionada : "todas";
  const statsJogadoresFiltradas = funcaoAplicada === "todas"
    ? stats
    : stats.filter((stat) => stat.funcao === funcaoAplicada);

  const statsPorTime = useMemo(() => {
    const mapa = new Map<string, TimeStat>();
    stats.forEach((stat) => {
      const atual = mapa.get(stat.timeId) ?? {
        timeId: stat.timeId,
        nomeTime: stat.nomeTime,
        logoTime: stat.logoTime,
        saques: 0,
        ataques: 0,
        bloqueios: 0,
        totalPontos: 0,
        totalErros: 0,
        eficiencia: 0,
      };
      atual.saques += stat.saques;
      atual.ataques += stat.ataques;
      atual.bloqueios += stat.bloqueios;
      atual.totalPontos += stat.totalPontos;
      atual.totalErros += stat.totalErros;
      mapa.set(stat.timeId, atual);
    });

    return Array.from(mapa.values()).map((time) => {
      const tentativas = time.totalPontos + time.totalErros;
      return {
        ...time,
        eficiencia: tentativas > 0 ? Math.round((time.totalPontos / tentativas) * 100) : 0,
      };
    });
  }, [stats]);

  if (loading) {
    return (
      <div className="p-6">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-black text-foreground">Estatísticas do Torneio</h1>
        <p className="text-muted-foreground mt-1 text-sm">{torneio.nome}</p>
      </div>

      <div className="mb-6 flex w-fit gap-1 rounded-xl bg-muted/50 p-1" role="tablist" aria-label="Tipo de estatísticas">
        {ABAS_PRINCIPAIS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={abaPrincipal === tab.id}
            onClick={() => setAbaPrincipal(tab.id)}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5",
              abaPrincipal === tab.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {abaPrincipal === "times" ? (
        statsPorTime.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border py-16 text-center">
            <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/30" />
            <p className="mt-3 text-sm text-muted-foreground">Nenhum evento registrado ainda.</p>
          </div>
        ) : (
          <EstatisticasLideresTimes stats={statsPorTime} />
        )
      ) : (
        <>
          <div className="mb-6 flex w-fit gap-1 rounded-xl bg-muted/50 p-1" role="tablist" aria-label="Estatísticas de jogadores">
            {ABAS_JOGADORES.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={subAba === tab.id}
                onClick={() => setSubAba(tab.id)}
                className={cn(
                  "rounded-lg px-4 py-2 text-sm font-semibold transition-all",
                  subAba === tab.id
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {subAba === "partida" ? (
            <EstatisticasPorPartida torneioId={torneioId} />
          ) : stats.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-border py-16 text-center">
              <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/30" />
              <p className="mt-3 text-sm text-muted-foreground">Nenhum evento registrado ainda.</p>
            </div>
          ) : subAba === "lideres" ? (
            statsJogadoresFiltradas.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-border py-16 text-center">
                <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/30" />
                <p className="mt-3 text-sm text-muted-foreground">Nenhum atleta encontrado para esta função.</p>
              </div>
            ) : (
              <EstatisticasLideres stats={statsJogadoresFiltradas} />
            )
          ) : (
            <EstatisticasTabelaCompleta
              stats={statsJogadoresFiltradas}
              times={times}
              funcoes={funcoes}
              funcaoSelecionada={funcaoAplicada}
              onFuncaoSelecionadaChange={setFuncaoSelecionada}
            />
          )}
        </>
      )}
    </div>
  );
}