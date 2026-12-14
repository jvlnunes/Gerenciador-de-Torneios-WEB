import { LadoPonto } from "./tipos";

/**
 * Índices de posição (0-5) usados no armazenamento da escalação:
 * 0=Pos5, 1=Pos1, 2=Pos6, 3=Pos4, 4=Pos3, 5=Pos2
 */
const INDICE_PARA_POSICAO = [5, 1, 6, 4, 3, 2];
const POSICAO_PARA_INDICE: Record<number, number> = { 1: 1, 2: 5, 3: 4, 4: 3, 5: 0, 6: 2 };

/** Aplica `rotacao` giros à formação tática (lista indexada por indicePosicao). */
export function aplicarRotacao<T>(formacaoTatica: T[], rotacao: number): T[] {
  const resultado: T[] = new Array(6);
  for (let indice = 0; indice < 6; indice++) {
    const posicaoAtual = INDICE_PARA_POSICAO[indice];
    const posicaoOrigem = ((posicaoAtual - 1 + rotacao) % 6) + 1;
    resultado[indice] = formacaoTatica[POSICAO_PARA_INDICE[posicaoOrigem]];
  }
  return resultado;
}

export interface EventoRotacao {
  lado: LadoPonto;
  tipo: string;
  tipoCartao?: string | null;
  anulado?: boolean;
}

export interface EstadoSaque {
  ladoSaque: LadoPonto;
  rotCasa: number;
  rotVisit: number;
}

/**
 * Dado o saque inicial e os eventos do set em ordem cronológica, calcula
 * quem saca agora e quantos giros cada time já fez.
 * Regra: o time que ganha o ponto estando sem o saque conquista o saque e gira.
 * Cartão amarelo não altera ponto nem saque.
 */
export function calcularSaqueERotacao(
  eventosCronologicos: EventoRotacao[],
  sacadorInicial: LadoPonto,
): EstadoSaque {
  const validos = eventosCronologicos.filter(
    (e) => !e.anulado && !(e.tipo === "CARTAO_ADVERSARIO" && e.tipoCartao === "AMARELO"),
  );

  let ladoSaque = sacadorInicial;
  let rotCasa = 0;
  let rotVisit = 0;

  for (const ev of validos) {
    if (ev.lado !== ladoSaque) {
      if (ev.lado === "CASA") rotCasa++;
      else rotVisit++;
    }
    ladoSaque = ev.lado;
  }

  return { ladoSaque, rotCasa, rotVisit };
}
