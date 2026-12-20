import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { local } from "@/services/api/cliente";
import { SyncButton } from "./SyncButton";
import { AppSettings } from "./AppSettings";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

import { TrocaTema } from "./TrocaTema";
import { TorneioBreadcrumb } from "@/components/torneio/Breadcrumb";

export function SiteHeader({
  nomeTorneio,
  nomeTime,
}: {
  nomeTorneio?: string;
  nomeTime?: string;
} = {}) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const emTorneio = pathname.startsWith("/torneios/") && pathname !== "/torneios/novo";

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 font-display text-xl font-bold tracking-tight"
          >
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg">
              <img src="/volleyhub-icon.png" alt="Volleyhub" className="h-9 w-9 object-contain" />
            </span>
            <span className={local ? "hidden min-[420px]:inline" : ""}>
              <span style={{ color: "var(--primary)" }}>Volley</span>
              <span style={{ color: "var(--accent)" }}>hub</span>
            </span>
          </Link>
          <div className="hidden min-w-0 md:flex">
            <TorneioBreadcrumb nomeTorneio={nomeTorneio} nomeTime={nomeTime} />
          </div>
        </div>

        {/* Navegação */}
        {!emTorneio && (
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `transition-colors hover:text-primary ${isActive ? "text-primary" : "text-muted-foreground"}`
              }
            >
              Início
            </NavLink>
            <NavLink
              to="/torneios"
              className={({ isActive }) =>
                `transition-colors hover:text-primary ${isActive ? "text-primary" : "text-muted-foreground"}`
              }
            >
              Torneios
            </NavLink>
            {user?.perfil === "ADMIN" && <NavLink to="/admin/usuarios">Usuários</NavLink>}
          </nav>
        )}

        {/* Ações */}
        <div className="flex items-center gap-1 sm:gap-2">
          {local && <AppSettings />}
          <TrocaTema />
          {local && isAuthenticated ? (
            <>
              <SyncButton />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Trocar acesso"
                title="Trocar acesso"
                onClick={() => {
                  logout();
                  navigate("/login", { replace: true });
                }}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : isAuthenticated ? (
            <>
              <span className="hidden text-sm text-muted-foreground sm:inline">
                Olá, <span className="font-semibold text-foreground">{user?.nome}</span>
                <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                  {user?.perfil}
                </span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/login">Entrar</Link>
              </Button>
              {!local && (
                <Button size="sm" asChild>
                  <Link to="/login">Começar</Link>
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      {emTorneio && (
        <div className="border-t border-border px-4 py-2 md:hidden">
          <TorneioBreadcrumb nomeTorneio={nomeTorneio} nomeTime={nomeTime} />
        </div>
      )}
    </header>
  );
}
