import { Activity, ArrowLeftRight, Timer } from "lucide-react";
import { EventoPartida, Partida } from "@/services/api/interfaces";
import { cn } from "@/services/utils";
import { tipoEmoji, tipoLabel } from "../utils/LogicaPartida";
import type { RegistroSubstituicao } from "./Escalacao";

interface HistoricoSetProps {
  eventos: EventoPartida[];
  substituicoes: RegistroSubstituicao[];
  partida: Partida;
  setStarted: boolean;
}

type ItemHistorico =
  | { tipo: "evento"; horario: string | null; dado: EventoPartida }
  | { tipo: "substituicao"; horario: string; dado: RegistroSubstituicao };

export function HistoricoSet({ eventos, substituicoes, partida, setStarted }: HistoricoSetProps) {
  const itens: ItemHistorico[] = [
    ...eventos.map((ev) => ({ tipo: "evento" as const, horario: ev.horario, dado: ev })),
    ...substituicoes.map((sub) => ({ tipo: "substituicao" as const, horario: sub.timestamp, dado: sub })),
  ].sort((a, b) => a.tipo === "evento" && b.tipo === "evento" && a.dado.ordem && b.dado.ordem
    ? b.dado.ordem - a.dado.ordem
    : new Date(b.horario ?? 0).getTime() - new Date(a.horario ?? 0).getTime());

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Activity className="h-4 w-4" />
          <span className="text-xs font-black uppercase tracking-widest">Histórico</span>
        </div>
        <span className="text-xs font-bold text-muted-foreground">{eventos.length} pts</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {itens.map((item, i) => {
          if (item.tipo === "substituicao") {
            const sub = item.dado;
            const isCasa = sub.timeId === partida.timeCasaId;
            const nomeTime = isCasa ? partida.nomeTimeCasa : partida.nomeTimeVisitante;
            return (
              <div key={sub.id} className="flex items-center gap-3 p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20">
                <div className={cn("w-1.5 h-8 rounded-full shrink-0", isCasa ? "bg-emerald-500" : "bg-orange-400")} />
                <span className="w-7 flex justify-center shrink-0">
                  <ArrowLeftRight className="h-4 w-4 text-blue-500" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 text-xs">
                    <span className="font-bold text-foreground truncate">{nomeTime}</span>
                    <span className="text-muted-foreground">· Substituição</span>
                  </div>
                  <div className="text-[10px] mt-0.5 font-medium flex items-center gap-1 flex-wrap">
                    <span className="text-red-500 line-through decoration-red-500/50">
                      #{sub.numeroJogadorSaindo ?? "–"} {sub.nomeJogadorSaindo}
                    </span>
                    <ArrowLeftRight className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
                    <span className="text-green-600 dark:text-green-400 font-bold">
                      #{sub.numeroJogadorEntrando ?? "–"} {sub.nomeJogadorEntrando}
                    </span>
                  </div>
                </div>
                <span className="font-display text-lg font-black text-foreground shrink-0 tabular-nums">
                  {sub.placarCasa}<span className="text-muted-foreground/50 font-sans font-normal mx-1">-</span>{sub.placarVisitante}
                </span>
              </div>
            );
          }

          const ev = item.dado;
          const duracaoMs = ev.tipo !== "CARTAO_ADVERSARIO" && ev.inicioRally && ev.horario
            ? Date.parse(ev.horario) - Date.parse(ev.inicioRally)
            : 0;
          return (
            <div key={ev.id} className={cn("flex items-center gap-3 p-3 rounded-xl border transition-all", i === 0 ? "border-border bg-card shadow-sm" : "border-border/60 bg-card/60")}>
              <div className={cn("w-1.5 h-8 rounded-full shrink-0", ev.lado === "CASA" ? "bg-emerald-500" : "bg-orange-400")} />
              <span className="text-xl leading-none w-7 text-center">{tipoEmoji(ev.tipo)}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 text-xs">
                  <span className="font-bold text-foreground truncate">{ev.lado === "CASA" ? partida.nomeTimeCasa : partida.nomeTimeVisitante}</span>
                  <span className="text-muted-foreground">
                    · {tipoLabel(ev.tipo, ev.tipoErro)}
                    {ev.tipo === "CARTAO_ADVERSARIO" && ev.tipoCartao ? ` (${ev.tipoCartao === "AMARELO" ? "Amarelo" : "Vermelho"})` : ""}
                  </span>
                </div>
                {ev.jogadorNome && <div className="text-[10px] text-muted-foreground mt-0.5 font-medium">{ev.tipo === "ERRO_ADVERSARIO" || ev.tipo === "CARTAO_ADVERSARIO" ? "FALHA: " : "AUTOR: "}<span className="text-foreground/80 font-bold">{ev.jogadorNome}</span></div>}
                {!!ev.acoes?.length && <div className="mt-1 text-[10px] text-muted-foreground">Rally: {ev.acoes.map(a=>`${a.skill} #${a.player}`).join(" → ")}</div>}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="font-display text-lg font-black text-foreground">{ev.placarCasa}<span className="text-muted-foreground/50 font-sans font-normal mx-1">-</span>{ev.placarVisitante}</span>
                {duracaoMs > 0 && (
                  <span className="flex items-center justify-end gap-1 text-[10px] font-medium text-muted-foreground">
                    <Timer aria-hidden="true" className="h-3 w-3" />
                    <span className="sr-only">Duração do rally </span>
                    {(duracaoMs / 1000).toFixed(2).replace(".", ",")} s
                  </span>
                )}
              </div>
            </div>
          );
        })}
        {itens.length === 0 && <div className="text-center text-sm text-muted-foreground mt-8 font-medium">{setStarted ? "Nenhum ponto registrado ainda." : "Inicie o set para começar."}</div>}
      </div>
    </div>
  );
}
