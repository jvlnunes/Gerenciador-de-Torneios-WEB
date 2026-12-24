import { Partida } from "@/services/api/interfaces";
import type { TipoPonto, LadoPonto, TipoErro } from "@/services/api/types";

export type ActionDef = { type: TipoPonto; label: string; emoji: string };

export const ACOES_PONTO: ActionDef[] = [
  { type: "SAQUE",    label: "Saque",    emoji: "🏐" },
  { type: "ATAQUE",   label: "Ataque",   emoji: "⚡" },
  { type: "BLOQUEIO", label: "Bloqueio", emoji: "🛡️" },
];

export const ACOES_EXTRAS: ActionDef[] = [
  { type: "ERRO_ADVERSARIO",   label: "Erro Adv.",   emoji: "✕" },
  { type: "CARTAO_ADVERSARIO", label: "Cartão Adv.", emoji: "🟨" },
];

export function tipoEmoji(t: TipoPonto) {
  const m: Record<string, string> = {
    SAQUE: "🏐", ATAQUE: "⚡", BLOQUEIO: "🛡️",
    ERRO_ADVERSARIO: "❌", CARTAO_ADVERSARIO: "🟨",
  };
  return m[t] ?? "•";
}

export function tipoLabel(t: TipoPonto, err?: string) {
  if (t === "ERRO_ADVERSARIO") return TIPOS_ERRO.find(e=>e.tipoErro===err)?.label ?? (err ? err.replace(/_/g, " ") : "Erro Adv.");
  const m: Record<string, string> = {
    SAQUE: "Saque", ATAQUE: "Ataque", BLOQUEIO: "Bloqueio", CARTAO_ADVERSARIO: "Cartão",
  };
  return m[t] ?? t;
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export { verificarFimSet } from "../../../../../packages/domain"

export const ACOES_POSITIVAS: ActionDef[] = [
  { type: "SAQUE",    label: "Ace",      emoji: "🏐" },
  { type: "ATAQUE",   label: "Ataque",   emoji: "⚡" },
  { type: "BLOQUEIO", label: "Bloqueio", emoji: "🛡️" },
];

export const TIPOS_ERRO: { tipoErro: TipoErro; label: string }[] = [
  { tipoErro: "ERRO_SAQUE",    label: "Erro de saque" },
  { tipoErro: "ERRO_RECEPCAO", label: "Erro de recepção" },
  { tipoErro: "ERRO_DEFESA", label: "Erro de defesa" },
  { tipoErro: "INVASAO_CIMA", label: "Invasão por cima" },
  { tipoErro: "INVASAO_BAIXO", label: "Invasão por baixo" },
  { tipoErro: "ATAQUE_3M", label: "Invasão da linha dos 3 m" },
  { tipoErro: "ATAQUE_FORA", label: "Ataque para fora" },
  { tipoErro: "TOQUE_REDE",    label: "Toque na rede" },
  { tipoErro: "INVASAO",       label: "Invasão" },
  { tipoErro: "BOLA_FORA",     label: "Bola fora" },
  { tipoErro: "DOIS_TOQUES",   label: "Dois toques" },
  { tipoErro: "QUATRO_TOQUES", label: "Quatro toques" },
  { tipoErro: "CONDUCAO",      label: "Condução" },
  { tipoErro: "ERRO_ROTACAO",  label: "Erro de rotação" },
];

export function ladoOposto(l: LadoPonto): LadoPonto {
  return l === "CASA" ? "VISITANTE" : "CASA";
};

export interface ResultadoSet {
  casa: number;
  visitante: number;
}

export function calcularResultadosSets(
  totalSets: number,
  eventos: { indiceSet: number; anulado?: boolean; horario: string | null; placarCasa: number; placarVisitante: number }[],
): ResultadoSet[] {
  return Array.from({ length: totalSets }, (_, i) => {
    const evsDoSet = eventos.filter((e) => !e.anulado && e.indiceSet === i);
    if (evsDoSet.length === 0) return null;
    const ultimo = evsDoSet.reduce((acc, e) =>
      e.placarCasa + e.placarVisitante > acc.placarCasa + acc.placarVisitante ? e : acc
    );
    return { casa: ultimo.placarCasa, visitante: ultimo.placarVisitante };
  }).filter((r): r is ResultadoSet => r !== null);
}
