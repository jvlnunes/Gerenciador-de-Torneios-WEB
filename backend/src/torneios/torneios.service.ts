import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resumoPublico } from './publicacao';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';

@Injectable()
export class TorneiosService {
  constructor(private prisma: PrismaService) { }

  private tratarDatas(dados: any) {
    const dadosTratados = { ...dados };

    if (dadosTratados.dataInicio) {
      dadosTratados.dataInicio = new Date(dadosTratados.dataInicio);
    }

    if (dadosTratados.dataFim) {
      dadosTratados.dataFim = new Date(dadosTratados.dataFim);
    }

    return dadosTratados;
  }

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
        'Você não tem permissão para alterar este torneio',
      );
    }
  }

  async criar(dados: any, user: AuthenticatedUser) {
    const dadosTratados = this.tratarDatas(dados);
    const tipo = dadosTratados.tipo ?? 'NORMAL';

    const torneio = await this.prisma.torneio.create({
      data: {
        ...dadosTratados,
        tipo,
        ...(tipo === "RACHA" && { regras: {create: {setsParaVencer:1,pontosPorSet:15,pontosTieBreak:15,limiteJogadoresPorTime:4,titularesEmQuadra:4}} }),
        organizadores: { create: { usuarioId: user.id } },
      },
    });

    if (tipo === 'RACHA') {
      const fase = await this.prisma.faseTorneio.create({
        data: { torneioId: torneio.id, tipo: 'RACHA', ordem: 1, nome: 'Racha' },
      });
      await this.prisma.configuracaoRacha.create({ data: { faseId: fase.id } });
    }

    return torneio;
  }

  async listarTodos(user: AuthenticatedUser) {
    return this.prisma.torneio.findMany({
      where: user.perfil === 'ADMIN' ? {} : { organizadores: { some: { usuarioId: user.id } } },
      orderBy: { criadoEm: 'desc' },
      include: { organizadores: { select: { usuarioId: true } } },
    });
  }

  private cachePublicos?: { ate: number; dados: ReturnType<TorneiosService['carregarPublicos']> };

  listarPublicos() {
    if (this.cachePublicos && Date.now() < this.cachePublicos.ate) return this.cachePublicos.dados;
    const dados = this.carregarPublicos();
    this.cachePublicos = { ate: Date.now() + 10000, dados };
    void dados.catch(() => {
      if (this.cachePublicos?.dados === dados) this.cachePublicos = undefined;
    });
    return dados;
  }

  private async carregarPublicos() {
    const registros = await this.prisma.torneio.findMany({
      where: { visibilidade: 'PUBLICO' },
      orderBy: { criadoEm: 'desc' },
      select: {
        id: true, nome: true, descricao: true, local: true, dataInicio: true,
        dataFim: true, status: true, bannerUrl: true, logoUrl: true,
        fonte: true, visibilidade: true, tipo: true,
        partidas: {
          where: { status: 'AO_VIVO' },
          orderBy: { atualizadoEm: 'desc' },
          select: {
            id: true, setAtualCasa: true, setAtualVisitante: true,
            setsCasa: true, setsVisitante: true,
            timeCasa: { select: { nome: true } },
            timeVisitante: { select: { nome: true } },
          },
        },
      },
    });
    const locais=await this.prisma.$queryRaw<{chave:string; dados:any}[]>`
      SELECT md5("origem" || ':' || "torneioId") AS chave,
        jsonb_build_object(
          'torneio', "dados"->'torneio',
          'times', (SELECT jsonb_agg(jsonb_build_object('id', t->'id', 'nome', t->'nome'))
            FROM jsonb_array_elements(CASE WHEN jsonb_typeof("dados"->'times') = 'array'
              THEN "dados"->'times' ELSE '[]'::jsonb END) AS t),
          'partidas', (SELECT jsonb_agg(jsonb_build_object(
            'id', p->'id', 'status', p->'status',
            'timeCasaId', p->'timeCasaId', 'timeVisitanteId', p->'timeVisitanteId',
            'setsCasa', p->'setsCasa', 'setsVisitante', p->'setsVisitante',
            'setAtualCasa', p->'setAtualCasa', 'setAtualVisitante', p->'setAtualVisitante'))
            FROM jsonb_array_elements(CASE WHEN jsonb_typeof("dados"->'partidas') = 'array'
              THEN "dados"->'partidas' ELSE '[]'::jsonb END) AS p WHERE p->>'status' = 'AO_VIVO')
        ) AS dados
      FROM "TorneioOffline"
      WHERE "dados" #>> '{torneio,visibilidade}' = 'PUBLICO'
      ORDER BY "atualizadoEm" DESC`;
    return [...registros.map(({ partidas, ...torneio }) => ({ ...torneio, aoVivo: partidas })),
      ...locais.map(({chave,dados})=>resumoPublico(chave,dados))];
  }

  async buscarPorId(id: string) {
    const torneio = await this.prisma.torneio.findUnique({
      where: { id },
      include: { organizadores: { select: { usuarioId: true } } },
    });

    if (!torneio) {
      throw new NotFoundException('Torneio não encontrado');
    }

    return torneio;
  }

  async atualizar(id: string, dados: any, user: AuthenticatedUser) {
    await this.verificarPermissaoTorneio(id, user);

    const dadosTratados = this.tratarDatas(dados);

    return this.prisma.torneio.update({
      where: { id },
      data: dadosTratados,
    });
  }

  async remover(id: string, user: AuthenticatedUser) {
    await this.verificarPermissaoTorneio(id, user);

    return this.prisma.torneio.delete({
      where: { id },
    });
  }

  /* ── Organizadores ────────────────────────────────────── */

  async listarOrganizadores(torneioId: string) {
    const torneio = await this.prisma.torneio.findUnique({
      where: { id: torneioId },
    });
    if (!torneio) throw new NotFoundException('Torneio não encontrado');

    const organizadores = await this.prisma.organizadorTorneios.findMany({
      where: { torneioId },
      include: { usuario: { select: { id: true, nome: true, email: true, username:true } } },
    });

    return organizadores.map((o) => ({
      id: o.id,
      usuarioId: o.usuarioId,
      nome: o.usuario.nome,
      email: o.usuario.email, username:o.usuario.username,
    }));
  }

  async adicionarOrganizador(
    torneioId: string,
    email: string,
    user: AuthenticatedUser,
  ) {
    await this.verificarPermissaoTorneio(torneioId, user);

    const usuario = await this.prisma.usuario.findUnique({ where: email.includes("@")?{email:email.trim()}:{username:email.trim().toLowerCase()} });
    if (!usuario) {
      throw new NotFoundException(
        'Nenhum usuário cadastrado foi encontrado com este usuário ou e-mail',
      );
    }

    const jaOrganizador = await this.prisma.organizadorTorneios.findUnique({
      where: { torneioId_usuarioId: { torneioId, usuarioId: usuario.id } },
    });
    if (jaOrganizador) {
      throw new ConflictException(
        'Este usuário já é organizador deste torneio',
      );
    }

    await this.prisma.organizadorTorneios.create({
      data: { torneioId, usuarioId: usuario.id },
    });

    return this.listarOrganizadores(torneioId);
  }

  async removerOrganizador(
    torneioId: string,
    usuarioId: string,
    user: AuthenticatedUser,
  ) {
    await this.verificarPermissaoTorneio(torneioId, user);

    const organizador = await this.prisma.organizadorTorneios.findUnique({
      where: { torneioId_usuarioId: { torneioId, usuarioId } },
    });
    if (!organizador) {
      throw new NotFoundException('Organizador não encontrado neste torneio');
    }

    const total = await this.prisma.organizadorTorneios.count({
      where: { torneioId },
    });
    if (total <= 1) {
      throw new ForbiddenException(
        'O torneio precisa ter ao menos um organizador',
      );
    }

    await this.prisma.organizadorTorneios.delete({
      where: { torneioId_usuarioId: { torneioId, usuarioId } },
    });

    return this.listarOrganizadores(torneioId);
  }
}

