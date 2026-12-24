import { corDoTexto } from "@/services/contraste"
import { toast } from "sonner"
import type { Time, Jogador, Torneio } from "@/services/api/interfaces"
import { useEffect, useState, useCallback, useRef } from "react"
import { useParams, useNavigate } from "react-router-dom"
import api from "@/services/api"
import { local } from "@/services/api/cliente"
import { alteracoesIdentidade } from "./identidade"
import { SiteHeader } from "@/components/site-header"
import { useAuth } from "@/hooks/use-auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/services/utils"
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ModalJogador } from "@/components/ModalJogador";
import { Checkbox } from "@/components/ui/checkbox";
import { CampoImagem } from "@/components/CampoImagem";

import {
  Plus, Loader2, Users, Check, AlertCircle, Instagram, Phone, Globe, Facebook,
  MessageCircle, Mail, Palette, Save, ChevronLeft, Shield, LayoutGrid, ChevronDown,
} from "lucide-react"

type Tab = "elenco" | "identidade"
type IndicePosicao = 0 | 1 | 2 | 3 | 4 | 5

interface TitularNaQuadra {
  jogadorId: string
  indicePosicao: IndicePosicao
}

function proximoCamisa(players: Jogador[]): number {
  const used = new Set(players.map((p) => p.numeroCamisa).filter(Boolean) as number[])
  let n = 1
  while (used.has(n)) n++
  return n
}

const ORDEM_SLOTS: IndicePosicao[] = [0, 3, 2, 4, 1, 5]
const LABEL_SLOT: Record<number, string> = { 0: "5", 1: "1 · Saque", 2: "6", 3: "4", 4: "3", 5: "2" }

function QuadraFormacao({
  titulares,
  jogadores,
  cor,
  onTrocar,
}: {
  titulares: TitularNaQuadra[]
  jogadores: Jogador[]
  cor: string
  onTrocar: (a: IndicePosicao, b: IndicePosicao) => void
}) {
  const [selecionado, setSelecionado] = useState<IndicePosicao | null>(null)
  const quadraRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selecionado === null) return
    const cancelarFora = (e: PointerEvent) => {
      if (!quadraRef.current?.contains(e.target as Node)) setSelecionado(null)
    }
    document.addEventListener("pointerdown", cancelarFora)
    return () => document.removeEventListener("pointerdown", cancelarFora)
  }, [selecionado])

  const getJogador = (indice: IndicePosicao) => {
    const t = titulares.find((t) => t.indicePosicao === indice)
    return t ? jogadores.find((j) => j.id === t.jogadorId) : undefined
  }

  const tocar = (indice: IndicePosicao) => {
    if (selecionado === null) {
      if (getJogador(indice)) setSelecionado(indice)
      return
    }
    if (selecionado === indice) {
      setSelecionado(null)
      return
    }
    onTrocar(selecionado, indice)
    setSelecionado(null)
  }

  return (
    <div
      ref={quadraRef}
      className="relative overflow-hidden rounded-2xl border-4 border-white shadow-inner"
      style={{ background: "#E89D78", aspectRatio: "1 / 1" }}
    >
      <div className="absolute bottom-0 right-0 top-0 z-20 w-[3px] bg-white shadow-[0_0_6px_rgba(0,0,0,0.4)]">
        <div className="absolute -left-[5px] -top-1 h-3 w-3 rounded-full border border-white bg-red-500" />
        <div className="absolute -bottom-1 -left-[5px] h-3 w-3 rounded-full border border-white bg-red-500" />
      </div>
      <div className="absolute bottom-0 right-[33.33%] top-0 z-0 w-[2px] bg-white/50" />

      <div className="relative z-10 grid h-full grid-cols-[2fr_1fr] grid-rows-3 gap-1 p-1.5">
        {ORDEM_SLOTS.map((indice) => {
          const jogador = getJogador(indice)
          const ativo = selecionado === indice
          const destino = selecionado !== null && !ativo

          return (
            <button
              key={indice}
              type="button"
              onClick={() => tocar(indice)}
              className={cn(
                "relative flex min-h-0 flex-col items-center justify-center rounded-lg transition-all",
                !jogador && "m-0.5 border border-dashed border-white/25",
                destino && "bg-white/25 ring-2 ring-white/70",
                ativo && "bg-white/30 ring-2 ring-yellow-300",
              )}
            >
              <span
                className={cn(
                  "absolute left-1 top-0.5 text-[8px] font-black tracking-wide",
                  indice === 1 ? "text-yellow-300" : "text-white/40",
                )}
              >
                {LABEL_SLOT[indice]}
              </span>

              {jogador ? (
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-full border-2 border-white text-xs font-black text-white shadow-md",
                      indice === 1 && "ring-2 ring-yellow-300 ring-offset-1 ring-offset-transparent",
                    )}
                    style={{ background: cor, color:corDoTexto(cor) }}
                  >
                    {jogador.numeroCamisa ?? "?"}
                  </div>
                  <span className="mt-0.5 max-w-[48px] truncate rounded bg-black/30 px-1 py-0.5 text-center text-[8px] font-bold text-white">
                    {jogador.nome.split(" ")[0]}
                  </span>
                </div>
              ) : (
                <span className="text-[9px] text-white/25">vazio</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Linha de jogador editável ──────────────────────────── */
function PlayerRow({
  jogador,
  isTitular,
  canManage,
  onEdit,
  onToggleTitular,
}: {
  jogador: Jogador
  isTitular: boolean
  canManage: boolean
  onEdit: () => void
  onToggleTitular: (marcar: boolean) => void
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border px-2 py-2 transition-colors",
        isTitular ? "border-primary/25 bg-primary/[0.04]" : "border-border bg-card",
      )}
    >
      <Checkbox
        checked={isTitular}
        disabled={!canManage}
        onCheckedChange={(value) => onToggleTitular(value === true)}
        aria-label={`${jogador.nome} é titular`}
        className="h-5 w-5"
      />
      <span
        className={cn(
          "grid h-6 w-6 shrink-0 place-items-center rounded-lg font-mono text-xs font-black",
          isTitular ? "text-white" : "bg-muted text-muted-foreground",
        )}
        style={isTitular ? { background: "var(--color-primary)" } : undefined}
      >
        {jogador.numeroCamisa ?? "–"}
      </span>
      <button
        type="button"
        onClick={onEdit}
        disabled={!canManage}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <span className="block truncate text-sm font-semibold text-foreground">{jogador.nome}</span>
        <span className="block text-xs text-muted-foreground">{jogador.posicao ?? "Sem posição"}</span>
      </button>
    </div>
  )
}

/* ─── Aba Elenco + Formação ──────────────────────────────── */
function ElencoRacha({ time, gerenciar }: { time: Time; gerenciar: boolean }) {
  const navigate = useNavigate()
  const [jogadores, setJogadores] = useState<Jogador[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    let ativo = true
    api.times.listarJogadores(time.id)
      .then(lista => { if (ativo) setJogadores(lista) })
      .catch(() => { if (ativo) setErro(true) })
    return () => { ativo = false }
  }, [time.id])
  if (erro) return <p role="alert">Não foi possível carregar o elenco.</p>
  if (!jogadores) return <Loader2 className="h-5 w-5 animate-spin" />
  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Elenco ({jogadores.length})</h2>
        {gerenciar && <Button size="sm" onClick={() => navigate(`/torneios/${time.torneioId}/times/${time.id}?aba=formacao`)}>Editar formação em quadra</Button>}
      </div>
      {!jogadores.length && <p className="mt-3 text-sm text-muted-foreground">Nenhum jogador neste time.</p>}
      <ul className="divide-y">
        {jogadores.map(j => <li key={j.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
          <span className="font-medium">{j.nome}</span>
          <span className="text-muted-foreground">{j.posicao || "Sem posição"}</span>
        </li>)}
      </ul>
    </section>
  )
}

function TabElencoFormacao({ time, canManage }: { time: Time; canManage: boolean }) {
  const [players, setPlayers] = useState<Jogador[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [titularesQuadra, setTitularesQuadra] = useState<TitularNaQuadra[]>([])
  const [modal, setModal] = useState<{ jogador?: Jogador } | null>(null)
  const confirm = useConfirm()

  const cor = time.corPrimaria || "var(--color-primary)"

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const jogs = await api.times.listarJogadores(time.id)
      setPlayers(jogs)

      const comPosicao = jogs.filter((j) => (j.titular || (time.tipo === "RACHA" && j.coringa)) && j.indicePosicao != null)
      if (comPosicao.length > 0) {
        setTitularesQuadra(
          comPosicao.map((j) => ({
            jogadorId: j.id,
            indicePosicao: j.indicePosicao as IndicePosicao,
          })),
        )
      } else {
        setTitularesQuadra(
          jogs.filter((j) => j.titular || (time.tipo === "RACHA" && j.coringa)).slice(0, 6).map((j, i) => ({
            jogadorId: j.id,
            indicePosicao: i as IndicePosicao,
          })),
        )
      }
    } finally {
      setLoading(false)
    }
  }, [time.id, time.tipo])
  useEffect(() => { void load() }, [load])

  const titularIds = new Set(titularesQuadra.map((t) => t.jogadorId))
  const titulares = players.filter((p) => titularIds.has(p.id))

  const reservas = players.filter((p) => !titularIds.has(p.id))

  const trocarPosicoes = (a: IndicePosicao, b: IndicePosicao) => {
    setTitularesQuadra((prev) => {
      const next = prev.map((t) => ({ ...t }))
      const ta = next.find((t) => t.indicePosicao === a)
      const tb = next.find((t) => t.indicePosicao === b)
      if (!ta) return prev
      if (tb) {
        const jogadorId = ta.jogadorId
        ta.jogadorId = tb.jogadorId
        tb.jogadorId = jogadorId
      } else {
        ta.indicePosicao = b
      }
      return next
    })
  }

  const alternarTitular = (jogador: Jogador, marcar: boolean) => {
    if (!marcar) {
      setTitularesQuadra((prev) => prev.filter((t) => t.jogadorId !== jogador.id))
      return
    }
    if (titularesQuadra.length >= 6) {
      toast.error("Máximo de 6 titulares. Desmarque um antes.")
      return
    }
    const livre = ([0, 1, 2, 3, 4, 5] as IndicePosicao[]).find(
      (slot) => !titularesQuadra.some((t) => t.indicePosicao === slot),
    )
    if (livre !== undefined) {
      setTitularesQuadra((prev) => [...prev, { jogadorId: jogador.id, indicePosicao: livre }])
    }
  }

  const excluirJogador = async (id: string): Promise<boolean> => {
    const jogador = players.find((p) => p.id === id)
    const ok = await confirm({
      title: "Excluir jogador?",
      message: `${jogador?.nome ?? "Este jogador"} será removido do time. Esta ação não pode ser desfeita.`,
      variant: "destructive",
    })
    if (!ok) return false
    try {
      await api.times.removerJogador(time.id, id)
      setPlayers((prev) => prev.filter((p) => p.id !== id))
      setTitularesQuadra((prev) => prev.filter((t) => t.jogadorId !== id))
      return true
    } catch (e) {
      toast.error(`Não foi possível excluir o jogador: ${(e as Error).message}`)
      return false
    }
  }

  const jogadorModal = modal?.jogador

  const salvarFormacao = async () => {
    setSaving(true)
    try {
      const atualizados = await Promise.all(
        players.map((p) => {
          const t = titularesQuadra.find((t) => t.jogadorId === p.id)
          return api.times.atualizarJogador(time.id, p.id, {
            titular: !!t,
            indicePosicao: t ? t.indicePosicao : null,
          })
        }),
      )
      setPlayers(atualizados)
      toast.success("Formação salva")
    } catch (e) {
      toast.error("Erro ao salvar formação: " + (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
        <section className="min-w-0 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-foreground">
            <LayoutGrid className="h-3 w-3 text-primary" />
            Formação ({titularesQuadra.length}/6)
          </h3>
          {canManage && (
            <button
              onClick={salvarFormacao}
              disabled={saving}
              className="flex items-center gap-1 text-[11px] font-semibold text-primary disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              Salvar
            </button>
          )}
        </div>

        <div className="mx-auto w-full max-w-[320px]">
          <QuadraFormacao
            titulares={titularesQuadra}
            jogadores={players}
            cor={cor}
            onTrocar={trocarPosicoes}
          />
        </div>
        {canManage && (
          <p className="text-center text-[10px] text-muted-foreground">
            Toque em um jogador e depois em outro para trocar.
          </p>
        )}
        </section>

        <section className="min-w-0 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-foreground">
            <Users className="h-3 w-3 text-primary" />
            Elenco ({players.length})
          </h3>
          {canManage && (
            <Button size="sm" onClick={() => setModal({})} className="h-7 gap-1 px-2 text-xs">
              <Plus className="h-3 w-3" /> Novo
            </Button>
          )}
        </div>

        {players.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border py-8 text-center">
            <Users className="mx-auto h-6 w-6 text-muted-foreground/30" />
            <p className="mt-2 text-xs font-semibold text-foreground">Nenhum jogador</p>
          </div>
        ) : (
          <div className="space-y-3">
            {titulares.length > 0 && (
              <div className="space-y-1">
                <p className="px-1 text-[9px] font-bold uppercase tracking-widest text-primary">Titulares</p>
                {titulares.map((p) => (
                  <PlayerRow
                    key={p.id}
                    jogador={p}
                    isTitular
                    canManage={canManage}
                    onEdit={() => setModal({ jogador: p })}
                    onToggleTitular={(marcar) => alternarTitular(p, marcar)}
                  />
                ))}
              </div>
            )}
            {reservas.length > 0 && (
              <div className="space-y-1">
                <p className="px-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Reservas</p>
                {reservas.map((p) => (
                  <PlayerRow
                    key={p.id}
                    jogador={p}
                    isTitular={false}
                    canManage={canManage}
                    onEdit={() => setModal({ jogador: p })}
                    onToggleTitular={(marcar) => alternarTitular(p, marcar)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
        </section>
      </div>

      {modal && (
        <ModalJogador
          teamId={time.id}
          jogador={modal.jogador}
          sugestaoNumero={proximoCamisa(players)}
          onClose={() => setModal(null)}
          onSaved={(j, novo) => {
            setPlayers((prev) =>
              novo ? [...prev, j] : prev.map((p) => (p.id === j.id ? { ...p, ...j } : p))
            );
            setModal(null);
          }}
          onDelete={
            jogadorModal
              ? async () => {
                  if (await excluirJogador(jogadorModal.id)) setModal(null)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

/* ─── Aba: Identidade ────────────────────────────────────── */
function TabIdentidade({
  time,
  canManage,
  onSaved,
}: {
  time: Time
  canManage: boolean
  onSaved: (t: Time) => void
}) {
  const [nome, setNome] = useState(time.nome)
  const [logoUrl, setLogoUrl] = useState(time.logoUrl ?? "")
  const [bannerUrl, setBannerUrl] = useState(time.bannerUrl ?? "")
  const [corPrimaria, setCorPrimaria] = useState(time.corPrimaria ?? "#00843D")
  const [corSecundaria, setCorSecundaria] = useState(time.corSecundaria ?? "#ffffff")
  const [email, setEmail] = useState(time.email ?? "")
  const [telefone, setTelefone] = useState(time.telefone ?? "")
  const [instagram, setInstagram] = useState(time.instagram ?? "")
  const [whatsapp, setWhatsapp] = useState(time.whatsapp ?? "")
  const [facebook, setFacebook] = useState(time.facebook ?? "")
  const [site, setSite] = useState(time.site ?? "")
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [contatosAbertos, setContatosAbertos] = useState(false)

  const handleSave = async () => {
    if (!nome.trim()) { setError("Nome é obrigatório"); return }
    setSaving(true); setError(null)
    try {
      const dados = alteracoesIdentidade(time, {
        nome, logoUrl, bannerUrl, corPrimaria, corSecundaria,
        email, telefone, instagram, whatsapp, facebook, site,
      })
      if (Object.keys(dados).length) onSaved(await api.times.atualizar(time.id, dados))
      setSuccess(true)
      setTimeout(() => setSuccess(false), 2500)
    } catch (e) {
      setError((e as Error).message)
    } finally { setSaving(false) }
  }

  const cor = corPrimaria || "#00843D"

  const CONTACT_FIELDS = [
    { icon: Mail, label: "E-mail", value: email, onChange: setEmail, placeholder: "time@email.com", type: "email" },
    { icon: Phone, label: "Telefone", value: telefone, onChange: setTelefone, placeholder: "(00) 00000-0000", type: "tel" },
    { icon: Instagram, label: "Instagram", value: instagram, onChange: setInstagram, placeholder: "https://instagram.com/time", type: "url" },
    { icon: MessageCircle, label: "WhatsApp", value: whatsapp, onChange: setWhatsapp, placeholder: "https://wa.me/55...", type: "url" },
    { icon: Facebook, label: "Facebook", value: facebook, onChange: setFacebook, placeholder: "https://facebook.com/time", type: "url" },
    { icon: Globe, label: "Site", value: site, onChange: setSite, placeholder: "https://meutime.com.br", type: "url" },
  ]

  const contatosPreenchidos = CONTACT_FIELDS.filter((f) => f.value.trim().length > 0).length

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-6 items-start">

        {/* ── Coluna principal ── */}
        <div className="space-y-6 min-w-0">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {/* Dados básicos + cores */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Nome do time *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} disabled={!canManage} className="h-11" />
            </div>

            <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
              <CampoImagem
                label="Brasão"
                formato="quadrado"
                value={logoUrl}
                onChange={(value) => {
                  setLogoUrl(value)
                  setSuccess(false)
                }}
                disabled={!canManage}
              />
              <CampoImagem
                label="Painel (capa)"
                hint="Aparece no topo da página do time."
                formato="banner"
                value={bannerUrl}
                onChange={(value) => {
                  setBannerUrl(value)
                  setSuccess(false)
                }}
                disabled={!canManage}
              />
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <Palette className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Cores do time</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Cor primária", value: corPrimaria, onChange: setCorPrimaria },
                  { label: "Cor secundária", value: corSecundaria, onChange: setCorSecundaria },
                ].map(({ label, value, onChange }) => (
                  <div key={label} className="space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</Label>
                    <div className="flex items-center gap-3 h-11 rounded-xl border border-input px-3 bg-background">
                      <input
                        type="color"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        disabled={!canManage}
                        className="h-7 w-7 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span className="text-sm font-mono text-foreground">{value}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contato & redes — encolhível */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => setContatosAbertos((v) => !v)}
              className="w-full flex items-center gap-3 px-5 py-4 hover:bg-muted/30 transition-colors text-left"
            >
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-foreground">Contato & redes sociais</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {contatosPreenchidos > 0
                    ? `${contatosPreenchidos} preenchido${contatosPreenchidos !== 1 ? "s" : ""}`
                    : "Nenhum contato preenchido"}
                </p>
              </div>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform shrink-0", contatosAbertos && "rotate-180")} />
            </button>

            {contatosAbertos && (
              <div className="border-t border-border px-5 py-4 space-y-3">
                {CONTACT_FIELDS.map(({ icon: Icon, label, value, onChange, placeholder, type }) => (
                  <div key={label} className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-muted grid place-items-center shrink-0">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <Input
                      type={type}
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      placeholder={placeholder}
                      disabled={!canManage}
                      className="h-10 flex-1"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Coluna lateral: ação de salvar sempre visível ── */}
        {canManage && (
          <div className="lg:sticky lg:top-20 space-y-3">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <Button onClick={handleSave} disabled={saving} className="w-full gap-2 h-11 font-semibold">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Salvar alterações
              </Button>
              {success && (
                <p className="text-xs text-green-600 flex items-center gap-1.5 font-medium">
                  <Check className="h-3.5 w-3.5" /> Salvo com sucesso!
                </p>
              )}
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                As alterações de identidade e contato são salvas juntas.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Página principal ───────────────────────────────────── */
export default function TorneioTimeDetalhe() {
  const { torneioId, timeId } = useParams<{ torneioId: string; timeId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [time, setTime] = useState<Time | null>(null)
  const [torneio, setTorneio] = useState<Torneio | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>("elenco")
  useEffect(() => {
    if (new URLSearchParams(location.search).get("aba") === "formacao") setActiveTab("elenco")
  }, [])

  const canManage = torneio ? api.torneios.podeEditarElenco(torneio, user) : false
  const podeEditarIdentidade = canManage || (
    !local && torneio?.fonte === "superliga-masculina-2026-27" &&
    (user?.perfil === "ADMIN" || (user?.perfil === "GERENTE" && api.torneios.souOrganizador(torneio, user.id)))
  )
  const voltarParaTimes = () => {
    const idTorneio = time?.torneioId ?? torneioId;
    navigate(idTorneio ? `/torneios/${idTorneio}/times` : "/torneios", { replace: true });
  };

  useEffect(() => {
    if (!timeId) return
    api.times.buscar(timeId)
      .then(async (t) => {
        setTime(t)
        const torneioData = await api.torneios.buscarTorneio(t.torneioId)
        setTorneio(torneioData)
      })
      .catch(() => navigate(`/torneios/${torneioId}`))
      .finally(() => setLoading(false))
  }, [timeId, torneioId, navigate])

  if (loading) {
    return (
      <div className="flex h-full flex-col bg-background">
        <SiteHeader />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    )
  }

  if (!time) return null

  const cor = time.corPrimaria || "#00843D"
  const corSec = time.corSecundaria || "#ffffff"

  const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "elenco", label: torneio?.tipo === "RACHA" ? "Elenco" : "Elenco & Formação", icon: LayoutGrid },
    { id: "identidade", label: "Identidade", icon: Shield },
  ]

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <SiteHeader nomeTorneio={torneio?.nome} nomeTime={time.nome} />

      <main className="min-h-0 flex-1 overflow-y-auto">
      <div
        className="relative overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${cor} 0%, ${cor}cc 60%, ${cor}55 100%)` }}
      >
        {time.bannerUrl && (
          <>
            <img src={time.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(180deg, ${cor}66 0%, ${cor}cc 100%)` }}
            />
          </>
        )}
        <button
          type="button"
          onClick={voltarParaTimes}
          aria-label="Voltar para os times"
          className="absolute left-3 top-3 z-20 grid h-11 w-11 place-items-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-transform active:scale-95"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="relative pointer-events-none flex flex-col items-center gap-3 px-4 pb-6 pt-14 text-center">
          <div
            className="grid h-24 w-24 place-items-center overflow-hidden rounded-2xl border-4 shadow-xl"
            style={{ background: cor, borderColor: "var(--background)", color: corDoTexto(cor,corSec) }}
          >
            {time.logoUrl ? (
              <img src={time.logoUrl} alt={`Brasão ${time.nome}`} className="h-full w-full object-cover" />
            ) : (
              <span className="text-4xl font-black">{time.nome?.[0]?.toUpperCase() ?? "?"}</span>
            )}
          </div>
          <h1 className="rounded-lg px-3 py-1 font-display text-2xl font-black" style={{color:corDoTexto(cor),backgroundColor:cor}}>{time.nome}</h1>
        </div>
      </div>

      {/* Tabs */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 flex gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-1.5 px-4 py-3.5 text-sm font-semibold transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full"
                    style={{ background: cor }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Conteúdo */}
      <div className="mx-auto w-full max-w-5xl px-4 py-8">
        {activeTab === "elenco" && (torneio?.tipo === "RACHA"
          ? <TabElencoFormacao key={time.id} time={time} canManage={canManage} />
          : <TabElencoFormacao time={time} canManage={canManage} />)}
        {activeTab === "identidade" && <TabIdentidade key={time.id} time={time} canManage={podeEditarIdentidade} onSaved={setTime} />}
      </div>
      </main>
    </div>
  )
}
