CREATE TABLE "TorneioOffline" (
  "origem" TEXT NOT NULL,
  "torneioId" TEXT NOT NULL,
  "usuarioId" TEXT REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "revisao" INTEGER NOT NULL,
  "dados" JSONB,
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("origem","torneioId")
);
CREATE INDEX "TorneioOffline_usuarioId_idx" ON "TorneioOffline"("usuarioId");
