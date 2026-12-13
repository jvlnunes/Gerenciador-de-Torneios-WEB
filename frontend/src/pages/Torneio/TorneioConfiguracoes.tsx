import { useConfirm } from "@/components/ui/confirm-dialog"
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import  api from "@/services/api";
import type { Torneio, OrganizadorTorneio, TorneioCtx } from "@/services/api/interfaces";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RegrasTorneioForm } from "@/components/torneio/RegrasTorneioForm";
import { cn } from "@/services/utils";
import {
  ChevronDown, Check, Loader2, AlertCircle,
  Info, Settings, Layers, Users, Image, Target, Shield,
  Plus, X,
} from "lucide-react";


/* ─── BlocoConfig ────────────────────────────────────────── */
function BlocoConfig({
  icon: Icon,
  title,
  description,
  defaultOpen = false,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-muted/30 transition-colors text-left"
      >
        <div className="h-8 w-8 rounded-lg bg-primary/10 grid place-items-center shrink-0">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform shrink-0",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="border-t border-border px-5 py-5">
          {children}
        </div>
      )}
    </div>
  );
}

/* ─── ReadRow ────────────────────────────────────────────── */
function ReadRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-foreground">
        {value || <span className="italic text-muted-foreground/60">Não informado</span>}
      </span>
    </div>
  );
}

/* ─── Bloco: Informações básicas ─────────────────────────── */
function BlocoInfoGeral({
  torneio,
  onSaved,
}: {
  torneio: Torneio;
  onSaved: (t: Torneio) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [nome, setNome] = useState(torneio.nome);
  const [descricao, setDescricao] = useState(torneio.descricao ?? "");
  const [local, setLocal] = useState(torneio.local ?? "");
  const [dataInicio, setDataInicio] = useState(torneio.dataInicio?.slice(0, 10) ?? "");
  const [dataFim, setDataFim] = useState(torneio.dataFim?.slice(0, 10) ?? "");
  const [status, setStatus] = useState(torneio.status ?? "RASCUNHO");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) { setError("O nome é obrigatório"); return; }
    setSaving(true); setError(null);
    try {
      const updated = await api.torneios.atualizarTorneio(torneio.id, {
        nome: nome.trim(), descricao, local, dataInicio, dataFim,
        status: status as Torneio["status"],
      });
      onSaved(updated);
      setEditing(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2500);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <BlocoConfig
      icon={Info}
      title="Informações básicas"
      description="Nome, local, datas e status"
      defaultOpen
    >
      {!editing ? (
        <div>
          <ReadRow label="Nome" value={torneio.nome} />
          <ReadRow label="Descrição" value={torneio.descricao} />
          <ReadRow label="Local" value={torneio.local} />
          <ReadRow
            label="Início"
            value={torneio.dataInicio
              ? new Date(torneio.dataInicio).toLocaleDateString("pt-BR")
              : undefined}
          />
          <ReadRow
            label="Término"
            value={torneio.dataFim
              ? new Date(torneio.dataFim).toLocaleDateString("pt-BR")
              : undefined}
          />
          <ReadRow label="Status" value={torneio.status} />
          <div className="mt-4 flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
              Editar
            </Button>
            {success && (
              <span className="text-xs text-green-600 flex items-center gap-1">
                <Check className="h-3.5 w-3.5" /> Salvo
              </span>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="nome" className="text-sm font-semibold">Nome *</Label>
            <Input
              id="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              className="h-9"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="desc" className="text-sm font-semibold">Descrição</Label>
            <Textarea
              id="desc"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="local" className="text-sm font-semibold">Local</Label>
              <Input
                id="local"
                value={local}
                onChange={(e) => setLocal(e.target.value)}
                placeholder="Ginásio Municipal"
                className="h-9"
              />
            </div>
            {/* <div className="grid gap-2">
              <Label htmlFor="status" className="text-sm font-semibold">Status</Label>
              <select
                id="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="RASCUNHO">🗒️ Rascunho</option>
                <option value="ABERTO">✅ Inscrições abertas</option>
                <option value="EM_ANDAMENTO">🏐 Em andamento</option>
                <option value="FINALIZADO">🏆 Finalizado</option>
              </select>
            </div> */}
            <div className="grid gap-2">
              <Label htmlFor="inicio" className="text-sm font-semibold">Data de início</Label>
              <Input
                id="inicio"
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fim" className="text-sm font-semibold">Data de término</Label>
              <Input
                id="fim"
                type="date"
                value={dataFim}
                min={dataInicio}
                onChange={(e) => setDataFim(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
              {saving
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Check className="h-3.5 w-3.5" />}
              Salvar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </BlocoConfig>
  );
}

/* ─── Bloco: Fases ───────────────────────────────────────── */
function BlocoFases() {
  return (
    <BlocoConfig
      icon={Layers}
      title="Formato e fases"
      description="Estrutura de disputa do campeonato"
    >
      <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
        Edição de fases disponível na aba <strong className="text-foreground">Fases</strong> do torneio.
      </div>
    </BlocoConfig>
  );
}

/* ─── Bloco: Organizadores ───────────────────────────────── */
function BlocoOrganizadores({
  torneioId,
  canManage,
  currentUserId,
}: {
  torneioId: string;
  canManage: boolean;
  currentUserId?: string;
}) {
  const confirm = useConfirm();
  const [organizadores, setOrganizadores] = useState<OrganizadorTorneio[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrganizadores(await api.torneios.listarOrganizadores(torneioId));
    } catch {
    } finally {
      setLoading(false);
    }
  }, [torneioId]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async () => {
    if (!email.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const atualizado = await api.torneios.adicionarOrganizador(torneioId, email.trim());
      setOrganizadores(atualizado);
      setEmail("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (usuarioId: string) => {
    if (!await confirm({title:"Remover este organizador do torneio?",message:"Esta ação não pode ser desfeita.",variant:"destructive"})) return;
    setRemovingId(usuarioId);
    setError(null);
    try {
      const atualizado = await api.torneios.removerOrganizador(torneioId, usuarioId);
      setOrganizadores(atualizado);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <BlocoConfig
      icon={Users}
      title="Organizadores"
      description="Responsáveis pelo torneio"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : (
        <div className="mb-5">
          {organizadores.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">Nenhum organizador cadastrado.</p>
          ) : (
            organizadores.map((org) => (
              <div key={org.id} className="flex items-center gap-3 py-2 border-b border-border last:border-0">
                <div className="h-8 w-8 rounded-full bg-primary/10 grid place-items-center shrink-0">
                  <span className="text-xs font-bold text-primary">
                    {org.nome?.[0]?.toUpperCase() ?? "?"}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate flex items-center gap-1.5">
                    {org.nome}
                    {org.usuarioId === currentUserId && (
                      <span className="text-[10px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                        você
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{org.email || org.username}</p>
                </div>
                {canManage && (
                  <button
                    onClick={() => handleRemove(org.usuarioId)}
                    disabled={removingId === org.usuarioId}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 disabled:opacity-50"
                    title="Remover organizador"
                  >
                    {removingId === org.usuarioId
                      ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      : <X className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {canManage && (
        <>
          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <Input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="Nome de usuário ou e-mail"
              className="h-9 flex-1"
            />
            <Button size="sm" onClick={handleAdd} disabled={adding || !email.trim()} className="gap-1.5 shrink-0">
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Adicionar
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Informe o nome de usuário ou e-mail de uma conta existente.
          </p>
        </>
      )}
    </BlocoConfig>
  );
}

/* ─── Bloco: Mídia ───────────────────────────────────────── */
function BlocoMidia({
  torneio,
  onSaved,
}: {
  torneio: Torneio;
  onSaved: (t: Torneio) => void;
}) {
  const [bannerUrl, setBannerUrl] = useState(torneio.bannerUrl ?? "");
  const [logoUrl, setLogoUrl] = useState(torneio.logoUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = bannerUrl !== (torneio.bannerUrl ?? "") || logoUrl !== (torneio.logoUrl ?? "");

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.torneios.atualizarTorneio(torneio.id, {
        bannerUrl: bannerUrl || undefined,
        logoUrl: logoUrl || undefined,
      });
      onSaved(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2500);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setBannerUrl(torneio.bannerUrl ?? "");
    setLogoUrl(torneio.logoUrl ?? "");
    setError(null);
  };

  return (
    <BlocoConfig
      icon={Image}
      title="Mídia e aparência"
      description="Banner e logo do torneio"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="space-y-5">
        {/* Banner */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold">Banner do torneio</Label>
          <p className="text-xs text-muted-foreground">
            Imagem exibida no topo. Recomendado: 1200×400px.
          </p>
          <div className="rounded-lg border border-border bg-muted/30 overflow-hidden">
            {bannerUrl ? (
              <img src={bannerUrl} alt="Banner" className="w-full h-24 object-cover" />
            ) : (
              <div className="w-full h-24 flex items-center justify-center">
                <span className="text-xs text-muted-foreground">Sem banner configurado</span>
              </div>
            )}
          </div>
          <Input
            value={bannerUrl}
            onChange={(e) => { setBannerUrl(e.target.value); setSuccess(false); }}
            placeholder="https://..."
            className="h-9"
          />
        </div>

        {/* Logo */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold">Logo do torneio</Label>
          <p className="text-xs text-muted-foreground">
            Exibida nos cards e cabeçalho. Recomendado: 256×256px, quadrado.
          </p>
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 rounded-lg border border-border bg-muted/30 overflow-hidden shrink-0 grid place-items-center">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[10px] text-muted-foreground text-center px-1">Sem logo</span>
              )}
            </div>
            <Input
              value={logoUrl}
              onChange={(e) => { setLogoUrl(e.target.value); setSuccess(false); }}
              placeholder="https://..."
              className="h-9 flex-1"
            />
          </div>
        </div>

        {/* Ações */}
        <div className="flex items-center gap-3 pt-1">
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="gap-1.5"
          >
            {saving
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Check className="h-3.5 w-3.5" />}
            Salvar
          </Button>
          {dirty && !saving && (
            <Button size="sm" variant="ghost" onClick={handleReset} className="text-muted-foreground">
              Descartar
            </Button>
          )}
          {success && (
            <span className="text-xs text-green-600 flex items-center gap-1 font-medium">
              <Check className="h-3.5 w-3.5" /> Salvo
            </span>
          )}
        </div>
      </div>
    </BlocoConfig>
  );
}

/* ─── Bloco: Zona de perigo ──────────────────────────────── */
function BlocoZonaPerigo({ torneioId }: { torneioId: string }) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.torneios.removerTorneio(torneioId);
      navigate("/torneios");
    } catch {
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <BlocoConfig
      icon={Shield}
      title="Zona de perigo"
      description="Ações irreversíveis"
    >
      <div className="flex items-center justify-between p-3 rounded-lg border border-destructive/20 bg-destructive/5">
        <div>
          <p className="text-sm font-semibold text-foreground">Excluir torneio</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Remove permanentemente o torneio e todos os dados.
          </p>
        </div>
        {!confirming ? (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
            onClick={() => setConfirming(true)}
          >
            Excluir
          </Button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-destructive font-semibold">Tem certeza?</span>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Não
            </Button>
            <Button
              size="sm"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : "Sim, excluir"}
            </Button>
          </div>
        )}
      </div>
    </BlocoConfig>
  );
}

/* ─── Página principal ───────────────────────────────────── */
export default function TorneioConfiguracoes() {
  const { torneio, setTorneio, torneioId, canManage } = useOutletContext<TorneioCtx>();
  const { user } = useAuth();

  if (!canManage) {
    return (
      <div className="flex items-center justify-center h-full py-24">
        <div className="text-center">
          <Settings className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
          <h2 className="font-display text-lg font-bold text-foreground">Acesso restrito</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Apenas os gerentes do torneio podem acessar as configurações.
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Contacte os Responsáveis.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-black text-foreground">Configurações</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Gerencie todas as configurações do torneio.
        </p>
      </div>

      <div className="space-y-3">
        <BlocoInfoGeral 
          torneio={torneio} 
          onSaved={setTorneio} 
        />

        {/* Regras de partida */}
        <BlocoConfig
          icon={Target}
          title="Regras de partida"
          description="Sets, pontuação, titulares e vantagem — herdadas por todas as partidas"
        >

        <RegrasTorneioForm 
          torneioId={torneioId} 
          canManage={canManage} 
        />
        
        </BlocoConfig>

        {/* Fases */}
        <BlocoFases />

        {import.meta.env.VITE_MODE!=="local" && !torneioId.startsWith("app-") && <BlocoOrganizadores
          torneioId={torneioId} 
          canManage={canManage} 
          currentUserId={user?.id} 
        />}

        <BlocoMidia 
          torneio={torneio} 
          onSaved={setTorneio} 
        />

        {/* Zona de perigo */}
        <BlocoZonaPerigo 
          torneioId={torneioId} 
        />
      </div>
    </div>
  );
}