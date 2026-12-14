import { describe, it, expect } from "vitest";
import { calcularClassificacao } from "../src";

const p = (c: string, v: string, sc: number, sv: number, status = "FINALIZADA") => ({
  timeCasaId: c, timeVisitanteId: v, status, setsCasa: sc, setsVisitante: sv,
});

describe("calcularClassificacao", () => {
  it("3x0 e 3x1 valem 3 x 0", () => {
    const t = calcularClassificacao(["A", "B"], [p("A", "B", 3, 1)]);
    expect(t[0]).toMatchObject({ timeId: "A", pts: 3, vitorias: 1 });
    expect(t[1]).toMatchObject({ timeId: "B", pts: 0, derrotas: 1 });
  });
  it("3x2 vale 2 x 1", () => {
    const t = calcularClassificacao(["A", "B"], [p("A", "B", 2, 3)]);
    expect(t[0]).toMatchObject({ timeId: "B", pts: 2 });
    expect(t[1]).toMatchObject({ timeId: "A", pts: 1 });
  });
  it("melhor de 3: 2x1 vale 2 x 1", () => {
    const t = calcularClassificacao(["A", "B"], [p("A", "B", 2, 1)], { setsParaVencer: 2 });
    expect(t[0].pts).toBe(2);
    expect(t[1].pts).toBe(1);
  });
  it("ignora partidas não finalizadas e empatadas", () => {
    const t = calcularClassificacao(["A", "B"], [p("A", "B", 1, 0, "AO_VIVO"), p("A", "B", 1, 1)]);
    expect(t.every((l) => l.jogos === 0 && l.pts === 0)).toBe(true);
  });
  it("desempata por saldo de sets", () => {
    const t = calcularClassificacao(
      ["A", "B", "C"],
      [p("A", "C", 3, 0), p("B", "C", 3, 2), p("C", "A", 0, 0, "AGENDADA")],
    );
    expect(t.map((l) => l.timeId)).toEqual(["A", "B", "C"]);
  });
  it("soma pontos dos sets quando informados", () => {
    const t = calcularClassificacao(["A", "B"], [
      { ...p("A", "B", 3, 0), sets: [{ casa: 25, visitante: 20 }, { casa: 25, visitante: 22 }, { casa: 25, visitante: 10 }] },
    ]);
    expect(t[0]).toMatchObject({ pontosPro: 75, pontosContra: 52 });
  });
});
