import { useState } from "react"
import { campanhas } from "../../../../../backend/src/fases-torneio/suico"
import { Button } from "@/components/ui/button"
import api, { type FaseTorneio, type Partida, type Time } from "@/services/api"

export function PainelSuico({fase,times,jogos,gerenciar,atualizar}:{
  fase:FaseTorneio;times:Time[];jogos:Partida[];gerenciar:boolean;atualizar:()=>Promise<void>
}) {
  const [erro,setErro]=useState("")
  const [salvando,setSalvando]=useState(false)
  const rodadas=fase.rodadasSuicas ?? []
  const tabela=campanhas(times.map(t=>t.id),jogos,rodadas)
  const pendentes=jogos.some(p=>p.status!=="FINALIZADA")
  const encerrada=tabela.length>0 && tabela.every(t=>t.vitorias>=2||t.derrotas>=2)
  async function sortear(){
    setErro("")
    setSalvando(true)
    try {
      await api.request(`/torneios/${fase.torneioId}/fases/${fase.id}/suico`, {
        method:"POST",body:JSON.stringify({rodada:rodadas.length+1})
      })
      await atualizar()
    } catch(e){setErro((e as Error).message)}
    finally{setSalvando(false)}
  }
  return <section className="mb-5 space-y-3 rounded-xl border bg-card p-4">
    <h2 className="font-display text-xl font-bold">{fase.nome || "Fase "+fase.ordem} · Suíço</h2>
    <p className="text-xs text-muted-foreground">Duas vitórias classificam. Duas derrotas eliminam. Em grupos ímpares, a folga vale uma vitória.</p>
    {rodadas.length>0 && <div className="divide-y">
      {tabela.map(t=><div key={t.id} className="flex items-center gap-3 py-2 text-sm">
        <span className="min-w-0 flex-1">{times.find(time=>time.id===t.id)?.nome}</span>
        <span className="text-xs">{t.vitorias>=2?"Classificado":t.derrotas>=2?"Eliminado":"Em disputa"}</span>
        <strong>{t.vitorias}–{t.derrotas}</strong>
      </div>)}
      {rodadas.map((r,i)=>r.folgas.length>0 && <p key={i} className="py-1 text-xs text-muted-foreground">Folga na {i+1}ª rodada · {r.folgas.map(id=>times.find(t=>t.id===id)?.nome).join(", ")}</p>)}
    </div>}
    {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    {encerrada ? <strong>Fase encerrada</strong> : gerenciar &&
      <Button disabled={salvando||pendentes||times.length<2} onClick={sortear}>
        {pendentes?"Aguardando resultados":salvando?"Sorteando…":"Sortear "+(rodadas.length+1)+"ª rodada"}
      </Button>}
  </section>
}
