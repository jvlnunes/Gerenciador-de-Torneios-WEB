type Linha = Record<string, any>
function selecionar(item:Linha, campos:string) {
  return Object.fromEntries(campos.split(" ").filter(k=>["string","number","boolean"].includes(typeof item?.[k])).map(k=>[k,item[k]]))
}
function lista(itens:unknown):Linha[] {
  return Array.isArray(itens) ? itens.filter(i=>i && typeof i==="object") : []
}
const dadosTorneio="id nome visibilidade descricao local dataInicio dataFim bannerUrl logoUrl tipo"
export function resumoPublico(chave:string,d:Linha){
  const prefixo="pub-"+chave+"-"
  const nomes=new Map(lista(d.times).map(t=>[t.id,t.nome]))
  return {
    ...selecionar(d.torneio,dadosTorneio),id:prefixo+d.torneio.id,
    aoVivo:lista(d.partidas).filter(p=>p.status==="AO_VIVO").map(p=>({
      ...selecionar(p,"setsCasa setsVisitante setAtualCasa setAtualVisitante"),
      id:prefixo+p.id,timeCasa:{nome:nomes.get(p.timeCasaId)},timeVisitante:{nome:nomes.get(p.timeVisitanteId)}
    }))
  }
}

// O documento sincronizado inclui dados privados. Somente campos esportivos são projetados.
export function documentoPublico(d:Linha) {
  const jogador="id nome numeroCamisa posicao categoria titular indicePosicao timeId"
  return {
    torneio: selecionar(d.torneio,dadosTorneio),
    regras: selecionar(d.regras,"torneioId setsParaVencer pontosPorSet pontosTieBreak vantagemDoisPontos limiteJogadoresPorTime titularesEmQuadra substituicoesPorSet"),
    times:lista(d.times).map(t=>selecionar(t,"id nome torneioId faseId logoUrl bannerUrl corPrimaria corSecundaria")),
    jogadores:lista(d.jogadores).map(j=>selecionar(j,jogador)),
    emprestimos:lista(d.emprestimos).map(e=>selecionar(e,"id partidaId indiceSet jogadorId timeId")),
    relacionados:lista(d.relacionados).map(j=>selecionar(j,jogador+" partidaId jogadorId nomeJogador")),
    fases:lista(d.fases).map(f=>({...selecionar(f,"id nome ordem tipo torneioId"),
      ...(f.tipo === "RACHA" && f.configuracaoRacha && {
        configuracaoRacha: {
          ...selecionar(f.configuracaoRacha, "id faseId modoFormacaoTimes rotuloCategoria modoGeracaoPartidas jogadoresPorTime vitoriasSeguidasParaSair configuradoEm"),
          equilibrios: ids(f.configuracaoRacha.equilibrios),
          mostrarNotas: false,
        },
      }),
      rodadasSuicas:lista(f.rodadasSuicas).map(r=>({folgas:ids(r.folgas)}))})),
    partidas:lista(d.partidas).map(p=>({...selecionar(p,"id torneioId faseId rodada status agendadoPara local timeCasaId timeVisitanteId setsCasa setsVisitante setAtualCasa setAtualVisitante"),sets:lista(p.sets).map(s=>selecionar(s,"casa visitante"))})),
    eventos:lista(d.eventos).filter(e=>!e.anulado).map(e=>selecionar(e,"id partidaId indiceSet lado tipo tipoErro tipoCartao jogadorId jogadorNome placarCasa placarVisitante horario inicioRally ordem sacadorAntes sacadorDepois")),
    escalacao:lista(d.escalacao).map(e=>({...selecionar(e,"id partidaId indiceSet timeId indicePosicaoSaque sacaPrimeiro"),banco:ids(e.banco),titulares:lista(e.titulares).map(t=>selecionar(t,"jogadorId indicePosicao"))})),
    substituicoes:lista(d.substituicoes).map(s=>selecionar(s,"id partidaId indiceSet timeId idJogadorSaindo nomeJogadorSaindo numeroJogadorSaindo idJogadorEntrando nomeJogadorEntrando numeroJogadorEntrando indicePosicao placarCasa placarVisitante criadoEm"))
  }
}
function ids(items:unknown) {return Array.isArray(items)?items.filter(i=>typeof i==="string"):[]}
