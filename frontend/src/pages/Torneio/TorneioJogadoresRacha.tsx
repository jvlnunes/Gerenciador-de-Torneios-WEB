import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "@/services/api";
import type {
  Torneio,
  FaseTorneio,
  ConfiguracaoRacha,
  JogadorRacha,
  Time,
} from "@/services/api/interfaces";
import type { CriterioEquilibrio } from "@/services/api/types";
import { Button } from "@/components/ui/button";
import { Estrelas } from "@/components/racha/Estrelas";
import { ModalConfiguracaoRacha } from "@/components/racha/ModalConfiguracaoRacha";
import { ModalJogadorRacha } from "@/components/racha/ModalJogadorRacha";
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Settings2,
  Shuffle,
  Trash2,
} from "lucide-react";

interface TorneioCtx {
  torneio: Torneio;
  torneioId: string;
  canManage: boolean;
  faseRacha?: FaseTorneio | null;
}

type Modal =
  | { tipo: "config" }
  | { tipo: "jogador"; jogador?: JogadorRacha }
  | null;

function resumoConfig(config: ConfiguracaoRacha): string {
  const rotulos: Record<CriterioEquilibrio, string> = {
    POSICAO: "posição",
    CATEGORIA: config.rotuloCategoria || "categoria",
    NOTA: "nota",
  };
  const partes = [
    config.modoFormacaoTimes === "MANUAL"
      ? "Times manuais"
      : `Sorteio ${
          config.equilibrios.length
            ? "por " +
              config.equilibrios.map((item) => rotulos[item]).join(" + ")
            : "aleatório"
        }`,
    `${config.jogadoresPorTime} por time`,
    config.modoGeracaoPartidas === "MANUAL"
      ? "partidas manuais"
      : "partidas automáticas (rei da quadra)",
  ];
  return partes.join(" · ");
}

export default function TorneioJogadoresRacha() {
  const { torneioId, canManage, faseRacha } =
    useOutletContext<TorneioCtx>();
  const faseId = faseRacha?.id;
  const [config, setConfig] = useState<ConfiguracaoRacha | null>(
    faseRacha?.configuracaoRacha ?? null,
  );
  const [jogadores, setJogadores] = useState<JogadorRacha[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);

  const carregar = useCallback(async () => {
    if (!faseId) return;
    setLoading(true);
    try {
      const [listaJogadores, listaTimes] = await Promise.all([
        api.fases.listarJogadoresRacha(faseId),
        api.times.listarPorTorneio(torneioId),
      ]);
      setJogadores(listaJogadores);
      setTimes(listaTimes);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [faseId, torneioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const precisaConfigurar =
    canManage && !!config && !config.configuradoEm;
  useEffect(() => {
    if (precisaConfigurar) setModal({ tipo: "config" });
  }, [precisaConfigurar]);

  if (!faseId || !config) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        Este torneio não tem fase de racha configurada.
      </div>
    );
  }

  const aplicar = async (acao: () => Promise<unknown>) => {
    setBusy(true);
    setErro(null);
    try {
      await acao();
      await carregar();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sortear = async () => {
    setBusy(true);
    setErro(null);
    setResultado(null);
    try {
      const resultadoSorteio = await api.fases.sortearTimes(faseId, {});
      setResultado(
        `${resultadoSorteio.times.length} times criados.` +
          (resultadoSorteio.banco.length
            ? ` Banco: ${resultadoSorteio.banco
                .map((jogador) => jogador.nome)
                .join(", ")}.`
            : ""),
      );
      await carregar();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sorteioAtivo = config.modoFormacaoTimes === "SORTEIO";

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black">Jogadores</h1>
          <p className="text-sm text-muted-foreground">
            {jogadores.length} jogador(es) no racha
          </p>
          {config.configuradoEm && (
            <p className="mt-1 text-xs text-muted-foreground">
              {resumoConfig(config)}
            </p>
          )}
        </div>
        {canManage && (
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setModal({ tipo: "config" })}
          >
            <Settings2 className="h-4 w-4" /> Configurações
          </Button>
        )}
      </header>

      {erro && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" /> {erro}
        </div>
      )}

      {sorteioAtivo && canManage && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            Os times serão montados a partir do elenco abaixo.
          </p>
          <Button
            className="gap-2"
            disabled={busy || jogadores.length === 0}
            onClick={sortear}
          >
            <Shuffle className="h-4 w-4" /> Sortear times
          </Button>
        </section>
      )}

      {resultado && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {resultado}
        </div>
      )}

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Elenco</h2>
          {canManage && (
            <Button
              size="sm"
              className="gap-1"
              onClick={() => setModal({ tipo: "jogador" })}
            >
              <Plus className="h-4 w-4" /> Novo jogador
            </Button>
          )}
        </div>

        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : jogadores.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum jogador cadastrado.
          </p>
        ) : (
          <ul className="divide-y">
            {jogadores.map((jogador) => (
              <li
                key={jogador.id}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="min-w-[10rem] flex-1">
                  <p className="text-sm font-medium">{jogador.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {jogador.posicao ?? "Sem posição"}
                    {jogador.categoria &&
                      ` · ${config.rotuloCategoria || "Categoria"}: ${jogador.categoria}`}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    Of.{" "}
                    <Estrelas
                      valor={jogador.notaOfensiva}
                      rotulo="Ofensiva"
                      tamanho="sm"
                    />
                  </span>
                  <span className="flex items-center gap-1">
                    Def.{" "}
                    <Estrelas
                      valor={jogador.notaDefensiva}
                      rotulo="Defensiva"
                      tamanho="sm"
                    />
                  </span>
                </div>
                <select
                  className="h-8 rounded-md border bg-background px-2 text-sm disabled:opacity-50"
                  value={jogador.timeId ?? ""}
                  disabled={!canManage || sorteioAtivo || busy}
                  onChange={(event) =>
                    void aplicar(() =>
                      api.fases.atualizarJogadorRacha(
                        faseId,
                        jogador.id,
                        { timeId: event.target.value || null },
                      ),
                    )
                  }
                >
                  <option value="">Sem time</option>
                  {times.map((time) => (
                    <option key={time.id} value={time.id}>
                      {time.nome}
                    </option>
                  ))}
                </select>
                {canManage && (
                  <div className="flex gap-1">
                    <button
                      className="rounded p-1.5 text-muted-foreground hover:bg-muted"
                      title="Editar"
                      onClick={() =>
                        setModal({ tipo: "jogador", jogador })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded p-1.5 text-muted-foreground hover:text-destructive"
                      title="Remover"
                      disabled={busy}
                      onClick={() =>
                        void aplicar(() =>
                          api.fases.removerJogadorRacha(
                            faseId,
                            jogador.id,
                          ),
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {modal?.tipo === "config" && (
        <ModalConfiguracaoRacha
          faseId={faseId}
          config={config}
          onClose={() => setModal(null)}
          onSaved={(atualizada) => {
            setConfig(atualizada);
            setModal(null);
          }}
        />
      )}

      {modal?.tipo === "jogador" && (
        <ModalJogadorRacha
          faseId={faseId}
          jogador={modal.jogador}
          rotuloCategoria={config.rotuloCategoria ?? ""}
          onClose={() => setModal(null)}
          onSaved={(lista) => {
            setJogadores(lista);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}
