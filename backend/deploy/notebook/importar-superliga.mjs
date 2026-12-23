import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { inserirSuperliga } from './inserir-superliga.mjs';

// Execute na pasta /app da API do Compose interno, com o módulo de inserção ao lado.
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.host, 'postgres:5432');
assert.equal(url.username, 'volleyhub');
assert.equal(url.pathname, '/gerenciador_torneios');
assert(!url.search);
const carga = JSON.parse(gunzipSync(readFileSync(0)).toString('utf8'));
const db = new PrismaClient();
try {
  await db.$transaction(
    async (tx) => {
      const anterior = await tx.torneio.findFirst({
        where: {
          OR: [
            { id: carga.torneio.id },
            { fonte: carga.torneio.fonte },
            { nome: carga.torneio.nome },
          ],
        },
        select: { id: true },
      });
      assert(!anterior, 'O torneio já existe. Carga cancelada sem alterações.');
      await inserirSuperliga(tx, carga);
    },
    { timeout: 120000 },
  );
  console.log('Superliga importada', carga.torneio.id, carga.eventos.length);
} finally {
  await db.$disconnect();
}
