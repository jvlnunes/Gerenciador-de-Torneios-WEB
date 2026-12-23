type LadoPonto = "CASA" | "VISITANTE";
export function verificarFimSet(
  p: {
    setsCasa: number;
    setsVisitante: number;
    setsParaVencerPartida?: number;
    pontosParaVencerUltimoSet?: number;
    pontosParaVencerSet?: number;
    vantagemDoisPontos?: boolean;
  },
  pCasa: number,
  pVis: number,
): {
  fimSet: boolean;
  vencedorSet: LadoPonto | null;
  fimPartida: boolean;
  vencedorPartida: LadoPonto | null;
  novoSetsCasa: number;
  novoSetsVisitante: number;
} {
  const totalSetsDisputa = (p.setsParaVencerPartida ?? 3) * 2 - 1;
  const setAtual = p.setsCasa + p.setsVisitante;
  const isUltimoSet = setAtual >= totalSetsDisputa - 1;
  const pontoMin = isUltimoSet
    ? (p.pontosParaVencerUltimoSet ?? 15)
    : (p.pontosParaVencerSet ?? 25);

  const maxPontos = Math.max(pCasa, pVis);
  const diff = Math.abs(pCasa - pVis);

  if (maxPontos >= pontoMin && diff >= (p.vantagemDoisPontos === false ? 1 : 2)) {
    const vencedorSet: LadoPonto = pCasa > pVis ? "CASA" : "VISITANTE";
    const novoSetsCasa = p.setsCasa + (vencedorSet === "CASA" ? 1 : 0);
    const novoSetsVisitante =
      p.setsVisitante + (vencedorSet === "VISITANTE" ? 1 : 0);
    const sv = p.setsParaVencerPartida ?? 3;
    const fimPartida = novoSetsCasa >= sv || novoSetsVisitante >= sv;

    return {
      fimSet: true,
      vencedorSet,
      fimPartida,
      vencedorPartida: fimPartida
        ? novoSetsCasa >= sv
          ? "CASA"
          : "VISITANTE"
        : null,
      novoSetsCasa,
      novoSetsVisitante,
    };
  }

  return {
    fimSet: false,
    vencedorSet: null,
    fimPartida: false,
    vencedorPartida: null,
    novoSetsCasa: p.setsCasa,
    novoSetsVisitante: p.setsVisitante,
  };
}
const INDICE_PARA_POSICAO: number[] = [5, 1, 6, 4, 3, 2];
const POSICAO_PARA_INDICE: Record<number, number> = {
  1: 1,
  2: 5,
  3: 4,
  4: 3,
  5: 0,
  6: 2,
};

/** Aplica rotação física a uma lista indexada por indicePosicao (0-5) */
export function aplicarRotacao(idsTaticos: (string | null)[], rotacao: number) {
  const idsNaQuadraFisica: (string | null)[] = new Array(6);

  for (let indice = 0; indice < 6; indice++) {
    const posicaoAtual = INDICE_PARA_POSICAO[indice];
    const posicaoOrigem = ((posicaoAtual - 1 + rotacao) % 6) + 1;
    idsNaQuadraFisica[indice] = idsTaticos[POSICAO_PARA_INDICE[posicaoOrigem]];
  }

  return idsNaQuadraFisica;
}
export function calcularRotacoes(
  ladoSaque: LadoPonto,
  eventos: { lado: LadoPonto }[],
) {
  let rotCasa = 0,
    rotVisit = 0;
  for (const { lado } of eventos) {
    if (lado !== ladoSaque) lado === "CASA" ? rotCasa++ : rotVisit++;
    ladoSaque = lado;
  }
  return { rotCasa, rotVisit, ladoSaque };
}
export function pontosClassificacao({
  setsCasa: c,
  setsVisitante: v,
}: {
  setsCasa: number;
  setsVisitante: number;
}) {
  if (c === v) return [0, 0];
  const perdedor = Math.min(c, v) > 0 && Math.abs(c - v) === 1 ? 1 : 0;
  return c > v ? [3 - perdedor, perdedor] : [perdedor, 3 - perdedor];
}
