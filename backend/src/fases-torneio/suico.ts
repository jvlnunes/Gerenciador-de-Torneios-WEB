// Domínio puro compartilhado pela API e pelo SQLite.
type Jogo = {timeCasaId:string; timeVisitanteId:string; status:string; setsCasa:number; setsVisitante:number}
export type RodadaSuica = {folgas:string[]}

export function campanhas(ids:string[], partidas:Jogo[], rodadas:RodadaSuica[]) {
  const tabela = new Map(ids.map(id => [id,{id,vitorias:0,derrotas:0,folgas:0}]))
  for (const {folgas} of rodadas) for (const id of folgas) {
    const t=tabela.get(id)
    if(t){ t.vitorias++; t.folgas++ }
  }
  for(const j of partidas) {
    if(j.status!=="FINALIZADA" || j.setsCasa===j.setsVisitante) continue
    const casa=tabela.get(j.timeCasaId), visitante=tabela.get(j.timeVisitanteId)
    if(!casa || !visitante) continue
    const [v,d]=j.setsCasa>j.setsVisitante ? [casa,visitante] : [visitante,casa]
    v.vitorias++
    d.derrotas++
  }
  return [...tabela.values()].sort((a,b)=>b.vitorias-a.vitorias || a.derrotas-b.derrotas)
}

export function sortearSuico(ids:string[], partidas:Jogo[], rodadas:RodadaSuica[], aleatorio=Math.random) {
  if (new Set(ids).size!==ids.length || ids.length<2) throw Error("Escolha pelo menos dois times diferentes.")
  if (partidas.some(j=>j.status!=="FINALIZADA" || j.setsCasa===j.setsVisitante))
    throw Error("Finalize as partidas da rodada anterior antes de sortear.")
  const ativos=campanhas(ids,partidas,rodadas).filter(t=>t.vitorias<2 && t.derrotas<2)
  if(!ativos.length) throw Error("Fase suíça encerrada.")
  if(ativos.some(t=>t.vitorias+t.derrotas!==rodadas.length)) throw Error("Confira os participantes e resultados das rodadas anteriores.")
  const grupos=new Map<string,typeof ativos>()
  for(const t of ativos){
    const chave=t.vitorias+"-"+t.derrotas
    const grupo=grupos.get(chave) ?? []
    grupo.push(t)
    grupos.set(chave,grupo)
  }
  const folgas:string[]=[], jogos:{timeCasaId:string;timeVisitanteId:string}[]=[]
  const repetido=(a:string,b:string)=>partidas.some(j=>
    (j.timeCasaId===a && j.timeVisitanteId===b)||(j.timeCasaId===b && j.timeVisitanteId===a))
  for(const grupo of grupos.values()){
    for(let i=grupo.length-1;i>0;i--){
      const j=Math.floor(aleatorio()*(i+1))
      ;[grupo[i],grupo[j]]=[grupo[j],grupo[i]]
    }
    if(grupo.length%2){
      const min=Math.min(...grupo.map(t=>t.folgas))
      folgas.push(grupo.splice(grupo.findIndex(t=>t.folgas===min),1)[0].id)
    }
    // Na campanha 1–1, cada equipe tem no máximo um adversário anterior no grupo.
    const pares:typeof jogos=[]
    while(grupo.length){
      const a=grupo.pop()!.id
      const i=grupo.findIndex(b=>!repetido(a,b.id))
      const b=grupo.splice(i<0?0:i,1)[0].id
      if(i<0 && pares.length){
        const troca=pares.find(p=>!repetido(a,p.timeVisitanteId) && !repetido(b,p.timeCasaId))
        if(troca){
          pares.push({timeCasaId:a,timeVisitanteId:troca.timeVisitanteId})
          troca.timeVisitanteId=b
          continue
        }
      }
      pares.push({timeCasaId:a,timeVisitanteId:b})
    }
    jogos.push(...pares)
  }
  return {folgas,jogos}
}
