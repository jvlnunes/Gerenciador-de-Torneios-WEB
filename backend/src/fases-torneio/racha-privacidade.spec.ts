import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { FaseController } from './fases-torneio.controller';
import { FasesTorneioService } from './fases-torneio.service';
import { JogadoresPorTimeController } from '../jogadores/jogadores.controller';
import { JogadoresService } from '../jogadores/jogadores.service';
import { PrismaService } from '../prisma/prisma.service';
import { documentoPublico } from '../torneios/publicacao';

describe('Privacidade do Racha', () => {
  let app: INestApplication;
  const jogador = { id: 'j', nome: 'Ana', timeId: 't', faseId: 'f', posicao: 'Central', notaOfensiva: 5, notaDefensiva: 3 };
  const config = { faseId: 'f', mostrarNotas: true, equilibrios: ['CATEGORIA'], rotuloCategoria: 'Grupo' };
  const fase = { id: 'f', torneioId: 'c', tipo: 'RACHA', configuracaoRacha: config };
  const limpar = jest.fn();
  const prisma = {
    faseTorneio: { findUnique: async () => fase },
    jogador: {findMany: async ({where})=>where.timeId==="t"?[{id:"j",nome:"Ana",timeId:"t"}]:[]},
    time: { findUnique: async () => ({ torneio: { tipo: 'RACHA' } }) },
    organizadorTorneios: { findUnique: async ({ where }) =>
      where.torneioId_usuarioId.usuarioId === 'dono' && where.torneioId_usuarioId.torneioId === 'c' ? {} : null },
    jogadorRacha: {
      updateMany: limpar,
      findMany: async ({ select, where }) => {
        if (where.timeId && where.timeId !== jogador.timeId) return [];
        return [Object.fromEntries(Object.entries({...jogador,jogadorId:"j",jogador:{nome:"Ana",timeId:"t",posicao:"Central"}}).filter(([key]) => !select || select[key]))];
      },
    },
    configuracaoRacha: {
      upsert: async ({ update }) => ({ ...config, ...update }),
      update: async ({ data }) => ({ ...config, ...data }),
    },
    $transaction: async (fn) => fn(prisma),
  };
  const token = (id: string) => 'Bearer ' + app.get(JwtService).sign({ id, perfil: 'ADMIN' });
  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'teste' })],
      controllers: [FaseController, JogadoresPorTimeController],
      providers: [FasesTorneioService, JogadoresService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    app = mod.createNestApplication();
    await app.init();
  });
  afterAll(async () => { await app.close(); });
  it.each(['/fases/f/racha', '/fases/f/jogadores', '/times/t/jogadores'])('omite notas em %s', async path => {
    for (const auth of ['', token('outro')]) {
      const res = await request(app.getHttpServer()).get(path).set('Authorization', auth).expect(200);
      expect(res.text).toContain('Ana');
      expect(res.text).not.toMatch(/notaOfensiva|notaDefensiva/);
    }
  });
  it('só retorna as notas no estado autenticado pelo organizador', async () => {
    const res = await request(app.getHttpServer()).get('/fases/f/racha')
      .set('Authorization', token('dono')).expect(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body.jogadores[0]).toMatchObject(jogador);
    await request(app.getHttpServer()).get('/fases/f/racha').set('Authorization', 'Bearer invalido').expect(401);
    await request(app.getHttpServer()).post('/fases/f/sorteio/previa').set('Authorization', token('outro')).send({}).expect(403);
  });
  it('limpa a categoria apenas ao desativá-la', async () => {
    const salvar = (dados: object) => request(app.getHttpServer()).put('/fases/f/configuracao-racha')
      .set('Authorization', token('dono')).send(dados);
    await salvar({ mostrarNotas: false }).expect(200);
    expect(limpar).not.toHaveBeenCalled();
    await salvar({ rotuloCategoria: ' ' }).expect(400);
    const res = await salvar({ equilibrios: [] }).expect(200);
    expect(res.body.rotuloCategoria).toBeNull();
    expect(limpar).toHaveBeenCalledWith({ where: { faseId: 'f' }, data: { categoria: null } });
  });
  it('mantém as notas fora da publicação do celular e separa o elenco por time', async () => {
    const doc = documentoPublico({ fases: [fase], jogadores: [jogador], relacionados: [jogador] });
    expect(JSON.stringify(doc)).not.toMatch(/notaOfensiva|notaDefensiva/);
    expect(doc.fases[0].configuracaoRacha?.mostrarNotas).toBe(false);
    await request(app.getHttpServer()).get('/times/outro/jogadores').expect(200, []);
  });
});
