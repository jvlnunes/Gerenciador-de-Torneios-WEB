import {
    PerfilUsuario,
    StatusTorneio,
    StatusPartida,
    VisibilidadeTorneio,
    LadoPonto,
    TipoPonto,
    TipoCartao,
    TipoErro,
    FormatoTorneio,
    FormatoFase,
    ModoFormacaoTimes,
    CriterioEquilibrio,
    ModoGeracaoPartidas
} from './types';

export interface AuthUser {
    id: string;
    nome: string;
    email: string | null;
    username?: string | null;
    perfil: PerfilUsuario;
    fotoUrl?: string | null;
}

export interface Torneio {
    aoVivo?: {
        id: string;
        timeCasa: { nome: string };
        timeVisitante: { nome: string };
        setAtualCasa: number;
        setAtualVisitante: number;
        setsCasa: number;
        setsVisitante: number;
    }[];
    fonte?: string;
    id: string;
    nome: string;
    descricao?: string;
    local?: string;
    dataInicio?: string;
    dataFim?: string;
    status?: StatusTorneio;
    visibilidade?: VisibilidadeTorneio;
    bannerUrl?: string | null;
    logoUrl?: string | null;
    tokenConvite?: string;
    organizadores?: { usuarioId: string }[];
    podeGerenciar?: boolean;
    tipo?: "NORMAL" | "RACHA";
}

export interface Time {
    id: string;
    torneioId: string;
    faseId?: string | null;
    nome: string;
    logoUrl?: string | null;
    bannerUrl?: string | null;
    tokenConvite?: string;
    quantidadeJogadores?: number;
    corPrimaria?: string;
    corSecundaria?: string;
    email?: string;
    telefone?: string;
    instagram?: string;
    whatsapp?: string;
    facebook?: string;
    site?: string;
}

export interface Jogador {
    id: string;
    timeId?: string | null;
    usuarioId?: string;
    nome: string;
    numeroCamisa?: number;
    posicao?: string;
    fotoUrl?: string;
    entrouPorLink?: boolean;
    titular?: boolean;
    coringa?: boolean;
    indicePosicao?: number | null;
    notaHabilidade?: number | null;
    criadoEm?: string;
}

export interface JogadorPartida {
    id: string;
    partidaId: string;
    jogadorId: string;
    timeId: string;
    nomeJogador: string;
    numeroCamisa?: number;
    posicao?: string;
    titular: boolean;
    indicePosicao?: number | null;
    coringa?: boolean;
}

export interface EventoPartida {
    id: string;
    partidaId: string;
    indiceSet: number;
    lado: LadoPonto;
    tipo: TipoPonto;
    tipoErro?: TipoErro;
    tipoCartao?: TipoCartao;
    jogadorId?: string;
    jogadorNome?: string;
    placarCasa: number;
    placarVisitante: number;
    horario: string | null;
    ordem?: number;
    inicioRally?: string | null;
    codigoScout?: string;
    validacao?: string;
    acoes?: {team: "home" | "away"; player: number; skill: string; effect: string}[];
    anulado?: boolean;
    quadraCasaAntes?: string[];
    quadraVisitanteAntes?: string[];
    quadraCasaDepois?: string[];
    quadraVisitanteDepois?: string[];
    sacadorAntes?: LadoPonto;
    sacadorDepois?: LadoPonto;
}

export interface EscalacaoTimeApi {
    id: string;
    partidaId: string;
    indiceSet: number;
    timeId: string;
    titulares: { jogadorId: string; indicePosicao: number }[];
    banco: string[];
    indicePosicaoSaque: number;
    sacaPrimeiro: boolean;
}

export interface SubstituicaoApi {
    id: string;
    partidaId: string;
    indiceSet: number;
    timeId: string;
    idJogadorSaindo: string;
    nomeJogadorSaindo: string;
    numeroJogadorSaindo?: number;
    idJogadorEntrando: string;
    nomeJogadorEntrando: string;
    numeroJogadorEntrando?: number;
    indicePosicao: number;
    placarCasa: number;
    placarVisitante: number;
    criadoEm: string;
}

export interface Partida {
    faseId?: string | null;
    rodada?: number;
    turno?: string;
    partidaCbvId?: number;
    substituicoesPorSet?: number;
    vantagemDoisPontos?: boolean;
    id: string;
    torneioId: string;
    timeCasaId: string;
    timeVisitanteId: string;
    nomeTimeCasa: string;
    nomeTimeVisitante: string;
    logoTimeCasa?: string | null;
    logoTimeVisitante?: string | null;
    status: StatusPartida;
    agendadoPara?: string;
    local?: string;
    setsCasa: number;
    setsVisitante: number;
    setAtualCasa: number;
    setAtualVisitante: number;
    sets: { casa: number; visitante: number }[];
    pontosParaVencerSet: number;
    pontosParaVencerUltimoSet: number;
    setsParaVencerPartida: number;
    titularesPorTime: number;
    criadoEm?: string; 
    atualizadoEm?: string;
}

export interface RegrasTorneio {
    perfil?: string;
    titularesEmQuadra?: number;
    substituicoesPorSet?: number;
    temposPorSet?: number;
    segundosPorTempo?: number;
    intervaloSegundos?: number;
    desafiosPorSet?: number;
    liberoPodeSacar?: boolean;
    id?: string | null;
    torneioId: string;
    setsParaVencer: number;
    pontosPorSet: number;
    pontosTieBreak: number;
    vantagemDoisPontos: boolean;
    limiteJogadoresPorTime: number;
}

export interface OrganizadorTorneio {
    id: string;
    usuarioId: string;
    nome: string;
    email: string | null;
    username?: string | null;
}

export interface ConfiguracaoRacha {
    mostrarNotas: boolean;
    id: string;
    faseId: string;
    modoFormacaoTimes: ModoFormacaoTimes;
    equilibrios: CriterioEquilibrio[];
    rotuloCategoria?: string | null;
    modoGeracaoPartidas: ModoGeracaoPartidas;
    jogadoresPorTime: number;
    vitoriasSeguidasParaSair: number;
    configuradoEm?: string | null;
}

export interface JogadorRacha {
    jogadorId: string;
    coringa: boolean;
    id: string;
    faseId: string;
    nome: string;
    notaOfensiva?: number | null;
    notaDefensiva?: number | null;
    posicao?: string | null;
    categoria?: string | null;
    timeId?: string | null;
}

export interface FaseTorneio {
    rodadasSuicas?: {folgas:string[]}[];
    id: string;
    torneioId: string;
    tipo: FormatoTorneio | FormatoFase;
    ordem: number;
    nome?: string | null;
    configuracaoRacha?: ConfiguracaoRacha | null;
}


export interface FilaRachaEstado {
    id: string;
    faseId: string;
    timeDefensorId?: string | null;
    vitoriasSeguidas: number;
    timesAguardando: string[];
    partidaAtualId?: string | null;
}

export interface TorneioCtx {
    torneio: Torneio;
    setTorneio: (t: Torneio) => void;
    torneioId: string;
    liveCount: number;
    canManage: boolean;
    faseRacha?: FaseTorneio | null;
}
