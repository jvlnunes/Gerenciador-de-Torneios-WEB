export interface PartidaParaClassificacao {
  timeCasaId: string;
  timeVisitanteId: string;
  status: string;
  setsCasa: number;
  setsVisitante: number;
  /** Placar final de cada set (opcional; alimenta o saldo de pontos). */
  sets?: { casa: number; visitante: number }[];
}

export interface LinhaClassificacao {
  timeId: string;
  pts: number;
  jogos: number;
  vitorias: number;
  derrotas: number;
  setsPro: number;
  setsContra: number;
  pontosPro: number;
  pontosContra: number;
}

export interface OpcoesClassificacao {
  /** Sets necessários para vencer (3 = melhor de 5). */
  setsParaVencer?: number;
}

function linhaVazia(timeId: string): LinhaClassificacao {
  return {
    timeId, pts: 0, jogos: 0, vitorias: 0, derrotas: 0,
    setsPro: 0, setsContra: 0, pontosPro: 0, pontosContra: 0,
  };
}

/**
 * Pontuação padrão de vôlei:
 *  - vitória por diferença de 2+ sets (3x0, 3x1): 3 pts / 0 pts
 *  - vitória no set decisivo (3x2): 2 pts / 1 pt
 * Partidas finalizadas com sets empatados (ex.: encerrada sem vencedor)
 * não pontuam nem contam como jogo.
 */
export function calcularClassificacao(
  timeIds: string[],
  partidas: PartidaParaClassificacao[],
  opcoes: OpcoesClassificacao = {},
): LinhaClassificacao[] {
  const alvo = opcoes.setsParaVencer ?? 3;
  const mapa = new Map(timeIds.map((id) => [id, linhaVazia(id)]));

  for (const p of partidas) {
    if (p.status !== "FINALIZADA" || p.setsCasa === p.setsVisitante) continue;
    const casa = mapa.get(p.timeCasaId);
    const visit = mapa.get(p.timeVisitanteId);
    if (!casa || !visit) continue;

    const casaGanhou = p.setsCasa > p.setsVisitante;
    const [venc, perd] = casaGanhou ? [casa, visit] : [visit, casa];
    const setsPerdedor = casaGanhou ? p.setsVisitante : p.setsCasa;
    const foiTieBreak = alvo > 1 && setsPerdedor === alvo - 1;

    venc.vitorias++;
    perd.derrotas++;
    venc.pts += foiTieBreak ? 2 : 3;
    perd.pts += foiTieBreak ? 1 : 0;

    casa.jogos++; visit.jogos++;
    casa.setsPro += p.setsCasa; casa.setsContra += p.setsVisitante;
    visit.setsPro += p.setsVisitante; visit.setsContra += p.setsCasa;

    for (const s of p.sets ?? []) {
      casa.pontosPro += s.casa; casa.pontosContra += s.visitante;
      visit.pontosPro += s.visitante; visit.pontosContra += s.casa;
    }
  }

  // Desempate: pontos, vitórias, saldo de sets, saldo de pontos.
  return [...mapa.values()].sort(
    (a, b) =>
      b.pts - a.pts ||
      b.vitorias - a.vitorias ||
      b.setsPro - b.setsContra - (a.setsPro - a.setsContra) ||
      b.pontosPro - b.pontosContra - (a.pontosPro - a.pontosContra),
  );
}
