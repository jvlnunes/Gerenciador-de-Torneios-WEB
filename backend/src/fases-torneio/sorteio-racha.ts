export type CriterioEquilibrio = 'NOTA' | 'POSICAO' | 'CATEGORIA';

export interface JogadorSorteio {
  id: string;
  posicao: string | null;
  categoria: string | null;
  forca: number;
}

const PRIORIDADE: CriterioEquilibrio[] = ['POSICAO', 'CATEGORIA', 'NOTA'];

function embaralhar<T>(lista: T[], aleatorio: () => number): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function menorQue(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

export function montarTimes(
  jogadores: JogadorSorteio[],
  quantidadeTimes: number,
  jogadoresPorTime: number,
  equilibrios: CriterioEquilibrio[],
  aleatorio: () => number = Math.random,
): { times: string[][]; banco: string[] } {
  const ativos = PRIORIDADE.filter((criterio) => equilibrios.includes(criterio));
  const grupo = (criterio: CriterioEquilibrio, jogador: JogadorSorteio) =>
    (criterio === 'POSICAO' ? jogador.posicao : jogador.categoria) ??
    'Sem informação';

  const selecionados = embaralhar(jogadores, aleatorio).slice(
    0,
    quantidadeTimes * jogadoresPorTime,
  );
  const usados = new Set(selecionados.map((jogador) => jogador.id));

  const ordem = [...selecionados].sort((a, b) => {
    for (const criterio of ativos) {
      if (criterio === 'NOTA') continue;
      const diferenca = grupo(criterio, a).localeCompare(grupo(criterio, b));
      if (diferenca) return diferenca;
    }
    return ativos.includes('NOTA') ? b.forca - a.forca : 0;
  });

  const times: JogadorSorteio[][] = Array.from(
    { length: quantidadeTimes },
    () => [],
  );

  const custo = (
    time: JogadorSorteio[],
    jogador: JogadorSorteio,
  ): number[] => [
    ...ativos
      .filter((criterio) => criterio !== 'NOTA')
      .map((criterio) =>
        time.filter(
          (item) =>
            grupo(criterio, item) === grupo(criterio, jogador),
        ).length,
      ),
    ...(ativos.includes('NOTA')
      ? [time.reduce((soma, item) => soma + item.forca, 0)]
      : []),
    time.length,
  ];

  for (const jogador of ordem) {
    const disponiveis = times.filter(
      (time) => time.length < jogadoresPorTime,
    );
    const escolhido = disponiveis.reduce((melhor, time) =>
      menorQue(custo(time, jogador), custo(melhor, jogador))
        ? time
        : melhor,
    );
    escolhido.push(jogador);
  }

  return {
    times: times.map((time) => time.map((jogador) => jogador.id)),
    banco: jogadores
      .filter((jogador) => !usados.has(jogador.id))
      .map((jogador) => jogador.id),
  };
}

/** Notas do coringa: média arredondada de ofensiva e defensiva dos jogadores reais. */
export function notasCoringa(
  reais: { notaOfensiva: number | null; notaDefensiva: number | null }[],
): { notaOfensiva: number; notaDefensiva: number } {
  if (!reais.length) return { notaOfensiva: 0, notaDefensiva: 0 };
  const media = (f: (j: (typeof reais)[number]) => number | null) =>
    Math.round(reais.reduce((s, j) => s + (f(j) ?? 0), 0) / reais.length);
  return {
    notaOfensiva: media((j) => j.notaOfensiva),
    notaDefensiva: media((j) => j.notaDefensiva),
  };
}

export function gerarCoringas(reais: { posicao: string | null; notaOfensiva: number | null; notaDefensiva: number | null }[], quantidade: number, existentes: number, aleatorio = Math.random) {
  const notas = notasCoringa(reais);
  return Array.from({ length: quantidade }, (_, i) => ({
    nome: 'Coringa ' + (existentes + i + 1),
    posicao: reais[Math.floor(aleatorio() * reais.length)]?.posicao ?? null,
    coringa: true, ...notas,
  }));
}
