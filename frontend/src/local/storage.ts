import { dono } from "./session";
import wasm from "sql.js/dist/sql-wasm.wasm?url";
import { Capacitor } from "@capacitor/core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { eq } from "drizzle-orm";
import type {
  Torneio,
  Time,
  Jogador,
  Partida,
  EventoPartida,
  JogadorPartida,
  EscalacaoTimeApi,
  SubstituicaoApi,
  FaseTorneio,
  FilaRachaEstado,
  RegrasTorneio,
} from "../services/api/interfaces";

export interface Documento {
  envio?: { base?: number; dono: string; revisao: number; enviado: boolean; excluido?: boolean };
  painel?: Record<string, unknown>;
  torneio: Torneio;
  regras: RegrasTorneio;
  fases: FaseTorneio[];
  times: Time[];
  emprestimos?: import("../../../backend/src/fases-torneio/emprestimos-racha").VinculoSet[];
  jogadores: (Jogador & {
    coringa?: boolean;
    categoria?: string | null;
    notaOfensiva?: number | null;
    notaDefensiva?: number | null;
  })[];
  filaRacha?: FilaRachaEstado;
  partidas: Partida[];
  relacionados: JogadorPartida[];
  escalacao: EscalacaoTimeApi[];
  eventos: EventoPartida[];
  substituicoes: SubstituicaoApi[];
}
const tabela = sqliteTable("torneios", {
  id: text().primaryKey(),
  dados: text({ mode: "json" }).$type<Documento>().notNull(),
});
const ddl = "CREATE TABLE IF NOT EXISTS torneios(id TEXT PRIMARY KEY,dados TEXT NOT NULL)";
import type { SQLiteConnection, SQLiteDBConnection } from "@capacitor-community/sqlite";
let conexoes: SQLiteConnection | undefined;
export async function abrirNativo(sqlite: SQLiteConnection): Promise<SQLiteDBConnection> {
  // A WebView pode ter sido recarregada enquanto o plugin nativo manteve o banco aberto.
  await sqlite.checkConnectionsConsistency();
  const existe = await sqlite.isConnection("volleyhub", false);
  const db = existe.result
    ? await sqlite.retrieveConnection("volleyhub", false)
    : await sqlite.createConnection("volleyhub", false, "no-encryption", 1, false);
  if (!(await db.isDBOpen()).result) await db.open();
  return db;
}
async function abrir() {
  if (Capacitor.isNativePlatform()) {
    const { SQLiteConnection, CapacitorSQLite } = await import("@capacitor-community/sqlite");
    const db = await abrirNativo((conexoes ??= new SQLiteConnection(CapacitorSQLite)));
    await db.execute(ddl);
    return drizzle(async (sql, args, method) => {
      if (method === "run") {
        await db.run(sql, args);
        return { rows: [] };
      }
      const { values = [] } = await db.query(sql, args);
      return { rows: values.map((row) => [row.id, row.dados]) };
    });
  }
  const { get, set } = await import("idb-keyval");
  const init = (await import("sql.js")).default;
  const SQL = await init(import.meta.env.MODE === "test" ? {} : { locateFile: () => wasm });
  const key = "volleyhub-v1";
  return drizzle(async (sql, args, method) => {
    const db = new SQL.Database(await get(key));
    try {
      db.run(ddl);
      if (method === "run") {
        db.run(sql, args);
        await set(key, db.export());
        return { rows: [] };
      }
      return { rows: db.exec(sql, args)[0]?.values ?? [] };
    } finally {
      db.close();
    }
  });
}

let banco: ReturnType<typeof abrir> | undefined;
let fila = Promise.resolve();
export function acessar<T>(
  fn: (docs: Documento[]) => { result: T; salvar?: Documento; excluir?: string },
) {
  const usuario = dono();
  return transacao((docs) => {
    const ativos = docs.filter((d) => (d.envio?.dono ?? "local") === usuario && !d.envio?.excluido);
    const { result, salvar, excluir } = fn(ativos);
    const doc = excluir ? ativos.find((d) => d.torneio.id === excluir) : salvar;
    if (!doc) return { result };
    const id = doc.torneio.id;
    doc.envio = {
      base: doc.envio?.base ?? (doc.envio?.enviado ? doc.envio.revisao + 1 : 0),
      dono: usuario,
      revisao: (doc.envio?.revisao ?? 0) + 1,
      enviado: false,
      excluido: !!excluir,
    };
    if (typeof window !== "undefined")
      doc.painel = Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k === "fases_torneio_" + id || k.startsWith("grupos_fase_" + id + "_"))
          .map((k) => [k, localStorage.getItem(k)]),
      );
    return { result, salvar: doc };
  }, true);
}
export function transacao<T>(
  fn: (docs: Documento[]) => { result: T; salvar?: Documento; excluir?: string },
  avisar = false,
) {
  async function executar() {
    const db = await (banco ??= abrir().catch((erro) => {
      banco = undefined;
      throw erro;
    }));
    const docs = (await db.select().from(tabela)).map((row) => row.dados);
    const { result, salvar, excluir } = fn(docs);
    if (excluir) await db.delete(tabela).where(eq(tabela.id, excluir));
    if (salvar)
      await db
        .insert(tabela)
        .values({ id: salvar.torneio.id, dados: salvar })
        .onConflictDoUpdate({ target: tabela.id, set: { dados: salvar } });
    if (avisar && salvar && typeof window !== "undefined")
      window.dispatchEvent(new Event("envio-pendente"));
    return result;
  }
  const tarefa = fila.then(async () =>
    globalThis.navigator?.locks ? await navigator.locks.request("volleyhub", executar) : executar(),
  );
  fila = tarefa.then(
    () => {},
    () => {},
  );
  return tarefa;
}
