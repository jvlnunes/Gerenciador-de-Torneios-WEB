import { inserirSuperliga } from './inserir-superliga.mjs';
import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  unlinkSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { PrismaClient } from '@prisma/client';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const origem = raiz + 'Import Dados campeonatos/out/';
const destino = raiz + 'frontend/public/superliga/';
const ler = (nome) => JSON.parse(readFileSync(origem + nome + '.json', 'utf8'));
const fonte = 'superliga-masculina-2026-27';
function id(chave) {
  const h = createHash('sha256')
    .update(fonte + '/' + chave)
    .digest('hex');
  return (
    'cb260027-' +
    h.slice(0, 4) +
    '-4' +
    h.slice(4, 7) +
    '-a' +
    h.slice(7, 10) +
    '-' +
    h.slice(10, 22)
  );
}
const torneioId = id('torneio'),
  faseId = id('fase');
const t = ler('torneio');
const torneio = {
  id: torneioId,
  fonte,
  nome: t.nome,
  descricao:
    'Superliga Masculina A · Histórico CBV de 61 partidas e 235 sets. Calendário parcial.',
  local: t.local,
  dataInicio: t.dataInicio,
  dataFim: t.dataFim,
  status: t.status,
  visibilidade: 'PUBLICO',
  formato: t.formato,
  tipo: 'NORMAL',
};
const regras = {
  id: id('regras'),
  torneioId,
  ...t.regras,
  perfil: fonte,
  titularesEmQuadra: 6,
  substituicoesPorSet: 8,
  temposPorSet: 2,
  segundosPorTempo: 30,
  intervaloSegundos: 180,
  desafiosPorSet: 2,
  liberoPodeSacar: false,
};
const fases = [
  {
    id: faseId,
    torneioId,
    tipo: t.formato,
    ordem: 1,
    nome: 'Fase classificatória',
  },
];
const time = (slug) => id('equipe/' + slug);
// Função no elenco da temporada, por clube e registro, independente do rodízio.
const funcoes = new Map();
for (const [slug, clube] of Object.entries(ler('posicoes_cbv'))) {
  for (const [posicao, codigos] of Object.entries(clube.posicoes)) {
    for (const codigo of codigos) {
      const chave = slug + '/' + codigo;
      assert(!funcoes.has(chave), chave);
      funcoes.set(chave, posicao);
    }
  }
}
const jogadores = ler('jogadores_cbv').map((j) => ({
  id: id(j.timeSlug + '/' + j.codigoCbv),
  timeId: time(j.timeSlug),
  nome: j.nome,
  posicao: funcoes.get(j.timeSlug + '/' + j.codigoCbv),
  codigoCbv: j.codigoCbv,
  numeroCamisa: j.numeroCamisa,
}));
assert(jogadores.every((j) => j.posicao) && jogadores.length === funcoes.size);
const equipes = ler('times');
// Nomes dos scouts da CBV. Os slugs permanecem estáveis para os vínculos e escudos.
const nomesCbv = {
  'vedacit-volei-guarulhos': 'SIL Vôlei Guarulhos',
  'goias-ec': 'Saneago Goiás Vôlei',
  'itambe-minas-tenis-clube': 'Itambé Minas',
  'praia-clube': 'Praia Clube Uberlândia Vôlei',
};
const times = equipes.map(({ slug, nome, corPrimaria, corSecundaria }) => ({
  id: time(slug),
  torneioId,
  faseId,
  nome: nomesCbv[slug] ?? nome,
  corPrimaria,
  corSecundaria,
  logoUrl: '/superliga/' + slug + '.png',
  quantidadeJogadores: jogadores.filter((j) => j.timeId === time(slug)).length,
}));
const equipesIds = new Set(times.map((t) => t.id));
const pts = Object.groupBy(
  ler('eventos_auditados_cbv'),
  (p) => p.partidaExternalId,
);
const sts = Object.groupBy(ler('sets_cbv'), (p) => p.partidaExternalId);
const elenco = Object.groupBy(ler('elencos_cbv'), (p) => p.partidaExternalId);
const desafios = Object.groupBy(
  ler('desafios_cbv'),
  (p) => p.partidaExternalId,
);
const disciplina = Object.groupBy(
  ler('disciplina_cbv'),
  (p) => p.partidaExternalId,
);
const tempos = ler('auditoria_tempos_cbv').duracoes;
const partidas = [],
  detalhes = [];
for (const jogo of ler('partidas')) {
  const { externalId, rodada, turno, local, setsCasa, setsVisitante, status } =
    jogo;
  const partidaId = id('partida/' + externalId),
    timeCasaId = time(jogo.timeCasaSlug),
    timeVisitanteId = time(jogo.timeVisitanteSlug);
  assert(
    equipesIds.has(timeCasaId) &&
      equipesIds.has(timeVisitanteId) &&
      timeCasaId !== timeVisitanteId,
  );
  const sets = sts[externalId] ?? [],
    pontos = pts[externalId] ?? [];
  const partidaCbvId = sets[0]?.partidaCbvId ?? null;
  assert.equal(status === 'FINALIZADA', !!partidaCbvId);
  assert.equal(sets.length, setsCasa + setsVisitante);
  const partida = {
    id: partidaId,
    torneioId,
    faseId,
    externalId,
    partidaCbvId,
    rodada,
    turno,
    local,
    status,
    setsCasa,
    setsVisitante,
    timeCasaId,
    timeVisitanteId,
    agendadoPara: jogo.dataHora,
    setAtualCasa: 0,
    setAtualVisitante: 0,
  };
  partidas.push(partida);
  if (!sets.length) continue;
  const duracao = tempos.find((x) => x.id === partidaCbvId);
  const ficha = JSON.parse(
    readFileSync(
      raiz +
        'Import Dados campeonatos/raw/cbv_oficial/' +
        partidaCbvId +
        '.json',
      'utf8',
    ),
  );
  const atletas = (elenco[externalId] ?? []).map((a) => {
    const j = jogadores.find(
      (j) => j.timeId === time(a.timeSlug) && j.codigoCbv === a.codigoCbv,
    );
    assert(j);
    const lado = j.timeId === timeCasaId ? 'home' : 'away';
    const equipe = ficha.teams[lado];
    assert(
      equipe.players.some(
        (p) => p.code === a.codigoCbv && p.shirtNumber === a.numeroCamisa,
      ),
    );
    assert(j.timeId === timeCasaId || j.timeId === timeVisitanteId);
    return {
      id: id(partidaId + '/' + j.id),
      partidaId,
      jogadorId: j.id,
      timeId: j.timeId,
      numeroCamisa: a.numeroCamisa,
      posicao: equipe.libero.includes(a.numeroCamisa) ? 'Líbero' : j.posicao,
      titular: sets[0].formacaoInicial[lado].includes(a.numeroCamisa),
      nomeJogador: j.nome,
    };
  });
  const eventos = pontos.map((p, i) => {
    assert.equal(p.ordem, i + 1);
    assert.equal(p.partidaCbvId, partidaCbvId);
    const responsavel = p.jogadorCodigoCbv ?? p.responsavelErroCodigoCbv;
    const slug =
      p.acaoDecisiva.team === 'home'
        ? jogo.timeCasaSlug
        : jogo.timeVisitanteSlug;
    const atleta = responsavel
      ? atletas.find((a) => a.jogadorId === id(slug + '/' + responsavel))
      : null;
    assert(atleta || p.tipo === 'CARTAO_ADVERSARIO');
    const {
      ordem,
      indiceSet,
      lado,
      tipo,
      tipoErro,
      tipoCartao,
      placarCasa,
      placarVisitante,
      horario,
      inicioRally,
      codigoScout,
      validacao,
      acoes,
    } = p;
    return {
      id: id(partidaId + '/p/' + ordem),
      partidaId,
      ordem,
      indiceSet,
      lado,
      tipo,
      tipoErro,
      tipoCartao,
      placarCasa,
      placarVisitante,
      horario,
      inicioRally,
      codigoScout,
      validacao,
      acoes,
      jogadorId: atleta?.jogadorId ?? null,
      jogadorNome: atleta?.nomeJogador ?? null,
      anulado: false,
    };
  });
  const parciais = sets.map((s, indiceSet) => {
    assert.equal(indiceSet, s.indiceSet);
    let casa = 0,
      visitante = 0;
    const alvo = indiceSet === 4 ? 15 : 25;
    for (const p of eventos.filter((e) => e.indiceSet === indiceSet)) {
      assert(
        Math.max(casa, visitante) < alvo || Math.abs(casa - visitante) < 2,
      );
      if (p.lado === 'CASA') casa++;
      else visitante++;
      assert.deepEqual([casa, visitante], [p.placarCasa, p.placarVisitante]);
    }
    assert.equal(casa + '-' + visitante, jogo.parciais[indiceSet]);
    assert(
      Math.max(casa, visitante) >= alvo && Math.abs(casa - visitante) >= 2,
    );
    const doSet = (x) => x.indiceSet === indiceSet;
    return {
      partidaId,
      indiceSet,
      casa,
      visitante,
      inicio: s.inicio,
      fim: s.fim,
      duracaoMin: duracao.scoutMin[indiceSet],
      relogioConfere: s.relogioConfere,
      formacaoInicial: s.formacaoInicial,
      ocorrencias: s.eventosOriginais,
      desafios: (desafios[externalId] ?? []).filter(doSet),
      disciplina: (disciplina[externalId] ?? []).filter(doSet),
    };
  });
  assert.equal(parciais.filter((s) => s.casa > s.visitante).length, setsCasa);
  assert.equal(Math.max(setsCasa, setsVisitante), 3);
  const escalacao = parciais.flatMap(({ indiceSet, formacaoInicial }) => {
    const sorteio = ficha.scout.coinToss;
    const primeiro =
      indiceSet === 4 ? sorteio.deciding.serve : sorteio.start.serve;
    const saque =
      indiceSet % 2 === 0 ? primeiro : primeiro === 'home' ? 'away' : 'home';
    assert(['home', 'away'].includes(saque));
    const acao = ficha.scoutData[indiceSet][0].plays[0];
    if (acao.skill === 'S') {
      assert.equal(acao.team, saque);
      assert.equal(formacaoInicial[saque][0], acao.player);
    }
    return ['home', 'away'].map((lado) => {
      const timeId = lado === 'home' ? timeCasaId : timeVisitanteId;
      const lista = atletas.filter((a) => a.timeId === timeId);
      const camisas = formacaoInicial[lado];
      assert.equal(new Set(camisas).size, 6);
      const titulares = camisas.map((numero, i) => {
        const atleta = lista.find((a) => a.numeroCamisa === numero);
        assert(atleta);
        return { jogadorId: atleta.jogadorId, indicePosicao: [1, 5, 4, 3, 0, 2][i] };
      });
      const banco = lista
        .filter((a) => !camisas.includes(a.numeroCamisa))
        .map((a) => a.jogadorId);
      return {
        id: id(partidaId + '/formacao/' + indiceSet + '/' + lado),
        partidaId,
        indiceSet,
        timeId,
        titulares,
        banco,
        indicePosicaoSaque: 1,
        sacaPrimeiro: lado === saque,
      };
    });
  });
  detalhes.push({ partidaId, eventos, parciais, atletas, escalacao });
}
const parciais = detalhes.flatMap((x) => x.parciais);
const eventos = detalhes.flatMap((x) => x.eventos);
const relacionados = detalhes.flatMap((x) => x.atletas);
const totais = [
  times.length,
  jogadores.length,
  partidas.length,
  detalhes.length,
  parciais.length,
  eventos.length,
  relacionados.length,
];
assert.deepEqual(totais, [12, 197, 131, 61, 235, 10651, 1674]);

function offline() {
  mkdirSync(destino, { recursive: true });
  for (const e of equipes)
    copyFileSync(origem + e.logoArquivoLocal, destino + e.slug + '.png');
  const tmp = destino + 'superliga.tmp';
  const db = new DatabaseSync(tmp);
  try {
    db.exec(
      'BEGIN; DROP TABLE IF EXISTS dados; CREATE TABLE dados (chave TEXT PRIMARY KEY, conteudo TEXT NOT NULL)',
    );
    const salvar = db.prepare('INSERT INTO dados VALUES (?,?)');
    salvar.run(
      'resumo',
      JSON.stringify({
        torneio,
        regras,
        fases,
        times,
        jogadores,
        partidas: partidas.map((p) => ({
          ...p,
          sets: parciais
            .filter((s) => s.partidaId === p.id)
            .map(({ casa, visitante }) => ({ casa, visitante })),
        })),
        relacionados: [],
        eventos: [],
        escalacao: [],
        substituicoes: [],
      }),
    );
    for (const d of detalhes) {
      salvar.run(
        d.partidaId,
        JSON.stringify({
          eventos: d.eventos,
          relacionados: d.atletas,
          escalacao: d.escalacao,
        }),
      );
      salvar.run('sets/' + d.partidaId, JSON.stringify(d.parciais));
    }
    db.exec('COMMIT');
  } finally {
    db.close();
  }
  writeFileSync(destino + 'card.json', JSON.stringify({ ...torneio, quantidadeTimes: times.length }, null, 2) + '\n');
  writeFileSync(destino + 'temporada.bin', gzipSync(readFileSync(tmp)));
  unlinkSync(tmp);
}

const carga = {
  torneio,
  regras,
  fases,
  times,
  jogadores,
  partidas,
  relacionados,
  escalacoes: detalhes.flatMap((d) => d.escalacao),
  parciais,
  eventos,
};
async function postgres() {
  const url = new URL(process.env.DATABASE_URL);
  assert(
    ['127.0.0.1', 'localhost'].includes(url.hostname) &&
      url.port === '5433' &&
      url.pathname === '/gerenciador_torneios' &&
      !url.search,
    'Use somente o banco local de desenvolvimento',
  );
  const db = new PrismaClient();
  try {
    await db.$transaction(
      async (tx) => {
        const existente = await tx.torneio.findUnique({
          where: { id: torneioId },
        });
        if (existente) {
          assert.equal(existente.fonte, fonte);
          await tx.partida.deleteMany({ where: { torneioId } });
          await tx.jogador.deleteMany({ where: { time: { torneioId } } });
          await tx.torneio.delete({ where: { id: torneioId } });
        }
        await inserirSuperliga(tx, carga);
      },
      { timeout: 120000 },
    );
  } finally {
    await db.$disconnect();
  }
}
if (process.argv[2] === '--exportar') {
  assert(process.argv[3], 'Indique o arquivo .json.gz de destino');
  writeFileSync(process.argv[3], gzipSync(JSON.stringify(carga)), {
    flag: 'wx',
  });
} else if (process.argv.includes('--postgres')) await postgres();
else offline();
console.log('Superliga', torneioId, totais);
