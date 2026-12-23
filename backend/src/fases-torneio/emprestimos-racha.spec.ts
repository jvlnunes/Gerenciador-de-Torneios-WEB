import { JogadorElenco, elencoDaPartida, sugerirEmprestimos } from './emprestimos-racha';

const j = (
  id: string,
  timeId: string | null,
  posicao: string | null = null,
  forca = 1,
): JogadorElenco => ({ id, nome: id, timeId, posicao, categoria: null, forca });

describe('empréstimos do racha', () => {
  it('tira o jogador emprestado do time de origem neste set', () => {
    const elenco = elencoDaPartida(
      [j('a', 'A'), j('b', 'B')],
      ['A', 'B'],
      [{ jogadorId: 'a', timeId: 'B' }],
    );
    expect(elenco.get('A')).toHaveLength(0);
    expect(elenco.get('B')!.map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('nunca sugere jogador de um dos times que estão jogando', () => {
    const sugestoes = sugerirEmprestimos({
      jogadores: [j('a1', 'A'), j('b1', 'B'), j('c1', 'C')],
      times: ['A', 'B'],
      emprestimos: [],
      alvo: 'A',
      capacidade: 2,
      criterios: [],
    });
    expect(sugestoes.map((s) => s.jogadorId)).toEqual(['c1']);
  });

  it('prefere o jogador que equilibra a posição entre os times que jogam', () => {
    const jogadores = [
      j('a1', 'A', 'Levantador'),
      j('a2', 'A', 'Ponteiro'),
      j('a3', 'A', 'Ponteiro'),
      j('b1', 'B', 'Ponteiro'),
      j('b2', 'B', 'Ponteiro'),
      j('l2', 'C', 'Levantador'),
      j('p1', 'C', 'Ponteiro'),
    ];
    const sugestoes = sugerirEmprestimos({
      jogadores,
      times: ['A', 'B'],
      emprestimos: [],
      alvo: 'B',
      capacidade: 3,
      criterios: ['POSICAO'],
    });
    expect(sugestoes[0].jogadorId).toBe('l2');
  });

  it('não sugere nada quando o time não tem vaga', () => {
    const sugestoes = sugerirEmprestimos({
      jogadores: [j('a1', 'A'), j('a2', 'A'), j('c1', 'C')],
      times: ['A', 'B'],
      emprestimos: [],
      alvo: 'A',
      capacidade: 2,
      criterios: [],
    });
    expect(sugestoes).toEqual([]);
  });
});
