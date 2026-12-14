import { LadoPonto, RegrasPartida, REGRAS_PADRAO } from "./tipos";

export interface EntradaFimSet {
  setsCasa: number; // sets já ganhos
  setsVisitante: number;
  placarCasa: number; // placar do set em andamento
  placarVisitante: number;
  regras?: RegrasPartida;
}

export interface ResultadoFimSet {
  fimSet: boolean;
  vencedorSet: LadoPonto | null;
  fimPartida: boolean;
  vencedorPartida: LadoPonto | null;
  novoSetsCasa: number;
  novoSetsVisitante: number;
}

/** Quantos pontos o set atual exige (set decisivo usa o tie-break). */
export function pontosMinimosDoSet(
  setsCasa: number,
  setsVisitante: number,
  regras: RegrasPartida = REGRAS_PADRAO,
): number {
  const totalSets = regras.setsParaVencer * 2 - 1;
  const ehDecisivo = setsCasa + setsVisitante >= totalSets - 1;
  return ehDecisivo ? regras.pontosTieBreak : regras.pontosPorSet;
}

export function verificarFimSet(e: EntradaFimSet): ResultadoFimSet {
  const regras = e.regras ?? REGRAS_PADRAO;
  const minimo = pontosMinimosDoSet(e.setsCasa, e.setsVisitante, regras);
  const maior = Math.max(e.placarCasa, e.placarVisitante);
  const diferenca = Math.abs(e.placarCasa - e.placarVisitante);
  const margemOk = regras.vantagemDoisPontos ? diferenca >= 2 : diferenca >= 1;

  if (maior < minimo || !margemOk) {
    return {
      fimSet: false,
      vencedorSet: null,
      fimPartida: false,
      vencedorPartida: null,
      novoSetsCasa: e.setsCasa,
      novoSetsVisitante: e.setsVisitante,
    };
  }

  const vencedorSet: LadoPonto = e.placarCasa > e.placarVisitante ? "CASA" : "VISITANTE";
  const novoSetsCasa = e.setsCasa + (vencedorSet === "CASA" ? 1 : 0);
  const novoSetsVisitante = e.setsVisitante + (vencedorSet === "VISITANTE" ? 1 : 0);
  const fimPartida =
    novoSetsCasa >= regras.setsParaVencer || novoSetsVisitante >= regras.setsParaVencer;

  return {
    fimSet: true,
    vencedorSet,
    fimPartida,
    vencedorPartida: fimPartida ? (novoSetsCasa >= regras.setsParaVencer ? "CASA" : "VISITANTE") : null,
    novoSetsCasa,
    novoSetsVisitante,
  };
}
