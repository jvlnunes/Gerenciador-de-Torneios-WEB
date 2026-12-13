import "fake-indexeddb/auto";
import { it, expect, vi, afterEach } from "vitest";
import { enviar } from "./sync";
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
  expect(JSON.parse(fetch.mock.calls[4][1].body).conteudo.documento).toBeNull();
});
