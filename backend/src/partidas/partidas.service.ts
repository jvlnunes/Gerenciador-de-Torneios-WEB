import {
  ForbiddenException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { painelEmprestimos, nivel, aplicarEmprestimos } from '../fases-torneio/emprestimos-racha';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { FasesTorneioService } from '../fases-torneio/fases-torneio.service';

const INCLUIR_PARTIDA = {
  torneio: { select: { tipo: true } },
  timeCasa: true,
  timeVisitante: true,
  parciais: {
    select: { casa: true, visitante: true },
    orderBy: { indiceSet: 'asc' },
  },
} as const;

const REGRAS_PADRAO = {
  setsParaVencer: 3,
  pontosPorSet: 25,
  pontosTieBreak: 15,
  vantagemDoisPontos: true,
  limiteJogadoresPorTime: 6,
};

@Injectable()
export class PartidasService {
  constructor(
    private prisma: PrismaService,
    private fasesService: FasesTorneioService,
  ) { }

  private normalizarDateTime(valor: any): string | undefined {
    if (!valor) return undefined;
    const str = typeof valor === 'string' ? valor : valor.toString();
    if (/[Z+-]\d{2}:\d{2}|Z$/.test(str)) return str;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(str)) return str + 'Z';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) return str + ':00Z';
    return str;
  }

  private async buscarRegras(torneioId: string) {
    const regras = await this.prisma.regrasTorneio.findUnique({
      where: { torneioId },
    });
    return {
      substituicoesPorSet: regras?.substituicoesPorSet ?? 6,
      titularesEmQuadra: regras?.titularesEmQuadra,
      setsParaVencer: regras?.setsParaVencer ?? REGRAS_PADRAO.setsParaVencer,
      pontosPorSet: regras?.pontosPorSet ?? REGRAS_PADRAO.pontosPorSet,
      pontosTieBreak: regras?.pontosTieBreak ?? REGRAS_PADRAO.pontosTieBreak,
      vantagemDoisPontos:
        regras?.vantagemDoisPontos ?? REGRAS_PADRAO.vantagemDoisPontos,
      limiteJogadoresPorTime:
        regras?.limiteJogadoresPorTime ??
        REGRAS_PADRAO.limiteJogadoresPorTime,
    };
  }

  private formatarPartida(
    partida: any,
    regras: ReturnType<typeof this.buscarRegras> extends Promise<infer T>
      ? T
      : never,
  ) {
    return {
      ...partida,
      nomeTimeCasa: partida.timeCasa.nome,
      nomeTimeVisitante: partida.timeVisitante.nome,
      logoTimeCasa: partida.timeCasa.logoUrl,
      logoTimeVisitante: partida.timeVisitante.logoUrl,
      sets: partida.parciais ?? [],
      substituicoesPorSet: regras.substituicoesPorSet,
      pontosParaVencerSet: regras.pontosPorSet,
      pontosParaVencerUltimoSet: partida.torneio?.tipo === "RACHA" && regras.setsParaVencer === 1 ? regras.pontosPorSet : regras.pontosTieBreak,
      setsParaVencerPartida: regras.setsParaVencer,
      titularesPorTime: regras.titularesEmQuadra ?? regras.limiteJogadoresPorTime ?? 6,
      vantagemDoisPontos: regras.vantagemDoisPontos,
    };
  }

  private async verificarPermissaoTorneio(
    torneioId: string,
    user: AuthenticatedUser,
  ) {
    const torneio = await this.prisma.torneio.findUnique({where:{id:torneioId},select:{fonte:true}});
    if (torneio?.fonte === 'superliga-masculina-2026-27') throw new ForbiddenException('Histórico somente para consulta');
    if (user.perfil === 'ADMIN') {
      return;
    }

    const organizador = await this.prisma.organizadorTorneios.findUnique({
      where: {
        torneioId_usuarioId: {
          torneioId,
          usuarioId: user.id,
        },
      },
    });

    if (!organizador) {
      throw new ForbiddenException(
        'Você não tem permissão para alterar partidas deste torneio',
      );
    }
  }

  async criar(dados: any, user: AuthenticatedUser) {
    await this.verificarPermissaoTorneio(dados.torneioId, user);

    const racha = await this.prisma.faseTorneio.findFirst({where:{torneioId:dados.torneioId,tipo:'RACHA'}});
    if (racha && await this.prisma.time.count({where:{torneioId:dados.torneioId,id:{in:[dados.timeCasaId,dados.timeVisitanteId]}}}) !== 2)
      throw new BadRequestException('Escolha dois times do torneio');
    const dadosFormatados = {
      ...dados,
      ...(racha && {faseId:racha.id}),
      agendadoPara: this.normalizarDateTime(dados.agendadoPara),
    };

    const partidaCriada = await this.prisma.partida.create({
      data: dadosFormatados,
      include: INCLUIR_PARTIDA,
    });

    const regras = await this.buscarRegras(partidaCriada.torneioId);

    return this.formatarPartida(partidaCriada, regras);
  }

  async listarPorTorneio(torneioId: string) {
    const [partidas, regras] = await Promise.all([
      this.prisma.partida.findMany({
        where: { torneioId },
        include: INCLUIR_PARTIDA,
        orderBy: { criadoEm: 'asc' },
      }),
      this.buscarRegras(torneioId),
    ]);

    return partidas.map((p) => this.formatarPartida(p, regras));
  }

  async buscarPorId(id: string) {
    const partida = await this.prisma.partida.findUnique({
      where: { id },
      include: INCLUIR_PARTIDA,
    });
    if (!partida) throw new NotFoundException('Partida não encontrada');

    const regras = await this.buscarRegras(partida.torneioId);
    return this.formatarPartida(partida, regras);
  }

  async atualizar(id: string, dados: any, user: AuthenticatedUser) {
    const partida = await this.prisma.partida.findUnique({
      where: { id },
    });

    if (!partida) {
      throw new NotFoundException('Partida não encontrada');
    }

    await this.verificarPermissaoTorneio(partida.torneioId, user);

    const dadosFormatados = {
      ...dados,
      agendadoPara: dados.agendadoPara
        ? this.normalizarDateTime(dados.agendadoPara)
        : undefined,
    };

    const estaIniciando =
      dados.status &&
      dados.status !== 'AGENDADA' &&
      partida.status === 'AGENDADA';

    if (estaIniciando && !partida.agendadoPara && !dadosFormatados.agendadoPara) {
      dadosFormatados.agendadoPara = new Date().toISOString();
    }

    const atualizada = await this.prisma.partida.update({
      where: { id },
      data: dadosFormatados,
    });

    if (dados.status === 'FINALIZADA') {
      await this.fasesService.avancarAposPartida(atualizada, user);
    }
    return atualizada;
  }

  async remover(id: string, user: AuthenticatedUser) {
    const partida = await this.prisma.partida.findUnique({
      where: { id },
    });

    if (!partida) {
      throw new NotFoundException('Partida não encontrada');
    }

    await this.verificarPermissaoTorneio(partida.torneioId, user);

    return this.prisma.partida.delete({
      where: { id },
    });
  }

  async emprestimos(partidaId: string, indiceSet: number, user: AuthenticatedUser,
    acao?: {jogadorId: string; timeId: string} | {remover: string}) {
    return this.prisma.$transaction(async tx=>{
      if (acao) await tx.$queryRaw`SELECT id FROM "Partida" WHERE id = ${partidaId} FOR UPDATE`;
      const p = await tx.partida.findUnique({where:{id:partidaId}});
      if (!p) throw new NotFoundException('Partida não encontrada');
      const organizador = await tx.organizadorTorneios.findUnique({
        where:{torneioId_usuarioId:{torneioId:p.torneioId,usuarioId:user.id}},
      });
      if (!organizador) throw new ForbiddenException('Somente o organizador pode gerir empréstimos');
      const fase = await tx.faseTorneio.findFirst({where:{torneioId:p.torneioId,tipo:'RACHA'},include:{configuracaoRacha:true}});
      const config = fase?.configuracaoRacha;
      if (!config) throw new BadRequestException('Esta partida não é de Racha');
      if (p.status === 'FINALIZADA' || indiceSet !== p.setsCasa + p.setsVisitante)
        throw new BadRequestException('Atualize a partida para o set atual.');
      const where = {partidaId,indiceSet};
      if (acao && (await tx.eventoPartida.count({where:{...where,anulado:false}}) || await tx.escalacaoSet.count({where})))
        throw new BadRequestException('Altere os empréstimos antes de confirmar a escalação do set.');
      const jogadores = await tx.jogadorRacha.findMany({where:{faseId:config.faseId},include:{jogador:true}});
      const montar = async () => painelEmprestimos(
        jogadores.map(j=>({id:j.jogadorId,nome:j.jogador.nome,timeId:j.jogador.timeId,posicao:j.jogador.posicao,
          coringa:j.coringa,nivel:nivel(j),categoria:j.categoria,forca:(j.notaOfensiva??0)+(j.notaDefensiva??0)})),
        [p.timeCasaId,p.timeVisitanteId], await tx.emprestimoSet.findMany({where}),
        config.jogadoresPorTime,config.equilibrios);
      if (acao && 'remover' in acao) {
        const r=await tx.emprestimoSet.deleteMany({where:{...where,id:acao.remover}});
        if (!r.count) throw new NotFoundException('Empréstimo não encontrado');
      } else if (acao) {
        const alvo=(await montar()).find(t=>t.timeId===acao.timeId);
        if (!alvo?.sugestoes.some(j=>j.jogadorId===acao.jogadorId))
          throw new BadRequestException('Sem vaga ou jogador indisponível para este time.');
        await tx.emprestimoSet.create({data:{...where,coringaId:alvo.coringa?.id,timeId:acao.timeId,jogadorId:acao.jogadorId}});
      }
      return montar();
    });
  }

  async listarJogadores(partidaId: string, indiceSet?: number) {
    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
      select: { timeCasaId: true, timeVisitanteId: true, setsCasa:true, setsVisitante:true, status:true, torneio:{select:{tipo:true}} },
    });
    if (!partida) return [];
    if (partida.torneio.tipo === 'RACHA') {
      const atual = Math.max(0,partida.setsCasa + partida.setsVisitante - Number(partida.status==='FINALIZADA'));
      const set = indiceSet ?? atual;
      const emprestimos = await this.prisma.emprestimoSet.findMany({where:{partidaId,indiceSet:set}});
      const destino = new Map(emprestimos.map(e=>[e.jogadorId,e.timeId]));
      const jogadores = await this.prisma.jogador.findMany({
        include:{jogadorRacha:{select:{coringa:true}}},
        where:{jogadorRacha:{isNot:null}, OR:[{timeId:{in:[partida.timeCasaId,partida.timeVisitanteId]}},{id:{in:[...destino.keys()]}}]},
      });
      return aplicarEmprestimos(jogadores.map(j=>({...j,coringa:j.jogadorRacha?.coringa})),emprestimos)
        .map(j=>({id:j.id,jogadorId:j.id,partidaId,timeId:j.timeId,
        nomeJogador:j.nome,numeroCamisa:j.numeroCamisa,posicao:j.posicao,titular:j.titular,indicePosicao:j.indicePosicao}));
    }

    const relacionados = await this.prisma.jogadorPartida.findMany({
      where:{ partidaId },include:{jogador:{select:{nome:true}}}
    });
    if (relacionados.length) return relacionados.map(({jogador,...r})=>({...r,nomeJogador:jogador.nome}));
    const jogadores = await this.prisma.jogador.findMany({
      where: {
        OR: [
          { timeId: partida.timeCasaId },
          { timeId: partida.timeVisitanteId },
        ],
      },
    });

    return jogadores.map((j) => ({
      id: j.id,
      partidaId,
      jogadorId: j.id,
      timeId: j.timeId,
      nomeJogador: j.nome,
      numeroCamisa: j.numeroCamisa,
      posicao: j.posicao,
      titular: j.titular,
      indicePosicao: j.indicePosicao,
    }));
  }

  listarSets(partidaId: string) {
    return this.prisma.setPartida.findMany({where:{partidaId},orderBy:{indiceSet:'asc'}});
  }

  async listarEventos(partidaId: string) {
    return this.prisma.eventoPartida.findMany({
      where: { partidaId, anulado: false },
      orderBy: [{ ordem: 'asc' }, { horario: 'asc' }],
      include: { jogador: true },
    });
  }

  async registrarEvento(
    partidaId: string,
    dados: any,
    user: AuthenticatedUser,
  ) {
    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
    });

    if (!partida) {
      throw new NotFoundException('Partida não encontrada');
    }

    await this.verificarPermissaoTorneio(partida.torneioId, user);

    const evento = await this.prisma.eventoPartida.create({
      data: {
        ...dados,
        partidaId,
        quadraCasaAntes: dados.quadraCasaAntes ?? undefined,
        quadraVisitanteAntes: dados.quadraVisitanteAntes ?? undefined,
        quadraCasaDepois: dados.quadraCasaDepois ?? undefined,
        quadraVisitanteDepois: dados.quadraVisitanteDepois ?? undefined,
        sacadorAntes: dados.sacadorAntes ?? undefined,
        sacadorDepois: dados.sacadorDepois ?? undefined,
      },
    });

    const partidaAtualizada = await this.prisma.partida.update({
      where: { id: partidaId },
      data: {
        setAtualCasa: dados.placarCasa,
        setAtualVisitante: dados.placarVisitante,
      },
      include: INCLUIR_PARTIDA,
    });

    const regras = await this.buscarRegras(partidaAtualizada.torneioId);

    return {
      evento,
      partida: this.formatarPartida(partidaAtualizada, regras),
    };
  }

  async anularUltimoEvento(partidaId: string, user: AuthenticatedUser) {
    const partidaExistente = await this.prisma.partida.findUnique({
      where: { id: partidaId },
    });

    if (!partidaExistente) {
      throw new NotFoundException('Partida não encontrada');
    }

    await this.verificarPermissaoTorneio(partidaExistente.torneioId, user);

    const ultimoEvento = await this.prisma.eventoPartida.findFirst({
      where: { partidaId, anulado: false },
      orderBy: { horario: 'desc' },
    });
    if (!ultimoEvento) throw new NotFoundException('Sem eventos para anular');

    await this.prisma.eventoPartida.update({
      where: { id: ultimoEvento.id },
      data: { anulado: true },
    });

    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
      include: INCLUIR_PARTIDA,
    });
    if (!partida) throw new NotFoundException('Partida não encontrada');

    let novoCasa = partida.setAtualCasa;
    let novoVis = partida.setAtualVisitante;
    if (ultimoEvento.lado === 'CASA' && novoCasa > 0) novoCasa--;
    if (ultimoEvento.lado === 'VISITANTE' && novoVis > 0) novoVis--;

    const partidaAtualizada = await this.prisma.partida.update({
      where: { id: partidaId },
      data: { setAtualCasa: novoCasa, setAtualVisitante: novoVis },
      include: INCLUIR_PARTIDA,
    });

    const regras = await this.buscarRegras(partidaAtualizada.torneioId);

    return { partida: this.formatarPartida(partidaAtualizada, regras) };
  }

  /* ── Escalação por set ──────────────────────────────────── */

  async salvarEscalacao(
    partidaId: string,
    dados: { indiceSet: number; casa: any; visitante: any },
    user: AuthenticatedUser,
  ) {
    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
    });
    if (!partida) throw new NotFoundException('Partida não encontrada');
    if(user.perfil!=="ADMIN") await this.verificarPermissaoTorneio(partida.torneioId, user);
    if(!Number.isInteger(dados.indiceSet) || dados.indiceSet<0 || (partida.status==="FINALIZADA" && dados.indiceSet>=partida.setsCasa+partida.setsVisitante))
      throw new BadRequestException("Set inválido");
    await this.prisma.$transaction([
      this.prisma.escalacaoSet.upsert({
        where: {
          partidaId_indiceSet_timeId: {
            partidaId,
            indiceSet: dados.indiceSet,
            timeId: partida.timeCasaId,
          },
        },
        create: {
          partidaId,
          indiceSet: dados.indiceSet,
          timeId: partida.timeCasaId,
          titulares: dados.casa.titulares,
          banco: dados.casa.banco,
          indicePosicaoSaque: dados.casa.indicePosicaoSaque ?? 1,
          sacaPrimeiro: dados.casa.sacaPrimeiro ?? false,
        },
        update: {
          titulares: dados.casa.titulares,
          banco: dados.casa.banco,
          indicePosicaoSaque: dados.casa.indicePosicaoSaque ?? 1,
          sacaPrimeiro: dados.casa.sacaPrimeiro ?? false,
        },
      }),
      this.prisma.escalacaoSet.upsert({
        where: {
          partidaId_indiceSet_timeId: {
            partidaId,
            indiceSet: dados.indiceSet,
            timeId: partida.timeVisitanteId,
          },
        },
        create: {
          partidaId,
          indiceSet: dados.indiceSet,
          timeId: partida.timeVisitanteId,
          titulares: dados.visitante.titulares,
          banco: dados.visitante.banco,
          indicePosicaoSaque: dados.visitante.indicePosicaoSaque ?? 1,
          sacaPrimeiro: dados.visitante.sacaPrimeiro ?? false,
        },
        update: {
          titulares: dados.visitante.titulares,
          banco: dados.visitante.banco,
          indicePosicaoSaque: dados.visitante.indicePosicaoSaque ?? 1,
          sacaPrimeiro: dados.visitante.sacaPrimeiro ?? false,
        },
      }),
    ]);

    return this.listarEscalacao(partidaId, dados.indiceSet);
  }

  async listarEscalacao(partidaId: string, indiceSet: number) {
    return this.prisma.escalacaoSet.findMany({
      where: { partidaId, indiceSet },
      orderBy: { criadoEm: 'asc' },
    });
  }

  /* ── Substituições ──────────────────────────────────────── */

  async registrarSubstituicao(
    partidaId: string,
    dados: any,
    user: AuthenticatedUser,
  ) {
    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
    });
    if (!partida) throw new NotFoundException('Partida não encontrada');
    await this.verificarPermissaoTorneio(partida.torneioId, user);

    const {substituicoesPorSet} = await this.buscarRegras(partida.torneioId);
    if (![partida.timeCasaId, partida.timeVisitanteId].includes(dados.timeId) ||
        dados.indiceSet !== partida.setsCasa+partida.setsVisitante || partida.status !== 'AO_VIVO')
      throw new BadRequestException('Equipe ou set inválido');
    return this.prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "Partida" WHERE id = ${partidaId} FOR UPDATE`;
      const usadas = await tx.substituicaoPartida.count({where:{partidaId,indiceSet:dados.indiceSet,timeId:dados.timeId}});
      if (usadas>=substituicoesPorSet) throw new BadRequestException('Limite de substituições atingido');
      return tx.substituicaoPartida.create({data:{...dados,partidaId}});
    });
  }

  async listarSubstituicoes(partidaId: string, indiceSet?: number) {
    return this.prisma.substituicaoPartida.findMany({
      where: {
        partidaId,
        ...(indiceSet !== undefined ? { indiceSet } : {}),
      },
      orderBy: { criadoEm: 'asc' },
    });
  }
}