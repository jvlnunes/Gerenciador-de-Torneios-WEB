import { separarCatalogo, type Item } from "@/services/api/catalogo";
import { ordenarPublicos, separarMeus } from "@/services/api/publicos";
import type { Torneio } from "@/services/api/interfaces";
import { Trophy, Plus, MapPin, Calendar, Eye, Loader2, Radio, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { SiteHeader } from "@/components/site-header";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/services/utils";

import api from "@/services/api";
import { local } from "@/services/api/cliente";

function TournamentCard({
  t,
  canManage,
  publico,
}: {
  t: Torneio;
  canManage: boolean;
  publico: boolean;
}) {
  return (
    <article
      className="group flex flex-col rounded-2xl border-2 border-border bg-card overflow-hidden transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg cursor-pointer"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <Link
        to={`/torneios/${t.id}`}
        onClick={() => {
          if (publico) sessionStorage.setItem("origemPublica", t.id);
          else sessionStorage.removeItem("origemPublica");
        }}
        className="block flex-1 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <div className="relative h-32 shrink-0 overflow-hidden bg-muted">
          {t.bannerUrl ? (
            <img
              src={t.bannerUrl}
              alt={`Banner ${t.nome}`}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

          {t.aoVivo?.length ? (
            <Badge className="absolute top-3 right-3 bg-red-600 text-white gap-1">
              <Radio className="h-4 w-4" /> Ao vivo
            </Badge>
          ) : (
            <Badge variant="secondary" className="absolute top-3 right-3 bg-background text-foreground">
              {t.visibilidade === "PUBLICO" ? "Pública" : "Privada"}
            </Badge>
          )}

          <div className="absolute bottom-3 left-3">
            {t.logoUrl ? (
              <img
                src={t.logoUrl}
                alt={`Logo ${t.nome}`}
                className="h-12 w-12 rounded-xl object-cover border-2 border-white/40 shadow-md"
              />
            ) : (
              <div
                className="h-12 w-12 rounded-xl border-2 border-white/30 shadow-md grid place-items-center"
                style={{ background: "var(--gradient-primary)" }}
              >
                <Trophy className="h-5 w-5 text-white" />
              </div>
            )}
          </div>

          <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/10 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
            <span className="text-white text-sm font-bold bg-black/50 px-3 py-1.5 rounded-full backdrop-blur-sm flex items-center gap-1.5">
              {canManage ? (
                <>Gerenciar torneio</>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Ver torneio
                </>
              )}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-col flex-1 p-5">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-xl font-bold text-foreground leading-tight">
              {t.nome}
            </h3>
          </div>
          {t.descricao && (
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.descricao}</p>
          )}

          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
            {t.local && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {t.local}
              </span>
            )}
            {t.dataInicio && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />{" "}
                {new Date(t.dataInicio).toLocaleDateString("pt-BR")}
              </span>
            )}
          </div>
        </div>
      </Link>
      {!!t.aoVivo?.length && (
        <div className="border-t divide-y">
          {t.aoVivo.map((j) => (
            <Link key={j.id} to={`/partidas/${j.id}`} className="block px-5 py-3 hover:bg-muted">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>
                  {j.setsCasa + j.setsVisitante + 1}º set · Sets {j.setsCasa} × {j.setsVisitante}
                </span>
                <span className="text-primary">Acompanhar →</span>
              </div>
              <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-semibold text-sm">
                <span className="truncate">{j.timeCasa.nome}</span>
                <strong className="font-display text-xl tabular-nums">
                  {j.setAtualCasa} × {j.setAtualVisitante}
                </strong>
                <span className="truncate text-right">{j.timeVisitante.nome}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}

function TournamentGrid({ list, publico = false }: { list: Torneio[]; publico?: boolean }) {
  const { user } = useAuth();
  return (
    <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {list.map((t) => (
        <TournamentCard
          key={t.id}
          t={t}
          publico={publico}
          canManage={!publico && api.torneios.podeGerenciarTorneio(t, user)}
        />
      ))}
    </div>
  );
}

function SolicitarGerencia() {
  const [estado, setEstado] = useState<"parado" | "enviando" | "enviado" | "erro">("parado");
  const [mensagem, setMensagem] = useState<string | null>(null);

  const solicitar = async () => {
    setEstado("enviando");
    setMensagem(null);
    try {
      await api.request("/usuarios/solicitar-gerencia", { method: "POST" });
      setEstado("enviado");
    } catch (e) {
      setEstado("erro");
      setMensagem(e instanceof Error ? e.message : "Não foi possível enviar a solicitação");
    }
  };

  if (estado === "enviado") {
    return (
      <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
        Solicitação enviada. Assim que o acesso for liberado, você poderá criar torneios.
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-foreground">Você ainda não pode criar torneios</p>
        <p className="text-sm text-muted-foreground">Peça autorização a um administrador.</p>
        {mensagem && <p className="mt-1 text-sm text-destructive">{mensagem}</p>}
      </div>
      <Button onClick={solicitar} disabled={estado === "enviando"} className="shrink-0 gap-2">
        {estado === "enviando" && <Loader2 className="h-4 w-4 animate-spin" />}
        Pedir autorização para criar torneios
      </Button>
    </div>
  );
}

export default function TorneiosListPage({ publicos = false }: { publicos?: boolean }) {
  const { user } = useAuth();
  const [lista, setLista] = useState<Torneio[]>([]);
  const [outros, setOutros] = useState<Torneio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tentativa, repetir] = useState(0);
  const criar = user?.perfil === "ADMIN" || user?.perfil === "GERENTE";
  const usuario = user?.id;
  const admin = user?.perfil === "ADMIN";
  const jogos = lista.reduce((n, t) => n + (t.aoVivo?.length ?? 0), 0);

  useEffect(() => {
    let ativo = true;
    let carregando = false;
    const controle = new AbortController();
    async function carregar() {
      if (carregando) return;
      carregando = true;
      try {
        if (publicos) {
          const controller = new AbortController();
          const cancelar = () => controller.abort();
          controle.signal.addEventListener("abort", cancelar);
          const limite = setTimeout(cancelar, 8000);
          try {
            const dados = await api.request<Torneio[]>("/torneios/publicos", {
              signal: controller.signal,
              cache: "no-store",
            });
            if (ativo) {
              if(local && dados.some(t=>t.fonte==="superliga-masculina-2026-27")) {
                const liga=dados.find(t=>t.fonte==="superliga-masculina-2026-27")!
                void api.times.listarPorTorneio(liga.id).catch(()=>{})
              }
              setLista(ordenarPublicos(dados));
              setError("");
            }
          } finally {
            clearTimeout(limite);
            controle.signal.removeEventListener("abort", cancelar);
          }
        } else if (usuario) {
          const torneios = await api.torneios.listarTorneios();
          const itens = local
            ? []
            : await api.request<Item[]>("/offline/torneios/catalogo").catch(() => {
                if (ativo) setError("Não foi possível consultar os torneios sincronizados.");
                return [];
              });
          if (!ativo) return;
          const { vinculados, visitantes } = separarCatalogo(itens, usuario);
          const { meus, outros } = separarMeus([...torneios, ...vinculados], usuario, local, admin);
          setLista(meus);
          setOutros(admin ? [...outros, ...visitantes] : []);
        }
      } catch {
        if (!ativo) return;
        if (publicos && local) {
          const copia = await import("../../local/superliga")
            .then((m) => m.superliga())
            .catch(() => null);
          if (!ativo) return;
          setLista(copia ? [copia.torneio] : []);
          setError(
            copia
              ? "Sem conexão com o servidor. A Superliga está disponível offline."
              : "Não foi possível carregar os torneios.",
          );
        } else {
          setLista([]);
          setError("Não foi possível atualizar os torneios.");
        }
      } finally {
        carregando = false;
        if (ativo) setLoading(false);
      }
    }
    setLista([]);
    setOutros([]);
    setLoading(true);
    setError("");
    void carregar();
    const atualizar = () => {
      if (!document.hidden) void carregar();
    };
    const timer = publicos ? setInterval(atualizar, 15000) : undefined;
    if (publicos) window.addEventListener("online", atualizar);
    return () => {
      ativo = false;
      controle.abort();
      clearInterval(timer);
      window.removeEventListener("online", atualizar);
    };
  }, [publicos, usuario, admin, tentativa]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <SiteHeader />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="container mx-auto px-4 py-6 sm:py-10">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Torneios</h1>
            {!publicos && criar && (
              <Button asChild>
                <Link to="/torneios/novo">
                  <Plus className="h-4 w-4" />
                  Novo torneio
                </Link>
              </Button>
            )}
          </div>
          <nav
            aria-label="Listas de torneios"
            className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:max-w-md"
          >
            {[
              { to: "/torneios", label: "Meus torneios", Icon: Trophy },
              { to: "/torneios/publicos", label: "Públicos e ao vivo", Icon: Radio },
            ].map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                end
                to={to}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-1 text-center text-xs font-semibold sm:text-sm",
                    isActive
                      ? "bg-background text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </nav>
          {publicos && jogos > 0 && (
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold">
              <span className="h-2 w-2 rounded-full bg-red-600" />
              {jogos === 1 ? "1 partida ao vivo" : jogos + " partidas ao vivo"}
            </p>
          )}
          {!publicos && !local && user?.perfil === "USUARIO" && <SolicitarGerencia />}
          {error && (
            <div
              role="status"
              className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"
            >
              {error}
              <Button variant="outline" size="sm" onClick={() => repetir((v) => v + 1)}>
                <RefreshCw className="h-4 w-4" />
                Tentar novamente
              </Button>
            </div>
          )}
          {loading ? (
            <div className="mt-6 h-60 animate-pulse rounded-xl bg-muted" />
          ) : lista.length ? (
            <TournamentGrid list={lista} publico={publicos} />
          ) : (
            !error && (
              <div className="mt-8 rounded-2xl border-2 border-dashed px-4 py-12 text-center">
                <Trophy className="mx-auto h-10 w-10 text-muted-foreground/50" />
                <h2 className="mt-4 font-display text-2xl font-bold">
                  {publicos
                    ? "Nenhum torneio público no momento"
                    : usuario
                      ? "Você ainda não organiza torneios"
                      : "Entre para ver seus torneios"}
                </h2>
                {!publicos && (
                  <Button className="mt-5" asChild>
                    <Link
                      to={!usuario ? "/login" : criar ? "/torneios/novo" : "/torneios/publicos"}
                    >
                      {!usuario ? "Entrar" : criar ? "Criar torneio" : "Ver torneios públicos"}
                    </Link>
                  </Button>
                )}
              </div>
            )
          )}
          {!loading && !publicos && admin && outros.length > 0 && (
            <details className="mt-8 border-t pt-5">
              <summary className="cursor-pointer font-semibold">
                Administração · Outros torneios ({outros.length})
              </summary>
              <TournamentGrid list={outros} />
            </details>
          )}
        </div>
      </main>
    </div>
  );
}
