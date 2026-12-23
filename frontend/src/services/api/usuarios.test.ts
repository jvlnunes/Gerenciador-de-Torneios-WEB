import { afterEach, expect, it, vi } from "vitest";
import { usuariosApi } from "./usuarios";

afterEach(() => vi.unstubAllGlobals());

it.each([200, 204])("usa as regras padrão quando a resposta %i vem vazia", async (status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));
  await expect(usuariosApi.buscarUltimasRegras()).resolves.toBeNull();
});

it("carrega as regras salvas", async () => {
  const regras = { pontosPorSet: 25, setsParaVencer: 3 };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(regras)));
  await expect(usuariosApi.buscarUltimasRegras()).resolves.toEqual(regras);
});

it("propaga falhas HTTP e JSON incompleto", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(new Response("{")));
  await expect(usuariosApi.buscarUltimasRegras()).rejects.toThrow("401");
  await expect(usuariosApi.buscarUltimasRegras()).rejects.toThrow(SyntaxError);
});
