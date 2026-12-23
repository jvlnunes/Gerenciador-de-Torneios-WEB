import { sessao } from "./local/session";
import { useCallback, useEffect, useState } from "react";

import { local } from "./services/api/cliente";
import { SyncContext } from "./components/NotificacoesMenu";
import { Toaster } from "sonner";
import { BrowserRouter, HashRouter, Navigate, Routes, Route } from "react-router-dom";

import LoginPage from "./pages/Login";
import PartidaLivePage from "./pages/Partida/indexPartida";
import TorneiosListPage from "./pages/MenuPrincipal/ListarTorneios";
import CriarTorneioPage from "./pages/MenuPrincipal/CriarTorneio";

import TorneioLayout from "./pages/Torneio/TorneioLayout";

import TorneioTimes from "./pages/Torneio/TorneioTimes";
import TorneioFases from "./pages/Torneio/TorneioFases";
import AdminUsuarios from "./pages/Admin/AdminUsuarios";
import TorneioOverview from "./pages/Torneio/TorneioOverview";
import TorneioPartidas from "./pages/Torneio/TorneioPartidas";
import TorneioTimeDetalhe from "./pages/Time/TimeDetalhe";
import TorneioEstatisticas from "./pages/Torneio/TorneioEstatisticas";
import TorneioConfiguracoes from "./pages/Torneio/TorneioConfiguracoes";
import TorneioClassificacao from "./pages/Torneio/TorneioClassificacao";
import TorneioJogadoresRacha from "./pages/Torneio/TorneioJogadoresRacha";

import IndexPage from "./pages/IndexTorneio";
import { BoasVindasLocal } from "./components/BoasVindasLocal";

import { BotaoMaxTela } from "./components/BotaoMaxTela";

import type { Conflito } from "./local/sync";
import { ConfirmProvider, useConfirm } from "./components/ui/confirm-dialog";

function SessaoLocal({
  status,
  recebido,
}: {
  status: (msg: string) => void;
  recebido: () => void;
}) {
  const [conflito, setConflito] = useState<Conflito>();

  const confirmar = useConfirm();
  const sincronizar = () => window.dispatchEvent(new Event("sincronizar"));
  async function escolher(local: boolean) {
    if (!conflito) return;
    const ok = await confirmar({
      title: local ? "Manter a versão do dispositivo?" : "Usar a versão do servidor?",
      message:
        "A versão descartada será substituída por completo. Exporte uma cópia antes de continuar.",
      variant: "destructive",
    });
    if (!ok) return;
    const aplicado = await (await import("./local/sync")).resolver(conflito, local);
    setConflito(undefined);
    if (aplicado && !local) {
      location.reload();
      return;
    }
    sincronizar();
  }

  useEffect(() => {
    let parar: (() => void) | undefined;
    let ativo = true;
    void import("./local/sync").then((m) => {
      if (ativo) parar = m.monitorar(status, setConflito, recebido);
    });
    return () => {
      ativo = false;
      parar?.();
    };
  }, [status, recebido]);
  return (
    <>
      {conflito && (
        <section className="p-3 bg-muted text-sm" role="alert">
          <strong>{conflito.nome} mudou nos dois lados.</strong>{" "}
          {conflito.remoto.dados
            ? "Servidor: " +
              conflito.remoto.dados.torneio.nome +
              " · " +
              conflito.remoto.dados.partidas.length +
              " partidas · " +
              conflito.remoto.dados.eventos.length +
              " eventos."
            : "O torneio foi excluído no servidor."}
          <button className="underline p-2" onClick={() => escolher(true)}>
            Manter dispositivo
          </button>
          <button className="underline p-2" onClick={() => escolher(false)}>
            Usar servidor
          </button>
        </section>
      )}
    </>
  );
}
export default function App() {
  const [status, setStatus] = useState("");
  const [recebido, setRecebido] = useState(false);
  const avisar = useCallback(() => setRecebido(true), []);
  const [usuario, setUsuario] = useState(() => (local ? sessao()?.user : null));
  useEffect(() => {
    if (!local) return;
    const atualizar = () => {
      setUsuario(sessao()?.user);
      setRecebido(false);
      setStatus("");
    };
    window.addEventListener("auth-change", atualizar);
    const troca = (e: StorageEvent) => {
      if (e.key === "volleyhub.offline.sessao") location.reload();
    };
    window.addEventListener("storage", troca);
    return () => {
      window.removeEventListener("auth-change", atualizar);
      window.removeEventListener("storage", troca);
    };
  }, []);
  const Router = local ? HashRouter : BrowserRouter;
  return (
    <ConfirmProvider>
      <Router>
        <SyncContext.Provider value={{ status, recebido }}>
          <Toaster />
          {!local && <BotaoMaxTela />}
          {local && usuario && (
            <SessaoLocal key={usuario.id} status={setStatus} recebido={avisar} />
          )}
          {local && !usuario ? (
            <Routes>
              <Route path="/" element={<BoasVindasLocal />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          ) : (
            <Routes>
              {/* Rota Admin para gerencia de usuários */}
              <Route
                path="/admin/usuarios"
                element={local ? <Navigate to="/torneios" replace /> : <AdminUsuarios />}
              />

              {/* Rota raiz: landing page */}
              <Route path="/" element={<IndexPage />} />

              {/* Auth */}
              <Route
                path="/login"
                element={local ? <Navigate to="/torneios" replace /> : <LoginPage />}
              />

              {/* Páginas de gerenciamento geral */}
              <Route path="/torneios" element={<TorneiosListPage />} />
              <Route path="/torneios/publicos" element={<TorneiosListPage key="publicos" publicos />} />
              <Route path="/torneios/novo" element={<CriarTorneioPage />} />

              {/* Partida ao vivo */}
              <Route path="/partidas/:id" element={<PartidaLivePage />} />

              {/* Layout interno do torneio */}
              <Route path="/torneios/:torneioId" element={<TorneioLayout />}>
                <Route index element={<TorneioOverview />} />
                <Route path="fases" element={<TorneioFases />} />
                <Route path="jogadores" element={<TorneioJogadoresRacha />} />
                <Route path="partidas" element={<TorneioPartidas />} />
                <Route path="times" element={<TorneioTimes />} />
                <Route path="classificacao" element={<TorneioClassificacao />} />
                <Route path="estatisticas" element={<TorneioEstatisticas />} />
                <Route path="configuracoes" element={<TorneioConfiguracoes />} />
              </Route>

              {/* Página do time */}
              <Route path="/torneios/:torneioId/times/:timeId" element={<TorneioTimeDetalhe />} />

              {/* 404 */}
              <Route
                path="*"
                element={
                  <div className="flex h-dvh flex-col items-center justify-center p-6 text-center">
                    <h1 className="font-display text-4xl font-black text-foreground mb-2">404</h1>
                    <p className="text-muted-foreground">Página não encontrada.</p>
                    <a href="/" className="mt-4 text-primary font-bold hover:underline">
                      Voltar ao Início
                    </a>
                  </div>
                }
              />
            </Routes>
          )}
        </SyncContext.Provider>
      </Router>
    </ConfirmProvider>
  );
}
