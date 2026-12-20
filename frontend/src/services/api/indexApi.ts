import { auth, request } from "./cliente";
import { authApi } from "./auth";
import { torneiosApi } from "./torneios";
import { timesApi } from "./times";
import { partidasApi } from "./partidas";
import { fasesTorneioApi } from "./fasesTorneio";
import { usuariosApi } from "./usuarios";
import { imagensApi } from "./imagens";

export interface Repo {
  torneios: typeof torneiosApi;
  times: typeof timesApi;
  partidas: typeof partidasApi;
  fases: typeof fasesTorneioApi;
  usuarios: typeof usuariosApi;
  imagens: typeof imagensApi;
}

export const api = {
  auth: { ...authApi, ...auth },
  torneios: torneiosApi,
  times: timesApi,
  partidas: partidasApi,
  fases: fasesTorneioApi,
  usuarios: usuariosApi,
  imagens: imagensApi,
  request,
} satisfies Repo & { auth: typeof auth & typeof authApi; request: typeof request };

export * from "./interfaces";
export * from "./types";
