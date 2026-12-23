import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { localRequest as req } from "./repo";
import type { Documento } from "./storage";
import type { FaseTorneio, JogadorRacha, Time } from "../services/api/interfaces";

async function criar() {
  const { id } = await req<{ id: string }>("/torneios", {
    method: "POST",
    body: JSON.stringify({ tipo: "RACHA", nome: "Treino" }),
  });
  const [fase] = await req<FaseTorneio[]>(`/torneios/${id}/fases`);
  expect(fase.configuracaoRacha?.modoFormacaoTimes).toBe("MANUAL");
  const enviar = <T>(rota: string, dados: unknown, method = "POST") =>
    req<T>(`/fases/${fase.id}/${rota}`, { method, body: JSON.stringify(dados) });
  const configurar = (dados: unknown) => enviar("configuracao-racha", dados, "PUT");
  const backup = () => req<Documento>(`/torneios/${id}/backup`);
  return {
    id,
    enviar,
    configurar,
    backup,
    estado: () =>
      req<import("../services/api/fasesTorneio").EstadoRacha>(`/fases/${fase.id}/racha`),
  };
}

it("persiste o elenco, sorteia times com banco e preserva os jogadores ao desfazer os times", async () => {
  const { enviar, configurar, backup } = await criar();
  await enviar("jogadores", {
    jogadores: [1, 2, 3, 4, 5].map((nota) => ({
      nome: "Atleta " + nota,
      notaOfensiva: nota,
      notaDefensiva: nota,
    })),
  });
  await expect(enviar("sortear", {})).rejects.toThrow("sorteio");
  await configurar({ modoFormacaoTimes: "SORTEIO", equilibrios: ["NOTA"], jogadoresPorTime: 2 });
  const { times, banco } = await enviar<{ times: Time[]; banco: string[] }>("sortear", {quantidadeTimes:2});
  expect(times).toHaveLength(2);
  expect(banco).toHaveLength(1);
  await expect(enviar("sortear", {})).rejects.toThrow("Remova");
  for (const t of times) {
    expect(await req("/times/" + t.id + "/jogadores")).toHaveLength(2);
    await req("/times/" + t.id, { method: "DELETE" });
  }
  expect((await backup()).jogadores.filter((j) => !j.timeId)).toHaveLength(5);
});

it("aceita times manuais e avança uma vez por resultado sem perder equipes da fila", async () => {
  const { id, enviar, configurar, backup } = await criar();
  for (const nome of ["Azul", "Verde", "Roxo"])
    await req("/times", { method: "POST", body: JSON.stringify({ nome, torneioId: id }) });
  await configurar({ modoGeracaoPartidas: "AUTOMATICO" });
  await enviar("fila-racha/iniciar", {});
  const inicial = await backup();
  const finalizar = (id: string) =>
    req("/partidas/" + id, {
      method: "PUT",
      body: JSON.stringify({ status: "FINALIZADA", setsCasa: 3, setsVisitante: 0 }),
    });
  await finalizar(inicial.partidas[0].id);
  await finalizar(inicial.partidas[0].id);
  const rodada = await backup();
  expect(rodada.partidas).toHaveLength(2);
  expect(rodada.filaRacha?.vitoriasSeguidas).toBe(1);
  expect(rodada.filaRacha?.timesAguardando).toEqual([inicial.partidas[0].timeVisitanteId]);
  await finalizar(rodada.partidas[1].id);
  const fim = await backup();
  expect(fim.partidas).toHaveLength(3);
  expect(fim.filaRacha?.timesAguardando).toEqual([inicial.partidas[0].timeCasaId]);
});

it("recarrega notas, posição e nome e apaga as categorias sem perder as avaliações", async () => {
  const { configurar, enviar, estado } = await criar();
  const criterios = { modoFormacaoTimes: "SORTEIO", equilibrios: ["CATEGORIA"] };
  await expect(configurar(criterios)).rejects.toThrow("categoria especial");
  await configurar({ ...criterios, rotuloCategoria: "Grupo" });
  await enviar("jogadores", { jogadores: [{ nome: "Ana", categoria: "B" }] });
  const inicial = await estado();
  expect(inicial.jogadores[0].categoria).toBe("B");
  await enviar(
    "jogadores/" + inicial.jogadores[0].id,
    {
      nome: "Ana Lima",
      posicao: "Central",
      notaOfensiva: 4,
      notaDefensiva: 5,
    },
    "PUT",
  );
  await configurar({ mostrarNotas: false });
  expect((await estado()).jogadores[0].categoria).toBe("B");
  await configurar({ equilibrios: [] });
  const final = await estado();
  expect(final.configuracao).toMatchObject({ mostrarNotas: false, rotuloCategoria: null });
  expect(final.jogadores[0]).toMatchObject({
    nome: "Ana Lima",
    posicao: "Central",
    notaOfensiva: 4,
    notaDefensiva: 5,
    categoria: null,
  });
});
