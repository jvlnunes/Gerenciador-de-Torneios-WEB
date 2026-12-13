import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import request from 'supertest';
import { OfflineController } from './offline.controller';
import { PrismaService } from './prisma/prisma.service';

describe('Torneio offline', () => {
  const query = jest.fn();
  const id = 'f111b202-5610-4124-bc14-f067283ed23c';
  const base = '/offline/torneios/';
  const path = base + 'visitante/' + id;
  const token = 'Bearer ' + 'a'.repeat(64);
  const dados = {
    revisao: 1,
    conteudo: { documento: { torneio: { id, nome: 'Copa' } } },
  };
  let app: INestApplication;
  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'teste' })],
      controllers: [OfflineController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: query } }],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  it('exige credencial e separa os dois acessos', async () => {
    await request(app.getHttpServer()).put(path).send(dados).expect(401);
    await request(app.getHttpServer())
      .put(base + 'conta/' + id)
      .set('Authorization', token)
      .send(dados)
      .expect(401);
    expect(query).not.toHaveBeenCalled();
  });
  it('grava sem usuário e sem persistir a chave original', async () => {
    query.mockResolvedValueOnce([{ revisao: 1 }]);
    await request(app.getHttpServer())
      .put(path)
      .set('Authorization', token)
      .send(dados)
      .expect(200, { revisao: 1 });
    expect(query.mock.calls[0][1]).toMatch(/^visitante:[a-f0-9]{64}$/);
    expect(query.mock.calls[0][2]).toBeNull();
    expect(JSON.stringify(query.mock.calls)).not.toContain(token.slice(7));
  });
  it('rejeita revisão inválida ou desatualizada', async () => {
    await request(app.getHttpServer())
      .put(path)
      .set('Authorization', token)
      .send({ ...dados, revisao: 0 })
      .expect(400);
    query.mockResolvedValueOnce([]);
    await request(app.getHttpServer())
      .put(path)
      .set('Authorization', token)
      .send(dados)
      .expect(409);
  });
});
