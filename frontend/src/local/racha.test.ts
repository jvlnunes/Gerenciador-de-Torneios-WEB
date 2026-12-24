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
  const previa = (quantidadeTimes:number) => enviar<import("../../../backend/src/fases-torneio/plano-racha").PlanoSorteio>("sorteio/previa",{quantidadeTimes});
  const sortear = async (q:number)=>enviar<{times:Time[];banco:string[];coringas:number}>("sorteio/confirmar",{plano:await previa(q)});
  return {
    previa, sortear,
    id,
    enviar,
    configurar,
    backup,
    estado: () =>
      req<import("../services/api/fasesTorneio").EstadoRacha>(`/fases/${fase.id}/racha`),
  };
}

it("persiste o elenco, sorteia times com banco e preserva os jogadores ao desfazer os times", async () => {
  const { enviar, configurar, backup, sortear } = await criar();
  await enviar("jogadores", {
    jogadores: [1, 2, 3, 4, 5].map((nota) => ({
      nome: "Atleta " + nota,
      notaOfensiva: nota,
      notaDefensiva: nota,
    })),
  });
  await expect(sortear(2)).rejects.toThrow("sorteio");
  await configurar({ modoFormacaoTimes: "SORTEIO", equilibrios: ["NOTA"], jogadoresPorTime: 2 });
  const { times, banco } = await sortear(2);
  expect(times).toHaveLength(2);
  expect(banco).toHaveLength(1);
  await expect(sortear(2)).rejects.toThrow("Desfaça");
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

it("completa três equipes com coringas, sem inventar posição nem deixar banco", async () => {
  const { configurar, enviar, estado, backup, sortear } = await criar();
  expect((await backup()).regras.setsParaVencer).toBe(1);
  await configurar({ modoFormacaoTimes: "SORTEIO", jogadoresPorTime: 4 });
  await enviar("jogadores", {
    jogadores: Array.from({ length: 10 }, (_, i) => ({
      nome: "Nome " + i,
      posicao: "Oposto",
      notaOfensiva: i % 2 ? 4 : 3,
      notaDefensiva: 2,
    })),
  });
  const resultado = await sortear(3);
  expect(resultado.coringas).toBe(2);
  expect(resultado.banco).toEqual([]);
  const { jogadores } = await estado();
  for (const t of resultado.times)
    expect(jogadores.filter((j) => j.timeId === t.id)).toHaveLength(4);
  const coringas = jogadores.filter((j) => j.coringa);
  expect(coringas).toHaveLength(2);
  for (const j of coringas)
    expect(j).toMatchObject({ posicao: "Oposto", notaOfensiva: 4, notaDefensiva: 2 });
});

it("restringe os empréstimos ao set e preserva o time de origem ao registrar um ponto", async () => {
  const { id, enviar, estado } = await criar();
  const salvar = <T>(path: string, dados: unknown, method = "POST") =>
    req<T>(path, { method, body: JSON.stringify(dados) });
  await salvar(
    "/torneios/" + id + "/regras",
    { setsParaVencer: 2, limiteJogadoresPorTime: 4 },
    "PUT",
  );
  const times: Time[] = [];
  for (const nome of ["Azul", "Rosa", "Verde"])
    times.push(await salvar<Time>("/times", { torneioId: id, nome }));
  const [a, b, c] = times;
  await enviar("jogadores", {
    jogadores: Array.from({ length: 8 }, (_, i) => ({ nome: "Atleta " + i })),
  });
  const { jogadores } = await estado();
  for (const [i, j] of jogadores.entries())
    await enviar("jogadores/" + j.id, { timeId: i < 3 ? a.id : i < 7 ? b.id : c.id }, "PUT");
  const p = await salvar<import("../services/api/interfaces").Partida>("/partidas", {
    torneioId: id,
    timeCasaId: a.id,
    timeVisitanteId: b.id,
  });
  expect(p.titularesPorTime).toBe(4);
  expect(p.setsParaVencerPartida).toBe(2);
  const jogo = "/partidas/" + p.id;
  const rota = jogo + "/emprestimos?indiceSet=0";
  const painel = await req<import("../services/api/partidas").PainelEmprestimos>(rota);
  const j = jogadores[7];
  expect(painel[0].sugestoes.map((s) => s.jogadorId)).toEqual([j.id]);
  await expect(salvar(rota, { timeId: a.id, jogadorId: jogadores[3].id })).rejects.toThrow();
  await salvar(rota, { timeId: a.id, jogadorId: j.id });
  await expect(salvar(rota, { timeId: a.id, jogadorId: j.id })).rejects.toThrow();
  const lista = await req<{ jogadorId: string; timeId: string }[]>(jogo + "/jogadores");
  expect(lista.filter((x) => x.timeId === a.id)).toHaveLength(4);
  const esc = (timeId: string) => ({
    timeId,
    titulares: lista
      .filter((x) => x.timeId === timeId)
      .map((x, indicePosicao) => ({ jogadorId: x.jogadorId, indicePosicao })),
    banco: [],
  });
  await salvar(jogo + "/escalacao", { indiceSet: 0, casa: esc(a.id), visitante: esc(b.id) });
  await salvar(jogo, { status: "AO_VIVO" }, "PUT");
  await salvar(jogo + "/eventos", {
    indiceSet: 0,
    tipo: "ATAQUE",
    lado: "CASA",
    jogadorId: j.id,
    placarCasa: 1,
    placarVisitante: 0,
  });
  await expect(enviar("jogadores/" + j.id, {}, "DELETE")).rejects.toThrow("eventos");
  await salvar(jogo, { setsCasa: 1, setsVisitante: 0, setAtualCasa: 0 }, "PUT");
  expect(await req(jogo + "/jogadores")).toHaveLength(7);
  expect(await req(jogo + "/jogadores?indiceSet=0")).toHaveLength(8);
  expect((await estado()).jogadores.find((x) => x.id === j.id)?.timeId).toBe(c.id);
});

it("prévia não grava, confirma exatamente o sorteio e desfaz sem apagar times manuais", async()=>{
  const {id,configurar,enviar,estado,backup}=await criar();
  const previa=()=>enviar<import("../../../backend/src/fases-torneio/plano-racha").PlanoSorteio>("sorteio/previa",{quantidadeTimes:3});
  const manual=await req<Time>("/times",{method:"POST",body:JSON.stringify({torneioId:id,nome:"Manual"})});
  await configurar({modoFormacaoTimes:"SORTEIO",jogadoresPorTime:4});
  await enviar("jogadores",{jogadores:Array.from({length:10},(_,i)=>({nome:"Atleta "+i}))});
  const antes=await backup();
  await previa();
  const plano=await previa();
  expect(await backup()).toEqual(antes);
  expect(plano.coringas).toBe(2);
  const alterado=structuredClone(plano);
  alterado.times[0].jogadores[0]=alterado.times[1].jogadores[0];
  await expect(enviar("sorteio/confirmar",{plano:alterado})).rejects.toThrow("prévia");
  expect(await backup()).toEqual(antes);
  const {times}=await enviar<{times:Time[]}>("sorteio/confirmar",{plano});
  const {jogadores}=await estado();
  for(const [i,t] of times.entries())
    expect(jogadores.filter(j=>j.timeId===t.id).map(j=>j.nome).sort()).toEqual(plano.times[i].jogadores.map(j=>j.nome).sort());
  const partida=await req<{id:string}>("/partidas",{method:"POST",body:JSON.stringify({torneioId:id,timeCasaId:times[0].id,timeVisitanteId:times[1].id})});
  await expect(enviar("sorteio",{},"DELETE")).rejects.toThrow("partidas");
  await req("/partidas/"+partida.id,{method:"DELETE"});
  await enviar("sorteio",{},"DELETE");
  expect((await backup()).times).toEqual([manual]);
  expect((await estado()).jogadores).toHaveLength(10);
  expect((await previa()).coringas).toBe(2);
});
