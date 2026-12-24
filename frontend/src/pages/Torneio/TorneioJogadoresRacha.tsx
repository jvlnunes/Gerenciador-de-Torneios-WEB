import { useConfirm } from "@/components/ui/confirm-dialog";
import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { EstadoRacha } from "@/services/api/fasesTorneio";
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
import { ModalSortearRacha } from "@/components/racha/ModalSortearRacha";
import { ModalJogadorRacha } from "@/components/racha/ModalJogadorRacha";
import {
  AlertCircle,
  Eye,
  EyeOff,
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

type Modal = {tipo:"sorteio"} | { tipo: "config" } | { tipo: "jogador"; jogador?: JogadorRacha } | null;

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
            ? "por " + config.equilibrios.map((item) => rotulos[item]).join(" + ")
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
  const { torneioId, canManage: gerencia, faseRacha } = useOutletContext<TorneioCtx>();
  const confirmar = useConfirm();
  const faseId = faseRacha?.id;
  const [estado, setEstado] = useState<EstadoRacha | null>(null);
  const config = estado?.configuracao.faseId === faseId ? estado?.configuracao : undefined;
  const jogadores = config ? (estado?.jogadores ?? []) : [];
  const canManage = gerencia && !!estado?.organizador;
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
      const [dados, listaTimes] = await Promise.all([
        api.fases.buscarEstadoRacha(faseId),
        api.times.listarPorTorneio(torneioId),
      ]);
      setErro(null);
      setEstado(dados);
      setTimes(listaTimes);
    } catch (e) {
      setEstado(null);
      setErro((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [faseId, torneioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const precisaConfigurar = canManage && !!config && !config.configuradoEm;
  useEffect(() => {
    if (precisaConfigurar) setModal({ tipo: "config" });
  }, [precisaConfigurar]);

  if (!faseId || !config) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        {erro ||
          (loading && faseId
            ? "Carregando elenco…"
            : "Este torneio não tem fase de racha configurada.")}
        {erro && (
          <Button variant="outline" className="ml-2" onClick={() => void carregar()}>
            Tentar novamente
          </Button>
        )}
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

  const mostrarNotas = canManage && config.mostrarNotas;
  const categoriaEspecial = config.equilibrios.includes("CATEGORIA") ? config.rotuloCategoria || "Categoria" : null;
  const salvo = () => { setModal(null); void carregar(); };
  const sorteados = times.filter(t=>t.faseId===faseId);
  const disponiveis = jogadores.filter(j=>!j.coringa && !j.timeId);
  const desfazer = async () => {
    if (!await confirmar({title:"Desfazer sorteio?",message:"Serão removidos os times "+sorteados.map(t=>t.nome).join(", ")+" e os coringas. Os jogadores reais continuarão no elenco, sem time.",confirmLabel:"Desfazer sorteio",variant:"destructive"})) return;
    await aplicar(async()=>{await api.fases.desfazerSorteio(faseId);setResultado(null);});
  };
  const sorteioAtivo = config.modoFormacaoTimes === "SORTEIO";

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black">Jogadores</h1>
          <p className="text-sm text-muted-foreground">{jogadores.length} jogador(es) no racha</p>
          {config.configuradoEm && (
            <p className="mt-1 text-xs text-muted-foreground">{resumoConfig(config)}</p>
          )}
        </div>
        {canManage && (
          <Button variant="outline" className="gap-2" onClick={() => setModal({ tipo: "config" })}>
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
          {sorteados.length ? <>
            <p className="text-sm text-muted-foreground">Para sortear novamente, desfaça o sorteio atual.</p>
            <Button variant="destructive" disabled={busy||loading} onClick={desfazer}>Desfazer sorteio</Button>
          </> : <>
            <p className="text-sm text-muted-foreground">Confira a composição antes de criar os times.</p>
            <Button className="gap-2" disabled={busy || loading || !disponiveis.length} onClick={()=>setModal({tipo:"sorteio"})}>
              <Shuffle className="h-4 w-4" /> Sortear times
            </Button>
          </>}
        </section>
      )}

      {resultado && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {resultado}
        </div>
      )}

      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="mr-auto font-semibold">Elenco</h2>
          {canManage && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              disabled={busy || loading}
              onClick={() =>
                void aplicar(() =>
                  api.fases.atualizarConfiguracaoRacha(faseId, { mostrarNotas: !mostrarNotas }),
                )
              }
            >
              {mostrarNotas ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {mostrarNotas ? "Ocultar notas" : "Mostrar notas"}
            </Button>
          )}
          {canManage && (
            <Button size="sm" className="gap-1" onClick={() => setModal({ tipo: "jogador" })}>
              <Plus className="h-4 w-4" /> Novo jogador
            </Button>
          )}
        </div>

        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : jogadores.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum jogador cadastrado.</p>
        ) : (
          <ul className="divide-y">
            {jogadores.map((jogador) => (
              <li key={jogador.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-[10rem] flex-1">
                  <p className="text-sm font-medium">{jogador.nome} {jogador.coringa && <span className="rounded bg-primary/10 px-2 py-1 text-xs text-primary">Coringa</span>}</p>
                  <p className="text-xs text-muted-foreground">
                    {jogador.posicao ?? "Sem posição"}
                    {jogador.categoria &&
                      categoriaEspecial &&
                      ` · ${categoriaEspecial}: ${jogador.categoria}`}
                  </p>
                </div>
                {mostrarNotas && (
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      Of. <Estrelas valor={jogador.notaOfensiva} rotulo="Ofensiva" tamanho="sm" />
                    </span>
                    <span className="flex items-center gap-1">
                      Def.{" "}
                      <Estrelas valor={jogador.notaDefensiva} rotulo="Defensiva" tamanho="sm" />
                    </span>
                  </div>
                )}
                <select
                  className="h-8 rounded-md border bg-background px-2 text-sm disabled:opacity-50"
                  value={jogador.timeId ?? ""}
                  disabled={!canManage || sorteioAtivo || busy}
                  onChange={(event) =>
                    void aplicar(() =>
                      api.fases.atualizarJogadorRacha(faseId, jogador.id, {
                        timeId: event.target.value || null,
                      }),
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
                      onClick={() => setModal({ tipo: "jogador", jogador })}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded p-1.5 text-muted-foreground hover:text-destructive"
                      title="Remover"
                      disabled={busy}
                      onClick={() =>
                        void aplicar(() => api.fases.removerJogadorRacha(faseId, jogador.id))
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

      {canManage && modal?.tipo === "sorteio" && (
        <ModalSortearRacha faseId={faseId} jogadoresPorTime={config.jogadoresPorTime}
          totalJogadores={disponiveis.length} onClose={()=>setModal(null)}
          onSorted={mensagem=>{setResultado(mensagem);salvo()}} />
      )}
      {canManage && modal?.tipo === "config" && (
        <ModalConfiguracaoRacha
          faseId={faseId}
          config={config}
          onClose={() => setModal(null)}
          onSaved={salvo}
        />
      )}

      {canManage && modal?.tipo === "jogador" && (
        <ModalJogadorRacha
          faseId={faseId}
          jogador={modal.jogador}
          categoriaEspecial={categoriaEspecial}
          onClose={() => setModal(null)}
          onSaved={salvo}
        />
      )}
    </div>
  );
}
