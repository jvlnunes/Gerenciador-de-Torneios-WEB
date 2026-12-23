import { montarTimes } from "../../../backend/src/fases-torneio/sorteio-racha";
import type {
  ConfiguracaoRacha,
  FaseTorneio,
  JogadorRacha,
  Partida,
} from "../services/api/interfaces";
import { POSICOES_RACHA } from "../services/api/types";
import type { Documento } from "./storage";

const uuid = () => crypto.randomUUID();
type Agendar = (casa: string, visitante: string) => Partida;
type Dados = Partial<ConfiguracaoRacha & JogadorRacha> & {
  jogadores?: JogadorRacha[];
  nomesTimes?: string[];
  timeVencedorId?: string;
  configurada?: boolean;
};

export function criarFaseRacha(torneioId: string): FaseTorneio {
  const id = uuid();
  return {
    id,
    torneioId,
    nome: "Racha",
    tipo: "RACHA",
    ordem: 1,
    configuracaoRacha: {
      id: uuid(),
      faseId: id,
      modoFormacaoTimes: "MANUAL",
      equilibrios: [],
      modoGeracaoPartidas: "MANUAL",
      jogadoresPorTime: 4,
      vitoriasSeguidasParaSair: 2,
    },
  };
}

function positivo(n: number) {
  if (!Number.isInteger(n) || n < 1) throw Error("Informe um número inteiro positivo.");
  return n;
}

function avancar(d: Documento, fase: FaseTorneio, vencedor: string, agendar: Agendar) {
  const estado = d.filaRacha;
  const atual = d.partidas.find((p) => p.id === estado?.partidaAtualId);
  if (!estado || !atual || ![atual.timeCasaId, atual.timeVisitanteId].includes(vencedor))
    throw Error("Vencedor inválido para a partida atual.");
  const fila = estado.timesAguardando;
  fila.push(vencedor === atual.timeCasaId ? atual.timeVisitanteId : atual.timeCasaId);
  let vitorias = vencedor === estado.timeDefensorId ? estado.vitoriasSeguidas + 1 : 1;
  let defensor = vencedor;
  if (vitorias >= fase.configuracaoRacha!.vitoriasSeguidasParaSair) {
    fila.push(vencedor);
    defensor = fila.shift()!;
    vitorias = 0;
  }
  const partida = agendar(defensor, fila.shift()!);
  Object.assign(estado, {
    timeDefensorId: defensor,
    vitoriasSeguidas: vitorias,
    partidaAtualId: partida.id,
  });
  return { fim: false, estado, partida };
}

export function finalizarRacha(d: Documento, fase: FaseTorneio, p: Partida, agendar: Agendar) {
  if (
    p.status !== "FINALIZADA" ||
    p.setsCasa === p.setsVisitante ||
    fase.configuracaoRacha?.modoGeracaoPartidas !== "AUTOMATICO"
  )
    return;
  avancar(d, fase, p.setsCasa > p.setsVisitante ? p.timeCasaId : p.timeVisitanteId, agendar);
}

export function operarRacha(
  d: Documento,
  fase: FaseTorneio,
  sub: string,
  chave: string | undefined,
  metodo: string,
  dados: Dados,
  agendar: Agendar,
) {
  const config = fase.configuracaoRacha;
  if (!config) throw Error("Racha sem configuração.");
  const faseId = fase.id;
  if (sub === "configuracao-racha") {
    if (metodo === "PUT") {
      const { configurada, ...campos } = dados;
      const nova = {
        ...config,
        ...campos,
        id: config.id,
        faseId,
        ...(configurada ? { configuradoEm: new Date().toISOString() } : {}),
      };
      positivo(nova.jogadoresPorTime);
      positivo(nova.vitoriasSeguidasParaSair);
      if ((nova.rotuloCategoria?.length ?? 0) > 40) throw Error("Nome da categoria muito longo.");
      fase.configuracaoRacha = nova;
      if (nova.modoGeracaoPartidas === "MANUAL") delete d.filaRacha;
      return nova;
    }
    return config;
  }
  // Um único elenco alimenta a aba Jogadores, os times e a escalação.
  const listar = () =>
    d.jogadores
      .map((j) => ({
        id: j.id,
        faseId,
        nome: j.nome,
        timeId: j.timeId ?? null,
        notaOfensiva: j.notaOfensiva ?? null,
        notaDefensiva: j.notaDefensiva ?? null,
        categoria: j.categoria ?? null,
        posicao: j.posicao ?? null,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  if (sub === "jogadores") {
    const preencher = (j: Documento["jogadores"][number], entrada: Partial<JogadorRacha>) => {
      const nome = (entrada.nome ?? j.nome).trim();
      if (nome.length < 2 || nome.length > 80) throw Error("Informe um nome de 2 a 80 caracteres.");
      if (
        entrada.notaOfensiva != null &&
        (!Number.isInteger(entrada.notaOfensiva) ||
          entrada.notaOfensiva < 0 ||
          entrada.notaOfensiva > 5)
      )
        throw Error("Informe uma nota ofensiva de 0 a 5.");
      if (
        entrada.notaDefensiva != null &&
        (!Number.isInteger(entrada.notaDefensiva) ||
          entrada.notaDefensiva < 0 ||
          entrada.notaDefensiva > 5)
      )
        throw Error("Informe uma nota defensiva de 0 a 5.");
      if (entrada.posicao != null && !POSICOES_RACHA.some((p) => p === entrada.posicao))
        throw Error("Posição inválida.");
      if ((entrada.categoria?.length ?? 0) > 40) throw Error("Categoria muito longa.");
      if (entrada.timeId != null && !d.times.some((t) => t.id === entrada.timeId))
        throw Error("Time inválido.");
      j.nome = nome;
      if ("notaOfensiva" in entrada) j.notaOfensiva = entrada.notaOfensiva;
      if ("notaDefensiva" in entrada) j.notaDefensiva = entrada.notaDefensiva;
      if ("categoria" in entrada) j.categoria = entrada.categoria?.trim() || null;
      if ("posicao" in entrada) j.posicao = entrada.posicao ?? undefined;
      if ("timeId" in entrada) j.timeId = entrada.timeId;
      return j;
    };
    if (metodo === "POST") {
      if (!dados.jogadores?.length) throw Error("Informe os jogadores.");
      d.jogadores.push(
        ...dados.jogadores.map((j) =>
          preencher({ id: uuid(), nome: "", criadoEm: new Date().toISOString() }, j),
        ),
      );
    } else if (metodo === "PUT" || metodo === "DELETE") {
      const j = d.jogadores.find((j) => j.id === chave);
      if (!j) throw Error("Jogador não encontrado.");
      if (metodo === "PUT") preencher(j, dados);
      else d.jogadores.splice(d.jogadores.indexOf(j), 1);
    }
    return listar();
  }
  if (sub === "sortear" && metodo === "POST") {
    if (config.modoFormacaoTimes !== "SORTEIO") throw Error("Selecione a formação por sorteio.");
    if (config.equilibrios.includes("CATEGORIA") && !config.rotuloCategoria?.trim())
      throw Error("Defina o nome da categoria antes de sortear.");
    if (d.times.length) throw Error("Remova os times existentes antes de sortear novamente.");
    const tamanho = positivo(dados.jogadoresPorTime ?? config.jogadoresPorTime);
    const quantidade = Math.floor(d.jogadores.length / tamanho);
    if (quantidade < 2) throw Error(`Cadastre pelo menos ${2 * tamanho} jogadores para sortear.`);
    const resultado = montarTimes(
      listar().map((jogador) => ({
        id: jogador.id,
        posicao: jogador.posicao ?? null,
        categoria: jogador.categoria ?? null,
        forca:
          (jogador.notaOfensiva ?? 0) +
          (jogador.notaDefensiva ?? 0),
      })),
      quantidade,
      tamanho,
      config.equilibrios,
    );
    const porId = new Map(d.jogadores.map((j) => [j.id, j]));
    resultado.times.forEach((ids, i) => {
      const id = uuid();
      d.times.push({
        id,
        torneioId: fase.torneioId,
        faseId,
        nome: dados.nomesTimes?.[i]?.trim() || `Time ${i + 1}`,
      });
      for (const jogador of ids) porId.get(jogador)!.timeId = id;
    });
    return { times: d.times, banco: listar().filter((j) => !j.timeId) };
  }
  if (sub === "fila-racha") {
    if (metodo === "GET") return d.filaRacha ?? null;
    if (metodo === "POST" && chave === "iniciar") {
      if (d.filaRacha) throw Error("Fila já iniciada.");
      if (d.times.length < 2) throw Error("Crie pelo menos dois times.");
      const ordem = d.times.map((t) => t.id);
      for (let i = ordem.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
      }
      const [casa, visitante, ...timesAguardando] = ordem;
      const partida = agendar(casa, visitante);
      d.filaRacha = {
        id: uuid(),
        faseId,
        timeDefensorId: casa,
        vitoriasSeguidas: 0,
        timesAguardando,
        partidaAtualId: partida.id,
      };
      return { estado: d.filaRacha, partida };
    }
    if (metodo === "POST" && chave === "avancar" && dados.timeVencedorId)
      return avancar(d, fase, dados.timeVencedorId, agendar);
  }
  throw Error("Operação de racha indisponível.");
}
