-- AlterTable
ALTER TABLE "Torneio" ADD COLUMN     "fonte" TEXT;

-- AlterTable
ALTER TABLE "RegrasTorneio" ADD COLUMN     "desafiosPorSet" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "intervaloSegundos" INTEGER NOT NULL DEFAULT 180,
ADD COLUMN     "liberoPodeSacar" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "perfil" TEXT,
ADD COLUMN     "segundosPorTempo" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "substituicoesPorSet" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "temposPorSet" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "titularesEmQuadra" INTEGER;

-- AlterTable
ALTER TABLE "Jogador" ADD COLUMN     "codigoCbv" TEXT;

-- AlterTable
ALTER TABLE "Partida" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "faseId" TEXT,
ADD COLUMN     "partidaCbvId" INTEGER,
ADD COLUMN     "rodada" INTEGER,
ADD COLUMN     "turno" TEXT;

-- AlterTable
ALTER TABLE "EventoPartida" ADD COLUMN     "acoes" JSONB,
ADD COLUMN     "codigoScout" TEXT,
ADD COLUMN     "inicioRally" TIMESTAMP(3),
ADD COLUMN     "ordem" INTEGER,
ADD COLUMN     "validacao" TEXT,
ALTER COLUMN "horario" DROP NOT NULL;

-- CreateTable
CREATE TABLE "SetPartida" (
    "partidaId" TEXT NOT NULL,
    "indiceSet" INTEGER NOT NULL,
    "casa" INTEGER NOT NULL,
    "visitante" INTEGER NOT NULL,
    "inicio" TIMESTAMP(3),
    "fim" TIMESTAMP(3),
    "duracaoMin" INTEGER,
    "relogioConfere" BOOLEAN NOT NULL,
    "formacaoInicial" JSONB NOT NULL,
    "ocorrencias" JSONB NOT NULL,
    "desafios" JSONB NOT NULL,
    "disciplina" JSONB NOT NULL,

    CONSTRAINT "SetPartida_pkey" PRIMARY KEY ("partidaId","indiceSet")
);

-- CreateIndex
CREATE UNIQUE INDEX "Torneio_fonte_key" ON "Torneio"("fonte");

-- CreateIndex
CREATE UNIQUE INDEX "Jogador_timeId_codigoCbv_key" ON "Jogador"("timeId", "codigoCbv");

-- CreateIndex
CREATE UNIQUE INDEX "Partida_torneioId_externalId_key" ON "Partida"("torneioId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Partida_torneioId_partidaCbvId_key" ON "Partida"("torneioId", "partidaCbvId");

-- CreateIndex
CREATE UNIQUE INDEX "EventoPartida_partidaId_ordem_key" ON "EventoPartida"("partidaId", "ordem");

-- AddForeignKey
ALTER TABLE "Partida" ADD CONSTRAINT "Partida_faseId_fkey" FOREIGN KEY ("faseId") REFERENCES "FaseTorneio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetPartida" ADD CONSTRAINT "SetPartida_partidaId_fkey" FOREIGN KEY ("partidaId") REFERENCES "Partida"("id") ON DELETE CASCADE ON UPDATE CASCADE;

