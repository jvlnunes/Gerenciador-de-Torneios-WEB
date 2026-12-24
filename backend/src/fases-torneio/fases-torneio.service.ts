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
import { planejar, validarPlano, type PlanoSorteio } from './plano-racha';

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
    const fase = await this.faseRachaComPermissao(faseId, user);
    const { configurada, ...campos } = dados;
    return this.prisma.$transaction(async (tx) => {
      const data = {
        ...campos,
        ...(campos.modoFormacaoTimes === 'MANUAL' && { equilibrios: [] }),
        ...(configurada ? { configuradoEm: new Date() } : {}),
      };
      const salva = await tx.configuracaoRacha.upsert({
        where: { faseId }, update: data, create: { faseId, ...data },
      });
      if (campos.jogadoresPorTime !== undefined) {
        await tx.regrasTorneio.updateMany({where:{torneioId:fase.torneioId},data:{
          limiteJogadoresPorTime: salva.jogadoresPorTime, titularesEmQuadra: Math.min(6,salva.jogadoresPorTime),
        }});
      }
      if (salva.equilibrios.includes('CATEGORIA')) {
        if (!salva.rotuloCategoria?.trim())
          throw new BadRequestException('Informe o nome da categoria especial.');
        return salva;
      }
      if (campos.equilibrios || campos.modoFormacaoTimes === 'MANUAL') {
        await tx.jogadorRacha.updateMany({ where: { faseId }, data: { categoria: null } });
      }
      return salva.rotuloCategoria === null ? salva : tx.configuracaoRacha.update({
        where: { faseId }, data: { rotuloCategoria: null },
      });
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
    if (!(await this.organiza(fase.torneioId, user)))
      throw new ForbiddenException('Somente organizadores podem gerenciar o elenco do racha.');
    return fase;
  }

  private async organiza(torneioId: string, user?: AuthenticatedUser) {
    if (!user?.id) return false;
    return !!(await this.prisma.organizadorTorneios.findUnique({
      where: { torneioId_usuarioId: { torneioId, usuarioId: user.id } },
    }));
  }

  async buscarEstadoRacha(faseId: string, user?: AuthenticatedUser) {
    const fase = await this.buscarFaseOuFalhar(faseId);
    if (fase.tipo !== 'RACHA' || !fase.configuracaoRacha)
      throw new NotFoundException('Configuração do racha não encontrada.');
    const organizador = await this.organiza(fase.torneioId, user);
    return {
      configuracao: fase.configuracaoRacha,
      organizador,
      jogadores: await this.elenco(faseId, organizador),
    };
  }

  private async elenco(faseId: string, organizador: boolean) {
    const registros = await this.prisma.jogadorRacha.findMany({
      where: { faseId },
      select: {
        id: true, jogadorId: true, faseId: true, coringa: true, categoria: true,
        jogador: { select:{nome:true,timeId:true,posicao:true} },
        notaOfensiva: organizador, notaDefensiva: organizador,
      },
      orderBy: { jogador: {nome: 'asc'} },
    });
    return registros.map(({jogador,...r})=>({...r,...jogador}));
  }

  async listarJogadoresRacha(faseId: string) {
    await this.buscarFaseOuFalhar(faseId);
    return this.elenco(faseId, false);
  }

  async adicionarJogadoresRacha(
    faseId: string,
    dados: AdicionarJogadoresRachaDto,
    user: AuthenticatedUser,
  ) {
    const fase = await this.faseRachaComPermissao(faseId, user);
    await this.prisma.$transaction(
      dados.jogadores.map((j) =>
        this.prisma.jogadorRacha.create({
          data: {
            fase: {connect:{id:faseId}},
            notaOfensiva: j.notaOfensiva ?? null,
            notaDefensiva: j.notaDefensiva ?? null,
            categoria: fase.configuracaoRacha?.equilibrios.includes('CATEGORIA') ? j.categoria?.trim() || null : null,
            jogador: { create: { nome: j.nome.trim(), posicao: j.posicao ?? null } },
          },
        }),
      ),
    );
    return this.listarJogadoresRacha(faseId);
  }

  async atualizarJogadorRacha(
    faseId: string,
    jogadorRachaId: string,
    dados: AtualizarJogadorRachaDto,
    user: AuthenticatedUser,
  ) {
    const fase = await this.faseRachaComPermissao(faseId, user);
    const alvo = await this.prisma.jogadorRacha.findFirst({
      where: { id: jogadorRachaId, faseId },
    });
    if (!alvo) throw new NotFoundException('Jogador não encontrado nesta fase');

    if (dados.timeId) {
      // Times manuais não têm faseId: a validação usa o torneio
      const time = await this.prisma.time.findFirst({
        where: { id: dados.timeId, torneioId: fase.torneioId },
      });
      if (!time) throw new BadRequestException('O time não pertence a este torneio');
    }

    await this.prisma.jogadorRacha.update({
      where: { id: jogadorRachaId },
      data: {
        ...(dados.notaOfensiva !== undefined && { notaOfensiva: dados.notaOfensiva }),
        ...(dados.notaDefensiva !== undefined && { notaDefensiva: dados.notaDefensiva }),
        ...(dados.categoria !== undefined && { categoria: fase.configuracaoRacha?.equilibrios.includes('CATEGORIA') ? dados.categoria?.trim() || null : null }),
        jogador: {
          update: {
            ...(dados.nome !== undefined && { nome: dados.nome.trim() }),
            ...(dados.posicao !== undefined && { posicao: dados.posicao }),
            ...(dados.timeId !== undefined && { timeId: dados.timeId }),
          },
        },
      },
    });
    return this.listarJogadoresRacha(faseId);
  }

  async removerJogadorRacha(faseId: string, jogadorRachaId: string, user: AuthenticatedUser) {
    await this.faseRachaComPermissao(faseId, user);
    const alvo = await this.prisma.jogadorRacha.findFirst({
      where: { id: jogadorRachaId, faseId },
    });
    if (!alvo) throw new NotFoundException('Jogador não encontrado nesta fase');

    const eventos = await this.prisma.eventoPartida.count({ where: { jogadorId: alvo.jogadorId } });
    if (eventos > 0)
      throw new BadRequestException('Este jogador já tem eventos registrados e não pode ser removido');

    // Remover o Jogador apaga o JogadorRacha por cascata
    await this.prisma.jogador.delete({ where: { id: alvo.jogadorId } });
    return this.listarJogadoresRacha(faseId);
  }

  /* ── Sorteio ────────────────────────────────────────────── */

  async previaSorteio(faseId: string, dados: SortearTimesDto, user: AuthenticatedUser) {
    const fase = await this.faseRachaComPermissao(faseId, user);
    if (await this.prisma.time.count({where:{faseId}}))
      throw new BadRequestException('Desfaça o sorteio atual antes de sortear novamente.');
    const elenco = await this.elenco(faseId,true);
    try {
      return planejar(fase.configuracaoRacha!,elenco,dados.quantidadeTimes).plano;
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async confirmarSorteio(faseId:string, recebido:PlanoSorteio, user:AuthenticatedUser) {
    const fase = await this.faseRachaComPermissao(faseId,user);
    return this.prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "FaseTorneio" WHERE id=${faseId} FOR UPDATE`;
      if (await tx.time.count({where:{faseId}}))
        throw new BadRequestException('Já existe um sorteio nesta fase.');
      const config = await tx.configuracaoRacha.findUniqueOrThrow({where:{faseId}});
      const registros = await tx.jogadorRacha.findMany({where:{faseId},include:{jogador:true}});
      const elenco = registros.map(({jogador,...j})=>({...j, nome:jogador.nome,posicao:jogador.posicao,timeId:jogador.timeId}));
      let validado: ReturnType<typeof validarPlano>;
      try { validado=validarPlano(config,elenco,recebido); }
      catch(e) { throw new BadRequestException((e as Error).message); }
      const {plano,extras}=validado;
      const ids=new Map(registros.map(j=>[j.id,j.jogadorId]));
      for(const {id,nome,posicao,...dados} of extras) {
        const criado=await tx.jogador.create({data:{nome,posicao,jogadorRacha:{create:{faseId,...dados}}}});
        ids.set(id,criado.id);
      }
      const times: {id:string;nome:string}[]=[];
      for(const equipe of plano.times){
        const time=await tx.time.create({data:{faseId,torneioId:fase.torneioId,nome:equipe.nome}});
        const r=await tx.jogador.updateMany({where:{timeId:null,id:{in:equipe.jogadores.map(j=>ids.get(j.id)!)}},data:{timeId:time.id}});
        if(r.count!==equipe.jogadores.length) throw new BadRequestException('Elenco alterado. Sorteie novamente.');
        times.push(time);
      }
      return {times, banco:plano.banco.map(j=>j.nome), coringas:extras.length};
    },{isolationLevel:'Serializable',timeout:20000});
  }

  async desfazerSorteio(faseId:string,user:AuthenticatedUser) {
    await this.faseRachaComPermissao(faseId,user);
    return this.prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "FaseTorneio" WHERE id=${faseId} FOR UPDATE`;
      const times=await tx.time.findMany({where:{faseId},select:{id:true}});
      const ids=times.map(t=>t.id);
      if (!ids.length) throw new BadRequestException('Não há sorteio para desfazer.');
      if(await tx.partida.count({where:{OR:[{faseId},{timeCasaId:{in:ids}},{timeVisitanteId:{in:ids}}]}}))
        throw new BadRequestException('Exclua as partidas do Racha antes de desfazer o sorteio.');
      await tx.filaRachaEstado.deleteMany({where:{faseId}});
      await tx.jogador.deleteMany({where:{jogadorRacha:{is:{faseId,coringa:true}},OR:[{timeId:{in:ids}},{timeId:null}]}});
      return tx.time.deleteMany({where:{faseId}});
    },{isolationLevel:'Serializable'});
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

    const times = await this.prisma.time.findMany({ where: { torneioId: fase.torneioId } });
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
