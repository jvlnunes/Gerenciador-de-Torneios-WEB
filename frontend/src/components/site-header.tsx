import { Link, NavLink, useLocation } from "react-router-dom";
import { local } from "@/services/api/cliente";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { NotificacoesMenu } from "./NotificacoesMenu";
import { PerfilMenu } from "./PerfilMenu";

import { TrocaTema } from "./TrocaTema";
import { TorneioBreadcrumb } from "@/components/torneio/Breadcrumb";

export function SiteHeader({
  nomeTorneio,
  nomeTime,
}: {
  nomeTorneio?: string;
  nomeTime?: string;
} = {}) {
  const { user, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const emTorneio = pathname.startsWith("/torneios/") && !["/torneios/novo", "/torneios/publicos"].includes(pathname);

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b bg-background/80 backdrop-blur-md">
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
          {local && <NotificacoesMenu />}
          <TrocaTema />
          {isAuthenticated ? (
            <PerfilMenu />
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
