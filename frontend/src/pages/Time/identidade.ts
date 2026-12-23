import type { Time } from "@/services/api/interfaces"

type Campo = "nome" | "logoUrl" | "bannerUrl" | "corPrimaria" | "corSecundaria" |
  "email" | "telefone" | "instagram" | "whatsapp" | "facebook" | "site"

// O PUT é parcial. Escudos importados usam caminhos locais que não são URLs de upload.
export function alteracoesIdentidade(time: Time, campos: Partial<Record<Campo, string>>): Partial<Time> {
  const iniciais = {
    ...time,
    corPrimaria: time.corPrimaria ?? "#00843D",
    corSecundaria: time.corSecundaria ?? "#ffffff",
  }
  return Object.fromEntries(
    Object.entries(campos)
      .filter(([campo, valor]) => valor !== (iniciais[campo as Campo] ?? ""))
      .map(([campo, valor]) => [campo, valor.trim() || null]),
  )
}
