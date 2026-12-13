import { expect, it, vi } from "vitest";
import { SQLiteConnection } from "@capacitor-community/sqlite";
import { abrirNativo } from "./storage";

it("reconcilia uma conexão nativa órfã e reutiliza a conexão ao trocar de acesso", async () => {
  let conectado = true,
    aberto = true;
  const plugin = {
    checkConnectionsConsistency: vi.fn(async ({ dbNames }: { dbNames: string[] }) => {
      if (!dbNames.length) conectado = aberto = false;
      return { result: conectado };
    }),
    createConnection: vi.fn(async () => {
      if (conectado) throw Error("Connection volleyhub already exists");
      conectado = true;
    }),
    open: vi.fn(async () => {
      aberto = true;
    }),
    isDBOpen: vi.fn(async () => ({ result: aberto })),
  };
  const sqlite = new SQLiteConnection(
    plugin as unknown as ConstructorParameters<typeof SQLiteConnection>[0],
  );
  const db = await abrirNativo(sqlite);
  expect(await abrirNativo(sqlite)).toBe(db);
  expect(plugin.createConnection).toHaveBeenCalledTimes(1);
  expect(plugin.open).toHaveBeenCalledTimes(1);
  aberto = false;
  await abrirNativo(sqlite);
  expect(plugin.open).toHaveBeenCalledTimes(2);
  expect(plugin.createConnection).toHaveBeenCalledTimes(1);
});
