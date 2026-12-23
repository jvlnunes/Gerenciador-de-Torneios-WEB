import assert from 'node:assert/strict';

// Apenas inserções. As chaves únicas impedem uma segunda carga da mesma temporada.
export async function inserirSuperliga(
  tx,
  {
    torneio,
    regras,
    fases,
    times,
    jogadores,
    partidas,
    relacionados,
    escalacoes,
    parciais,
    eventos,
  },
) {
  assert.equal(torneio.fonte, 'superliga-masculina-2026-27');
  assert.equal(torneio.id, 'cb260027-22d4-49da-ae63-bcd547c9eaab');
  assert.deepEqual(
    [
      times,
      jogadores,
      partidas,
      relacionados,
      escalacoes,
      parciais,
      eventos,
    ].map((a) => a.length),
    [12, 197, 131, 1674, 470, 235, 10651],
  );
  await tx.torneio.create({ data: torneio });
  await tx.regrasTorneio.create({ data: regras });
  await tx.faseTorneio.createMany({ data: fases });
  await tx.time.createMany({ data: times });
  await tx.jogador.createMany({ data: jogadores });
  await tx.partida.createMany({ data: partidas });
  await tx.jogadorPartida.createMany({
    data: relacionados.map(({ nomeJogador, ...a }) => a),
  });
  await tx.escalacaoSet.createMany({
    data: escalacoes,
  });
  await tx.setPartida.createMany({ data: parciais });
  for (let i = 0; i < eventos.length; i += 500)
    await tx.eventoPartida.createMany({
      data: eventos.slice(i, i + 500),
    });
  assert.equal(
    await tx.eventoPartida.count({
      where: { partida: { torneioId: torneio.id } },
    }),
    eventos.length,
  );
}
