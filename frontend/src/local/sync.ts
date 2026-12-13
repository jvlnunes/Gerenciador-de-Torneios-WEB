import { acessar, transacao } from "./storage";
import { sessao, servidor } from "./session";

export async function enviar(s: NonNullable<ReturnType<typeof sessao>>, url = servidor) {
  const usuario = s.user.id;
  const pendentes = await transacao((docs) => ({
    result: docs.filter((d) => (d.envio?.dono ?? "local") === usuario && !d.envio?.enviado),
  }));
  if (!pendentes.length) return "Em dia";
  if (!url) return "Servidor não configurado";
  let erro = "";
  for (const doc of pendentes) {
    const { envio, ...dados } = doc;
    const id = doc.torneio.id;
    const revisao = envio?.revisao ?? 0;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(
        url + "/offline/torneios/" + (usuario === "local" ? "visitante" : "conta") + "/" + id,
        {
          method: "PUT",
          signal: controller.signal,
          redirect: "error",
          headers: { Authorization: "Bearer " + s.token, "Content-Type": "application/json" },
          body: JSON.stringify({
            revisao: revisao + 1,
            conteudo: { documento: envio?.excluido ? null : dados },
          }),
        },
      );
      if (res.status === 401) return "Entre novamente";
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
          erro = "Envio pendente";
          return { result: null };
        }
        if (envio?.excluido) return { result: null, excluir: id };
        atual.envio = { dono: usuario, revisao, enviado: true };
        return { result: null, salvar: atual };
      });
    } catch {
      return "Envio pendente";
    } finally {
      clearTimeout(timeout);
    }
  }
  return erro || "Em dia";
}

export function monitorar(status: (texto: string) => void) {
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
    try {
      const msg = await enviar(s);
      if (ativo && !mudou) status(msg);
    } catch {
      if (ativo) status("Envio pendente");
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
  window.addEventListener("focus", tentar);
  const intervalo = setInterval(tentar, 60000);
  void tentar();
  return () => {
    ativo = false;
    clearInterval(intervalo);
    clearTimeout(timer);
    window.removeEventListener("online", tentar);
    window.removeEventListener("focus", tentar);
    window.removeEventListener("envio-pendente", agendar);
    window.removeEventListener("painel-alterado", painel);
  };
}
