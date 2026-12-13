ALTER TABLE "Usuario" ADD COLUMN "username" TEXT, ALTER COLUMN "email" DROP NOT NULL;
CREATE UNIQUE INDEX "Usuario_username_key" ON "Usuario" ("username");
