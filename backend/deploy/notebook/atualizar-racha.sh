#!/usr/bin/env bash
# Atualização pontual do VolleyHub (elenco e empréstimos do Racha). Execute como o dono do deploy.
set -Eeuo pipefail
umask 077
export LC_ALL=C
cd -- "$(dirname -- "$0")"
falhar() { echo "ERRO: $*" >&2; exit 1; }
case ${1:-} in
  --verificar|'') ;;
  *) falhar "Uso: bash atualizar-racha.sh [--verificar]" ;;
esac
[[ -f compose.yaml && -f .env ]] || falhar "Faltam compose.yaml ou .env."
exec 9>.atualizar-racha.lock
flock -n 9 || falhar "Outra atualização em curso."
sudo -v
dc() { sudo docker compose -f compose.yaml "$@"; }
pg() { dc exec -T postgres "$@"; }
sql() { pg psql -X -v ON_ERROR_STOP=1 -U volleyhub -d gerenciador_torneios -Atc "$1"; }
dc config --quiet
[[ $(sql 'SELECT 1') == 1 ]] || falhar "PostgreSQL indisponível."
echo "Baixando e verificando a API antes da manutenção..."
dc pull api
imagem=ghcr.io/jvlnunes/gerenciador-backend:latest
id=$(sudo docker image inspect --format '{{.Id}}' "$imagem")
conferir_imagem() {
  [[ $(sudo docker image inspect --format '{{.Id}}' "$imagem") == "$id" ]] ||
    falhar "A imagem mudou durante a atualização."
}
# A imagem é publicada como latest. Confira o schema e todo o histórico
# do commit antes de permitir que o Prisma execute qualquer SQL.
historico=$(dc run --rm --no-deps -T --pull never --entrypoint node api -e '
  const fs = require("fs"), h = require("crypto").createHash("sha256");
  const dirs = fs.readdirSync("prisma/migrations", {withFileTypes:true})
    .filter(x => x.isDirectory()).map(x => x.name).sort();
  for (const f of ["schema.prisma", ...dirs.map(x => "migrations/"+x+"/migration.sql")])
    h.update(f).update(fs.readFileSync("prisma/"+f,"utf8").replaceAll("\r\n","\n"));
  if (h.digest("hex") !== "01d8e0b664f8dd0736effeaeb72b3ec793e84f2259175058645b23703a042f28")
    throw Error("Imagem diferente do esperado. Confira o build com a migração 20270101000000_racha_coringas_scout.");
  if (!fs.readFileSync("dist/fases-torneio/fases-torneio.controller.js", "utf8").includes("sorteio/confirmar"))
    throw Error("Imagem sem a confirmação de sorteio. Aguarde o novo build.");
  console.log(dirs.join("\n"));
')
aplicadas() {
  sql 'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name COLLATE "C"'
}
[[ $(sql 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL') == 0 ]] ||
  falhar "Há uma migração incompleta. Verifique o histórico antes de continuar."
atual=$(aplicadas)
case "$atual" in
  "$historico") echo "Todas as migrações já estão aplicadas." ;;
  "$(head -n -1 <<<"$historico")"|"$(head -n -3 <<<"$historico")"|"$(head -n -2 <<<"$historico")")
    echo "Migrações pendentes:"
    comm -13 <(echo "$atual") <(echo "$historico") ;;
  *) falhar "Histórico inesperado. Nenhuma migração foi iniciada." ;;
esac
if [[ ${1:-} == --verificar ]]; then
  echo "Verificação concluída. Nenhum serviço foi interrompido."
  exit 0
fi

backup=$(mktemp "$PWD/antes-racha-XXXXXXXX.dump")
etapa=antes
ao_sair() {
  local codigo=$?
  if (( codigo != 0 )); then
    case $etapa in
      antes) echo "Falha antes das migrações. O backup pode estar incompleto. Reiniciando a API anterior." >&2
        dc start api || echo "Confira o serviço api manualmente." >&2 ;;
      migrando) echo "Confira o histórico do Prisma antes de reiniciar a API. Backup: $backup" >&2 ;;
      migrado) echo "Banco migrado. Confira sudo docker compose logs --tail 80 api. Backup: $backup" >&2 ;;
    esac
  fi
}
trap ao_sair EXIT
echo "Pausando a API para impedir gravações durante o backup e a migração."
dc stop api
pg pg_dump -U volleyhub -d gerenciador_torneios -Fc > "$backup"
[[ -s $backup ]] || falhar "Backup vazio."
pg pg_restore -f /dev/null < "$backup"
echo "Backup conferido: $backup"
[[ $(aplicadas) == "$atual" ]] || falhar "Histórico alterado durante o backup."
conferir_imagem
etapa=migrando
dc run --rm --no-deps -T --pull never api ./node_modules/.bin/prisma migrate deploy
[[ $(aplicadas) == "$historico" ]] || falhar "Histórico final divergente."
[[ $(sql 'SELECT COUNT(*) FROM "JogadorRacha" r LEFT JOIN "Jogador" j ON j.id=r."jogadorId" WHERE j.id IS NULL') == 0 ]] ||
  falhar "Há registros do Racha sem jogador correspondente."
sql 'SELECT "jogadorId", "partidaId", "indiceSet" FROM "EmprestimoSet" LIMIT 0;
     SELECT "notaOfensiva", "notaDefensiva" FROM "JogadorRacha" LIMIT 0;
     SELECT "equilibrios", "configuradoEm", "rotuloCategoria", "mostrarNotas" FROM "ConfiguracaoRacha" LIMIT 0;'
etapa=migrado
conferir_imagem
dc up -d --no-deps --pull never --force-recreate --wait --wait-timeout 180 api
dc exec -T api ./node_modules/.bin/prisma migrate status
dc exec -T api node -e '
  fetch("http://127.0.0.1:3000/api-docs-json", {signal: AbortSignal.timeout(10000)})
    .then(r => r.json()).then(d => {
      if (!d.paths["/fases/{id}/sorteio/confirmar"]?.post) throw Error("Rota de confirmação ausente");
      if (!d.paths["/partidas/{id}/emprestimos"]?.post) throw Error("Rota de empréstimos ausente");
      if (!d.paths["/fases/{id}/racha"]?.get) throw Error("Rota do estado do Racha ausente");
    }).catch(e => { console.error(e); process.exitCode = 1; });
'
echo "Racha atualizado. Banco e API verificados. Backup: $backup"
