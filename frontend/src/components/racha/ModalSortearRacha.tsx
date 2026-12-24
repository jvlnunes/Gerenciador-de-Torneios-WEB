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

  const [plano, setPlano] = useState<Awaited<ReturnType<typeof api.fases.previaSorteio>> | null>(null);
  const sortear = async (confirmar=false) => {
    if (!valido) return setErro("Informe entre 2 e 32 times.");
    setBusy(true);
    setErro(null);
    try {
      if (!confirmar || !plano) {
        setPlano(await api.fases.previaSorteio(faseId,q));
        return;
      }
      const r = await api.fases.confirmarSorteio(faseId,plano);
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

  const fechar = () => { if(!busy) onClose(); };
  return (
    <ModalShell onClose={fechar} backdropClassName="bg-black/60 p-3"
      contentClassName="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-background shadow-xl">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <h2 className="font-display text-xl font-bold">{plano ? "Prévia do sorteio" : "Sortear times"}</h2>
        <button onClick={fechar} aria-label="Fechar" className="rounded-lg p-3 hover:bg-muted"><X className="size-5"/></button>
      </div>
      <div className="min-h-0 space-y-4 overflow-y-auto p-5">
        {plano ? <>
          <p className="text-sm text-muted-foreground">{plano.times.length} times · {plano.coringas} coringa(s) · {plano.banco.length} no banco. Nada foi salvo ainda.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {plano.times.map(t=><section key={t.nome} className="rounded-xl border bg-card p-3">
              <h3 className="mb-1 font-semibold text-primary">{t.nome} · Média {t.media == null ? "—" : t.media.toLocaleString("pt-BR",{minimumFractionDigits:2})}</h3>
              <ul className="divide-y text-sm">{t.jogadores.map(j=><li key={j.id} className="flex flex-wrap items-center justify-between gap-1 py-2">
                <span className={j.coringa?"font-semibold text-primary":"break-words"}>{j.nome}</span>
                <span className="text-xs text-muted-foreground">{j.posicao || "Sem posição"}</span>
              </li>)}</ul>
            </section>)}
          </div>
          {!!plano.banco.length && <p className="rounded-lg bg-muted p-3 text-sm"><strong>Banco</strong> · {plano.banco.map(j=>j.nome).join(", ")}</p>}
        </> : <>
          <label className="block space-y-2 text-sm font-semibold">Quantidade de times
            <Input type="number" min={2} max={32} value={quantidade} disabled={busy} onChange={e=>setQuantidade(e.target.value)}/>
          </label>
          <p className="text-sm">{jogadoresPorTime} por time · {totalJogadores} jogadores disponíveis</p>
          <p className="rounded-xl bg-muted p-3 text-sm">{!valido ? "Escolha de 2 a 32 times." :
            coringas ? `Serão criados ${coringas} coringa(s) com a média das notas e a posição de um jogador real sorteado.` :
            banco ? `${banco} jogador(es) ficarão no banco.` : "Todos os times ficarão completos."}</p>
        </>}
      </div>
      <div className="space-y-2 border-t p-4">
        {erro && <p role="alert" className="flex items-center gap-2 text-sm text-destructive"><AlertCircle className="size-4"/>{erro}</p>}
        {plano && <div className="flex flex-wrap gap-2">
          <Button className="flex-1" variant="outline" disabled={busy} onClick={()=>{setPlano(null);setErro(null)}}>Alterar quantidade</Button>
          <Button className="flex-1" variant="outline" disabled={busy} onClick={()=>sortear()}><Shuffle className="size-4"/> Sortear novamente</Button>
        </div>}
        <Button className="w-full" disabled={busy||!valido} onClick={()=>sortear(!!plano)}>
          {busy && <Loader2 className="size-4 animate-spin"/>}{plano?"Confirmar e criar times":"Ver sorteio"}
        </Button>
      </div>
    </ModalShell>
  );
}
