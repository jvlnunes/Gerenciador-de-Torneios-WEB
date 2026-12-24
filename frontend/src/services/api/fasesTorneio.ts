import type { PlanoSorteio } from "../../../../backend/src/fases-torneio/plano-racha";
import { request } from "./cliente";
import { FaseTorneio, FilaRachaEstado, Time, ConfiguracaoRacha, JogadorRacha } from "./interfaces";
import { FormatoFase } from "./types";

export interface EstadoRacha {
    configuracao: ConfiguracaoRacha;
    jogadores: JogadorRacha[];
    organizador: boolean;
}

export const fasesTorneioApi = {
    buscarEstadoRacha: (faseId: string) =>
        request<EstadoRacha>(`/fases/${faseId}/racha`),

    /**
     * Cria uma nova fase (Racha, Mata-Mata ou Pontos Corridos) para um torneio.
     */
    criarFase: async (
        torneioId: string,
        data: { tipo: FormatoFase; nome?: string; ordem?: number }
    ): Promise<FaseTorneio> => {
        return request<FaseTorneio>(`/torneios/${torneioId}/fases`, {
            method: "POST",
            body: JSON.stringify(data),
        });
    },

    /**
     * Busca os dados completos de uma fase.
     */
    buscar: async (faseId: string): Promise<FaseTorneio> => {
        return request<FaseTorneio>(`/fases/${faseId}`);
    },

    /**
     * Atualiza as configurações de uma fase de racha.
     */
    atualizarConfiguracaoRacha: async (
        faseId: string,
        data: Partial<ConfiguracaoRacha> & { configurada?: boolean },
    ): Promise<ConfiguracaoRacha> => {
        return request<ConfiguracaoRacha>(`/fases/${faseId}/configuracao-racha`, {
            method: "PUT",
            body: JSON.stringify(data),
        });
    },

    listarJogadoresRacha: async (faseId: string): Promise<JogadorRacha[]> =>
        request<JogadorRacha[]>(`/fases/${faseId}/jogadores`),

    adicionarJogadoresRacha: async (
        faseId: string,
        jogadores: { nome: string; notaOfensiva?: number | null; notaDefensiva?: number | null; posicao?: string | null; categoria?: string | null }[],
    ): Promise<JogadorRacha[]> =>
        request<JogadorRacha[]>(`/fases/${faseId}/jogadores`, {
            method: "POST",
            body: JSON.stringify({ jogadores }),
        }),

    atualizarJogadorRacha: async (
        faseId: string,
        jogadorId: string,
        data: { nome?: string; notaOfensiva?: number | null; notaDefensiva?: number | null; posicao?: string | null; categoria?: string | null; timeId?: string | null },
    ): Promise<JogadorRacha[]> =>
        request<JogadorRacha[]>(`/fases/${faseId}/jogadores/${jogadorId}`, {
            method: "PUT",
            body: JSON.stringify(data),
        }),

    removerJogadorRacha: async (faseId: string, jogadorId: string): Promise<JogadorRacha[]> =>
        request<JogadorRacha[]>(`/fases/${faseId}/jogadores/${jogadorId}`, {
            method: "DELETE",
        }),

    /**
     * Executa o algoritmo de sorteio equilibrado para gerar as equipas (times) automaticamente.
     */
    previaSorteio: (faseId:string,quantidadeTimes:number) =>
        request<PlanoSorteio & {times:Array<{nome:string;media:number|null}>}>(`/fases/${faseId}/sorteio/previa`,{method:"POST",body:JSON.stringify({quantidadeTimes})}),
    confirmarSorteio: (faseId:string,plano:PlanoSorteio) =>
        request<{times:Time[];banco:string[];coringas:number}>(`/fases/${faseId}/sorteio/confirmar`,{method:"POST",body:JSON.stringify({plano})}),
    desfazerSorteio: (faseId:string) =>
        request<{count:number}>(`/fases/${faseId}/sorteio`,{method:"DELETE"}),

    /**
     * Procura o estado em tempo real da fila de racha (quem está a defender, quem está em jogo e na fila).
     */
    buscarFilaRacha: async (faseId: string): Promise<FilaRachaEstado | null> => {
        return request<FilaRachaEstado | null>(`/fases/${faseId}/fila-racha`);
    },

    /**
     * Inicializa a fila de espera do racha para dar início aos jogos.
     */
    iniciarFilaRacha: async (faseId: string): Promise<{ estado: FilaRachaEstado }> => {
        return request<{ estado: FilaRachaEstado }>(`/fases/${faseId}/fila-racha/iniciar`, {
            method: "POST",
        });
    },

    avancarFilaRacha: async (faseId: string, timeVencedorId: string) => {
        return request(`/fases/${faseId}/fila-racha/avancar`, {
            method: "POST",
            body: JSON.stringify({ timeVencedorId }),
        });
    },
};
