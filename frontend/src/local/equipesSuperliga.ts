import { get, set } from "idb-keyval"
import type { Time } from "../services/api/interfaces"

const torneioId = "cb260027-22d4-49da-ae63-bcd547c9eaab"
const chave = (id:string) => "volleyhub.superliga.equipe."+id

// Apenas a identidade visual pública complementa a cópia embutida.
export async function guardarEquipes(dados: unknown) {
  const times = (Array.isArray(dados) ? dados : [dados]) as Time[]
  await Promise.all(times.filter(t=>t?.torneioId===torneioId && t.id).map(t=>{
    const {nome,corPrimaria,corSecundaria,logoUrl,bannerUrl}=t
    return set(chave(t.id),{nome,corPrimaria,corSecundaria,logoUrl,bannerUrl})
  }))
}

export async function atualizarEquipes(times:Time[]) {
  await Promise.all(times.map(async t => Object.assign(t,await get(chave(t.id)))))
}
