import { useContext, useEffect, useState } from "react";
import { Bell, Download, RefreshCw } from "lucide-react";
import { createContext } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { verificarVersao, type atualizacao } from "@/local/updates";

export const SyncContext = createContext({ status: "", recebido: false });

export function useAtualizacao() {
  const [nova, setNova] = useState<ReturnType<typeof atualizacao>>(null);
  const [estado, setEstado] = useState<"buscando" | "ok" | "erro">("buscando");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    const verificar = () => {
      setEstado("buscando");
      verificarVersao(tentativa > 0)
        .then((d) => ativo && (setNova(d), setEstado("ok")))
        .catch(() => ativo && setEstado("erro"));
    };
    verificar();
    window.addEventListener("online", verificar);
    return () => {
      ativo = false;
      window.removeEventListener("online", verificar);
    };
  }, [tentativa]);

  return { nova, estado, verificar: () => setTentativa((n) => n + 1) };
}

export function NotificacoesMenu() {
  const { status, recebido } = useContext(SyncContext);
  const { nova, estado, verificar } = useAtualizacao();
  const ocupado = status === "Enviando…" || status === "Sincronizando…";
  const pendente = !!nova || recebido || (!!status && status !== "Em dia");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={pendente ? "Notificações, há itens pendentes" : "Notificações"}
        >
          <Bell className="size-4" />
          {pendente && <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" />}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72 space-y-4">
        <section className="space-y-2">
          <p className="text-xs font-bold uppercase text-muted-foreground">Aplicativo</p>
          {nova ? (
            <>
              <p className="text-sm">Versão {nova.nome} disponível.</p>
              <Button asChild size="sm" className="w-full">
                <a href={nova.url} target="_blank" rel="noopener noreferrer">
                  <Download className="size-4" /> Baixar versão {nova.nome}
                </a>
              </Button>
              <p className="text-xs text-muted-foreground">
                Abra o APK e confirme a instalação. Seus dados locais são preservados.
              </p>
            </>
          ) : (
            <p className="text-sm">
              {estado === "erro"
                ? "Não foi possível verificar agora."
                : estado === "buscando"
                  ? "Verificando atualizações…"
                  : "Você está com a versão mais recente."}
            </p>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={verificar}
            disabled={estado === "buscando"}
          >
            <RefreshCw className="size-4" /> Verificar atualizações
          </Button>
        </section>

        <section className="space-y-2 border-t pt-4">
          <p className="text-xs font-bold uppercase text-muted-foreground">Sincronização</p>
          <p className="text-sm">{status || "Ainda não sincronizado"}</p>
          {recebido ? (
            <Button size="sm" className="w-full" onClick={() => location.reload()}>
              Atualizar tela com os dados recebidos
            </Button>
          ) : (
            <Button
              size="sm"
              className="w-full"
              disabled={ocupado}
              onClick={() => window.dispatchEvent(new Event("sincronizar"))}
            >
              <RefreshCw className={ocupado ? "size-4 animate-spin" : "size-4"} />
              Sincronizar agora
            </Button>
          )}
        </section>
      </PopoverContent>
    </Popover>
  );
}
