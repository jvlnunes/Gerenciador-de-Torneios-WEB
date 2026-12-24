import { afterEach, expect, it, vi } from "vitest"

const acesso = vi.hoisted(() => ({ perfil: "ADMIN" }))
vi.mock("./session", () => ({
  sessao: () => ({ user: { perfil: acesso.perfil }, token: "teste" }),
  servidor: "https://servidor.test",
  iniciar: vi.fn(),
  sair: vi.fn()
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

it("no APK somente o administrador consulta usuários e torneios pela API autenticada", async () => {
  vi.stubEnv("VITE_MODE", "local")
  const buscar = vi.fn(async () => Response.json([]))
  vi.stubGlobal("fetch", buscar)
  const { request, local } = await import("../services/api/cliente")
  expect(local).toBe(true)
  for (const rota of ["/usuarios", "/torneios"]) {
    await request(rota, {}, true)
    expect(buscar).toHaveBeenCalledWith("https://servidor.test" + rota, expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer teste" })
    }))
  }
  acesso.perfil = "GERENTE"
  await expect(request("/usuarios", {}, true)).rejects.toThrow("administradores")
  expect(buscar).toHaveBeenCalledTimes(2)
})
