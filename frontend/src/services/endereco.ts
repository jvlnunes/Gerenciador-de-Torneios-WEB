export function formatarEndereco(a: Record<string, string> = {}) {
  const rua = a.road || a.pedestrian || a.residential || a.footway || a.path || a.street
  if (!rua) return ""
  const bairro = a.suburb || a.neighbourhood || a.quarter
  const cidade = a.city || a.town || a.village || a.municipality
  const uf = a["ISO3166-2-lvl4"]?.replace(/^BR-/, "") || a.state
  return [rua, a.house_number, bairro, cidade, uf, a.postcode].filter(Boolean).join(", ")
}
