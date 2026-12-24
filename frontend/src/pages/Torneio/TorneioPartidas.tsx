import { ModalEmprestimosRacha } from "@/components/racha/ModalEmprestimosRacha";
import { PainelSuico } from "./components/PainelSuico";
import { PainelGeracaoRacha } from "./components/PainelGeracaoRacha";
import type { Torneio, Partida, Time, FaseTorneio } from "@/services/api/interfaces";
import { useEffect, useState, useCallback } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { ModalCriarPartida } from "@/pages/Torneio/modals/ModalCriarPartida";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";
import { cn } from "@/services/utils";
import { calcularResultadosSets, type ResultadoSet } from "@/pages/Partida/utils/LogicaPartida";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { ModalShell } from "@/components/ui/modal-shell";
import { RegrasTorneioForm } from "@/components/torneio/RegrasTorneioForm";

import {
  Plus, Loader2, Swords, Trophy, Play, Clock,
  CheckCircle2, MapPin, Trash2,
  ChevronDown, Pencil, X,
} from "lucide-react";

interface TorneioCtx {
  torneio: Torneio;
  torneioId: string;
  liveCount: number;
  canManage: boolean;
}

const matchStatusColor: Record<string, string> = {
  AGENDADA: "bg-muted text-muted-foreground",
  AQUECIMENTO: "bg-amber-100 text-amber-700 border-amber-200",
  AO_VIVO: "bg-green-100 text-green-700 border-green-200",
  FINALIZADA: "bg-secondary text-secondary-foreground",
};

const matchStatusLabel: Record<string, string> = {
  AGENDADA: "Agendada",
  AQUECIMENTO: "Aquecimento",
  AO_VIVO: "Ao vivo",
  FINALIZADA: "Finalizada",
};

/* ── Escudo do time ──────────────────────────────────────── */
function EscudoTime({ url, nome }: { url?: string | null; nome?: string }) {
  return (
    <span className="h-6 w-6 rounded-md overflow-hidden shrink-0 bg-muted border border-border grid place-items-center">
      {url ? (
        <img src={url} alt={nome ?? ""} className="h-full w-full object-cover" />
      ) : (
        <span className="text-[9px] font-black text-muted-foreground">{nome?.[0]?.toUpperCase() ?? "?"}</span>
      )}
    </span>
  );
}

/* ── Match Card ──────────────────────────────────────────── */
function MatchCard({
  match,
  canManage,
  resultadosSets,
  onStart,
  onEmprestimos,
  onDelete,
  onOpen,
}: {
  match: Partida;
  canManage: boolean;
  resultadosSets?: ResultadoSet[];
  onStart: () => void;
  onEmprestimos?: () => void;
  onDelete: () => void;
  onOpen: () => void;
}) {
  const isLive = match.status === "AO_VIVO";
  const isFinished = match.status === "FINALIZADA";
  const isScheduled = match.status === "AGENDADA" || match.status === "AQUECIMENTO";

  return (
    <div className={cn(
      "rounded-2xl border-2 bg-card overflow-hidden shadow-sm transition-all",
      isLive ? "border-green-300 shadow-green-100" : "border-border hover:border-primary/30"
    )}>
      {isLive && <div className="h-1 w-full bg-gradient-to-r from-green-400 to-green-600" />}

      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          {match.rodada && <span className="text-xs font-bold">R{match.rodada}</span>}
          <Badge className={cn("text-xs border", matchStatusColor[match.status])}>
            {isLive && <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse mr-1.5 inline-block" />}
            {matchStatusLabel[match.status] ?? match.status}
          </Badge>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {match.agendadoPara && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {new Date(match.agendadoPara).toLocaleString("pt-BR", {
                  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                })}
              </span>
            )}
            {match.local && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {match.local}
              </span>
            )}
          </div>
        </div>

        <div
          className={cn("flex items-center gap-3", (isLive || isFinished) && "cursor-pointer")}
          onClick={(isLive || isFinished) ? onOpen : undefined}
        >
          <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
            <p className="font-display font-bold text-foreground truncate">{match.nomeTimeCasa}</p>
            <EscudoTime url={match.logoTimeCasa} nome={match.nomeTimeCasa} />
          </div>

          {isScheduled ? (
            <div className="px-4 py-2 rounded-xl bg-muted text-center min-w-[4rem]">
              <span className="font-display text-lg font-black text-muted-foreground">vs</span>
            </div>
          ) : isFinished ? (
            <div
              className="px-4 py-2 rounded-xl text-center min-w-[5rem]"
              style={{ background: "linear-gradient(135deg, #0a0a0a, #0a3d1f)" }}
            >
              <span className="font-display text-2xl font-black text-white">
                {match.setsCasa} × {match.setsVisitante}
              </span>
            </div>
          ) : (
            <div
              className="px-4 py-2 rounded-xl text-center min-w-[5rem]"
              style={{ background: "linear-gradient(135deg, #0a0a0a, #0a3d1f)" }}
            >
              <span className="font-display text-2xl font-black text-white">
                {match.setAtualCasa} – {match.setAtualVisitante}
              </span>
            </div>
          )}

          <div className="flex-1 flex items-center justify-start gap-2 min-w-0">
            <EscudoTime url={match.logoTimeVisitante} nome={match.nomeTimeVisitante} />
            <p className="font-display font-bold text-foreground truncate">{match.nomeTimeVisitante}</p>
          </div>
        </div>

        {/* Placar de cada set, só para partidas finalizadas */}
        {isFinished && resultadosSets && resultadosSets.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5 mt-3">
            {resultadosSets.map((r, i) => (
              <div key={i} className="flex flex-col items-center px-2 py-1 rounded-lg bg-muted border border-border">
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                  Set {i + 1}
                </span>
                <span className="text-xs font-black text-foreground tabular-nums">
                  {r.casa}-{r.visitante}
                </span>
              </div>
            ))}
          </div>
        )}

        {canManage && onEmprestimos && !isFinished && <Button size="sm" variant="outline" className="mt-3 w-full" onClick={onEmprestimos}>Empréstimos · {match.setsCasa+match.setsVisitante+1}º set</Button>}
        {!canManage && isFinished && <Button onClick={onOpen} variant="outline" className="mt-3 w-full">Ver resultado e pontos</Button>}
        {!canManage && isLive && <Button onClick={onOpen} className="mt-3 w-full">Acompanhar ao vivo</Button>}
        {canManage && (
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border">
            {isScheduled && (
              <Button size="sm" onClick={onStart} className="flex-1 gap-1.5 h-9">
                <Play className="h-3.5 w-3.5" /> Iniciar
              </Button>
            )}
            {isLive && (
              <Button size="sm" onClick={onOpen} className="flex-1 gap-1.5 h-9">
                <Swords className="h-3.5 w-3.5" /> Gerenciar
              </Button>
            )}
            {isFinished && (
              <Button size="sm" variant="outline" onClick={onOpen} className="flex-1 gap-1.5 h-9">
                <CheckCircle2 className="h-3.5 w-3.5" /> Ver resultado
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={onDelete}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive h-9 px-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────── */
export default function TorneioPartidas() {
  const { torneio, torneioId, canManage } = useOutletContext<TorneioCtx>();
  const navigate = useNavigate();

  const [matches, setMatches] = useState<Partida[]>([]);
  const [fases, setFases] = useState<FaseTorneio[]>([]);
  const [emprestimos,setEmprestimos]=useState<Partida|null>(null);
  const [teams, setTeams] = useState<Time[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);
  const superliga=torneio.fonte==="superliga-masculina-2026-27";
  const [rodada,setRodada]=useState(0);
  const [showFinished, setShowFinished] = useState(superliga);
  const [showRegras, setShowRegras] = useState(false);

  const [resultadosPorPartida, setResultadosPorPartida] = useState<Record<string, ResultadoSet[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ms, ts, fs] = await Promise.all([
        api.partidas.listarPorTorneio(torneioId),
        api.times.listarPorTorneio(torneioId),
        api.torneios.listarFases(torneioId),
      ]);
      setFases(fs);
      setMatches(ms);
      setTeams(ts);

      const finalizadas = ms.filter((m) => m.status === "FINALIZADA");
      const entradas = await Promise.all(
        finalizadas.map(async (m) => {
          if (m.sets?.length) return [m.id,m.sets] as const;
          const eventos = await api.partidas.listarEventos(m.id);
          const totalSets = m.setsCasa + m.setsVisitante;
          return [m.id, calcularResultadosSets(totalSets, eventos)] as const;
        })
      );
      setResultadosPorPartida(Object.fromEntries(entradas));
    } finally {
      setLoading(false);
    }
  }, [torneioId]);

  useEffect(() => { load(); }, [load]);

  const handleStart = async (matchId: string) => {
    setStarting(matchId);
    try {
      const updated = await api.partidas.comecaPartida(matchId);
      setMatches((prev) => prev.map((m) => m.id === matchId ? updated : m));
      navigate(`/partidas/${matchId}`);
    } finally { setStarting(null); }
  };

  const confirm = useConfirm();

  const deleteMatch = async (matchId: string) => {
    const ok = await confirm({
      title: "Excluir partida?",
      message: "Todos os eventos e estatísticas desta partida serão perdidos.",
      variant: "destructive",
    });
    if (!ok) return;
    await api.partidas.removerPartida(matchId);
    setMatches((prev) => prev.filter((m) => m.id !== matchId));
  };

  const exibidas = matches.filter(m=>!rodada || m.rodada===rodada);
  const live = exibidas.filter((m) => m.status === "AO_VIVO");
  const scheduled = exibidas.filter((m) => m.status === "AGENDADA" || m.status === "AQUECIMENTO");
  const finished = exibidas.filter((m) => m.status === "FINALIZADA");
  const faseRacha = fases.find((fase) => fase.tipo === "RACHA");

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {emprestimos && <ModalEmprestimosRacha partida={emprestimos} onClose={()=>setEmprestimos(null)} />}
      {showCreate && (
        <ModalCriarPartida
          tournamentId={torneioId}
          teams={teams}
          onCreated={(m) => { setMatches((prev) => [...prev, m]); setShowCreate(false); }}
          onClose={() => setShowCreate(false)}
        />
      )}
      {showRegras && (
        <ModalShell
          onClose={() => setShowRegras(false)}
          contentClassName="max-w-2xl w-full max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-2xl"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-foreground">Regras da partida</h2>
            <button
              onClick={() => setShowRegras(false)}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <RegrasTorneioForm racha={torneio.tipo==="RACHA"} torneioId={torneioId} canManage={canManage} />
        </ModalShell>
      )}

      <div className="flex flex-wrap gap-3 items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-black text-foreground">Partidas</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {torneio.nome} ·{" "}
            {matches.length === 0
              ? "Nenhuma partida"
              : `${matches.length} partida${matches.length !== 1 ? "s" : ""} · ${live.length} ao vivo`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManage && (
            <Button variant="outline" onClick={() => setShowRegras(true)} className="gap-1.5">
              <Pencil className="h-4 w-4" /> Editar regras
            </Button>
          )}
          {canManage && (!fases.length || !fases.every(f=>f.tipo==="SUICO")) && teams.length >= 2 && (
            <Button onClick={() => setShowCreate(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Nova partida
            </Button>
          )}
        </div>
      </div>

      {fases.filter(f=>f.tipo==="SUICO").map(f=><PainelSuico key={f.id} fase={f} times={teams} jogos={matches.filter(m=>m.faseId===f.id)} gerenciar={canManage} atualizar={load}/>)}
      {torneio.tipo === "RACHA" && faseRacha && (
        <PainelGeracaoRacha
          fase={faseRacha}
          times={teams}
          canManage={canManage}
          onMudou={() => void load()}
        />
      )}
      {superliga && (
        <select aria-label="Rodada" className="mb-5 bg-background border rounded p-2 w-full text-sm" value={rodada} onChange={e=>setRodada(+e.target.value)}>
          <option value={0}>Todas as rodadas</option>
          {Array.from({length:22},(_,i)=><option key={i} value={i+1}>Rodada {i+1} · {i<11?"Turno":"Returno"}</option>)}
        </select>
      )}
      {!loading && teams.length < 2 && canManage && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 text-sm text-amber-800 dark:text-amber-300">
          Cadastre pelo menos 2 times na aba <strong>Times</strong> para criar partidas.
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-border py-20 text-center">
          <Swords className="mx-auto h-10 w-10 text-muted-foreground/30" />
          <h2 className="mt-4 font-display text-2xl font-bold text-foreground">Nenhuma partida ainda</h2>
          <p className="mt-2 text-sm text-muted-foreground max-w-xs mx-auto">
            {teams.length < 2
              ? "Cadastre pelo menos 2 times para criar partidas."
              : "Crie a primeira partida para registrar pontos ao vivo."}
          </p>
          {canManage && (!fases.length || !fases.every(f=>f.tipo==="SUICO")) && teams.length >= 2 && (
            <Button className="mt-6 gap-2" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" /> Criar primeira partida
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {live.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-green-600 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" /> Ao vivo
              </h2>
              {live.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  onEmprestimos={faseRacha ? ()=>setEmprestimos(m) : undefined}
                  canManage={canManage}
                  onStart={() => handleStart(m.id)}
                  onDelete={() => deleteMatch(m.id)}
                  onOpen={() => navigate(`/partidas/${m.id}`)}
                />
              ))}
            </section>
          )}

          {finished.length > 0 && (
            <section className="space-y-3">
              <button
                onClick={() => setShowFinished((s) => !s)}
                className="w-full flex items-center justify-between font-display text-sm font-bold uppercase tracking-widest text-muted-foreground"
              >
                <span className="flex items-center gap-2">
                  <Trophy className="h-3.5 w-3.5" /> Finalizadas ({finished.length})
                </span>
                <ChevronDown className={cn("h-4 w-4 transition-transform", showFinished && "rotate-180")} />
              </button>

              {showFinished && finished.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  onEmprestimos={faseRacha ? ()=>setEmprestimos(m) : undefined}
                  canManage={canManage}
                  resultadosSets={resultadosPorPartida[m.id]}
                  onStart={() => handleStart(m.id)}
                  onDelete={() => deleteMatch(m.id)}
                  onOpen={() => navigate(`/partidas/${m.id}`)}
                />
              ))}
            </section>
          )}
          {scheduled.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-muted-foreground">
                Agendadas
              </h2>
              {scheduled.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  onEmprestimos={faseRacha ? ()=>setEmprestimos(m) : undefined}
                  canManage={canManage}
                  onStart={() => handleStart(m.id)}
                  onDelete={() => deleteMatch(m.id)}
                  onOpen={() => navigate(`/partidas/${m.id}`)}
                />
              ))}
              {starting && (
                <div className="text-center py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary inline-block" />
                </div>
              )}
            </section>
          )}

        </div>
      )}
    </div>
  );
}
