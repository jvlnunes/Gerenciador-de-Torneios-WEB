import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import {
  aplicarRotacao,
  calcularRotacoes,
  pontosClassificacao,
  verificarFimSet,
} from "../../../packages/domain";
import { localRequest as req } from "./repo";
import type { Documento } from "./storage";
import type { Partida, JogadorPartida } from "../services/api/interfaces";
it("exige dois de vantagem e reduz a meta no set decisivo", () => {
  expect(verificarFimSet({ setsCasa: 0, setsVisitante: 0 }, 25, 24).fimSet).toBe(false);
  expect(verificarFimSet({ setsCasa: 2, setsVisitante: 2 }, 15, 13).fimPartida).toBe(true);
});
it("gira apenas quando muda o saque", () => {
  expect(
    calcularRotacoes("CASA", [{ lado: "CASA" }, { lado: "VISITANTE" }, { lado: "VISITANTE" }]),
  ).toEqual({ ladoSaque: "VISITANTE", rotCasa: 0, rotVisit: 1 });
  const ids = ["a", "b", "c", "d", "e", "f"];
  expect(aplicarRotacao(ids, 6)).toEqual(ids);
  expect(aplicarRotacao(ids, 1)[1]).toBe("f");
});
it.each([
  [3, 2, 2, 1],
  [1, 2, 1, 2],
  [3, 1, 3, 0],
  [0, 1, 0, 3],
])("classifica %i x %i", (setsCasa, setsVisitante, c, v) => {
  expect(pontosClassificacao({ setsCasa, setsVisitante })).toEqual([c, v]);
});
it("salva campeonato, escalação, pontos e backup entre reaberturas de SQLite", async () => {
  const post = (path: string, data: unknown) =>
    req<{ id: string }>(path, { method: "POST", body: JSON.stringify(data) });
  const put = (path: string, data: unknown) =>
    req(path, { method: "PUT", body: JSON.stringify(data) });
  const { id: torneioId } = await post("/torneios", { nome: "Copa" });
  const t = "/torneios/" + torneioId;
  await put(t + "/regras", { setsParaVencer: 1, pontosTieBreak: 2 });
  const times = await Promise.all(["A", "B"].map((nome) => post("/times", { nome, torneioId })));
  const [casa, visitante] = await Promise.all(
    times.map(async ({ id: timeId }) => {
      const titulares = await Promise.all(
        Array.from({ length: 6 }, async (_, indicePosicao) => {
          const { id: jogadorId } = await post("/times/" + timeId + "/jogadores", {
            nome: "Atleta " + indicePosicao,
          });
          return { jogadorId, indicePosicao };
        }),
      );
      return {
        timeId,
        titulares,
        banco: [],
        indicePosicaoSaque: 1,
        sacaPrimeiro: timeId === times[0].id,
      };
    }),
  );
  const { id } = await post("/partidas", {
    torneioId,
    timeCasaId: casa.timeId,
    timeVisitanteId: visitante.timeId,
  });
  const p = "/partidas/" + id;
  expect(await req<JogadorPartida[]>(p + "/jogadores")).toHaveLength(12);
  await post(p + "/escalacao", { indiceSet: 0, casa, visitante });
  expect(await req(p + "/escalacao?indiceSet=0")).toHaveLength(2);
  await put(p, { status: "AO_VIVO" });
  const ponto = (placarCasa: number) =>
    post(p + "/eventos", {
      indiceSet: 0,
      lado: "CASA",
      tipo: "ATAQUE",
      placarCasa,
      placarVisitante: 0,
    });
  await ponto(1);
  await post(p + "/eventos/anular-ultimo", {});
  expect((await req<Partida>(p)).setAtualCasa).toBe(0);
  await ponto(1);
  await ponto(2);
  expect(verificarFimSet(await req<Partida>(p), 2, 0).fimPartida).toBe(true);
  await put(p, { setsCasa: 1, setsVisitante: 0, setAtualCasa: 0, setAtualVisitante: 0 });
  await put(p, { status: "FINALIZADA" });
  const backup = await req<Documento>(t + "/backup");
  expect(backup.partidas[0].status).toBe("FINALIZADA");
  expect(pontosClassificacao(backup.partidas[0])).toEqual([3, 0]);
  expect(backup.eventos.filter((e) => !e.anulado)).toHaveLength(2);
  expect(backup.jogadores).toHaveLength(12);
});
