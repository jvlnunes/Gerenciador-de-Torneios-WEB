import { useEffect, useState } from "react";
import { timeDoAutorEvento } from "@/pages/Partida/utils/cartoes";
import api from "@/services/api";

export interface PlayerStat {
  jogadorId: string;
  nomeJogador: string;
  timeId: string;
  nomeTime: string;
  funcao: string | null;
  saques: number;
  ataques: number;
  bloqueios: number;
  erroSaque: number;
  erroAtaque: number;
  outrosErros: number;
  errosPorTipo: Partial<Record<import("@/services/api/types").TipoErro, number>>;
  totalPontos: number;
  totalErros: number;
  eficiencia: number;
  logoTime?: string | null;
}

export interface TimeResumo {
  id: string;
  nome: string;
}

export function usePlayerStats(torneioId: string) {
  const [stats, setStats] = useState<PlayerStat[]>([]);
  const [times, setTimes] = useState<TimeResumo[]>([]);
  const [funcoes, setFuncoes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelado = false;

    async function load() {
      setLoading(true);
      const [partidas, ts] = await Promise.all([
        api.partidas.listarPorTorneio(torneioId),
        api.times.listarPorTorneio(torneioId),
      ]);
      if (cancelado) return;

      const jogadoresDosTimes = await Promise.all(ts.map((time) => api.times.listarJogadores(time.id)));
      if (cancelado) return;

      // O lado gravado no evento identifica o time em que o atleta pontuou.
      const funcaoPorJogador = new Map<string, string>();
      const funcoesDisponiveis = new Set<string>();
      jogadoresDosTimes.flat().forEach((jogador) => {
        const funcao = jogador.posicao?.trim();
        if (!funcao) return;
        const funcaoNormalizada = funcao.toLocaleLowerCase("pt-BR");
        const nomeFuncao = funcaoNormalizada === "libero" || funcaoNormalizada === "líbero"
          ? "Líbero"
          : funcao;
        funcaoPorJogador.set(jogador.id, nomeFuncao);
        funcoesDisponiveis.add(nomeFuncao);
      });
      setFuncoes(Array.from(funcoesDisponiveis).sort((a, b) => a.localeCompare(b, "pt-BR")));

      setTimes(ts.map((t) => ({ id: t.id, nome: t.nome })));
      const timeNomeMap = new Map(ts.map((t) => [t.id, t.nome]));
      const timeLogoMap = new Map(ts.map((t) => [t.id, t.logoUrl]));

      const eventosByPartida = await Promise.all(
        partidas
          .filter((p) => p.status === "FINALIZADA" || p.status === "AO_VIVO")
          .map((p) => api.partidas.listarEventos(p.id).then((evs) => ({ partida: p, evs })))
      );
      if (cancelado) return;

      const playerMap = new Map<string, PlayerStat>();

      eventosByPartida.forEach(({ partida, evs }) => {
        evs.filter((e) => !e.anulado).forEach((ev) => {
          if (!ev.jogadorId || !ev.jogadorNome) return;

          const ladoAutor = timeDoAutorEvento(ev);
          const timeId = ladoAutor === "CASA" ? partida.timeCasaId : partida.timeVisitanteId;
          const key = ev.jogadorId + "@" + timeId;
          if (!playerMap.has(key)) {
            playerMap.set(key, {
              jogadorId: ev.jogadorId,
              nomeJogador: ev.jogadorNome,
              timeId,
              nomeTime: timeNomeMap.get(timeId) ?? "Desconhecido",
              funcao: funcaoPorJogador.get(ev.jogadorId) ?? null,
              saques: 0, ataques: 0, bloqueios: 0,
              erroSaque: 0, erroAtaque: 0, outrosErros: 0, errosPorTipo: {},
              totalPontos: 0, totalErros: 0, eficiencia: 0,
              logoTime: timeLogoMap.get(timeId) ?? null,
            });
          }

          const s = playerMap.get(key)!;
          if (ev.tipo === "SAQUE") s.saques++;
          else if (ev.tipo === "ATAQUE") s.ataques++;
          else if (ev.tipo === "BLOQUEIO") s.bloqueios++;
          else if (ev.tipo === "ERRO_ADVERSARIO") {
            if (ev.tipoErro === "ERRO_SAQUE") s.erroSaque++;
            else if (["ERRO_ATAQUE","ATAQUE_3M","ATAQUE_FORA"].includes(ev.tipoErro ?? "")) s.erroAtaque++;
            else s.outrosErros++;
            if(ev.tipoErro) s.errosPorTipo[ev.tipoErro]=(s.errosPorTipo[ev.tipoErro]??0)+1;
          }

          s.totalPontos = s.saques + s.ataques + s.bloqueios;
          s.totalErros = s.erroSaque + s.erroAtaque + s.outrosErros;
          const tentativas = s.totalPontos + s.totalErros;
          s.eficiencia = tentativas > 0 ? Math.round((s.totalPontos / tentativas) * 100) : 0;
        });
      });

      setStats(Array.from(playerMap.values()));
      setLoading(false);
    }

    load();
    return () => { cancelado = true; };
  }, [torneioId]);

  return { stats, times, funcoes, loading };
}
