import { visitante } from "../../local/session";
import { local } from "../../services/api/cliente";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { TrocaTema } from "@/components/TrocaTema";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/services/api";

export default function LoginPage() {
  const navigate = useNavigate();
  // Usamos useSearchParams do react-router-dom para pegar parâmetros da URL
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect");

  const [mode, setMode] = useState<"login" | "register">("login");
  const [visivel, setVisivel] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "register") await api.auth.register(name.trim(), email, password);
      await api.auth.login(name.trim(), password);

      // Navegação estilo react-router-dom (passamos apenas a string do caminho)
      navigate(redirect || "/torneios");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid h-full overflow-y-auto lg:grid-cols-2">
      <div
        className="relative hidden flex-col justify-between p-12 text-primary-foreground lg:flex"
        style={{ background: "var(--gradient-hero)" }}
      >
        <div className="flex items-center gap-2 font-display text-2xl font-bold">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/15 backdrop-blur">
            <img src="/volleyhub-icon.png" alt="" className="h-10 w-10 rounded-lg" />
          </span>
          VolleyHub
        </div>
        <div>
          <h2 className="font-display text-5xl font-bold leading-tight">
            Cada ponto.
            <br />
            Cada partida.
            <br />
            Em tempo real.
          </h2>
          <p className="mt-4 max-w-md text-white/80">
            A central completa para organizar torneios de vôlei como um profissional.
          </p>
        </div>
        <div className="text-sm text-white/60">© {new Date().getFullYear()} VolleyHub</div>
      </div>

      <div className="flex flex-col p-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium hover:text-primary"
          >
            <ArrowLeft className="size-4" /> Voltar ao início
          </Link>
          <TrocaTema />
        </div>
        <div className="flex flex-1 items-center justify-center py-6">
          <div className="w-full max-w-md">
            <h1 className="font-display text-3xl font-bold">
              {mode === "login" ? "Entrar" : "Criar conta"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "login"
                ? "Acesse para gerenciar torneios."
                : "Cadastre-se para participar."}
            </p>
            <form onSubmit={submit} className="mt-6 grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="username">
                  {mode === "login" ? "Nome de usuário ou e-mail" : "Nome de usuário"}
                </Label>
                <Input
                  id="username"
                  name="username"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {mode === "register" && (
                  <span className="text-xs text-muted-foreground">
                    3 a 32 caracteres. Use letras sem acento, números, ponto, hífen ou sublinhado.
                  </span>
                )}
              </div>
              {mode === "register" && (
                <div className="grid gap-2">
                  <Label htmlFor="email">E-mail (opcional)</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="password">Senha</Label>
                <div className="relative">
                  <Input
                    className="pr-12"
                    id="password"
                    name="password"
                    type={visivel ? "text" : "password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    minLength={mode === "register" ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground"
                    aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => setVisivel((v) => !v)}
                  >
                    {visivel ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                {mode === "register" && (
                  <span className="text-xs text-muted-foreground">Pelo menos 6 caracteres.</span>
                )}
              </div>
              {error && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
              <Button type="submit" size="lg" disabled={loading}>
                {loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
              </Button>
            </form>
            {local && mode === "login" && (
              <Button
                className="mt-3 w-full"
                size="lg"
                variant="outline"
                disabled={loading}
                onClick={() => {
                  visitante();
                  navigate("/torneios", { replace: true });
                }}
              >
                Continuar como convidado
              </Button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setVisivel(false);
                setPassword("");
                setError(null);
                setName("");
                setEmail("");
              }}
              className="mt-4 text-sm text-muted-foreground hover:text-foreground"
            >
              {mode === "login" ? "Não tem conta? Cadastre-se" : "Já tem conta? Entre"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
