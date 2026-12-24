import { painelEmprestimos, nivel, aplicarEmprestimos } from "../../../backend/src/fases-torneio/emprestimos-racha";
import { sortearSuico } from "../../../backend/src/fases-torneio/suico";
import type { Documento } from "./storage";
import { criarFaseRacha, operarRacha, finalizarRacha } from "./racha";
import type { Partida, Time, Jogador } from "../services/api/interfaces";
const uuid = () => crypto.randomUUID();
function exigir<T>(item: T | undefined): T {
  if (!item) throw Error("Registro local não encontrado");
  return item;
}
function alterar<T extends { id: string }>(
  lista: T[],
  id: string,
  metodo: string,
  dados: Partial<T>,
) {
  const item = exigir(lista.find((x) => x.id === id));
  if (metodo === "DELETE") lista.splice(lista.indexOf(item), 1);
  if (metodo === "PUT") Object.assign(item, dados, { id });
  return item;
}
export function operar<T>(
  docs: Documento[],
  path: string,
  opts: RequestInit,
  usuario: string,
): { result: T; salvar?: Documento; excluir?: string } {
  const url = new URL(path, "https://localhost");
  const [, grupo, id, sub, chave] = url.pathname.split("/");
  const metodo = opts.method ?? "GET",
    get = metodo === "GET",
    post = metodo === "POST",
    del = metodo === "DELETE";
  const dados = JSON.parse(String(opts.body ?? "{}"));
  const agora = new Date().toISOString();

  const resposta = (result: unknown, salvar?: Documento) => ({
    result: result as T,
    salvar: get || (sub === "sorteio" && chave === "previa") ? undefined : salvar,
  });
  if (grupo === "torneios" && !id) {
    if (get) return resposta(docs.map((d) => d.torneio));
    const torneioId = uuid();
    const torneio = {
      status: "RASCUNHO",
      ...dados,
      id: torneioId,
      podeGerenciar: true,
      organizadores: [{ usuarioId: usuario }],
    };
    return resposta(torneio, {
      torneio,
      regras: {
        torneioId,
        setsParaVencer: 3,
        pontosPorSet: 25,
        pontosTieBreak: 15,
        vantagemDoisPontos: true,
        limiteJogadoresPorTime: 6,
        ...(dados.tipo==="RACHA" && { setsParaVencer:1,pontosPorSet:15,limiteJogadoresPorTime:4,titularesEmQuadra:4 }),
      },
      times: [],
      jogadores: [],
      partidas: [],
      relacionados: [],
      escalacao: [],
      eventos: [],
      substituicoes: [],
      fases: dados.tipo === "RACHA" ? [criarFaseRacha(torneioId)] : [],
    });
  }
  const tid = url.searchParams.get("torneioId") ?? dados.torneioId;
  const d = exigir(
    docs.find((x) =>
      grupo === "torneios"
        ? x.torneio.id === id
        : !id
          ? x.torneio.id === tid
          : grupo === "times"
            ? x.times.some((t) => t.id === id)
            : grupo === "fases"
              ? x.fases.some((f) => f.id === id)
              : x.partidas.some((p) => p.id === id),
    ),
  );
  const ok = (valor?: unknown) => resposta(valor, d);
  const torneioId = d.torneio.id;
  if (grupo === "torneios") {
    if (sub === "backup" && get) return ok({ versao: 1, ...d, envio: undefined });
    if (sub === "organizadores" && get)
      return ok([{ id: "local", usuarioId: "local", nome: "Operador local", email: "" }]);
    if (sub === "regras") {
      const config=d.fases.find(f=>f.tipo==="RACHA")?.configuracaoRacha;
      if(config && dados.limiteJogadoresPorTime) {
        config.jogadoresPorTime = dados.limiteJogadoresPorTime;
        dados.titularesEmQuadra = Math.min(6,config.jogadoresPorTime);
      }
      return ok(Object.assign(d.regras, dados, { torneioId }));
    }
    if (sub === "fases" && chave && url.pathname.endsWith("/suico") && post) {
      const fase = exigir(d.fases.find(f=>f.id===chave && f.tipo==="SUICO"))
      const anteriores = fase.rodadasSuicas ?? []
      if (dados.rodada!==anteriores.length+1) throw Error("Rodada já gerada. Atualize a página.")
      const sorteio = sortearSuico(d.times.map(t=>t.id), d.partidas.filter(p=>p.faseId===chave), anteriores)
      for (const jogo of sorteio.jogos) operar([d], "/partidas", {
        method:"POST", body: JSON.stringify({...jogo,torneioId,faseId:chave,rodada:dados.rodada})
      }, usuario)
      fase.rodadasSuicas = [...anteriores,{folgas:sorteio.folgas}]
      return ok(sorteio)
    }
    if (sub === "fases") {
      if (get) return ok(d.fases);
      if (d.torneio.tipo === "RACHA" || dados.tipo === "RACHA")
        throw Error("O Racha tem uma única fase, criada com o torneio.");
      const fase = { ...dados, id: uuid(), torneioId };
      d.fases.push(fase);
      return ok(fase);
    }
    if (!sub) {
      if (del) return { ...ok(), salvar: undefined, excluir: id };
      return ok(Object.assign(d.torneio, dados, { id }));
    }
  }
  if (grupo === "fases" && !sub) return ok(alterar(d.fases, id, metodo, dados));
  const racha = d.torneio.tipo === "RACHA" ? d.fases.find(f => f.tipo === "RACHA") : undefined;
  const agendar = (timeCasaId: string, timeVisitanteId: string) =>
    operar<Partida>([d], "/partidas", {
      method: "POST",
      body: JSON.stringify({ torneioId, faseId: racha?.id, timeCasaId, timeVisitanteId }),
    }, usuario).result;
  if (grupo === "fases" && racha && racha.id === id)
    return ok(operarRacha(d, racha, sub, chave, metodo, dados, agendar));
  const equipe = (id: string) => exigir(d.times.find((t) => t.id === id));
  if (grupo === "times") {
    if (sub === "jogadores") {
      if (get) return ok(d.jogadores.filter((j) => j.timeId === id));
      if (post) {
        const j: Jogador = { ...dados, timeId: id, id: uuid(), criadoEm: agora };
        d.jogadores.push(j);
        return ok(j);
      }
      return ok(alterar(d.jogadores, chave, metodo, dados));
    }
    if (post) {
      const time: Time = { ...dados, id: uuid(), torneioId };
      if (racha) time.faseId = null;
      d.times.push(time);
      return ok(time);
    }
    const contar = (t: Time) => ({
      ...t,
      quantidadeJogadores: d.jogadores.filter((j) => j.timeId === t.id).length,
    });
    if (!id) return ok(d.times.map(contar));
    if (del) {
      if (d.partidas.some((p) => [p.timeCasaId, p.timeVisitanteId].includes(id)))
        throw Error("Remova as partidas deste time primeiro");
      if (racha) {
        if(equipe(id).faseId===racha.id) d.jogadores=d.jogadores.filter(j=>j.timeId!==id || !j.coringa);
        for (const j of d.jogadores) if (j.timeId === id) j.timeId = null;
        if (d.filaRacha) d.filaRacha.timesAguardando = d.filaRacha.timesAguardando.filter(t => t !== id);
      } else d.jogadores = d.jogadores.filter((j) => j.timeId !== id);
    }
    return ok(contar(alterar(d.times, id, metodo, dados)));
  }
  if (grupo === "partidas") {
    const formatar = (p: Partida) => {
      const c = equipe(p.timeCasaId),
        v = equipe(p.timeVisitanteId),
        r = d.regras;
      return {
        ...p,
        nomeTimeCasa: c.nome,
        nomeTimeVisitante: v.nome,
        logoTimeCasa: c.logoUrl,
        logoTimeVisitante: v.logoUrl,
        pontosParaVencerSet: r.pontosPorSet,
        pontosParaVencerUltimoSet: racha && r.setsParaVencer===1 ? r.pontosPorSet : r.pontosTieBreak,
        setsParaVencerPartida: r.setsParaVencer,
        titularesPorTime: r.titularesEmQuadra ?? r.limiteJogadoresPorTime,
        substituicoesPorSet: r.substituicoesPorSet ?? 6,
        vantagemDoisPontos: r.vantagemDoisPontos,
      };
    };
    if (!id) {
      if (get) return ok(d.partidas.map(formatar));
      if (dados.timeCasaId === dados.timeVisitanteId) throw Error("Escolha dois times diferentes");
      const p = formatar({
        status: "AGENDADA",
        sets: [],
        setsCasa: 0,
        setsVisitante: 0,
        setAtualCasa: 0,
        setAtualVisitante: 0,
        ...dados,
        id: uuid(),
        torneioId,
        criadoEm: agora,
      });
      d.partidas.push(p);
      return ok(p);
    }
    const p = exigir(d.partidas.find((p) => p.id === id));
    const daPartida = (x: { partidaId: string }) => x.partidaId === id;
    const indice = url.searchParams.get("indiceSet");
    const doSet = (x: { partidaId: string; indiceSet: number }) =>
      daPartida(x) && (indice === null || x.indiceSet === Number(indice));
    const registro = { ...dados, id: uuid(), partidaId: id, criadoEm: agora };
    if (!sub) {
      if (del) {
        d.emprestimos=d.emprestimos?.filter(e=>!daPartida(e));
        for (const lista of [d.escalacao, d.eventos, d.relacionados, d.substituicoes]) {
          for (let i = lista.length - 1; i >= 0; i--) if (daPartida(lista[i])) lista.splice(i, 1);
        }
      }
      if (dados.setsCasa + dados.setsVisitante > p.setsCasa + p.setsVisitante)
        p.sets.push({ casa: p.setAtualCasa, visitante: p.setAtualVisitante });
      const partida = alterar(d.partidas, id, metodo, dados);
      if (racha && d.filaRacha?.partidaAtualId === id) {
        if (del) delete d.filaRacha;
        else if (metodo === "PUT") finalizarRacha(d, racha, partida, agendar);
      }
      return ok(formatar(partida));
    }
    if (racha?.configuracaoRacha && (sub==="emprestimos" || (get && sub==="jogadores"))) {
      const config=racha.configuracaoRacha;
      const atual=Math.max(0,p.setsCasa+p.setsVisitante-Number(p.status==="FINALIZADA"));
      const indiceSet=indice===null ? atual : Number(indice);
      const vinculos=()=> (d.emprestimos??[]).filter(e=>daPartida(e)&&e.indiceSet===indiceSet);
      if (sub==="jogadores") {
        return ok(aplicarEmprestimos(d.jogadores,vinculos()).map(j=>({jogadorId:j.id,id:j.id,nomeJogador:j.nome,partidaId:id,
          timeId:j.timeId,titular:!!j.titular,indicePosicao:j.indicePosicao,posicao:j.posicao,numeroCamisa:j.numeroCamisa
        })).filter(j=>j.timeId===p.timeCasaId || j.timeId===p.timeVisitanteId));
      }
      if (!d.torneio.podeGerenciar || p.status==="FINALIZADA" || indiceSet!==atual) throw Error("Empréstimo indisponível.");
      if(!get && [...d.escalacao,...d.eventos.filter(e=>!e.anulado)].some(e=>daPartida(e)&&e.indiceSet===indiceSet))
        throw Error("Altere os empréstimos antes de confirmar a escalação do set.");
      const painel=()=>painelEmprestimos(d.jogadores.map(j=>({id:j.id,nome:j.nome,timeId:j.timeId??null,
        posicao:j.posicao??null,coringa:j.coringa,nivel:nivel(j),categoria:j.categoria??null,forca:(j.notaOfensiva??0)+(j.notaDefensiva??0)})),
        [p.timeCasaId,p.timeVisitanteId],vinculos(),config.jogadoresPorTime,config.equilibrios);
      if (post) {
        const time=painel().find(t=>t.timeId===dados.timeId);
        if(!time?.sugestoes.some(j=>j.jogadorId===dados.jogadorId)) throw Error("Sem vaga ou jogador indisponível.");
        (d.emprestimos??=[]).push({id:uuid(),partidaId:id,indiceSet,coringaId:time.coringa?.id,timeId:dados.timeId,jogadorId:dados.jogadorId});
      } else if(del) {
        const vinculo=exigir(vinculos().find(e=>e.id===chave));
        d.emprestimos=d.emprestimos?.filter(e=>e!==vinculo);
      }
      return ok(painel());
    }
    if (sub === "jogadores") {
      if (post) {
        d.relacionados = d.relacionados.filter((x) => !daPartida(x));
        for (const jogadorId of [...dados.timeCasaIds, ...dados.timeVisitanteIds]) {
          const j = exigir(d.jogadores.find((j) => j.id === jogadorId));
          d.relacionados.push({
            ...j,
            id: uuid(),
            partidaId: id,
            timeId: exigir(j.timeId ?? undefined),
            jogadorId,
            nomeJogador: j.nome,
            titular: !!j.titular,
          });
        }
      }
      const relacionados = d.relacionados.filter(daPartida);
      return ok(
        relacionados.length
          ? relacionados
          : d.jogadores
              .filter((j) => j.timeId === p.timeCasaId || j.timeId === p.timeVisitanteId)
              .map((j) => ({
                ...j,
                partidaId: id,
                jogadorId: j.id,
                nomeJogador: j.nome,
                titular: !!j.titular,
              })),
      );
    }
    if (sub === "escalacao") {
      if (get) return ok(d.escalacao.filter(doSet));
      d.escalacao = d.escalacao.filter((x) => !daPartida(x) || x.indiceSet !== dados.indiceSet);
      for (const time of [dados.casa, dados.visitante])
        d.escalacao.push({ ...time, id: uuid(), partidaId: id, indiceSet: dados.indiceSet });
      return ok();
    }
    if (sub === "substituicoes") {
      if (get) return ok(d.substituicoes.filter(doSet));
      if (![p.timeCasaId,p.timeVisitanteId].includes(dados.timeId) ||
          dados.indiceSet !== p.setsCasa+p.setsVisitante || p.status !== "AO_VIVO")
        throw Error("Equipe ou set inválido");
      const usadas = d.substituicoes.filter(s => daPartida(s) && s.timeId === dados.timeId && s.indiceSet === dados.indiceSet);
      if (usadas.length >= (d.regras.substituicoesPorSet ?? 6)) throw Error("Limite de substituições atingido");
      d.substituicoes.push(registro);
      return ok(registro);
    }
    if (sub === "eventos") {
      if (get) return ok(d.eventos.filter((e) => daPartida(e) && !e.anulado));
      const atual = p.setsCasa + p.setsVisitante;
      if (chave === "anular-ultimo") {
        const ev = d.eventos.filter((e) => daPartida(e) && !e.anulado && e.indiceSet === atual);
        exigir(ev.pop()).anulado = true;
        p.setAtualCasa = ev.at(-1)?.placarCasa ?? 0;
        p.setAtualVisitante = ev.at(-1)?.placarVisitante ?? 0;
        return ok();
      }
      if (
        p.status === "FINALIZADA" ||
        dados.indiceSet !== atual ||
        dados.placarCasa !==
          p.setAtualCasa + Number(dados.lado === "CASA" && dados.tipoCartao !== "AMARELO") ||
        dados.placarVisitante !==
          p.setAtualVisitante + Number(dados.lado === "VISITANTE" && dados.tipoCartao !== "AMARELO")
      )
        throw Error("Placar desatualizado");
      const evento = { ...registro, horario: agora, anulado: false };
      d.eventos.push(evento);
      p.setAtualCasa = dados.placarCasa;
      p.setAtualVisitante = dados.placarVisitante;
      return ok({ evento, partida: formatar(p) });
    }
  }
  throw Error("Operação indisponível no modo local");
}
