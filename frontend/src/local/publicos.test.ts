import { expect, it } from "vitest";
import {
  caminhoPublico,
  marcarRemotos,
  ordenarPublicos,
  separarMeus,
} from "../services/api/publicos";
import type { Torneio } from "../services/api/interfaces";

const liga: Torneio = {
  id: "cb260027-22d4-49da-ae63-bcd547c9eaab",
  nome: "Superliga",
  fonte: "superliga-masculina-2026-27",
  status: "EM_ANDAMENTO",
  visibilidade: "PUBLICO",
};
const copa: Torneio = {
  id: "copa",
  nome: "Copa",
  organizadores: [{ usuarioId: "eu" }],
  visibilidade: "PUBLICO",
  aoVivo: [
    {
      id: "jogo",
      timeCasa: { nome: "A" },
      timeVisitante: { nome: "B" },
      setsCasa: 1,
      setsVisitante: 0,
      setAtualCasa: 3,
      setAtualVisitante: 5,
    },
  ],
};
const privado: Torneio = { ...copa, id: "privado", visibilidade: "PRIVADO", organizadores: [] };

it("prioriza jogos em curso sem publicar torneios restritos ou privados", () => {
  expect(
    ordenarPublicos([liga, privado, { ...privado, visibilidade: "SOMENTE_PARTICIPANTES" }, copa]),
  ).toEqual([copa, liga]);
});
it("mantém os torneios publicados na lista de quem os organiza e separa os de administração", () => {
  expect(separarMeus([liga, copa, privado], "eu", false, true)).toEqual({
    meus: [copa],
    outros: [privado],
  });
  expect(separarMeus([liga, copa, privado], "eu", false, false)).toEqual({
    meus: [copa],
    outros: [],
  });
  expect(separarMeus([liga, privado], "local", true, false)).toEqual({
    meus: [privado],
    outros: [],
  });
});
it("distingue a navegação remota do SQLite e mantém nomes e referências consistentes", () => {
  const remoto = marcarRemotos({ id: liga.id, torneioId: liga.id, nome: liga.id });
  expect(remoto.id).toBe("web-" + liga.id);
  expect(remoto.nome).toBe(liga.id);
  expect(caminhoPublico("/partidas?torneioId=" + remoto.torneioId)).toBe(
    "/partidas?torneioId=" + liga.id,
  );
  expect(caminhoPublico("/torneios/" + remoto.id + "/fases")).toBe(
    "/torneios/" + liga.id + "/fases",
  );
});
