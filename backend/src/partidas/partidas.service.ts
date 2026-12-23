import {
  ForbiddenException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { FasesTorneioService } from '../fases-torneio/fases-torneio.service';

const INCLUIR_PARTIDA = {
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
      pontosParaVencerUltimoSet: regras.pontosTieBreak,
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

    const dadosFormatados = {
      ...dados,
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

  async listarJogadores(partidaId: string) {
    const partida = await this.prisma.partida.findUnique({
      where: { id: partidaId },
      select: { timeCasaId: true, timeVisitanteId: true },
    });
    if (!partida) return [];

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