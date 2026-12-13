import { auth, request } from "./cliente";
import { authApi } from "./auth";
import { torneiosApi } from "./torneios";
import { timesApi } from "./times";
import { partidasApi } from "./partidas";
import { fasesTorneioApi } from "./fasesTorneio";

export interface Repo { torneios: typeof torneiosApi; times: typeof timesApi; partidas: typeof partidasApi; fases: typeof fasesTorneioApi }

export const api = {
    auth: { ...authApi, ...auth },
    torneios: torneiosApi,
    times: timesApi,
    partidas: partidasApi,
    fases: fasesTorneioApi,
    request
} satisfies Repo & { auth: typeof auth & typeof authApi; request: typeof request };

export * from "./interfaces";
export * from "./types";