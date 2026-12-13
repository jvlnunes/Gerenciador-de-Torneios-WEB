import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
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
  beforeEach(() => query.mockClear());
  it('não expõe cópias sem login', async () => {
    await request(app.getHttpServer()).get(base).expect(401);
    expect(query).not.toHaveBeenCalled();
  });
  it.each(['ADMIN', 'GERENTE', 'USUARIO'])(
    'filtra no banco pelo perfil %s e limita o conteúdo',
    async (perfil) => {
      const jwt = app.get(JwtService).sign({ id: 'u1', perfil });
      query.mockResolvedValueOnce([
        {
          nome: 'Copa teste',
          revisao: 26,
          partidas: [
            { nomeTimeCasa: 'Azul', setAtualCasa: 4, jogadores: ['privado'] },
          ],
        },
      ]);
      const resposta = await request(app.getHttpServer())
        .get(base + '?pagina=2')
        .set('Authorization', 'Bearer ' + jwt)
        .expect(200);
      expect(query.mock.calls[0].slice(1)).toEqual([
        perfil === 'ADMIN',
        'u1',
        20,
      ]);
      expect(query.mock.calls[0][0].join('?')).toContain(
        '"dados" IS NOT NULL AND (? OR "usuarioId" = ?)',
      );
      expect(resposta.body.itens[0].partidas[0]).toMatchObject({
        casa: 'Azul',
        pontosCasa: 4,
      });
      expect(resposta.text).not.toContain('privado');
    },
  );
  it('permite consultar e editar pelo dono com revisão e rejeita conflitos', async () => {
    const jwt =
      'Bearer ' + app.get(JwtService).sign({ id: 'u1', perfil: 'GERENTE' });
    const url = base + 'documento/' + 'a'.repeat(32);
    await request(app.getHttpServer()).get(url).expect(401);
    query.mockResolvedValueOnce([
      { revisao: 1, dados: dados.conteudo.documento },
    ]);
    await request(app.getHttpServer())
      .get(url)
      .set('Authorization', jwt)
      .expect(200);
    expect(query.mock.calls[0].slice(1, 3)).toEqual([false, 'u1']);
    query.mockResolvedValueOnce([{ revisao: 2 }]).mockResolvedValueOnce([]);
    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', jwt)
      .send(dados)
      .expect(200, { revisao: 2 });
    expect(query.mock.calls[1].slice(3, 6)).toEqual([false, 'u1', 1]);
    await request(app.getHttpServer())
      .put(url)
      .set('Authorization', jwt)
      .send(dados)
      .expect(409);
  });
  it('consulta a cópia só com a identidade do visitante', async () => {
    await request(app.getHttpServer()).get(path).expect(401);
    query.mockResolvedValueOnce([{ revisao: 5, dados: null }]);
    await request(app.getHttpServer())
      .get(path + '?base=5')
      .set('Authorization', token)
      .expect(200);
    expect(query.mock.calls[0].slice(1)).toEqual([
      5,
      expect.stringMatching(/^visitante:/),
      id,
    ]);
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
