import { erroUsername, formatoUsername } from '../auth/dto/register.dto';
import { isEmail } from 'class-validator';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { IMAGEM } from '../common/imagem';

const SALT_ROUNDS = 10;

@Injectable()
export class UsuariosService {
  private readonly destinoSolicitacoes = 'jvnunesdev@gmail.com';
  private readonly ultimaSolicitacao = new Map<string, number>();

  constructor(private readonly prisma: PrismaService) {}

  async salvarUltimasRegras(userId: string, dados: Record<string, unknown>) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados))
      throw new BadRequestException('Regras inválidas.');

    const lerInteiro = (campo: string): number => {
      const valor = dados[campo];
      if (typeof valor !== 'number' || !Number.isInteger(valor))
        throw new BadRequestException(`Valor inválido para ${campo}.`);
      return valor;
    };
    if (typeof dados.vantagemDoisPontos !== 'boolean') {
      throw new BadRequestException('Valor inválido para vantagemDoisPontos.');
    }
    const setsParaVencer = lerInteiro('setsParaVencer');
    const pontosPorSet = lerInteiro('pontosPorSet');
    const pontosTieBreak = lerInteiro('pontosTieBreak');
    const limiteJogadoresPorTime = lerInteiro('limiteJogadoresPorTime');
    if (setsParaVencer < 1 || setsParaVencer > 5)
      throw new BadRequestException('Sets para vencer deve ficar entre 1 e 5.');
    if (pontosPorSet < 10 || pontosPorSet > 50)
      throw new BadRequestException('Pontos por set deve ficar entre 10 e 50.');
    if (pontosTieBreak < 10 || pontosTieBreak > 50)
      throw new BadRequestException('Pontos no tie-break deve ficar entre 10 e 50.');
    if (limiteJogadoresPorTime < 1 || limiteJogadoresPorTime > 12)
      throw new BadRequestException('Titulares por equipe deve ficar entre 1 e 12.');

    const ultimasRegras: Prisma.InputJsonObject = {
      setsParaVencer,
      pontosPorSet,
      pontosTieBreak,
      vantagemDoisPontos: dados.vantagemDoisPontos,
      limiteJogadoresPorTime,
    };
    await this.prisma.usuario.update({
      where: { id: userId },
      data: { ultimasRegras },
    });
    return { salvo: true };
  }

  async buscarUltimasRegras(userId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: userId },
      select: { ultimasRegras: true },
    });
    return usuario?.ultimasRegras ?? null;
  }

  async atualizarPerfil(
    userId: string,
    dados: {
      nome?: string;
      email?: string | null;
      fotoUrl?: string | null;
      senhaAtual?: string;
      novaSenha?: string;
    },
  ) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: userId } });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');

    const data: Prisma.UsuarioUpdateInput = {};

    if (dados.nome !== undefined) {
      const nome = dados.nome.trim();
      if (nome.length < 2)
        throw new BadRequestException('O nome precisa ter pelo menos 2 caracteres.');
      data.nome = nome;
    }

    if (dados.email !== undefined) {
      const email = dados.email?.trim().toLowerCase() || null;
      if (!email && !usuario.username)
        throw new BadRequestException('Esta conta precisa do e-mail para entrar.');
      if (email && !isEmail(email))
        throw new BadRequestException('E-mail inválido.');
      data.email = email;
    }

    if (dados.fotoUrl !== undefined) {
      if (
        dados.fotoUrl !== null &&
        (!IMAGEM.test(dados.fotoUrl) || dados.fotoUrl.length > 700_000)
      )
        throw new BadRequestException('Imagem inválida.');
      data.fotoUrl = dados.fotoUrl;
    }

    if (dados.novaSenha) {
      if (!dados.senhaAtual || !(await bcrypt.compare(dados.senhaAtual, usuario.senha)))
        throw new BadRequestException('Senha atual incorreta.');
      if (dados.novaSenha.length < 6)
        throw new BadRequestException('A nova senha precisa ter pelo menos 6 caracteres.');
      data.senha = await bcrypt.hash(dados.novaSenha, SALT_ROUNDS);
    }

    const atualizado = await this.prisma.usuario
      .update({ where: { id: userId }, data })
      .catch((erro) => {
        if (erro?.code === 'P2002')
          throw new ConflictException('Nome de usuário ou e-mail já cadastrado.');
        throw erro;
      });

    const { senha, ...resto } = atualizado;
    return resto;
  }

  async solicitarGerencia(user: AuthenticatedUser) {
    if (user.perfil !== 'USUARIO')
      throw new BadRequestException('Sua conta já pode criar torneios.');

    const agora = Date.now();
    const anterior = this.ultimaSolicitacao.get(user.id);
    if (anterior && agora - anterior < 24 * 60 * 60 * 1000)
      throw new BadRequestException(
        'Você já enviou uma solicitação nas últimas 24 horas.',
      );

    if (!process.env.SMTP_HOST || !process.env.SMTP_FROM)
      throw new ServiceUnavailableException(
        'Envio de e-mail não configurado no servidor.',
      );

    const transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });

    try {
      await transporte.sendMail({
        from: process.env.SMTP_FROM,
        to: this.destinoSolicitacoes,
        subject: `VolleyHub: pedido de acesso para criar torneios (${user.nome})`,
        text: [
          `Usuário: ${user.nome}`,
          `Nome de usuário: ${user.username ?? '—'}`,
          `E-mail: ${user.email ?? '—'}`,
          `ID: ${user.id}`,
          '',
          'Solicita autorização para criar torneios.',
        ].join('\n'),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Não foi possível enviar a solicitação. Tente novamente mais tarde.',
      );
    }

    this.ultimaSolicitacao.set(user.id, agora);
    return { enviado: true };
  }

  async listarTodos() {
    const usuarios = await this.prisma.usuario.findMany({
      orderBy: { criadoEm: 'desc' },
    });
    return usuarios.map(({ senha, ...resto }) => resto);
  }

  async criar(dados: {
    nome: string;
    username?: string;
    email?: string | null;
    senha: string;
    perfil?: string;
  }) {
    const username = dados.username?.trim().toLowerCase() ?? null;
    const email = dados.email?.trim().toLowerCase() || null;
    if ((!username && !email) || (username && !formatoUsername.test(username)))
      throw new BadRequestException(erroUsername);
    if (email && !isEmail(email))
      throw new BadRequestException('E-mail inválido.');
    if (typeof dados.senha !== 'string' || dados.senha.length < 6)
      throw new BadRequestException(
        'A senha precisa ter pelo menos 6 caracteres.',
      );
    const senhaHash = await bcrypt.hash(dados.senha, SALT_ROUNDS);
    const usuario = await this.prisma.usuario
      .create({
        data: {
          nome: dados.nome,
          email,
          username,
          senha: senhaHash,
          ...(dados.perfil ? { perfil: dados.perfil as any } : {}),
        },
      })
      .catch((erro) => {
        if (erro?.code === 'P2002')
          throw new ConflictException(
            'Nome de usuário ou e-mail já cadastrado.',
          );
        throw erro;
      });
    const { senha, ...resto } = usuario;
    return resto;
  }

  async atualizar(
    id: string,
    dados: {
      nome?: string;
      email?: string | null;
      senha?: string;
      perfil?: string;
    },
  ) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');

    const email = dados.email?.trim().toLowerCase() || null;
    if (dados.email !== undefined && !email && !usuario.username)
      throw new BadRequestException(
        'Esta conta precisa do e-mail para entrar.',
      );
    if (email && !isEmail(email))
      throw new BadRequestException('E-mail inválido.');
    if (dados.senha && dados.senha.length < 6)
      throw new BadRequestException(
        'A senha precisa ter pelo menos 6 caracteres.',
      );
    const dataAtualizada: Record<string, unknown> = {
      ...(dados.nome ? { nome: dados.nome } : {}),
      ...(dados.email !== undefined ? { email } : {}),
      ...(dados.perfil ? { perfil: dados.perfil } : {}),
    };

    if (dados.senha) {
      dataAtualizada.senha = await bcrypt.hash(dados.senha, SALT_ROUNDS);
    }

    const atualizado = await this.prisma.usuario
      .update({
        where: { id },
        data: dataAtualizada,
      })
      .catch((erro) => {
        if (erro?.code === 'P2002')
          throw new ConflictException(
            'Nome de usuário ou e-mail já cadastrado.',
          );
        throw erro;
      });
    const { senha, ...resto } = atualizado;
    return resto;
  }

  async remover(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');

    await this.prisma.usuario.delete({ where: { id } });
    return { sucesso: true };
  }
}
