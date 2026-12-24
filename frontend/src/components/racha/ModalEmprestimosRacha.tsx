import { useEffect, useState } from "react";
import { ModalShell } from "@/components/ui/modal-shell";
import { Button } from "@/components/ui/button";
import api from "@/services/api";
import type { Partida, Time } from "@/services/api/interfaces";
import type { PainelEmprestimos } from "@/services/api/partidas";

export function ModalEmprestimosRacha({ partida, onClose }: { partida: Partida; onClose: () => void }) {
  const [times, setTimes] = useState<Time[]>([]);
  const [painel,setPainel] = useState<PainelEmprestimos>([]);
  const [erro,setErro]=useState("");
  const [busy,setBusy]=useState(true);
  const set=partida.setsCasa+partida.setsVisitante;
  const nome=(id:string)=>times.find(t=>t.id===id)?.nome ?? "Equipe";
  useEffect(()=>{
    let ativo=true;
    Promise.all([api.times.listarPorTorneio(partida.torneioId),api.partidas.emprestimos(partida.id,set)])
      .then(([lista,dados])=>{if(ativo){setTimes(lista);setPainel(dados)}})
      .catch(e=>{if(ativo)setErro(e.message)})
      .finally(()=>{if(ativo)setBusy(false)});
    return ()=>{ativo=false};
  },[partida.id,partida.torneioId,set]);
  async function alterar(acao:string | {jogadorId:string;timeId:string}){
    setBusy(true); setErro("");
    try{ setPainel(await api.partidas.emprestimos(partida.id,set,acao)) }
    catch(e){setErro((e as Error).message)}
    finally{setBusy(false)}
  }
  return <ModalShell onClose={()=>{if(!busy)onClose()}} backdropClassName="bg-black/60 p-3"
    contentClassName="max-h-[90dvh] overflow-y-auto w-full max-w-lg space-y-4 rounded-2xl border bg-background p-5 shadow-xl">
    <h2 className="font-display text-xl font-bold">{painel.some(t=>t.coringa)?"Escolha quem joga como coringa":"Empréstimos"} · {set+1}º set</h2>
    <p className="text-sm text-muted-foreground">O jogador volta ao time de origem ao fim do set. As sugestões priorizam o equilíbrio entre as equipes.</p>
    {busy && !painel.length && <p>Carregando elencos…</p>}
    {painel.map(t=><section key={t.timeId+(t.coringa?.id??"")} className="space-y-2 rounded-xl border p-3 text-sm">
      <h3 className="font-bold">{nome(t.timeId)} · {t.vagas ? t.vagas+" vaga(s)" : "Completo"}</h3>
      {t.elenco.map(j=><div key={j.jogadorId} className="flex items-center justify-between gap-2">
        <span>{j.nome} · {j.posicao || "Sem posição"}</span>
        {j.emprestimoId && <Button size="sm" variant="outline" disabled={busy} onClick={()=>alterar(j.emprestimoId!)}>Devolver</Button>}
      </div>)}
      {t.vagas>0 && <>
        <h4 className="border-t pt-2 font-semibold">{t.coringa ? t.coringa.nome+" · "+(t.coringa.posicao || "Sem posição") : "Jogadores de times em espera"}</h4>
        {!t.sugestoes.length && <p>Nenhum jogador disponível.</p>}
        {t.sugestoes.map(j=><div key={j.jogadorId} className="flex items-center justify-between gap-2">
          <span>{j.nome} · {nome(j.doadoPorTimeId)}{t.coringa && <small className="block text-primary">{j.nivel} · {j.posicao || "Sem posição"}</small>}</span>
          <Button size="sm" disabled={busy} onClick={()=>alterar({jogadorId:j.jogadorId,timeId:t.timeId})}>{t.coringa?"Escolher":"Emprestar"}</Button>
        </div>)}
      </>}
    </section>)}
    {erro && <p role="alert" className="text-destructive">{erro}</p>}
    <Button className="w-full" disabled={busy || painel.some(t=>t.coringa && t.vagas>0)} onClick={onClose}>
      {painel.some(t=>t.coringa && t.vagas>0) ? "Escolha um jogador para cada coringa" : "Concluir"}
    </Button>
  </ModalShell>
}
