import "fake-indexeddb/auto";
import { consultarApp, separarCatalogo, chaveApp } from "../services/api/catalogo";
import type { Documento } from "./storage";
import { it, expect, vi, afterEach } from "vitest";
import { enviar, receber, resolver, type Conflito } from "./sync";
import { localRequest as req } from "./repo";
const visitante = {
  user: { id: "local", nome: "Visitante", perfil: "GERENTE" as const, email: "" },
  token: "a".repeat(64),
};
const url = "https://teste.invalid";
afterEach(() => vi.unstubAllGlobals());
it("mantém a fila sem conexão, isola contas e envia atualização e exclusão", async () => {
  const { id } = await req<{ id: string }>("/torneios", {
    method: "POST",
    body: JSON.stringify({ nome: "Copa" }),
  });
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockImplementation(async (_url, opts) =>
      Response.json({ revisao: JSON.parse(opts.body).revisao }),
    );
  vi.stubGlobal("fetch", fetch);
  await enviar({ ...visitante, user: { ...visitante.user, id: "outro" } }, url);
  expect(fetch).not.toHaveBeenCalled();
  expect(await enviar(visitante, url)).toBe("Envio pendente");
  await enviar(visitante, url);
  expect(fetch.mock.calls[1][0]).toBe(url + "/offline/torneios/visitante/" + id);
  expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body);
  expect(fetch.mock.calls[1][1].body).not.toContain(visitante.token);
  await enviar(visitante, url);
  expect(fetch).toHaveBeenCalledTimes(2);
  const path = "/torneios/" + id;
  await req(path, { method: "PUT", body: JSON.stringify({ nome: "Atualizado" }) });
  fetch.mockImplementationOnce(async (_url, opts) => {
    await req(path, { method: "PUT", body: JSON.stringify({ nome: "Mais novo" }) });
    return Response.json({ revisao: JSON.parse(opts.body).revisao });
  });
  expect(await enviar(visitante, url)).toBe("Envio pendente");
  await enviar(visitante, url);
  expect(JSON.parse(fetch.mock.calls[3][1].body).conteudo.documento.torneio.nome).toBe("Mais novo");
  await req(path, { method: "DELETE" });
  expect(await req("/torneios")).toEqual([]);
  await enviar(visitante, url);
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(fetch.mock.calls[4][0]).toBe(url + "/offline/torneios/visitante/" + id);
  expect(JSON.parse(fetch.mock.calls[4][1].body).conteudo.documento).toBeNull();
});

it("abre e altera o mesmo torneio na web e no tablet, sem substituir uma revisão conflitante", async () => {
  const { id } = await req<{ id: string }>("/torneios", {
    method: "POST",
    body: JSON.stringify({ nome: "Copa" }),
  });
  let versao = 0;
  let dados: Documento;
  vi.stubGlobal("fetch", async (_url: string, opts: RequestInit) => {
    if (opts.method !== "PUT") return Response.json({ revisao: versao, dados });
    const body = JSON.parse(String(opts.body));
    if (body.conteudo.base !== versao) return new Response(null, { status: 409 });
    versao = body.revisao;
    dados = body.conteudo.documento;
    return Response.json({ revisao: versao });
  });
  await enviar(visitante, url);
  const chave = "b".repeat(32);
  const item = { chave, visitante: true, proprio: false, torneio: { id, nome: "Copa" } };
  const { visitantes, vinculados } = separarCatalogo(
    [item, { ...item, chave: "a".repeat(32), visitante: false, proprio: true }],
    "u",
  );
  expect(vinculados[0].organizadores).toEqual([{ usuarioId: "u" }]);
  expect(visitantes[0].id).not.toBe(vinculados[0].id);
  async function api<T>(path: string, opts?: RequestInit) {
    expect(path).toBe("/offline/torneios/documento/" + chave);
    if (!opts) return { dados, revisao: versao } as T;
    const body = JSON.parse(String(opts.body));
    expect(body.revisao).toBe(versao);
    dados = body.conteudo.documento;
    return { revisao: ++versao } as T;
  }
  const opts = {
    method: "POST",
    body: JSON.stringify({ torneioId: visitantes[0].id, nome: "Azul" }),
  };
  expect(chaveApp("/times", opts)).toBe(chave);
  const time = await consultarApp<{ id: string }>(chave, "/times", opts, "admin", api);
  expect(time.id.startsWith("app-")).toBe(true);
  await consultarApp(
    chave,
    "/times/" + time.id + "/jogadores",
    { method: "POST", body: JSON.stringify({ nome: "Jogador", timeId: time.id }) },
    "admin",
    api,
  );
  expect(await receber(visitante, url)).toBe(true);
  expect(await req("/times?torneioId=" + id)).toMatchObject([
    { nome: "Azul", quantidadeJogadores: 1 },
  ]);
  const path = "/torneios/" + id;
  await req(path, { method: "PUT", body: JSON.stringify({ nome: "Local" }) });
  versao++;
  dados!.torneio.nome = "Servidor";
  const conflitos: Conflito[] = [];
  expect(await enviar(visitante, url, (c) => conflitos.push(c))).toBe("Conflito de versões");
  expect(await req(path)).toMatchObject({ nome: "Local" });
  expect(conflitos[0].remoto.dados?.torneio.nome).toBe("Servidor");
  expect(await resolver(conflitos[0], true)).toBe(true);
  expect(await enviar(visitante, url)).toBe("Em dia");
  expect(dados!.torneio.nome).toBe("Local");
  versao++;
  dados!.torneio.nome = "Nova versão";
  await req(path, { method: "PUT", body: JSON.stringify({ nome: "Outra" }) });
  await enviar(visitante, url, (c) => conflitos.push(c));
  expect(await resolver(conflitos[1], false)).toBe(true);
  expect(await req(path)).toMatchObject({ nome: "Nova versão" });
});
