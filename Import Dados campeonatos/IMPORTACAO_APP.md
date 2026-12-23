# Superliga Masculina A 2026/27 no app

O [importador](../backend/scripts/superliga.mjs) usa os arquivos já auditados em `out/`. O [relatório](RELATORIO_SUPERLIGA.md) descreve o planejamento anterior à implementação. A carga representa o recorte de 21/12/2026 e não consulta a CBV em tempo real.

## Consultar

No frontend em modo local, entre como convidado e abra **Torneios → Superliga Masculina → Partidas → Ver resultado e pontos → Histórico de pontos**. A duração do rally aparece abaixo do placar de cada ponto com início e fim válidos.

## Posições e escalação

O [mapa de funções](out/posicoes_cbv.json) contém os links dos 12 elencos da CBV de 2026/27. O cruzamento inicial usou clube e camisa. O importador aplica a função pelo clube e registro CBV. A página do Monte Carmelo lista dois atletas com a camisa 21. Para Matheus Dobkowski, o nome de camisa DOBKOWSKI nas quatro fichas coincide com a entrada de ponteiro. Essa atribuição requer confirmação.

A carga requer também as fichas em `raw/cbv_oficial/`. A designação de líbero na ficha prevalece para aquela partida. A formação original de cada set define o rodízio e o banco. O saque inicial considera os sorteios de início e do quinto set. As entradas posteriores de líbero e as substituições ficam nas ocorrências.

O calendário tem 61 partidas encerradas e 70 agendadas. Falta confirmar Monte Carmelo × Sada Cruzeiro na rodada 21. A classificação provisória usa pontos, saldo de sets e saldo de pontos. Os desempates precisam ser conferidos com o regulamento da edição.

## Regerar o recorte

Use PowerShell na raiz do repositório, Node 22.14 ou posterior, dependências dos dois projetos instaladas e Docker local. Confira o destino antes de aplicar as migrações. Use as credenciais do PostgreSQL local definidas em `backend/docker-compose.local.yml`. A variável abaixo vale para a sessão do terminal.

```powershell
Set-Location backend
docker compose -f docker-compose.local.yml up -d postgres
$env:DATABASE_URL = 'postgresql://USUARIO:SENHA@127.0.0.1:5433/gerenciador_torneios'
npx.cmd prisma generate
npx.cmd prisma migrate deploy
node scripts/superliga.mjs --postgres
node scripts/superliga.mjs
Set-Location ../frontend
npm.cmd run test:local
npm.cmd run dev:local -- --port 5187
```

Com `--postgres`, o script substitui em transação o torneio da mesma fonte e ID, inclusive eventuais edições nessa cópia. Não é necessário resetar o banco. Sem a opção, gera os escudos e o SQLite compactado em `frontend/public/superliga/`. Esses arquivos são distribuídos com o frontend e ficam acessíveis como recursos estáticos. A cópia de consulta é independente dos dados pessoais, do backup e da fila de sincronização.

## Conferência

O importador confere sequência, progressão do placar, encerramento de sets, resultado e vínculos de atletas. Para outra coleta, revise os totais esperados no script e nos testes e atualize as indicações de cobertura no app.

| Indicador | Total |
| --- | ---: |
| Equipes / atletas / relações atleta-partida | 12 / 197 / 1.674 |
| Sets / pontos / ações | 235 / 10.651 / 55.000 |
| Pontos com agregados compatíveis | 10.401 |
| Pontos por penalidade de súmula | 8 |
| Pontos com estatística pendente | 242 |
| Rallies com duração registrada | 5.269 |

A compatibilidade dos agregados não certifica individualmente a atribuição de cada ponto. Veja a [auditoria](AUDITORIA_CBV.md). Os registros de disciplina e desafios estão vinculados aos sets. As associações de desafios por placar são candidatas. O perfil de regras importado ainda não cobre toda a operação de uma mesa ao vivo.
