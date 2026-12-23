import { useState } from "react";
import api from "@/services/api";
import { ModalShell } from "@/components/ui/modal-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, Loader2, Shuffle, X } from "lucide-react";

interface Props {
  faseId: string;
  totalJogadores: number;
  jogadoresPorTime: number;
  onClose: () => void;
  onSorted: (mensagem: string) => void;
}

export function ModalSortearRacha({ faseId, totalJogadores, jogadoresPorTime, onClose, onSorted }: Props) {
  const sugerido = Math.max(2, Math.ceil(totalJogadores / jogadoresPorTime));
  const [quantidade, setQuantidade] = useState(String(sugerido));
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const q = Number(quantidade);
  const valido = Number.isInteger(q) && q >= 2 && q <= 32;
  const capacidade = valido ? q * jogadoresPorTime : 0;
  const coringas = Math.max(0, capacidade - totalJogadores);
  const banco = Math.max(0, totalJogadores - capacidade);

  const sortear = async () => {
    if (!valido) return setErro("Informe entre 2 e 32 times.");
    setBusy(true);
    setErro(null);
    try {
      const r = await api.fases.sortearTimes(faseId, { quantidadeTimes: q });
      const partes = [`${r.times.length} times criados.`];
      if (r.coringas) partes.push(`${r.coringas} coringa(s) criado(s) com a média das notas.`);
      if (r.banco.length) partes.push(`Banco: ${r.banco.join(", ")}.`);
      onSorted(partes.join(" "));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose} backdropClassName="bg-black/60 p-4"
      contentClassName="w-full max-w-md space-y-5 rounded-2xl border bg-background p-6 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Sortear times</h2>
        <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">Quantidade de times</label>
        <Input type="number" min={2} max={32} className="w-28" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
        <p className="text-xs text-muted-foreground">
          {jogadoresPorTime} jogadores por time · {totalJogadores} no elenco
        </p>
      </div>

      <div className="rounded-xl border bg-muted/30 p-3 text-sm">
        {!valido ? (
          <span className="text-destructive">Informe entre 2 e 32 times.</span>
        ) : (
          <>
            <p>{q} times de {jogadoresPorTime}.</p>
            <p className="mt-1">
              {coringas > 0
                ? `${coringas} coringa(s) completarão as vagas, com a média das notas do elenco.`
                : "Todos os times ficam completos."}
            </p>
            {banco > 0 && <p className="mt-1">{banco} jogador(es) ficarão no banco.</p>}
          </>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        O sorteio acontece uma vez. Para refazer, remova os times na aba Times.
      </p>

      {erro && (
        <div className="flex items-center gap-2 text-sm text-destructive"><AlertCircle className="h-4 w-4" /> {erro}</div>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancelar</Button>
        <Button onClick={sortear} disabled={busy || !valido} className="gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />} Sortear
        </Button>
      </div>
    </ModalShell>
  );
}
