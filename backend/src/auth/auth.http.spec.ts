import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { configurarJson } from '../json';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import * as bcrypt from 'bcrypt';
describe('Login e cadastro HTTP', () => {
  let app: INestApplication;
  const users: any[] = [];
  const password = 'teste123';
  beforeAll(async () => {
    users.push({
      id: 'antigo',
      email: 'teste@example.com',
      senha: await bcrypt.hash(password, 4),
      perfil: 'ADMIN',
      nome: 'João',
    });
    const usuario = {
      findUnique: async ({ where }) =>
        users.find((u) => Object.keys(where).every((k) => u[k] === where[k])),
      findFirst: async ({ where }) =>
        users.find((u) => u.email === where.email.equals),
      create: async ({ data }) => {
        if (data.username && users.some((u) => u.username === data.username))
          throw { code: 'P2002' };
        const u = { ...data, id: String(users.length), perfil: 'USUARIO' };
        users.push(u);
        return u;
      },
    };
    const mod = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'teste' })],
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: PrismaService, useValue: { usuario } },
      ],
    }).compile();
    app = mod.createNestApplication();
    configurarJson(app);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(() => app.close());
  const post = (path: string, data: object) =>
    request(app.getHttpServer())
      .post('/auth/' + path)
      .send(data);
  it('aceita conta antiga por e-mail e valida a senha', async () => {
    const email = 'teste@example.com';
    const r = await post('login', { email, password }).expect(201);
    expect(r.body.user.id).toBe('antigo');
    expect(r.body.token).toBeTruthy();
    await post('login', { email, password: 'errada' }).expect(401);
  });
  it('cadastra sem e-mail e autentica sem distinguir maiúsculas', async () => {
    const r = await post('register', { username: 'Teste.Um', password }).expect(
      201,
    );
    expect(r.body.email).toBeNull();
    expect(r.body.senha).toBeUndefined();
    await post('login', { username: 'teste.um', password }).expect(201);
    await post('register', { username: 'TESTE.UM', password }).expect(409);
  });
  it('aceita o cadastro do APK anterior e rejeita dados inválidos', async () => {
    await post('register', {
      nome: 'Maria',
      email: 'm@example.com',
      password,
    }).expect(201);
    await post('register', {
      username: 'maria',
      email: 'erro',
      password,
    }).expect(400);
    await post('register', { username: 'maria', password: 'curta' }).expect(
      400,
    );
    await post('register', { password }).expect(400);
  });
});
