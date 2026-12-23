import { useEffect, useState } from "react";
import api from "@/services/api";
import type { FaseTorneio, FilaRachaEstado, Time } from "@/services/api/interfaces";
import { Button } from "@/components/ui/button";

export function PainelGeracaoRacha({
  fase,
  times,
  canManage,
  onMudou,
}: {
  fase: FaseTorneio;
  times: Time[];
  canManage: boolean;
  onMudou: () => void;
}) {
  const config = fase.configuracaoRacha!;
  const automatico = config.modoGeracaoPartidas === "AUTOMATICO";
  const [fila, setFila] = useState<FilaRachaEstado | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const nomeTime = (id?: string | null) =>
    times.find((time) => time.id === id)?.nome ?? "—";

  useEffect(() => {
    if (automatico) {
      void api.fases.buscarFilaRacha(fase.id).then(setFila).catch(() => setFila(null));
    }
  }, [automatico, fase.id]);

  const iniciarFila = async () => {
    setBusy(true);
    setErro(null);
    try {
      const resultado = await api.fases.iniciarFilaRacha(fase.id);
      setFila(resultado.estado);
      onMudou();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-5 space-y-3 rounded-xl border bg-card p-4 text-sm">
      <p>
        Geração: <strong>{automatico ? "Automática (rei da quadra)" : "Manual"}</strong>
        <span className="text-muted-foreground"> · alterável em Jogadores › Configurações</span>
      </p>

      {automatico && (
        fila ? (
          <div className="space-y-1 text-sm">
            <p><strong>Na quadra:</strong> {nomeTime(fila.timeDefensorId)} ({fila.vitoriasSeguidas} vitória(s) seguida(s))</p>
            <p><strong>Fila:</strong> {fila.timesAguardando.map(nomeTime).join(" → ") || "vazia"}</p>
          </div>
        ) : canManage && (
          <Button disabled={busy || times.length < 2} onClick={() => void iniciarFila()}>
            Iniciar fila do racha
          </Button>
        )
      )}

      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </section>
  );
}
