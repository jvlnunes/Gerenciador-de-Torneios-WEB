ALTER TYPE "ModoFormacaoTimes" RENAME VALUE 'POOL_SORTEIO' TO 'SORTEIO';
ALTER TYPE "CriterioSorteio" ADD VALUE IF NOT EXISTS 'POSICAO';
ALTER TYPE "CriterioSorteio" ADD VALUE IF NOT EXISTS 'CATEGORIA';

ALTER TABLE "ConfiguracaoRacha" ADD COLUMN "rotuloCategoria" TEXT;

CREATE TABLE "JogadorRacha" (
  "id"        TEXT NOT NULL,
  "faseId"    TEXT NOT NULL,
  "nome"      TEXT NOT NULL,
  "nota"      DOUBLE PRECISION,
  "posicao"   TEXT,
  "categoria" TEXT,
  "timeId"    TEXT,
  "criadoEm"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JogadorRacha_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "JogadorRacha_faseId_idx" ON "JogadorRacha"("faseId");

INSERT INTO "JogadorRacha" ("id", "faseId", "nome", "nota", "posicao", "timeId")
SELECT p."id", p."faseId", j."nome", j."notaHabilidade", j."posicao", j."timeId"
FROM "PoolJogadorRacha" p
JOIN "Jogador" j ON j."id" = p."jogadorId";

ALTER TABLE "JogadorRacha" ADD CONSTRAINT "JogadorRacha_faseId_fkey"
  FOREIGN KEY ("faseId") REFERENCES "FaseTorneio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JogadorRacha" ADD CONSTRAINT "JogadorRacha_timeId_fkey"
  FOREIGN KEY ("timeId") REFERENCES "Time"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP TABLE "PoolJogadorRacha";
