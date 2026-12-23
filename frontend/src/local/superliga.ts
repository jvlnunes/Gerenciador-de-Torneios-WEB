import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm.wasm?url";
import type { Documento } from "./storage";
import { operar } from "./documento";

// Base de referência independente das edições e da fila de sincronização.
export async function abrirSuperliga(arquivo: ArrayBuffer) {
  const stream = new Blob([arquivo]).stream().pipeThrough(new DecompressionStream("gzip"));
  const SQL = await initSqlJs(import.meta.env.MODE === "test" ? {} : { locateFile: () => wasm });
  const db = new SQL.Database(new Uint8Array(await new Response(stream).arrayBuffer()));
  function ler(chave: string) {
    const valor = db.exec("SELECT conteudo FROM dados WHERE chave = ?", [chave])[0]?.values[0][0];
    return typeof valor === "string" ? JSON.parse(valor) : undefined;
  }
  const resumo: Documento = ler("resumo");
  if (typeof indexedDB !== "undefined") {
    const { atualizarEquipes } = await import("./equipesSuperliga")
    await atualizarEquipes(resumo.times).catch(()=>{})
  }
  return {
    torneio: resumo.torneio,
    consultar<T>(path: string, opts: RequestInit): T {
      if ((opts.method ?? "GET") !== "GET")
        throw Error("A Superliga importada é somente para consulta.");
      const [, grupo, id, sub] = new URL(path, "https://localhost").pathname.split("/");
      if (sub === "backup") throw Error("A base de referência não faz parte do backup pessoal.");
      if (grupo === "partidas" && id && sub === "sets") return (ler("sets/" + id) ?? []) as T;
      const detalhes =
        grupo === "partidas" &&
        id &&
        (sub === "eventos" || sub === "jogadores" || sub === "escalacao")
          ? ler(id)
          : undefined;
      const doc = { ...resumo, ...detalhes };
      return structuredClone(operar<T>([doc], path, opts, "").result);
    },
  };
}

let base: ReturnType<typeof abrirSuperliga> | undefined;
export function superliga() {
  return (base ??= fetch(import.meta.env.BASE_URL + "superliga/temporada.bin")
    .then((r) => {
      if (!r.ok) throw Error("Base da Superliga indisponível");
      return r.arrayBuffer();
    })
    .then(abrirSuperliga)
    .catch((erro) => {
      base = undefined;
      throw erro;
    }));
}
