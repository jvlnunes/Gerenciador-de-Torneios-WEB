import type { Documento } from "../../local/storage";
import type { Torneio } from "./interfaces";
import { operar } from "../../local/documento";

export type Item = { chave: string; visitante: boolean; proprio: boolean; torneio: Torneio };
type Registro = { dados: Documento; revisao: number };
const prefixo = (chave: string) => "app-" + chave + "-";
export function separarCatalogo(itens: Item[], usuario: string) {
  const vinculados: Torneio[] = [],
    visitantes: Torneio[] = [];
  for (const { chave, visitante, proprio, torneio } of itens) {
    const lista = visitante ? visitantes : vinculados;
    lista.push({
      ...torneio,
      id: prefixo(chave) + torneio.id,
      podeGerenciar: true,
      organizadores: proprio ? [{ usuarioId: usuario }] : [],
    });
  }
  return { vinculados, visitantes };
}

// A chave separa IDs locais iguais de instalações diferentes e permite recarregar links diretos.
export function chaveApp(path: string, opts: RequestInit) {
  const match = path.match(/(?:\/|torneioId=)app-([a-f0-9]{32})-/);
  if (match) return match[1];
  if ((path === "/partidas" || path === "/times") && opts.body) {
    return String(JSON.parse(String(opts.body)).torneioId).match(/^app-([a-f0-9]{32})-/)?.[1];
  }
}
type Requisicao = <T>(path: string, opts?: RequestInit) => Promise<T>;
const filas = new Map<string, Promise<unknown>>();
const cache = new Map<string, { registro: Registro; ate: number }>();
export function limparCatalogo() {
  cache.clear();
}

export function consultarApp<T>(
  chave: string,
  path: string,
  opts: RequestInit,
  usuario: string,
  request: Requisicao,
  publico = false,
): Promise<T> {
  if(publico && (opts.method ?? "GET") !== "GET") return Promise.reject(Error("Somente consulta"));
  const key = (publico?"publico":"conta:"+usuario) + ":" + chave;
  const prefix = publico ? "pub-"+chave+"-" : prefixo(chave);
  const endpoint = "/offline/torneios/"+(publico?"publicos":"documento")+"/" + chave;
  async function executar() {
    const leitura = !opts.method || opts.method === "GET" || path.endsWith("/sorteio/previa");
    const anterior = cache.get(key);
    const registro =
      anterior && (!leitura || anterior.ate > Date.now())
        ? anterior.registro
        : await request<Registro>(endpoint);
    const doc = structuredClone(registro.dados);
    const original = (valor: string) =>
      valor.startsWith(prefix) ? valor.slice(prefix.length) : valor;
    const body = opts.body
      ? JSON.stringify(JSON.parse(String(opts.body)), (k, v) =>
          typeof v === "string" && (k === "id" || k.endsWith("Id")) ? original(v) : v,
        )
      : undefined;
    const op = operar<T>([doc], path.replaceAll(prefix, ""), { ...opts, body }, usuario);
    if (!leitura) {
      const { revisao } = await request<{ revisao: number }>(endpoint, {
        method: "PUT",
        body: JSON.stringify({
          revisao: registro.revisao,
          conteudo: { documento: op.excluir ? null : doc },
        }),
      });
      if (op.excluir) {
        cache.delete(key);
        return op.result;
      }
      cache.set(key, { registro: { dados: doc, revisao }, ate: Date.now() + 1000 });
    } else if (registro !== anterior?.registro)
      cache.set(key, { registro, ate: Date.now() + 1000 });
    if (op.result === undefined) return op.result;
    const ids = new Set([
      doc.torneio.id,
      ...[...doc.times, ...doc.partidas, ...doc.fases].map((x) => x.id),
    ]);
    const result = JSON.parse(JSON.stringify(op.result), (campo, valor) =>
      (campo === "id" || campo.endsWith("Id")) && ids.has(valor) ? prefix + valor : valor,
    );
    if (!publico && path === "/torneios/" + prefix + doc.torneio.id && result) {
      result.organizadores = [{ usuarioId: usuario }];
      result.podeGerenciar = true;
    }
    return result as T;
  }
  const proxima = (filas.get(key) ?? Promise.resolve()).then(executar, executar);
  filas.set(key, proxima);
  const limpar = () => {
    if (filas.get(key) === proxima) filas.delete(key);
  };
  proxima.then(limpar, limpar);
  return proxima;
}
