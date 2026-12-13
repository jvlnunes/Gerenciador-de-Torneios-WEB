import { useEffect, useState } from "react";
import { RefreshCw, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";

const estados = {
  AGENDADA: "Agendada",
  AQUECIMENTO: "Aquecimento",
  AO_VIVO: "Em andamento",
  FINALIZADA: "Finalizada",
};
type Placar = {
  casa: string;
  visitante: string;
  setsCasa: number;
  setsVisitante: number;
  pontosCasa: number;
  pontosVisitante: number;
  status: keyof typeof estados;
};
type Pagina = {
  temMais: boolean;
  itens: {
    chave: string;
    nome: string;
    visitante: boolean;
    times: number;
    jogadores: number;
    partidas: Placar[];
    eventos: number;
    revisao: number;
    atualizadoEm: string;
  }[];
};

export function TorneiosEnviados() {
  const [pagina, setPagina] = useState(1);
  const [dados, setDados] = useState<Pagina>();
  const [erro, setErro] = useState(false);
  const [atualizando, setAtualizando] = useState(true);
  const [tentativa, atualizar] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setAtualizando(true);
    setErro(false);
    api
      .request<Pagina>("/offline/torneios?pagina=" + pagina, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setDados(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAtualizando(false);
      });
    return () => controller.abort();
  }, [pagina, tentativa]);
  function mudar(p: number) {
    setDados(undefined);
    setPagina(p);
  }
  if (!erro && dados?.itens.length === 0 && pagina === 1) return null;
  return (
    <section className="my-8 border-b pb-8" aria-label="Torneios enviados pelo aplicativo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold flex items-center gap-2">
          <Tablet className="size-5 text-primary" />
          Enviados pelo aplicativo
        </h2>
        <Button
          variant="outline"
          size="sm"
          disabled={atualizando}
          onClick={() => atualizar((n) => n + 1)}
        >
          <RefreshCw className={atualizando ? "size-4 animate-spin" : "size-4"} />
          Atualizar
        </Button>
      </div>
      {erro ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Não foi possível consultar os envios. Confira seu login e tente atualizar.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground mt-1">
          Última cópia recebida de cada torneio. As alterações são feitas no aplicativo.
        </p>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {dados?.itens.map((t) => (
          <article key={t.chave} className="rounded-xl border bg-card p-5 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl font-bold break-words min-w-0">{t.nome}</h3>
              <Badge variant="secondary">{t.visitante ? "Visitante" : "Conta"}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {new Date(t.atualizadoEm).toLocaleString("pt-BR")} · Revisão {t.revisao}
            </p>
            <div className="my-4 grid grid-cols-4 gap-1 text-center rounded-lg bg-muted/60 py-3">
              {Object.entries({
                Times: t.times,
                Jogadores: t.jogadores,
                Partidas: t.partidas.length,
                Eventos: t.eventos,
              }).map(([k, v]) => (
                <div key={k}>
                  <strong className="block text-lg">{v}</strong>
                  <span className="text-xs text-muted-foreground">{k}</span>
                </div>
              ))}
            </div>
            {t.partidas.length > 0 && (
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-primary">
                  Ver partidas
                </summary>
                {t.partidas.map((p, i) => (
                  <div key={i} className="mt-3 border-t pt-3 text-sm break-words">
                    <p className="font-semibold">
                      {p.casa} × {p.visitante}
                    </p>
                    <p>
                      {estados[p.status]} · Sets {p.setsCasa} × {p.setsVisitante}
                      {p.status === "AO_VIVO" && (
                        <>
                          {" "}
                          · Pontos {p.pontosCasa} × {p.pontosVisitante}
                        </>
                      )}
                    </p>
                  </div>
                ))}
              </details>
            )}
          </article>
        ))}
      </div>
      {(pagina > 1 || dados?.temMais) && (
        <div className="mt-4 flex gap-3 items-center">
          <Button
            variant="outline"
            disabled={pagina === 1 || atualizando}
            onClick={() => mudar(pagina - 1)}
          >
            Anterior
          </Button>
          Página {pagina}
          <Button
            variant="outline"
            disabled={!dados?.temMais || atualizando}
            onClick={() => mudar(pagina + 1)}
          >
            Próxima
          </Button>
        </div>
      )}
    </section>
  );
}
