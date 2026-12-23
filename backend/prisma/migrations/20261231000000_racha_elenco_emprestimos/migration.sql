BEGIN;
-- 1. Cada jogador do racha passa a ter um registro em "Jogador" (fonte única de nome, posição e time)
ALTER TABLE "JogadorRacha" ADD COLUMN "jogadorId" TEXT;
ALTER TABLE "JogadorRacha" ADD COLUMN "coringa" BOOLEAN NOT NULL DEFAULT false;

UPDATE "JogadorRacha" SET "jogadorId" = gen_random_uuid()::text;

INSERT INTO "Jogador" ("id", "nome", "posicao", "timeId", "criadoEm", "entrouPorLink", "titular")
SELECT "jogadorId", "nome", "posicao", "timeId", "criadoEm", false, false FROM "JogadorRacha";

-- 3. Remove as colunas que agora vivem em "Jogador"
ALTER TABLE "JogadorRacha" ALTER COLUMN "jogadorId" SET NOT NULL;
CREATE UNIQUE INDEX "JogadorRacha_jogadorId_key" ON "JogadorRacha"("jogadorId");
ALTER TABLE "JogadorRacha" ADD CONSTRAINT "JogadorRacha_jogadorId_fkey"
  FOREIGN KEY ("jogadorId") REFERENCES "Jogador"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JogadorRacha" DROP COLUMN "nome", DROP COLUMN "posicao", DROP COLUMN "timeId";

CREATE TABLE "EmprestimoSet" (
  "id" TEXT PRIMARY KEY,
  "partidaId" TEXT NOT NULL REFERENCES "Partida"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "indiceSet" INTEGER NOT NULL CHECK ("indiceSet" >= 0),
  "jogadorId" TEXT NOT NULL REFERENCES "Jogador"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "timeId" TEXT NOT NULL REFERENCES "Time"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "EmprestimoSet_partidaId_indiceSet_jogadorId_key" ON "EmprestimoSet"("partidaId","indiceSet","jogadorId");
INSERT INTO "RegrasTorneio" ("id","torneioId","setsParaVencer","pontosPorSet","pontosTieBreak","limiteJogadoresPorTime","titularesEmQuadra")
SELECT gen_random_uuid()::text, f."torneioId", 1, 15, 15, c."jogadoresPorTime", LEAST(6,c."jogadoresPorTime")
FROM "ConfiguracaoRacha" c JOIN "FaseTorneio" f ON f.id=c."faseId"
ON CONFLICT ("torneioId") DO NOTHING;
COMMIT;
