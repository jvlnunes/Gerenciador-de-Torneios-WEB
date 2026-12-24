import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, LogOut, Users, UserPen } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalShell } from "@/components/ui/modal-shell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CampoImagem } from "@/components/CampoImagem";
import { useAuth } from "@/hooks/use-auth";
import api, { auth } from "@/services/api";
import { local } from "@/services/api/cliente";
import { sessao } from "@/local/session";
import type { AuthUser } from "@/services/api/interfaces";

function ModalEditarPerfil({ user, onClose }: { user: AuthUser; onClose: () => void }) {
  const [nome, setNome] = useState(user.nome);
  const [email, setEmail] = useState(user.email ?? "");
  const [foto, setFoto] = useState(user.fotoUrl ?? "");
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const salvar = async () => {
    setSaving(true);
    setErro(null);
    try {
      const atualizado = await api.usuarios.atualizarPerfil({
        nome,
        email: email.trim() || null,
        fotoUrl: foto || null,
        ...(novaSenha ? { senhaAtual, novaSenha } : {}),
      });
      const token = auth.getToken() ?? sessao()?.token ?? "";
      auth.setSession(token, atualizado);
      onClose();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      onClose={onClose}
      backdropClassName="bg-black/60 p-4"
      contentClassName="max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-2xl space-y-5"
    >
      <h2 className="font-display text-xl font-bold">Editar perfil</h2>

      <CampoImagem
        label="Foto de perfil"
        formato="quadrado"
        value={foto}
        onChange={setFoto}
      />

      <div className="space-y-1.5">
        <Label>Nome</Label>
        <Input value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>E-mail</Label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>

      <div className="space-y-3 border-t pt-4">
        <p className="text-sm font-semibold">Trocar senha (opcional)</p>
        <Input type="password" placeholder="Senha atual" value={senhaAtual}
          onChange={(e) => setSenhaAtual(e.target.value)} />
        <Input type="password" placeholder="Nova senha (mín. 6)" value={novaSenha}
          onChange={(e) => setNovaSenha(e.target.value)} />
      </div>

      {erro && <p className="text-sm text-destructive">{erro}</p>}

      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
        <Button className="flex-1 gap-2" onClick={salvar} disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" />} Salvar
        </Button>
      </div>
    </ModalShell>
  );
}

export function PerfilMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [editando, setEditando] = useState(false);

  if (!user) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label="Menu do perfil" className="rounded-full focus-visible:ring-2 focus-visible:ring-ring">
            <Avatar className="size-9">
              <AvatarImage src={user.fotoUrl ?? undefined} alt={user.nome} />
              <AvatarFallback>{user.nome?.[0]?.toUpperCase() ?? "?"}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <p className="text-sm font-semibold">{user.nome}</p>
            <p className="text-xs text-muted-foreground">
              {user.username ? `@${user.username}` : user.email}
            </p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {user.perfil === "ADMIN" && (
            <DropdownMenuItem onSelect={() => navigate("/admin/usuarios")}>
              <Users className="size-4" /> Usuários
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setEditando(true)}>
            <UserPen className="size-4" /> Editar perfil
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              logout();
              navigate(local ? "/login" : "/", { replace: true });
            }}
          >
            <LogOut className="size-4" /> Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {editando && <ModalEditarPerfil user={user} onClose={() => setEditando(false)} />}
    </>
  );
}
