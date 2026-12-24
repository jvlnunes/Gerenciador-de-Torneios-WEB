import { JogadorSorteio, montarTimes } from './sorteio-racha';

const j = (
  id: string,
  posicao: string | null = null,
  categoria: string | null = null,
  forca = 0,
): JogadorSorteio => ({ id, posicao, categoria, forca });
const fixo = () => 0.5;

describe('montarTimes', () => {
  it('põe ao menos um levantador em cada time', () => {
    const jogadores = [
      j('l1', 'Levantador'),
      j('l2', 'Levantador'),
      ...['a', 'b', 'c', 'd', 'e', 'f'].map((id) =>
        j(id, 'Ponteiro'),
      ),
    ];
    const { times } = montarTimes(jogadores, 2, 4, ['POSICAO'], fixo);
    for (const time of times) {
      expect(time.filter((id) => id.startsWith('l'))).toHaveLength(1);
    }
  });

  it('distribui categorias igualmente', () => {
    const jogadores = [
      ...['a1', 'a2', 'a3', 'a4'].map((id) => j(id, null, 'A')),
      ...['b1', 'b2', 'b3', 'b4'].map((id) => j(id, null, 'B')),
    ];
    const { times } = montarTimes(jogadores, 2, 4, ['CATEGORIA'], fixo);
    for (const time of times) {
      expect(time.filter((id) => id.startsWith('a'))).toHaveLength(2);
    }
  });

  it('equilibra a soma de forças', () => {
    const jogadores = [
      j('a', null, null, 10),
      j('b', null, null, 10),
      j('c', null, null, 1),
      j('d', null, null, 1),
    ];
    const { times } = montarTimes(jogadores, 2, 2, ['NOTA'], fixo);
    const soma = (time: string[]) =>
      time.reduce(
        (total, id) =>
          total + jogadores.find((jogador) => jogador.id === id)!.forca,
        0,
      );
    expect(soma(times[0])).toBe(soma(times[1]));
  });

  it('sem critérios distribui aleatoriamente e manda sobra ao banco', () => {
    const jogadores = Array.from({ length: 10 }, (_, i) => j(`p${i}`));
    const { times, banco } = montarTimes(jogadores, 2, 4, [], fixo);
    expect(times.map((time) => time.length)).toEqual([4, 4]);
    expect(banco).toHaveLength(2);
    expect(new Set([...times.flat(), ...banco]).size).toBe(10);
  });
});

import { gerarCoringas, notasCoringa } from './sorteio-racha';

describe('notasCoringa', () => {
  it('usa a média arredondada de ofensiva e defensiva', () => {
    expect(
      notasCoringa([
        { notaOfensiva: 5, notaDefensiva: 3 },
        { notaOfensiva: 1, notaDefensiva: 1 },
      ]),
    ).toEqual({ notaOfensiva: 3, notaDefensiva: 2 });
  });

  it('zera quando não há jogadores reais', () => {
    expect(notasCoringa([])).toEqual({ notaOfensiva: 0, notaDefensiva: 0 });
  });
});

it('sorteia uma referência real para a posição sem alterar as médias', () => {
  const reais = [
    {posicao:'Oposto',notaOfensiva:4,notaDefensiva:2},
    {posicao:null,notaOfensiva:1,notaDefensiva:5},
  ];
  const sorteio = [0.1,0.8];
  const extras = gerarCoringas(reais,2,0,()=>sorteio.shift()!);
  expect(extras.map(j=>j.posicao)).toEqual(['Oposto',null]);
  expect(extras.every(j=>j.notaOfensiva===3 && j.notaDefensiva===4)).toBe(true);
});
