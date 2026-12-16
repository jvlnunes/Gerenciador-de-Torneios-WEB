import { useEffect, useMemo, useState, type ElementType } from "react";
import { useNavigate } from "react-router-dom";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import api, { type PerfilUsuario } from "@/services/api";
import { cn } from "@/services/utils";
import {
  Users,
  UserCog,
  Plus,
  Search,
  Trash2,
  Loader2,
  X,
  AlertCircle,
  Check,
  Crown,
  User,
  Eye,
  EyeOff,
  RefreshCw,
  KeyRound,
  Trophy,
} from "lucide-react";

interface UsuarioAdmin {
  id: string;
  nome: string;
  email: string | null;
  username?: string | null;
  perfil: PerfilUsuario;
  criadoEm?: string;
}

interface TorneioResumo {
  id: string;
  nome: string;
  organizadores?: { usuarioId: string }[];
}

const REGEX_USERNAME = /^[a-z0-9._-]{3,32}$/;

export function gerarUsername(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "");
}

function validarUsername(username: string): string | null {
  if (!username) return "Informe um nome com letras ou números";
  if (username.length < 3) return "O nome de usuário gerado tem menos de 3 caracteres";
  if (username.length > 32) return "O nome de usuário gerado passa de 32 caracteres";
  if (!REGEX_USERNAME.test(username)) return "Nome de usuário inválido";
  return null;
}

const PERFIL_CONFIG: Record<
  PerfilUsuario,
  { label: string; descricao: string; icon: ElementType; color: string; badgeClass: string }
> = {
  ADMIN: {
    label: "Admin",
    descricao: "Acesso total ao sistema e à gestão de usuários.",
    icon: Crown,
    color: "text-amber-600",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  GERENTE: {
    label: "Gerente",
    descricao: "Cria e gerencia torneios, times e partidas.",
    icon: UserCog,
    color: "text-primary",
    badgeClass: "bg-primary/10 text-primary border-primary/20",
  },
  USUARIO: {
    label: "Usuário",
    descricao: "Somente visualização de torneios e estatísticas.",
    icon: User,
    color: "text-muted-foreground",
    badgeClass: "bg-muted text-muted-foreground border-border",
  },
};

const PERFIS: PerfilUsuario[] = ["USUARIO", "GERENTE", "ADMIN"];

function SeletorPerfil({
  value,
  onChange,
}: {
  value: PerfilUsuario;
  onChange: (perfil: PerfilUsuario) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {PERFIS.map((perfil) => {
          const config = PERFIL_CONFIG[perfil];
          const Icon = config.icon;
          const ativo = value === perfil;
          return (
            <button
              key={perfil}
              type="button"
              onClick={() => onChange(perfil)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center transition-all",
                ativo
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <Icon className={cn("h-5 w-5", ativo ? config.color : "text-muted-foreground")} />
              <span className={cn("text-xs font-bold", ativo ? "text-foreground" : "text-muted-foreground")}>
                {config.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{PERFIL_CONFIG[value].descricao}</p>
    </div>
  );
}

function ModalCriarUsuario({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (usuario: UsuarioAdmin) => void;
}) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [perfil, setPerfil] = useState<PerfilUsuario>("USUARIO");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const username = useMemo(() => gerarUsername(nome), [nome]);
  const erroUsername = nome.trim() ? validarUsername(username) : null;

  const submit = async () => {
    setErro(null);
    if (!nome.trim()) return setErro("Informe o nome do usuário");
    if (erroUsername) return setErro(erroUsername);
    if (senha.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres");

    setSaving(true);
    try {
      const criado = await api.request<UsuarioAdmin>("/usuarios", {
        method: "POST",
        body: JSON.stringify({
          nome: nome.trim(),
          username,
          email: email.trim() || null,
          senha,
          perfil,
        }),
      });
      onCreated(criado);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível criar o usuário");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-background p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground">Novo usuário</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              O nome de usuário é gerado a partir do nome.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {erro && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {erro}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Nome *</Label>
            <Input
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              placeholder="Ex: João Silva"
              className="h-11"
              autoFocus
            />
            {nome.trim() && (
              <p className={cn("text-xs", erroUsername ? "text-destructive" : "text-muted-foreground")}>
                Nome de usuário: <span className="font-mono font-semibold">{erroUsername ? "—" : username}</span>
                {erroUsername && <> · {erroUsername}</>}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">E-mail (opcional)</Label>
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="email@exemplo.com"
              className="h-11"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Senha *</Label>
            <div className="relative">
              <Input
                type={mostrarSenha ? "text" : "password"}
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="h-11 pr-11"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold">Nível de acesso</Label>
            <SeletorPerfil value={perfil} onChange={setPerfil} />
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <Button variant="outline" onClick={onClose} className="h-11 flex-1">
            Cancelar
          </Button>
          <Button onClick={submit} disabled={saving} className="h-11 flex-1 gap-2 font-semibold">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Criar usuário
          </Button>
        </div>
      </div>
    </div>
  );
}

type AbaEdicao = "dados" | "acesso" | "perfil";

function DrawerUsuario({
  usuario,
  currentUserId,
  torneios,
  onClose,
  onSaved,
  onDeleted,
}: {
  usuario: UsuarioAdmin;
  currentUserId: string;
  torneios: TorneioResumo[];
  onClose: () => void;
  onSaved: (usuario: UsuarioAdmin) => void;
  onDeleted: (id: string) => void;
}) {
  const [aba, setAba] = useState<AbaEdicao>("dados");
  const [nome, setNome] = useState(usuario.nome);
  const [email, setEmail] = useState(usuario.email ?? "");
  const [perfil, setPerfil] = useState<PerfilUsuario>(usuario.perfil);
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  const isMe = usuario.id === currentUserId;
  const torneiosDoUsuario = torneios.filter((torneio) =>
    (torneio.organizadores ?? []).some((organizador) => organizador.usuarioId === usuario.id),
  );

  const salvar = async (dados: Record<string, unknown>, mensagemSucesso: string) => {
    setSaving(true);
    setErro(null);
    setSucesso(null);
    try {
      const atualizado = await api.request<UsuarioAdmin>(`/usuarios/${usuario.id}`, {
        method: "PUT",
        body: JSON.stringify(dados),
      });
      onSaved(atualizado);
      setSucesso(mensagemSucesso);
      return true;
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar as alterações");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const salvarDados = () => {
    if (!nome.trim()) return setErro("O nome é obrigatório");
    if (!email.trim() && !usuario.username) {
      return setErro("Esta conta precisa de e-mail para entrar");
    }
    return salvar({ nome: nome.trim(), email: email.trim() || null }, "Dados atualizados");
  };

  const redefinirSenha = async () => {
    setErro(null);
    if (novaSenha.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres");
    if (novaSenha !== confirmarSenha) return setErro("As senhas não coincidem");
    const ok = await salvar({ senha: novaSenha }, "Senha redefinida");
    if (ok) {
      setNovaSenha("");
      setConfirmarSenha("");
    }
  };

  const salvarPerfil = () => salvar({ perfil }, "Perfil atualizado");

  const excluir = async () => {
    setSaving(true);
    setErro(null);
    try {
      await api.request(`/usuarios/${usuario.id}`, { method: "DELETE" });
      onDeleted(usuario.id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível excluir o usuário");
      setSaving(false);
    }
  };

  const abas: { id: AbaEdicao; label: string }[] = [
    { id: "dados", label: "Dados" },
    { id: "acesso", label: "Acesso" },
    { id: "perfil", label: "Perfil" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-border px-6 py-5">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold text-foreground">{usuario.nome}</p>
            <p className="truncate text-xs text-muted-foreground">
              {usuario.username ? `@${usuario.username}` : usuario.email}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-border px-6">
          {abas.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setAba(item.id);
                setErro(null);
                setSucesso(null);
              }}
              className={cn(
                "-mb-px border-b-2 px-3 py-3 text-sm font-semibold transition-colors",
                aba === item.id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {erro && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" /> {erro}
            </div>
          )}
          {sucesso && (
            <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-800 dark:bg-green-900/20 dark:text-green-400">
              <Check className="h-4 w-4 shrink-0" /> {sucesso}
            </div>
          )}

          {aba === "dados" && (
            <>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Nome *</Label>
                <Input value={nome} onChange={(event) => setNome(event.target.value)} className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">E-mail</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="email@exemplo.com"
                  className="h-11"
                />
                {!usuario.username && (
                  <p className="text-xs text-muted-foreground">Obrigatório: esta conta não tem nome de usuário.</p>
                )}
              </div>
              <Button onClick={salvarDados} disabled={saving} className="h-11 w-full gap-2 font-semibold">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar dados
              </Button>
            </>
          )}

          {aba === "acesso" && (
            <>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Nome de usuário</Label>
                <Input value={usuario.username ?? ""} disabled placeholder="Sem nome de usuário" className="h-11 font-mono" />
                <p className="text-xs text-muted-foreground">
                  Definido no cadastro e não pode ser alterado por aqui.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">Redefinir senha</p>
                </div>
                <div className="relative">
                  <Input
                    type={mostrarSenha ? "text" : "password"}
                    value={novaSenha}
                    onChange={(event) => setNovaSenha(event.target.value)}
                    placeholder="Nova senha (mín. 6)"
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenha((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Input
                  type={mostrarSenha ? "text" : "password"}
                  value={confirmarSenha}
                  onChange={(event) => setConfirmarSenha(event.target.value)}
                  placeholder="Confirmar nova senha"
                  className="h-11"
                />
                <Button
                  variant="outline"
                  onClick={redefinirSenha}
                  disabled={saving || !novaSenha}
                  className="h-11 w-full gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Redefinir senha
                </Button>
              </div>
            </>
          )}

          {aba === "perfil" && (
            <>
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Nível de acesso</Label>
                <SeletorPerfil value={perfil} onChange={setPerfil} />
              </div>
              <Button
                onClick={salvarPerfil}
                disabled={saving || perfil === usuario.perfil || (isMe && perfil !== "ADMIN")}
                className="h-11 w-full gap-2 font-semibold"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar perfil
              </Button>
              {isMe && (
                <p className="text-xs text-muted-foreground">Você não pode remover o próprio acesso de admin.</p>
              )}

              <div className="space-y-2 border-t border-border pt-5">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">
                    Torneios como organizador ({torneiosDoUsuario.length})
                  </p>
                </div>
                {torneiosDoUsuario.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Não organiza nenhum torneio.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {torneiosDoUsuario.map((torneio) => (
                      <li key={torneio.id} className="px-4 py-2.5 text-sm text-foreground">
                        {torneio.nome}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {!isMe && (
                <div className="space-y-2 border-t border-border pt-5">
                  {!confirmarExclusao ? (
                    <Button
                      variant="ghost"
                      onClick={() => setConfirmarExclusao(true)}
                      className="w-full gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" /> Excluir usuário
                    </Button>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                      <p className="text-sm text-foreground">
                        Excluir <span className="font-semibold">{usuario.nome}</span> permanentemente?
                      </p>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setConfirmarExclusao(false)} className="h-9 flex-1">
                          Cancelar
                        </Button>
                        <Button
                          onClick={excluir}
                          disabled={saving}
                          className="h-9 flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Excluir
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function LinhaUsuario({
  usuario,
  isMe,
  onClick,
}: {
  usuario: UsuarioAdmin;
  isMe: boolean;
  onClick: () => void;
}) {
  const config = PERFIL_CONFIG[usuario.perfil];
  const Icon = config.icon;
  return (
    <tr onClick={onClick} className="cursor-pointer border-b border-border transition-colors hover:bg-muted/30">
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black text-white",
              usuario.perfil === "ADMIN"
                ? "bg-amber-500"
                : usuario.perfil === "GERENTE"
                  ? "bg-primary"
                  : "bg-muted-foreground/60",
            )}
          >
            {usuario.nome?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
              {usuario.nome}
              {isMe && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                  você
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {[usuario.username && `@${usuario.username}`, usuario.email].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-4">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold", config.badgeClass)}>
          <Icon className="h-3 w-3" />
          {config.label}
        </span>
      </td>
      <td className="px-4 py-4 text-sm text-muted-foreground">
        {usuario.criadoEm ? new Date(usuario.criadoEm).toLocaleDateString("pt-BR") : "—"}
      </td>
    </tr>
  );
}

export default function AdminUsuarios() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [torneios, setTorneios] = useState<TorneioResumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filtroPerfil, setFiltroPerfil] = useState<PerfilUsuario | "TODOS">("TODOS");
  const [modalCriar, setModalCriar] = useState(false);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const mostrarToast = (mensagem: string) => {
    setToast(mensagem);
    window.setTimeout(() => setToast(null), 3000);
  };

  const carregar = async () => {
    setLoading(true);
    setErroCarga(null);
    try {
      const [usuariosCarregados, torneiosCarregados] = await Promise.all([
        api.request<UsuarioAdmin[]>("/usuarios"),
        api.request<TorneioResumo[]>("/torneios").catch(() => []),
      ]);
      setUsuarios(usuariosCarregados);
      setTorneios(torneiosCarregados);
    } catch (e) {
      setErroCarga(e instanceof Error ? e.message : "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.perfil !== "ADMIN") {
      navigate("/torneios");
      return;
    }
    if (user?.perfil === "ADMIN") {
      void carregar();
    }
  }, [user, navigate]);

  const filtrados = usuarios.filter((usuario) => {
    const termo = search.toLowerCase();
    const bateBusca =
      usuario.nome.toLowerCase().includes(termo) ||
      (usuario.email ?? "").toLowerCase().includes(termo) ||
      (usuario.username ?? "").toLowerCase().includes(termo);
    const batePerfil = filtroPerfil === "TODOS" || usuario.perfil === filtroPerfil;
    return bateBusca && batePerfil;
  });

  const contagem = {
    total: usuarios.length,
    admins: usuarios.filter((usuario) => usuario.perfil === "ADMIN").length,
    gerentes: usuarios.filter((usuario) => usuario.perfil === "GERENTE").length,
    usuarios: usuarios.filter((usuario) => usuario.perfil === "USUARIO").length,
  };

  if (user?.perfil !== "ADMIN") return null;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {modalCriar && (
        <ModalCriarUsuario
          onClose={() => setModalCriar(false)}
          onCreated={(usuario) => {
            setUsuarios((atuais) => [...atuais, usuario]);
            setModalCriar(false);
            mostrarToast(`Usuário ${usuario.nome} criado`);
          }}
        />
      )}

      {editando && (
        <DrawerUsuario
          usuario={editando}
          currentUserId={user.id}
          torneios={torneios}
          onClose={() => setEditando(null)}
          onSaved={(usuario) => {
            setUsuarios((atuais) =>
              atuais.map((atual) => (atual.id === usuario.id ? { ...atual, ...usuario } : atual)),
            );
            setEditando((atual) => (atual ? { ...atual, ...usuario } : atual));
          }}
          onDeleted={(id) => {
            setUsuarios((atuais) => atuais.filter((usuario) => usuario.id !== id));
            setEditando(null);
            mostrarToast("Usuário excluído");
          }}
        />
      )}

      <div className="container mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">Usuários</h1>
            <p className="mt-1 text-muted-foreground">Cadastre contas e controle os níveis de acesso.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={carregar}
              disabled={loading}
              title="Recarregar"
              className="rounded-xl border border-border p-2.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </button>
            <Button onClick={() => setModalCriar(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Novo usuário
            </Button>
          </div>
        </div>

        {toast && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-900/20 dark:text-green-400">
            <Check className="h-4 w-4 shrink-0" /> {toast}
          </div>
        )}

        {erroCarga && (
          <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" /> Não foi possível carregar: {erroCarga}
            </span>
            <Button size="sm" variant="outline" onClick={carregar}>
              Tentar de novo
            </Button>
          </div>
        )}

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { icon: Users, label: "Total", value: contagem.total, color: "bg-muted text-foreground" },
            { icon: Crown, label: "Admins", value: contagem.admins, color: "bg-amber-50 text-amber-600 dark:bg-amber-900/20" },
            { icon: UserCog, label: "Gerentes", value: contagem.gerentes, color: "bg-primary/10 text-primary" },
            { icon: User, label: "Usuários", value: contagem.usuarios, color: "bg-muted text-muted-foreground" },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className={cn("grid h-11 w-11 place-items-center rounded-xl", stat.color)}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                <p className="mt-0.5 text-2xl font-black text-foreground">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mb-5 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nome, usuário ou e-mail…"
              className="h-10 pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["TODOS", "ADMIN", "GERENTE", "USUARIO"] as const).map((perfil) => (
              <button
                key={perfil}
                onClick={() => setFiltroPerfil(perfil)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-bold transition-all",
                  filtroPerfil === perfil
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {perfil === "TODOS" ? "Todos" : PERFIL_CONFIG[perfil].label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : filtrados.length === 0 ? (
            <div className="py-20 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground/30" />
              <p className="mt-3 text-sm font-semibold text-foreground">
                {search || filtroPerfil !== "TODOS" ? "Nenhum usuário encontrado" : "Nenhum usuário cadastrado"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Usuário</th>
                    <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Perfil</th>
                    <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Cadastrado em</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((usuario) => (
                    <LinhaUsuario
                      key={usuario.id}
                      usuario={usuario}
                      isMe={usuario.id === user.id}
                      onClick={() => setEditando(usuario)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
