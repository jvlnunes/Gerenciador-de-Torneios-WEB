import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService últimas regras', () => {
  const atualizarUsuario = jest.fn();
  let service: UsuariosService;

  beforeEach(async () => {
    atualizarUsuario.mockReset().mockResolvedValue({});
    const modulo = await Test.createTestingModule({
      providers: [
        UsuariosService,
        {
          provide: PrismaService,
          useValue: { usuario: { update: atualizarUsuario } },
        },
      ],
    }).compile();
    service = modulo.get(UsuariosService);
  });

  it('salva somente os campos válidos para o usuário autenticado', async () => {
    const regras = {
      setsParaVencer: 2,
      pontosPorSet: 21,
      pontosTieBreak: 15,
      vantagemDoisPontos: true,
      limiteJogadoresPorTime: 2,
      campoExtra: 'ignorado',
    };

    await expect(service.salvarUltimasRegras('usuario-1', regras)).resolves.toEqual({
      salvo: true,
    });
    expect(atualizarUsuario).toHaveBeenCalledWith({
      where: { id: 'usuario-1' },
      data: {
        ultimasRegras: {
          setsParaVencer: 2,
          pontosPorSet: 21,
          pontosTieBreak: 15,
          vantagemDoisPontos: true,
          limiteJogadoresPorTime: 2,
        },
      },
    });
  });

  it('rejeita regras fora dos limites antes de acessar o banco', async () => {
    await expect(
      service.salvarUltimasRegras('usuario-1', {
        setsParaVencer: 0,
        pontosPorSet: 21,
        pontosTieBreak: 15,
        vantagemDoisPontos: true,
        limiteJogadoresPorTime: 2,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(atualizarUsuario).not.toHaveBeenCalled();
  });
});
