import { describe, it, expect } from "vitest";
import { verificarFimSet, pontosMinimosDoSet } from "../src";

const base = { setsCasa: 0, setsVisitante: 0 };

describe("verificarFimSet", () => {
  it("não encerra antes de 25", () => {
    expect(verificarFimSet({ ...base, placarCasa: 24, placarVisitante: 10 }).fimSet).toBe(false);
  });
  it("encerra em 25x23", () => {
    const r = verificarFimSet({ ...base, placarCasa: 25, placarVisitante: 23 });
    expect(r.fimSet).toBe(true);
    expect(r.vencedorSet).toBe("CASA");
    expect(r.novoSetsCasa).toBe(1);
  });
  it("exige 2 de diferença: 25x24 continua, 26x24 encerra", () => {
    expect(verificarFimSet({ ...base, placarCasa: 25, placarVisitante: 24 }).fimSet).toBe(false);
    expect(verificarFimSet({ ...base, placarCasa: 24, placarVisitante: 26 }).vencedorSet).toBe("VISITANTE");
  });
  it("respeita vantagemDoisPontos=false", () => {
    const regras = { setsParaVencer: 3, pontosPorSet: 25, pontosTieBreak: 15, vantagemDoisPontos: false };
    expect(verificarFimSet({ ...base, placarCasa: 25, placarVisitante: 24, regras }).fimSet).toBe(true);
  });
  it("set decisivo usa 15 pontos", () => {
    expect(pontosMinimosDoSet(2, 2)).toBe(15);
    const r = verificarFimSet({ setsCasa: 2, setsVisitante: 2, placarCasa: 15, placarVisitante: 13 });
    expect(r.fimPartida).toBe(true);
    expect(r.vencedorPartida).toBe("CASA");
  });
  it("detecta fim de partida ao chegar em 3 sets", () => {
    const r = verificarFimSet({ setsCasa: 0, setsVisitante: 2, placarCasa: 20, placarVisitante: 25 });
    expect(r.fimPartida).toBe(true);
    expect(r.vencedorPartida).toBe("VISITANTE");
  });
  it("melhor de 3 (setsParaVencer=2): 3º set é decisivo", () => {
    const regras = { setsParaVencer: 2, pontosPorSet: 21, pontosTieBreak: 15, vantagemDoisPontos: true };
    expect(pontosMinimosDoSet(1, 1, regras)).toBe(15);
    expect(pontosMinimosDoSet(1, 0, regras)).toBe(21);
  });
});
