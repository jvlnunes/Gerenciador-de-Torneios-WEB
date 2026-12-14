import { describe, it, expect } from "vitest";
import { aplicarRotacao, calcularSaqueERotacao } from "../src";

describe("aplicarRotacao", () => {
  const f = ["a", "b", "c", "d", "e", "f"]; // por indicePosicao
  it("rotação 0 mantém a formação", () => {
    expect(aplicarRotacao(f, 0)).toEqual(f);
  });
  it("6 giros voltam à formação original", () => {
    expect(aplicarRotacao(f, 6)).toEqual(f);
  });
  it("não repete jogadores em nenhum giro", () => {
    for (let r = 0; r < 6; r++) expect(new Set(aplicarRotacao(f, r)).size).toBe(6);
  });
  it("1 giro leva quem estava na Pos 2 para a Pos 1", () => {
    // indice 5 = Pos2, indice 1 = Pos1
    expect(aplicarRotacao(f, 1)[1]).toBe(f[5]);
  });
});

describe("calcularSaqueERotacao", () => {
  it("sem eventos: saque inicial, sem giros", () => {
    expect(calcularSaqueERotacao([], "VISITANTE")).toEqual({ ladoSaque: "VISITANTE", rotCasa: 0, rotVisit: 0 });
  });
  it("quem ganha o ponto sem sacar conquista o saque e gira", () => {
    const evs = [
      { lado: "CASA" as const, tipo: "ATAQUE" },
      { lado: "CASA" as const, tipo: "SAQUE" },
      { lado: "VISITANTE" as const, tipo: "BLOQUEIO" },
    ];
    expect(calcularSaqueERotacao(evs, "CASA")).toEqual({ ladoSaque: "VISITANTE", rotCasa: 0, rotVisit: 1 });
  });
  it("ignora amarelo e eventos anulados", () => {
    const evs = [
      { lado: "VISITANTE" as const, tipo: "CARTAO_ADVERSARIO", tipoCartao: "AMARELO" },
      { lado: "VISITANTE" as const, tipo: "ATAQUE", anulado: true },
    ];
    expect(calcularSaqueERotacao(evs, "CASA").ladoSaque).toBe("CASA");
  });
  it("cartão vermelho conta como ponto para o lado beneficiado", () => {
    const evs = [{ lado: "VISITANTE" as const, tipo: "CARTAO_ADVERSARIO", tipoCartao: "VERMELHO" }];
    expect(calcularSaqueERotacao(evs, "CASA")).toEqual({ ladoSaque: "VISITANTE", rotCasa: 0, rotVisit: 1 });
  });
});
