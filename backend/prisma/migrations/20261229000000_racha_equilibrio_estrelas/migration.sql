CREATE TYPE "CriterioEquilibrio" AS ENUM ('NOTA', 'POSICAO', 'CATEGORIA');

ALTER TABLE "ConfiguracaoRacha"
  ADD COLUMN "equilibrios" "CriterioEquilibrio"[] NOT NULL DEFAULT ARRAY[]::"CriterioEquilibrio"[],
  ADD COLUMN "configuradoEm" TIMESTAMP(3);

UPDATE "ConfiguracaoRacha" SET "equilibrios" = CASE "criterioSorteio"::text
  WHEN 'NOTA'      THEN ARRAY['NOTA']::"CriterioEquilibrio"[]
  WHEN 'POSICAO'   THEN ARRAY['POSICAO']::"CriterioEquilibrio"[]
  WHEN 'CATEGORIA' THEN ARRAY['CATEGORIA']::"CriterioEquilibrio"[]
  ELSE ARRAY[]::"CriterioEquilibrio"[] END;

ALTER TABLE "ConfiguracaoRacha" DROP COLUMN "criterioSorteio";
DROP TYPE "CriterioSorteio";

ALTER TABLE "JogadorRacha"
  ADD COLUMN "notaOfensiva" INTEGER,
  ADD COLUMN "notaDefensiva" INTEGER;

UPDATE "JogadorRacha" SET
  "notaOfensiva"  = LEAST(5, GREATEST(0, ROUND("nota" / 2)))::int,
  "notaDefensiva" = LEAST(5, GREATEST(0, ROUND("nota" / 2)))::int
WHERE "nota" IS NOT NULL;

ALTER TABLE "JogadorRacha" DROP COLUMN "nota";
