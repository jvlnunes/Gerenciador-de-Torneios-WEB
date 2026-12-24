import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { abrirSuperliga } from "./superliga";
import type {
  Partida,
  EventoPartida,
  Time,
  JogadorPartida,
  EscalacaoTimeApi,
} from "../services/api/interfaces";

it("consulta a Superliga no SQLite distribuído, sem misturar a base pessoal", async () => {
  const arquivo = readFileSync("public/superliga/temporada.bin");
  const base = await abrirSuperliga(Uint8Array.from(arquivo).buffer);
  expect(JSON.parse(readFileSync("public/superliga/card.json", "utf8"))).toEqual({ ...base.torneio, quantidadeTimes: 12 });
  const id = base.torneio.id;
  expect(base.consultar<Time[]>("/times?torneioId=" + id, {})).toHaveLength(12);
  const jogos = base.consultar<Partida[]>("/partidas?torneioId=" + id, {});
  expect(jogos).toHaveLength(131);
  expect(jogos[0]).toMatchObject({ titularesPorTime: 6, substituicoesPorSet: 8 });
  let replays = 0,
    pendencias = 0,
    penalidades = 0;
  let total = 0,
    sets = 0,
    acoes = 0;
  for (const p of jogos.filter((p) => p.status === "FINALIZADA")) {
    const path = "/partidas/" + p.id;
    const ev = base.consultar<EventoPartida[]>(path + "/eventos", {});
    const atletas = base.consultar<JogadorPartida[]>(path + "/jogadores", {});
    const ids = new Set(atletas.map((a) => a.jogadorId));
    expect(
      atletas.every((a) =>
        ["Líbero", "Central", "Levantador", "Oposto", "Ponteiro"].includes(a.posicao ?? ""),
      ),
    ).toBe(true);
    const formacoes = base.consultar<EscalacaoTimeApi[]>(path + "/escalacao", {});
    expect(formacoes).toHaveLength(2 * p.sets.length);
    for (const f of formacoes) {
      expect(f.titulares.map((t) => t.indicePosicao)).toEqual([1, 5, 4, 3, 0, 2]);
      expect([...f.titulares.map((t) => t.jogadorId), ...f.banco].sort()).toEqual(
        atletas
          .filter((a) => a.timeId === f.timeId)
          .map((a) => a.jogadorId)
          .sort(),
      );
    }
    expect(ev.every((e, i) => e.ordem === i + 1 && (!e.jogadorId || ids.has(e.jogadorId)))).toBe(
      true,
    );
    expect(base.consultar(path + "/sets", {})).toHaveLength(p.sets.length);
    expect(ev.length).toBe(p.sets.reduce((n, s) => n + s.casa + s.visitante, 0));
    total += ev.length;
    for (const e of ev) {
      if (e.tipo === "CARTAO_ADVERSARIO") {
        expect(e.tipoCartao).toBe("VERMELHO");
        penalidades++;
      } else if (e.inicioRally && e.horario && Date.parse(e.horario) > Date.parse(e.inicioRally)) {
        replays++;
      }
      if (e.validacao !== "AGREGADOS_COMPATIVEIS" && e.validacao !== "SUMULA") pendencias++;
    }
    sets += p.sets.length;
    acoes += ev.reduce((n, e) => n + (e.acoes?.length ?? 0), 0);
  }
  expect([total, sets, acoes]).toEqual([10651, 235, 55000]);
  expect([replays, pendencias, penalidades]).toEqual([5269, 242, 8]);
  expect(() => base.consultar("/torneios/" + id, { method: "DELETE" })).toThrow();
}, 20000);
