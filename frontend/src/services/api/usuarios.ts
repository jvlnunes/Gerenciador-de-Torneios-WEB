import { request } from "./cliente";
import type { RegrasTorneio } from "./interfaces";

type UltimasRegras = Omit<RegrasTorneio, "id" | "torneioId">;

export const usuariosApi = {
  buscarUltimasRegras: () => request<UltimasRegras | null>("/usuarios/me/ultimas-regras"),
  salvarUltimasRegras: (regras: UltimasRegras) =>
    request<{ salvo: boolean }>("/usuarios/me/ultimas-regras", {
      method: "PUT",
      body: JSON.stringify(regras),
    }),
};
