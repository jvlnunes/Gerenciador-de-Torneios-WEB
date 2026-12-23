import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from './jwt-auth.guard';

import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private paraUsuarioPublico(usuario: {
    id: string;
    nome: string;
    email: string | null;
    username: string | null;
    perfil: AuthenticatedUser['perfil'];
  }): AuthenticatedUser {
    return {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      username: usuario.username,
      perfil: usuario.perfil,
    };
  }

  async login(dados: LoginDto) {
    const login = (dados.username || dados.email || '').trim();
    if (!login)
      throw new BadRequestException('Informe o nome de usuário ou e-mail.');
    const usuario = login.includes('@')
      ? ((await this.prisma.usuario.findUnique({ where: { email: login } })) ??
        (await this.prisma.usuario.findUnique({
          where: { email: login.toLowerCase() },
        })))
      : await this.prisma.usuario.findUnique({
          where: { username: login.toLowerCase() },
        });

    if (!usuario) {
      throw new UnauthorizedException('Usuário ou senha inválidos');
    }

    const senhaValida = await bcrypt.compare(dados.password, usuario.senha);
    if (!senhaValida) {
      throw new UnauthorizedException('Usuário ou senha inválidos');
    }

    const usuarioPublico = this.paraUsuarioPublico(usuario);
    const token = await this.jwtService.signAsync(usuarioPublico);

    return {
      token,
      user: { ...usuarioPublico, fotoUrl: usuario.fotoUrl ?? null },
    };
  }

  async register(dados: RegisterDto) {
    const username = dados.username?.toLowerCase() ?? null;
    const nome = dados.username || (dados.email && dados.nome?.trim());
    if (!nome) throw new BadRequestException('Informe um nome de usuário.');
    if (
      dados.email &&
      (await this.prisma.usuario.findFirst({
        where: { email: { equals: dados.email, mode: 'insensitive' } },
      }))
    ) {
      throw new ConflictException('E-mail já cadastrado.');
    }
    const senha = await bcrypt.hash(dados.password, SALT_ROUNDS);
    try {
      const usuario = await this.prisma.usuario.create({
        data: { nome, username, email: dados.email ?? null, senha },
      });
      return this.paraUsuarioPublico(usuario);
    } catch (e) {
      if (e?.code === 'P2002')
        throw new ConflictException('Nome de usuário ou e-mail já cadastrado.');
      throw e;
    }
  }
}
