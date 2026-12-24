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
  coringa?: boolean;
  nivel?: number | null;
}

export interface Emprestimo {
  coringaId?: string | null;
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
    if (j.coringa) continue;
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
    (j) => !j.coringa && j.timeId && !jogando.has(j.timeId) && !jaEmprestados.has(j.id),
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
    const pendentes = jogadores.filter(j=>j.timeId===timeId && j.coringa && !emprestimos.some(e=>e.coringaId===j.id))
      .sort((a,b)=>a.id.localeCompare(b.id));
    const alvo = pendentes[0];
    const porId = new Map(jogadores.map(j=>[j.id,j]));
    const sugestoes = sugerirEmprestimos({ jogadores,times,emprestimos,capacidade,criterios,alvo:timeId })
      .map(({jogadorId,nome,doadoPorTimeId})=>{
        const j = porId.get(jogadorId)!;
        const distancia = alvo?.nivel != null && j.nivel != null ? Math.abs(alvo.nivel-j.nivel) : Infinity;
        return {jogadorId,nome,doadoPorTimeId,posicao:j.posicao,distancia};
      });
    if(alvo) sugestoes.sort((a,b)=>a.distancia-b.distancia ||
      Number(b.posicao===alvo.posicao)-Number(a.posicao===alvo.posicao));
    const coringa = alvo ? {id:alvo.id,nome:alvo.nome,posicao:alvo.posicao} : null;
    return {timeId,elenco,coringa,vagas:Math.max(0,capacidade-elenco.length),
      sugestoes:sugestoes.map(({distancia,...j})=>({...j,nivel:distancia===0?"Mesmo nível":
        Number.isFinite(distancia) ? (distancia===sugestoes[0].distancia?"Mais próximo":"Outro nível") : "Sem avaliação"}))};

  });
}

export function nivel(j:{notaOfensiva?:number|null;notaDefensiva?:number|null}) {
  const a=j.notaOfensiva,b=j.notaDefensiva;
  return a==null ? b??null : b==null ? a : (a+b)/2;
}

// A posição tática pertence à vaga, não ao time que emprestou o atleta.
export function aplicarEmprestimos<T extends {id:string;timeId?:string|null;titular?:boolean;indicePosicao?:number|null;coringa?:boolean}>(
  jogadores:T[], vinculos:Emprestimo[]) {
  const porId = new Map(jogadores.map(j=>[j.id,j]));
  return jogadores.filter(j=>!j.coringa).map(j=>{
    const e=vinculos.find(v=>v.jogadorId===j.id);
    if(!e) return j;
    const vaga=porId.get(e.coringaId??"");
    return {...j,timeId:e.timeId,titular:!!vaga?.titular,indicePosicao:vaga?.indicePosicao??null};
  });
}
