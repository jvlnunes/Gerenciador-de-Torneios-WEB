import {
  BadRequestException, ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';

@Injectable()
export class TimesService {
  constructor(private prisma: PrismaService) {}

  private async verificarPermissaoTorneio(
    torneioId: string,
    user: AuthenticatedUser,
  ) {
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
        'Você não tem permissão para alterar times deste torneio',
      );
    }
  }

  async criar(dados: any, user: AuthenticatedUser) {
    await this.verificarPermissaoTorneio(dados.torneioId, user);

    // Em Rachas apenas o sorteio atribui faseId.
    return this.prisma.time.create({data:dados});
  }

  async listarPorTorneio(torneioId: string) {
    const times = await this.prisma.time.findMany({
      where: { torneioId },
      include: {
        torneio: { select: { tipo: true } },
        jogadores: { include: { jogadorRacha: { select: { id: true } } } },
      },
    });

    return times.map(elencoTime);
  }

  async buscarPorId(id: string) {
    const time = await this.prisma.time.findUnique({
      where: { id },
      include: {
        torneio: { select: { tipo: true } },
        jogadores: { include: { jogadorRacha: { select: { id: true } } } },
      },
    });

    if (!time) {
      throw new NotFoundException('Time não encontrado');
    }

    return elencoTime(time);
  }

  async atualizar(id: string, dados: any, user: AuthenticatedUser) {
    const time = await this.prisma.time.findUnique({
      where: { id },
    });

    if (!time) {
      throw new NotFoundException('Time não encontrado');
    }

    await this.verificarPermissaoTorneio(time.torneioId, user);

    return this.prisma.time.update({
      where: { id },
      data: dados,
    });
  }

  async remover(id: string, user: AuthenticatedUser) {
    const time = await this.prisma.time.findUnique({
      where: { id },
    });

    if (!time) {
      throw new NotFoundException('Time não encontrado');
    }

    await this.verificarPermissaoTorneio(time.torneioId, user);

    return this.prisma.$transaction(async tx=>{
      if(await tx.partida.count({where:{OR:[{timeCasaId:id},{timeVisitanteId:id}]}}))
        throw new BadRequestException('Remova as partidas deste time primeiro.');
      if(time.faseId) await tx.jogador.deleteMany({where:{timeId:id,jogadorRacha:{is:{faseId:time.faseId,coringa:true}}}});
      return tx.time.delete({where:{id}});
    });

  }
}

function elencoTime<T extends { torneio: {tipo:string}; jogadores: {jogadorRacha: {id:string} | null}[] }>({ torneio, jogadores, ...time }: T) {
  const elenco = jogadores.filter(j=>torneio.tipo !== 'RACHA' || j.jogadorRacha).map(({jogadorRacha,...j})=>j);
  return { ...time, jogadores: elenco, quantidadeJogadores: elenco.length };
}
