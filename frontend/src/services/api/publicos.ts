import type { Torneio } from "./interfaces";

// No dispositivo, referências do servidor não podem cair no repositório pessoal.
const remoto = /([/=])web-([\da-f-]{36})(?=[/?&]|$)/g;
export function caminhoPublico(path: string) {
  return path.replace(remoto, "$1$2");
}

export function marcarRemotos<T>(dados: T): T {
  if(Array.isArray(dados)) return dados.map(d => d?.id?.startsWith?.("pub-") ? d : marcarRemotos(d)) as T
  return JSON.parse(JSON.stringify(dados), (campo, valor) =>
    (campo === "id" || campo.endsWith("Id") || /^\d+$/.test(campo)) &&
    typeof valor === "string" &&
    /^[\da-f-]{36}$/.test(valor)
      ? "web-" + valor
      : valor,
  );
}

export function ordenarPublicos(lista: Torneio[]) {
  return lista
    .filter((t) => t.visibilidade === "PUBLICO")
    .sort((a, b) => (b.aoVivo?.length ?? 0) - (a.aoVivo?.length ?? 0));
}

export function separarMeus(
  lista: Torneio[],
  usuario: string,
  dispositivo: boolean,
  admin: boolean,
) {
  const meus: Torneio[] = [];
  const outros: Torneio[] = [];
  for (const t of lista) {
    if (t.fonte === "superliga-masculina-2026-27") continue;
    if (dispositivo || t.organizadores?.some((o) => o.usuarioId === usuario)) meus.push(t);
    else if (admin) outros.push(t);
  }
  return { meus, outros };
}
