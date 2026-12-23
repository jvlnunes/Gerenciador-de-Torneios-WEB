import { expect, it } from "vitest"
import { campanhas, sortearSuico, type RodadaSuica } from "../../../backend/src/fases-torneio/suico"
import { corDoTexto } from "../services/contraste"
import { operar } from "./documento"

it("contrasta o texto inclusive quando as duas cores forem brancas",()=>{
  expect(corDoTexto("#fff","#ffffff")).toBe("#000000")
  expect(corDoTexto("#000000")).toBe("#ffffff")
  expect(corDoTexto("#f5f5f5","#888888")).toBe("#000000")
})

it.each([2,3,4,5,6,7,8,12,16,32])("sorteia %i equipes somente dentro da mesma campanha até duas vitórias ou derrotas",n=>{
  const ids=Array.from({length:n},(_,i)=>String(i))
  const rodadas:RodadaSuica[]=[]
  const jogos:Parameters<typeof campanhas>[1]=[]
  for(let r=0;r<3;r++){
    const antes=campanhas(ids,jogos,rodadas)
    const ativos=antes.filter(t=>t.vitorias<2 && t.derrotas<2)
    if(!ativos.length) break
    const sorteio=sortearSuico(ids,jogos,rodadas,()=>0.43)
    const todos=[...sorteio.folgas,...sorteio.jogos.flatMap(j=>[j.timeCasaId,j.timeVisitanteId])]
    expect(todos.sort()).toEqual(ativos.map(t=>t.id).sort())
    if(n%4===0) expect(sorteio.folgas).toHaveLength(0)
    for(const j of sorteio.jogos) {
      const a=ativos.find(t=>t.id===j.timeCasaId)!
      const b=ativos.find(t=>t.id===j.timeVisitanteId)!
      expect([a.vitorias,a.derrotas]).toEqual([b.vitorias,b.derrotas])
      jogos.push({...j,status:"FINALIZADA",setsCasa:3,setsVisitante:1})
    }
    rodadas.push({folgas:sorteio.folgas})
  }
  expect(campanhas(ids,jogos,rodadas).every(t=>t.vitorias===2||t.derrotas===2)).toBe(true)
  expect(()=>sortearSuico(ids,jogos,rodadas)).toThrow(/encerrada/)
})

it("gera e persiste uma rodada no modo local, sem duplicar partidas",()=>{
  const d=operar([], "/torneios",{method:"POST",body:'{"nome":"Copa"}'},"local").salvar!
  const post=(path:string,dados:unknown)=>operar([d],path,{method:"POST",body:JSON.stringify(dados)},"local")
  const torneioId=d.torneio.id
  for(const nome of ["A","B","C","D"]) post("/times",{torneioId,nome})
  post("/torneios/"+torneioId+"/fases",{tipo:"SUICO",ordem:1})
  const path="/torneios/"+torneioId+"/fases/"+d.fases[0].id+"/suico"
  post(path,{rodada:1})
  expect(d.partidas).toHaveLength(2)
  expect(()=>post(path,{rodada:1})).toThrow(/já gerada/)
  expect(()=>post(path,{rodada:2})).toThrow(/Finalize/)
})
