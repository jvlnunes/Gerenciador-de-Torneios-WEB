import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { sortearSuico, RodadaSuica } from './suico';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { CriarFaseDto } from './dto/criar-fase.dto';
import { AtualizarConfiguracaoRachaDto } from './dto/atualizar-configuracao-racha.dto';
import { SortearTimesDto } from './dto/sortear-times.dto';
import {
  AdicionarJogadoresRachaDto,
  AtualizarJogadorRachaDto,
} from './dto/racha-jogadores.dto';
import { montarTimes } from './sorteio-racha';

@Injectable()
export class FasesTorneioService {
  constructor(private readonly prisma: PrismaService) { }

  /* ── Permissão (mesmo padrão do TorneiosService) ─────────── */
  private async verificarPermissaoTorneio(
    torneioId: string,
    user: AuthenticatedUser,
  ) {
    if (user.perfil === 'ADMIN') return;

    const organizador = await this.prisma.organizadorTorneios.findUnique({
      where: { torneioId_usuarioId: { torneioId, usuarioId: user.id } },
    });

    if (!organizador) {
      throw new ForbiddenException(
        'Você não tem permissão para alterar as fases deste torneio',
      );
    }
  }

  private async buscarFaseOuFalhar(faseId: string) {
    const fase = await this.prisma.faseTorneio.findUnique({
      where: { id: faseId },
      include: { configuracaoRacha: true },
    });
    if (!fase) throw new NotFoundException('Fase não encontrada');
    return fase;
  }

  private embaralhar<T>(arr: T[]): T[] {
    const copia = [...arr];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  /* ── Fases ─────────────────────────────────────────────── */

  async criarFase(torneioId: string, dados: CriarFaseDto, user: AuthenticatedUser) {
    await this.verificarPermissaoTorneio(torneioId, user);

    if (dados.tipo === 'RACHA') {
      throw new BadRequestException(
        'RACHA não é mais criado como fase avulsa. Crie o torneio com tipo=RACHA.',
      );
    }

    const torneio = await this.prisma.torneio.findUnique({ where: { id: torneioId } });
    if (torneio?.tipo === 'RACHA') {
      throw new BadRequestException('Torneios do tipo Racha só podem ter a fase Racha.');
    }

    const fasesExistentes = await this.prisma.faseTorneio.findMany({ where: { torneioId } });
    const ordem = dados.ordem ?? fasesExistentes.length + 1;

    const fase = await this.prisma.faseTorneio.create({
      data: { torneioId, tipo: dados.tipo, nome: dados.nome, ordem },
    });

    return this.buscarFaseOuFalhar(fase.id);
  }

  async sortearSuico(torneioId:string, faseId:string, rodada:number, user:AuthenticatedUser) {
    await this.verificarPermissaoTorneio(torneioId,user);
    return this.prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "FaseTorneio" WHERE id = ${faseId} FOR UPDATE`;
      const fase=await tx.faseTorneio.findFirst({where:{id:faseId,torneioId,tipo:'SUICO'},include:{partidas:true}});
      if(!fase) throw new NotFoundException('Fase suíça não encontrada');
      const anteriores=fase.rodadasSuicas as RodadaSuica[];
      if(rodada!==anteriores.length+1) throw new BadRequestException('Rodada já gerada. Atualize a página.');
      const times=await tx.time.findMany({where:{torneioId},select:{id:true}});
      let sorteio:ReturnType<typeof sortearSuico>;
      try { sorteio=sortearSuico(times.map(t=>t.id),fase.partidas,anteriores); }
      catch(e){throw new BadRequestException((e as Error).message)}
      if(sorteio.jogos.length) await tx.partida.createMany({data:sorteio.jogos.map(j=>({...j,torneioId,faseId,rodada}))});
      await tx.faseTorneio.update({where:{id:faseId},data:{rodadasSuicas:[...anteriores,{folgas:sorteio.folgas}]}});
      return sorteio;
    });
  }

  async listarFases(torneioId: string) {
    return this.prisma.faseTorneio.findMany({
      where: { torneioId },
      orderBy: { ordem: 'asc' },
      include: { configuracaoRacha: true },
    });
  }

  async buscarFase(faseId: string) {
    return this.buscarFaseOuFalhar(faseId);
  }

  async removerFase(faseId: string, user: AuthenticatedUser) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    await this.verificarPermissaoTorneio(fase.torneioId, user);
    return this.prisma.faseTorneio.delete({ where: { id: faseId } });
  }

  /* ── Configuração Racha ───────────────────────────────────── */

  async buscarConfiguracaoRacha(faseId: string) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA') {
      throw new BadRequestException('Esta fase não é do tipo RACHA');
    }
    return (
      fase.configuracaoRacha ??
      this.prisma.configuracaoRacha.create({ data: { faseId } })
    );
  }

  async atualizarConfiguracaoRacha(
    faseId: string,
    dados: AtualizarConfiguracaoRachaDto,
    user: AuthenticatedUser,
  ) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA') {
      throw new BadRequestException('Esta fase não é do tipo RACHA');
    }
    await this.verificarPermissaoTorneio(fase.torneioId, user);

    const { configurada, ...campos } = dados;
    const data = {
      ...campos,
      ...(configurada ? { configuradoEm: new Date() } : {}),
    };

    return this.prisma.configuracaoRacha.upsert({
      where: { faseId },
      update: data,
      create: { faseId, ...data },
    });
  }

  /* ── Jogadores do racha ─────────────────────────────────── */

  private async faseRachaComPermissao(
    faseId: string,
    user: AuthenticatedUser,
  ) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA') {
      throw new BadRequestException('Esta fase não é do tipo RACHA');
    }
    await this.verificarPermissaoTorneio(fase.torneioId, user);
    return fase;
  }

  async listarJogadoresRacha(faseId: string) {
    await this.buscarFaseOuFalhar(faseId);
    return this.prisma.jogadorRacha.findMany({
      where: { faseId },
      orderBy: { nome: 'asc' },
    });
  }

  async adicionarJogadoresRacha(
    faseId: string,
    dados: AdicionarJogadoresRachaDto,
    user: AuthenticatedUser,
  ) {
    await this.faseRachaComPermissao(faseId, user);
    await this.prisma.jogadorRacha.createMany({
      data: dados.jogadores.map((jogador) => ({
        faseId,
        nome: jogador.nome.trim(),
        posicao: jogador.posicao ?? null,
        categoria: jogador.categoria?.trim() || null,
        notaOfensiva: jogador.notaOfensiva ?? null,
        notaDefensiva: jogador.notaDefensiva ?? null,
      })),
    });
    return this.listarJogadoresRacha(faseId);
  }

  async atualizarJogadorRacha(
    faseId: string,
    jogadorId: string,
    dados: AtualizarJogadorRachaDto,
    user: AuthenticatedUser,
  ) {
    const fase = await this.faseRachaComPermissao(faseId, user);
    if (dados.timeId) {
      const time = await this.prisma.time.findFirst({
        where: { id: dados.timeId, faseId: fase.id },
      });
      if (!time) {
        throw new BadRequestException('O time não pertence a esta fase');
      }
    }
    const resultado = await this.prisma.jogadorRacha.updateMany({
      where: { id: jogadorId, faseId },
      data: {
        ...(dados.nome !== undefined && { nome: dados.nome.trim() }),
        ...(dados.notaOfensiva !== undefined && {
          notaOfensiva: dados.notaOfensiva,
        }),
        ...(dados.notaDefensiva !== undefined && {
          notaDefensiva: dados.notaDefensiva,
        }),
        ...(dados.posicao !== undefined && { posicao: dados.posicao }),
        ...(dados.categoria !== undefined && {
          categoria: dados.categoria?.trim() || null,
        }),
        ...(dados.timeId !== undefined && { timeId: dados.timeId }),
      },
    });
    if (!resultado.count) {
      throw new NotFoundException('Jogador não encontrado nesta fase');
    }
    return this.listarJogadoresRacha(faseId);
  }

  async removerJogadorRacha(
    faseId: string,
    jogadorId: string,
    user: AuthenticatedUser,
  ) {
    await this.faseRachaComPermissao(faseId, user);
    await this.prisma.jogadorRacha.deleteMany({
      where: { id: jogadorId, faseId },
    });
    return this.listarJogadoresRacha(faseId);
  }

  /* ── Sorteio de times ─────────────────────────────────────── */

  async sortearTimes(faseId: string, dados: SortearTimesDto, user: AuthenticatedUser) {
    const fase = await this.faseRachaComPermissao(faseId, user);
    const config =
      fase.configuracaoRacha ??
      (await this.prisma.configuracaoRacha.create({ data: { faseId } }));

    if (config.modoFormacaoTimes !== 'SORTEIO') {
      throw new BadRequestException(
        'A formação está manual. Defina os times na aba Times.',
      );
    }
    if (
      config.equilibrios.includes('CATEGORIA') &&
      !config.rotuloCategoria
    ) {
      throw new BadRequestException(
        'Defina o nome do campo de categoria antes de sortear.',
      );
    }
    if (await this.prisma.time.count({ where: { faseId } })) {
      throw new BadRequestException(
        'Já existem times nesta fase. Remova-os antes de sortear novamente.',
      );
    }

    const jogadores = await this.prisma.jogadorRacha.findMany({
      where: { faseId },
    });
    const jogadoresPorTime =
      dados.jogadoresPorTime ?? config.jogadoresPorTime;
    const quantidade = Math.floor(jogadores.length / jogadoresPorTime);
    if (quantidade < 2) {
      throw new BadRequestException(
        `Jogadores insuficientes: são necessários ao menos 2 times de ${jogadoresPorTime}.`,
      );
    }

    const resultado = montarTimes(
      jogadores.map((jogador) => ({
        id: jogador.id,
        posicao: jogador.posicao,
        categoria: jogador.categoria,
        forca:
          (jogador.notaOfensiva ?? 0) +
          (jogador.notaDefensiva ?? 0),
      })),
      quantidade,
      jogadoresPorTime,
      config.equilibrios,
    );

    return this.prisma.$transaction(async (tx) => {
      const criados: Array<{
        id: string;
        nome: string;
        torneioId: string;
        faseId: string | null;
      }> = [];
      for (const [indice, ids] of resultado.times.entries()) {
        const time = await tx.time.create({
          data: {
            nome:
              dados.nomesTimes?.[indice]?.trim() || `Time ${indice + 1}`,
            torneioId: fase.torneioId,
            faseId,
            quantidadeJogadores: ids.length,
          },
        });
        await tx.jogadorRacha.updateMany({
          where: { id: { in: ids } },
          data: { timeId: time.id },
        });
        criados.push(time);
      }
      return {
        times: criados,
        banco: await tx.jogadorRacha.findMany({
          where: { id: { in: resultado.banco } },
          orderBy: { nome: 'asc' },
        }),
      };
    });
  }

  /* ── Fila "rei da quadra" (geração automática de partidas) ── */

  async buscarFilaRacha(faseId: string) {
    await this.buscarFaseOuFalhar(faseId);
    return this.prisma.filaRachaEstado.findUnique({ where: { faseId } });
  }

  async iniciarFilaRacha(faseId: string, user: AuthenticatedUser) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA') {
      throw new BadRequestException('Esta fase não é do tipo RACHA');
    }
    await this.verificarPermissaoTorneio(fase.torneioId, user);

    const times = await this.prisma.time.findMany({ where: { faseId } });
    if (times.length < 2) {
      throw new BadRequestException(
        'É preciso ao menos 2 times na fase para iniciar a fila do racha',
      );
    }

    const ordemInicial = this.embaralhar(times).map((t) => t.id);
    const [timeDefensorId, timeDesafianteId, ...resto] = ordemInicial;

    const partida = await this.prisma.partida.create({
      data: {
        torneioId: fase.torneioId,
        faseId: fase.id,
        timeCasaId: timeDefensorId,
        timeVisitanteId: timeDesafianteId,
      },
    });

    const estado = await this.prisma.filaRachaEstado.upsert({
      where: { faseId },
      update: {
        timeDefensorId,
        vitoriasSeguidas: 0,
        timesAguardando: resto,
        partidaAtualId: partida.id,
      },
      create: {
        faseId,
        timeDefensorId,
        vitoriasSeguidas: 0,
        timesAguardando: resto,
        partidaAtualId: partida.id,
      },
    });

    return { estado, partida };
  }

  /**
   * Chamado depois que uma partida do racha é finalizada. Avança a fila
   * "rei da quadra": o vencedor permanece até acumular
   * `vitoriasSeguidasParaSair` vitórias seguidas, então vai para o fim da
   * fila e o próximo desafiante entra.
   */
  async avancarFilaRacha(
    faseId: string,
    dados: { timeVencedorId: string },
    user: AuthenticatedUser,
  ) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA') {
      throw new BadRequestException('Esta fase não é do tipo RACHA');
    }
    await this.verificarPermissaoTorneio(fase.torneioId, user);

    const config =
      fase.configuracaoRacha ??
      (await this.prisma.configuracaoRacha.create({ data: { faseId } }));

    const estadoAtual = await this.prisma.filaRachaEstado.findUnique({
      where: { faseId },
    });
    if (!estadoAtual) {
      throw new NotFoundException(
        'Fila do racha ainda não foi iniciada para esta fase',
      );
    }

    const fila = [...((estadoAtual.timesAguardando as string[]) ?? [])];
    let novoDefensorId: string;
    let novasVitoriasSeguidas: number;

    if (dados.timeVencedorId === estadoAtual.timeDefensorId) {
      novasVitoriasSeguidas = estadoAtual.vitoriasSeguidas + 1;

      if (novasVitoriasSeguidas >= config.vitoriasSeguidasParaSair) {
        // Defensor "se aposenta" por sequência de vitórias: vai pro fim da fila.
        fila.push(estadoAtual.timeDefensorId!);
        novoDefensorId = fila.shift()!;
        novasVitoriasSeguidas = 0;
      } else {
        novoDefensorId = estadoAtual.timeDefensorId!;
      }
    } else {
      // Defensor perdeu: sai imediatamente pro fim da fila, vencedor assume.
      fila.push(estadoAtual.timeDefensorId!);
      novoDefensorId = dados.timeVencedorId;
      novasVitoriasSeguidas = 1;
    }

    if (fila.length === 0) {
      // Não há mais desafiantes — encerra a fila (fim do racha).
      await this.prisma.filaRachaEstado.update({
        where: { faseId },
        data: {
          timeDefensorId: novoDefensorId,
          vitoriasSeguidas: novasVitoriasSeguidas,
          timesAguardando: [],
          partidaAtualId: null,
        },
      });
      return { fim: true, campeaoTimeId: novoDefensorId };
    }

    const proximoDesafianteId = fila.shift()!;

    const partida = await this.prisma.partida.create({
      data: {
        torneioId: fase.torneioId,
        faseId: fase.id,
        timeCasaId: novoDefensorId,
        timeVisitanteId: proximoDesafianteId,
      },
    });

    const estado = await this.prisma.filaRachaEstado.update({
      where: { faseId },
      data: {
        timeDefensorId: novoDefensorId,
        vitoriasSeguidas: novasVitoriasSeguidas,
        timesAguardando: fila,
        partidaAtualId: partida.id,
      },
    });

    return { fim: false, estado, partida };
  }

  async avancarAposPartida(
    partida: {
      id: string;
      faseId: string | null;
      timeCasaId: string;
      timeVisitanteId: string;
      setsCasa: number;
      setsVisitante: number;
    },
    user: AuthenticatedUser,
  ) {
    if (
      !partida.faseId ||
      partida.setsCasa === partida.setsVisitante
    ) {
      return null;
    }
    const fase = await this.prisma.faseTorneio.findUnique({
      where: { id: partida.faseId },
      include: { configuracaoRacha: true },
    });
    if (
      fase?.tipo !== 'RACHA' ||
      fase.configuracaoRacha?.modoGeracaoPartidas !== 'AUTOMATICO'
    ) {
      return null;
    }

    const fila = await this.prisma.filaRachaEstado.findUnique({
      where: { faseId: fase.id },
    });
    if (fila?.partidaAtualId !== partida.id) return null;

    const timeVencedorId =
      partida.setsCasa > partida.setsVisitante
        ? partida.timeCasaId
        : partida.timeVisitanteId;
    return this.avancarFilaRacha(
      fase.id,
      { timeVencedorId },
      user,
    );
  }
}
