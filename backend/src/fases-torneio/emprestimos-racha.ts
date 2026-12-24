import type { CriterioEquilibrio } from './sorteio-racha';

export interface JogadorElenco {
  id: string;
  nome: string;
  /** Time de cadastro. null = banco, que não empresta. */
  timeId: string | null;
  posicao: string | null;
  categoria: string | null;
  /** notaOfensiva + notaDefensiva */
  forca: number;
}

export interface Emprestimo {
  jogadorId: string;
  timeId: string;
}

export interface SugestaoEmprestimo {
  jogadorId: string;
  nome: string;
  doadoPorTimeId: string;
  /** Desequilíbrio entre os dois times que jogam, depois do empréstimo. Menor é melhor. */
  desequilibrioApos: number[];
}

export type Elenco = Map<string, JogadorElenco[]>;

const SEM_INFO = '—';
const soma = (lista: JogadorElenco[]) => lista.reduce((s, j) => s + j.forca, 0);

/** Elenco efetivo dos dois times que jogam: cadastro + empréstimos do set. */
export function elencoDaPartida(
  jogadores: JogadorElenco[],
  times: [string, string],
  emprestimos: Emprestimo[],
): Elenco {
  const emprestado = new Map(emprestimos.map((e) => [e.jogadorId, e.timeId]));
  const elenco: Elenco = new Map(times.map((t) => [t, []]));
  for (const j of [...jogadores].sort((a,b)=>Number(emprestado.has(a.id))-Number(emprestado.has(b.id)))) {
    const destino = emprestado.get(j.id) ?? j.timeId;
    if (destino && elenco.has(destino)) elenco.get(destino)!.push(j);
  }
  return elenco;
}

/**
 * Diferença entre os dois times que jogam, em cada critério ativo,
 * na ordem de prioridade (posição, categoria) e por último a força total.
 * Quanto menor, mais equilibrado.
 */
export function desequilibrio(
  elenco: Elenco,
  [a, b]: [string, string],
  criterios: CriterioEquilibrio[],
): number[] {
  const A = elenco.get(a) ?? [];
  const B = elenco.get(b) ?? [];
  const pontos: number[] = [];

  for (const c of ['POSICAO', 'CATEGORIA'] as const) {
    if (!criterios.includes(c)) continue;
    const campo = c === 'POSICAO' ? 'posicao' : 'categoria';
    const valor = (j: JogadorElenco) => j[campo] ?? SEM_INFO;
    let diff = 0;
    for (const k of new Set([...A, ...B].map(valor))) {
      diff += Math.abs(
        A.filter((j) => valor(j) === k).length - B.filter((j) => valor(j) === k).length,
      );
    }
    pontos.push(diff);
  }

  if (criterios.includes('NOTA')) pontos.push(Math.abs(soma(A) - soma(B)));
  return pontos;
}

function comparar(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * Sugere jogadores para preencher as vagas de `alvo`.
 * Candidatos: jogadores de times que NÃO estão jogando, sem empréstimo no set.
 * Ordem: menor desequilíbrio entre os dois times que jogam.
 */
export function sugerirEmprestimos(input: {
  jogadores: JogadorElenco[];
  times: [string, string];
  emprestimos: Emprestimo[];
  alvo: string;
  capacidade: number;
  criterios: CriterioEquilibrio[];
}): SugestaoEmprestimo[] {
  const { jogadores, times, emprestimos, alvo, capacidade, criterios } = input;
  if (!times.includes(alvo)) return [];

  const elenco = elencoDaPartida(jogadores, times, emprestimos);
  if ((elenco.get(alvo)?.length ?? 0) >= capacidade) return [];

  const jaEmprestados = new Set(emprestimos.map((e) => e.jogadorId));
  const jogando = new Set(times);
  const candidatos = jogadores.filter(
    (j) => j.timeId && !jogando.has(j.timeId) && !jaEmprestados.has(j.id),
  );

  return candidatos
    .map((c) => {
      const simulado: Elenco = new Map([...elenco].map(([t, l]) => [t, [...l]]));
      simulado.get(alvo)!.push(c);
      return { c, score: desequilibrio(simulado, times, criterios) };
    })
    .sort((x, y) => comparar(x.score, y.score) || x.c.nome.localeCompare(y.c.nome, 'pt-BR'))
    .map(({ c, score }) => ({
      jogadorId: c.id,
      nome: c.nome,
      doadoPorTimeId: c.timeId!,
      desequilibrioApos: score,
    }));
}

export interface VinculoSet extends Emprestimo {
  id: string;
  partidaId: string;
  indiceSet: number;
}

export function painelEmprestimos(
  jogadores: JogadorElenco[], times: [string,string], emprestimos: VinculoSet[],
  capacidade: number, criterios: CriterioEquilibrio[],
) {
  const mapa = elencoDaPartida(jogadores,times,emprestimos);
  return times.map(timeId => {
    const elenco = (mapa.get(timeId) ?? []).map(j => ({
      jogadorId: j.id, nome: j.nome, posicao: j.posicao,
      emprestimoId: emprestimos.find(e=>e.jogadorId===j.id)?.id,
    }));
    const sugestoes = sugerirEmprestimos({ jogadores,times,emprestimos,capacidade,criterios,alvo:timeId })
      .map(({jogadorId,nome,doadoPorTimeId})=>({jogadorId,nome,doadoPorTimeId}));
    return {timeId,elenco,vagas:Math.max(0,capacidade-elenco.length),sugestoes};
  });
}
