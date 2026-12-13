import { sessao, servidor } from "./local/session";
import { useEffect, useState } from "react";
import { sair } from "./local/session";
import { local } from "./services/api/cliente";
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
import TorneioRacha from "./pages/Torneio/TorneioRacha";

import IndexPage from "./pages/IndexTorneio";

import { BotaoMaxTela } from "./components/BotaoMaxTela";

import { ConfirmProvider } from "./components/ui/confirm-dialog";

function SessaoLocal() {
  const [status, setStatus] = useState("Verificando envios");
  useEffect(() => {
    let parar: (() => void) | undefined;
    let ativo = true;
    void import("./local/sync").then((m) => {
      if (ativo) parar = m.monitorar(setStatus);
    });
    return () => {
      ativo = false;
      parar?.();
    };
  }, []);
  return (
    <div className="flex justify-between items-center px-3 py-1 text-xs bg-muted">
      <span>
        {sessao()?.user.nome} · {servidor ? status : "Servidor não configurado"}
      </span>
      <button className="font-bold p-2" onClick={sair}>
        Trocar acesso
      </button>
    </div>
  );
}
export default function App() {
  const [usuario, setUsuario] = useState(() => (local ? sessao()?.user : null));
  useEffect(() => {
    if (!local) return;
    const atualizar = () => setUsuario(sessao()?.user);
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
  if (local && !usuario)
    return (
      <HashRouter>
        <LoginPage />
      </HashRouter>
    );
  const Router = local ? HashRouter : BrowserRouter;
  return (
    <ConfirmProvider>
      <Router>
        <Toaster />
        {!local && <BotaoMaxTela />}
        {local && <SessaoLocal />}
        <Routes>
          {/* Rota Admin para gerencia de usuários */}
          <Route
            path="/admin/usuarios"
            element={local ? <Navigate to="/torneios" replace /> : <AdminUsuarios />}
          />

          {/* Rota raiz: landing page */}
          <Route path="/" element={local ? <Navigate to="/torneios" replace /> : <IndexPage />} />

          {/* Auth */}
          <Route
            path="/login"
            element={local ? <Navigate to="/torneios" replace /> : <LoginPage />}
          />

          {/* Páginas de gerenciamento geral */}
          <Route path="/torneios" element={<TorneiosListPage />} />
          <Route path="/torneios/novo" element={<CriarTorneioPage />} />

          {/* Partida ao vivo */}
          <Route path="/partidas/:id" element={<PartidaLivePage />} />

          {/* Layout interno do torneio */}
          <Route path="/torneios/:torneioId" element={<TorneioLayout />}>
            <Route index element={<TorneioOverview />} />
            <Route path="fases" element={<TorneioFases />} />
            <Route path="racha" element={<TorneioRacha />} />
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
              <div className="flex flex-col h-screen items-center justify-center text-center p-6">
                <h1 className="font-display text-4xl font-black text-foreground mb-2">404</h1>
                <p className="text-muted-foreground">Página não encontrada.</p>
                <a href="/" className="mt-4 text-primary font-bold hover:underline">
                  Voltar ao Início
                </a>
              </div>
            }
          />
        </Routes>
      </Router>
    </ConfirmProvider>
  );
}
