import { useEffect, useState } from "react";
import { Settings, Download, RefreshCw } from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogHeader,
  DialogTrigger,
} from "./ui/dialog";
import { verificarVersao, type atualizacao } from "../local/updates";

export function AppSettings() {
  const [nova, setNova] = useState<ReturnType<typeof atualizacao>>(null);
  const [estado, setEstado] = useState<"buscando" | "ok" | "erro">("buscando");
  const [tentativa, atualizar] = useState(0);
  useEffect(() => {
    let ativo = true;
    const verificar = () => {
      setEstado("buscando");
      verificarVersao(tentativa > 0)
        .then((d) => {
          if (ativo) {
            setNova(d);
            setEstado("ok");
          }
        })
        .catch(() => {
          if (ativo) setEstado("erro");
        });
    };
    verificar();
    window.addEventListener("online", verificar);
    return () => {
      ativo = false;
      window.removeEventListener("online", verificar);
    };
  }, [tentativa]);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          className="relative"
          variant="ghost"
          size="icon"
          title="Configurações do aplicativo"
          aria-label={
            nova ? "Configurações, atualização disponível" : "Configurações do aplicativo"
          }
        >
          <Settings className="size-4" />
          {nova && <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Configurações do aplicativo</DialogTitle>
          <DialogDescription>
            VolleyHub {import.meta.env.VITE_ANDROID_VERSION} para Android
          </DialogDescription>
        </DialogHeader>
        <p role="status" className="text-sm">
          {estado === "buscando"
            ? "Verificando atualizações…"
            : estado === "erro"
              ? "Não foi possível verificar agora. Confira a conexão e tente novamente."
              : nova
                ? "Versão " + nova.nome + " disponível."
                : "Você está com a versão mais recente."}
        </p>
        {nova && (
          <>
            <Button asChild>
              <a href={nova.url} target="_blank" rel="noopener noreferrer">
                <Download className="size-4" /> Baixar versão {nova.nome}
              </a>
            </Button>
            <p className="text-xs text-muted-foreground">
              Abra o APK baixado e confirme a atualização no Android. Mantenha o aplicativo
              instalado para preservar os dados locais.
            </p>
          </>
        )}
        <Button
          variant="outline"
          onClick={() => atualizar((n) => n + 1)}
          disabled={estado === "buscando"}
        >
          <RefreshCw className="size-4" />
          Verificar atualizações
        </Button>
      </DialogContent>
    </Dialog>
  );
}
