export type LadoPonto = "CASA" | "VISITANTE";

/** Regras de pontuação de um torneio (espelha RegrasTorneio do Prisma). */
export interface RegrasPartida {
  setsParaVencer: number; // 3 = melhor de 5
  pontosPorSet: number; // 25
  pontosTieBreak: number; // 15 (set decisivo)
  vantagemDoisPontos: boolean;
}

export const REGRAS_PADRAO: RegrasPartida = {
  setsParaVencer: 3,
  pontosPorSet: 25,
  pontosTieBreak: 15,
  vantagemDoisPontos: true,
};

export function ladoOposto(l: LadoPonto): LadoPonto {
  return l === "CASA" ? "VISITANTE" : "CASA";
}
