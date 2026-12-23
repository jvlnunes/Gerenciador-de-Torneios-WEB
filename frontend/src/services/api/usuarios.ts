import { request } from "./cliente";
import type { AuthUser, RegrasTorneio } from "./interfaces";

type UltimasRegras = Omit<RegrasTorneio, "id" | "torneioId">;

export const usuariosApi = {
  atualizarPerfil: (dados: {
    nome?: string;
    email?: string | null;
    fotoUrl?: string | null;
    senhaAtual?: string;
    novaSenha?: string;
  }) => request<AuthUser>("/usuarios/me", {
    method: "PUT",
    body: JSON.stringify(dados),
  }),
  buscarUltimasRegras: () => request<UltimasRegras | null>("/usuarios/me/ultimas-regras"),
  salvarUltimasRegras: (regras: UltimasRegras) =>
    request<{ salvo: boolean }>("/usuarios/me/ultimas-regras", {
      method: "PUT",
      body: JSON.stringify(regras),
    }),
};
