import { erroUsername, formatoUsername } from '../auth/dto/register.dto';
import { isEmail } from 'class-validator';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

const SALT_ROUNDS = 10;

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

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
