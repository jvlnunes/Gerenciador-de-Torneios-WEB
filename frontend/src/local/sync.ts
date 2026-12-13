import { acessar, transacao, type Documento } from "./storage";
import { sessao, servidor } from "./session";

type Sessao = NonNullable<ReturnType<typeof sessao>>;
type Remoto = { revisao: number; dados: Documento | null };
export type Conflito = { id: string; nome: string; usuario: string; local: number; remoto: Remoto };
const endpoint = (s: Sessao, id: string, url: string) =>
  url + "/offline/torneios/" + (s.user.id === "local" ? "visitante" : "conta") + "/" + id;
const baseDe = (d: Documento) => d.envio?.base ?? (d.envio?.enviado ? d.envio.revisao + 1 : 0);
async function baixar(s: Sessao, id: string, base: number, url: string) {
  const res = await fetch(endpoint(s, id, url) + "?base=" + base, {
    headers: { Authorization: "Bearer " + s.token },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error(res.status === 401 ? "Entre novamente" : "Recebimento pendente");
  const remoto: Remoto = await res.json();
  if (
    !Number.isInteger(remoto.revisao) ||
    remoto.revisao < 1 ||
    (remoto.dados !== null && remoto.dados?.torneio?.id !== id)
  )
    throw Error("Resposta inválida");
  return remoto;
}
export async function resolver(c: Conflito, manterLocal: boolean, automatico = false) {
  return transacao((docs) => {
    const atual = docs.find((d) => d.torneio.id === c.id);
    if (
      !atual ||
      (atual.envio?.dono ?? "local") !== c.usuario ||
      (atual.envio?.revisao ?? 0) !== c.local ||
      (automatico && !atual.envio?.enviado)
    )
      return { result: false };
    const base = c.remoto.revisao;
    if (manterLocal) {
      atual.envio = {
        ...atual.envio,
        dono: c.usuario,
        revisao: Math.max(c.local + 1, base),
        base,
        enviado: false,
      };
      return { result: true, salvar: atual };
    }
    if (!c.remoto.dados) return { result: true, excluir: c.id };
    const doc = c.remoto.dados;
    doc.envio = { dono: c.usuario, base, revisao: base - 1, enviado: true };
    return { result: true, salvar: doc };
  });
}
export async function receber(s: Sessao, url = servidor) {
  const docs = await transacao((lista) => ({
    result: lista.filter((d) => d.envio?.dono === s.user.id && d.envio.enviado),
  }));
  let mudou = false;
  for (const d of docs) {
    const id = d.torneio.id;
    const remoto = await baixar(s, id, baseDe(d), url);
    if (remoto.revisao <= baseDe(d)) continue;
    const aplicado = await resolver(
      { id, nome: d.torneio.nome, local: d.envio!.revisao, usuario: s.user.id, remoto },
      false,
      true,
    );
    mudou = aplicado || mudou;
  }
  return mudou;
}
export async function enviar(
  s: NonNullable<ReturnType<typeof sessao>>,
  url = servidor,
  conflito?: (c: Conflito) => void,
  enviando?: () => void,
) {
  const usuario = s.user.id;
  const pendentes = await transacao((docs) => ({
    result: docs.filter((d) => (d.envio?.dono ?? "local") === usuario && !d.envio?.enviado),
  }));
  if (!pendentes.length) return "Em dia";
  if (!url) return "Servidor não configurado";
  enviando?.();
  let erro = "";
  let encontrouConflito = false;
  for (const doc of pendentes) {
    const { envio, ...dados } = doc;
    const id = doc.torneio.id;
    const revisao = envio?.revisao ?? 0;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(endpoint(s, id, url), {
        method: "PUT",
        signal: controller.signal,
        redirect: "error",
        headers: { Authorization: "Bearer " + s.token, "Content-Type": "application/json" },
        body: JSON.stringify({
          revisao: revisao + 1,
          conteudo: { base: baseDe(doc), documento: envio?.excluido ? null : dados },
        }),
      });
      if (res.status === 401) return "Entre novamente";
      if (res.status === 409) {
        const remoto = await baixar(s, id, 0, url);
        if (!encontrouConflito)
          conflito?.({ id, nome: doc.torneio.nome, usuario, local: revisao, remoto });
        encontrouConflito = true;
        continue;
      }
      if (!res.ok) {
        erro = res.status === 413 ? "Torneio acima de 5 MB" : "Envio pendente (" + res.status + ")";
        continue;
      }
      if ((await res.json()).revisao !== revisao + 1) throw Error();
      await transacao((docs) => {
        const atual = docs.find((d) => d.torneio.id === id);
        if (
          !atual ||
          (atual.envio?.dono ?? "local") !== usuario ||
          (atual.envio?.revisao ?? 0) !== revisao
        ) {
          if (
            atual?.envio &&
            atual.envio.dono === usuario &&
            baseDe(atual) === baseDe(doc) &&
            atual.envio.revisao > revisao
          ) {
            atual.envio.base = revisao + 1;
            erro = "Envio pendente";
            return { result: null, salvar: atual };
          }
          erro = "Envio pendente";
          return { result: null };
        }
        if (envio?.excluido) return { result: null, excluir: id };
        atual.envio = { dono: usuario, revisao, base: revisao + 1, enviado: true };
        return { result: null, salvar: atual };
      });
    } catch {
      return "Envio pendente";
    } finally {
      clearTimeout(timeout);
    }
  }
  return encontrouConflito ? "Conflito de versões" : erro || "Em dia";
}

export function monitorar(
  status: (texto: string) => void,
  conflito: (c: Conflito) => void,
  recebido: () => void,
) {
  let timer: ReturnType<typeof setTimeout>,
    ativo = true,
    ocupado = false,
    mudou = false;
  async function tentar() {
    if (ocupado) {
      mudou = true;
      return;
    }
    const s = sessao();
    if (!s) return;
    ocupado = true;
    clearTimeout(timer);
    status("Sincronizando…");
    try {
      const msg = await enviar(
        s,
        servidor,
        (c) => {
          if (ativo) conflito(c);
        },
        () => {
          if (ativo) status("Enviando…");
        },
      );
      if (
        ativo &&
        servidor &&
        (msg === "Em dia" || msg === "Conflito de versões") &&
        (await receber(s)) &&
        ativo
      )
        recebido();
      if (ativo && !mudou) status(msg);
    } catch (e) {
      if (ativo)
        status(
          e instanceof Error && e.message === "Entre novamente"
            ? e.message
            : "Sincronização pendente",
        );
    } finally {
      ocupado = false;
      if (ativo && mudou) {
        mudou = false;
        agendar();
      }
    }
  }
  function agendar() {
    status("Envio pendente");
    clearTimeout(timer);
    timer = setTimeout(tentar, 1500);
  }
  function painel(e: Event) {
    const id = (e as CustomEvent<string>).detail;
    void acessar((docs) => ({ result: null, salvar: docs.find((d) => d.torneio.id === id) }));
  }
  window.addEventListener("painel-alterado", painel);
  window.addEventListener("envio-pendente", agendar);
  window.addEventListener("online", tentar);
  window.addEventListener("sincronizar", tentar);
  window.addEventListener("focus", tentar);
  const intervalo = setInterval(tentar, 60000);
  void tentar();
  return () => {
    ativo = false;
    clearInterval(intervalo);
    clearTimeout(timer);
    window.removeEventListener("online", tentar);
    window.removeEventListener("sincronizar", tentar);
    window.removeEventListener("focus", tentar);
    window.removeEventListener("envio-pendente", agendar);
    window.removeEventListener("painel-alterado", painel);
  };
}
