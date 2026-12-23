# Migração, modo offline e importação da Superliga

[Voltar ao planejamento](PLANEJAMENTO.md) · [Modelo e regras](PLANO_MODELO.md)

**Objetivo da primeira entrega futura.** Abrir uma cópia privada da competição, consultar uma partida de ponta a ponta e obter o mesmo placar após fechar, reabrir e sincronizar. Este plano não executa migração, carga ou publicação.

## 1. Como preservar o que já funciona

Há dois caminhos de persistência. O backend relacional usa o Prisma. O modo local guarda um Documento JSON por torneio em SQLite e sincroniza revisões com TorneioOffline. O segundo não se torna uma cópia das tabelas relacionais por alteração do Prisma. Os dois caminhos precisam consumir as mesmas regras e concordar sobre a identidade do torneio.

| Estado encontrado | Comportamento proposto |
|---|---|
| Torneio encerrado | Preservar placares, classificação, cartões e documentos originais. Permitir leitura pelo adaptador da versão antiga |
| Partida em andamento | Manter o motor anterior até o encerramento. Não converter no meio do set |
| Torneio em curso com jogos futuros | Preservar a regra vigente da competição por padrão. Adoção futura explícita com versão por partida, sem recalcular resultados anteriores |
| Novo torneio | Liberar a versão nova inicialmente por opção, após testes. Usar os mesmos cálculos nos dois níveis de preenchimento |
| Racha | Preservar fila, formação, pool, sorteio e regras atuais. Testar que os novos registros opcionais não são exigidos |
| Backup antigo | Ler a versão 1 e validar em cópia temporária antes de restaurar. Manter o original exportável |
| Cliente antigo acessando torneio novo | Impedir gravação incompatível no servidor. Permitir leitura resumida apenas se o formato for seguro |

**Ordem de implantação futura**

1. Salvar cópia íntegra do banco e dos documentos locais e testar a restauração em ambiente separado. Registrar contagens, resultados, participantes e revisões antes da mudança.
2. Adicionar estruturas opcionais, versão de formato e leitores antigos. Preparar primeiro o servidor para rejeitar gravações de clientes incompatíveis. Separar versão do formato, versão do regulamento e revisão de sincronização.
3. Usar em uma cópia a ordem persistida dos eventos locais. No servidor, confrontar horário, set e progressão dos placares. Empates de horário ou lacunas sem solução recebem pendência. Não inventar horários nem trocar a sequência de eventos sem ponto por conveniência.
4. Comparar resultados antes e depois em torneios normais, racha, partida aberta, concluída, eventos anulados e documentos sem rede. Só habilitar gravação nova para jogos selecionados.
5. Se houver falha, suspender novas gravações da versão afetada, exportar as alterações e reativar a leitura anterior para os torneios legados. Preservar documentos novos em leitura até recuperação. Uma restauração de backup sem reconciliação poderia apagar jogos disputados depois da cópia.

## 2. Modo offline e sincronização

### Limite medido

Em backend/src/json.ts, o limite do corpo JSON para /offline/torneios é 5mb e o geral é 2mb. Hoje frontend/src/local/sync.ts envia o documento do torneio por revisão. Só os pontos auditados ocupam **11.603.777 bytes** em UTF-8 sem indentação. A amostra completa não cabe em uma única requisição desse formato.

Agrupando os registros dos cinco arquivos de pontos auditados, sets, disciplina, desafios e elencos pelo ID CBV, o maior conjunto tem 328.699 bytes, no jogo 2584910. É uma medição dos arquivos atuais, sem o envelope futuro, fotos ou PDFs. Serve para dimensionar o piloto. O tamanho final deve ser medido novamente.

### Proposta de armazenamento

| Parte | Conteúdo | Disponibilidade |
|---|---|---|
| Resumo do torneio | Regras, fases, equipes, cadastro, calendário, placares, classificação e versões das partidas | Sempre local para torneios baixados |
| Detalhes por partida | Escalações, pontos, ações, sanções, desafios e substituições | Sempre locais para edição e para jogos escolhidos pelo usuário |
| Referências | Origem, versão, evidência, caminho ou identificador do relatório | Metadados locais. PDFs e imagens em recursos separados |
| Fila de envio | Comandos pendentes, identificador único e revisão de base | Persistente entre reinícios até confirmação |

**Fluxo de uso.** Antes do torneio, oferecer “Preparar para uso offline” com escolha de jogos ou competição completa, progresso e indicação do que falta. Durante o jogo, salvar evento, estado e pendência na mesma transação local. Ao reconectar, enviar somente a parte alterada com revisão esperada. O servidor aceita o mesmo comando reenviado uma única vez. Só marcar como enviado depois da confirmação.

**Consistência.** Proponho revisão por partida e uma revisão do resumo. Atualizar resultado e referência ao detalhe confirmado de forma atômica. Caso um pacote exceda o limite, dividir em partes numeradas, validar completude e só então ativar a nova versão. A versão anterior segue legível durante o envio. Ao reabrir, conferir revisões e retomar as partes faltantes. Separar os dados por proprietário, origem e torneio para conservar o isolamento entre conta e visitante.

**Conflitos.** Duas partidas diferentes podem ser sincronizadas independentemente. Se dois dispositivos alterarem a mesma partida a partir de uma base antiga, preservar as duas cópias e mostrar o primeiro ponto divergente, placares e ações seguintes. Permitir escolher a sequência autorizada e guardar a outra para consulta. Não concatenar pontos ou escolher automaticamente pelo horário. Respeitar a revisão de exclusão para impedir que o aparelho offline restaure um torneio removido.

**Backup v2.** Incluir resumo, versões das partidas, dados locais completos e indicação da cobertura. Para exportação integral, verificar se todos os detalhes estão presentes antes de chamar o arquivo de completo. Não incluir tokens ou estado privado da sessão. Validar versões, identificadores, relacionamentos e totais antes de trocar o documento em uso. Testar no navegador e no Android.

## 3. O que existe para importar

| Fonte em out | Uso futuro | Verificação |
|---|---|---|
| torneio.json e times.json | Metadados e 12 equipes | Começar em cópia privada mesmo que a fonte indique público |
| partidas.json | 131 registros, 61 finalizados e 70 agendados | Fase de pontos corridos, turno e returno. Não inventar playoffs |
| jogadores_cbv.json | 197 atletas | Usar código da CBV com namespace da fonte e equipe no vínculo. Não unir pessoas só por nome |
| elencos_cbv.json | 1.674 relações entre partidas e atletas | Conferir camisa na partida e o time correto. Máximo observado de 14 por equipe por jogo |
| sets_cbv.json | 235 sets, formações e ocorrências originais | Não somar rallies brutos aos pontos auditados |
| eventos_auditados_cbv.json | 10.651 pontos e 55.000 ações | Única sequência consolidada para o placar. Não importar de novo eventos_cbv ou eventos_originais |
| disciplina_cbv.json | 48 ocorrências | Vincular as oito penalidades a pontos existentes pela ordem. Não aplicar o efeito novamente |
| desafios_cbv.json | 410 revisões | Conservar links candidatos e repetições, sem recalcular o resultado consolidado |
| conferencia_relatorios_cbv.json e pendencias_cbv.json | Evidências e restrições de uso | Manter as pendências visíveis e separadas do resultado esportivo |

### Quatro decisões antes da carga

- **Calendário.** Com 12 equipes em turno e returno completos, haveria 132 pares ordenados de mandante e visitante. Há 131 pares distintos. A rodada 21 contém cinco partidas. Falta Monte Carmelo como mandante contra Sada Cruzeiro. Confirmar programação, adiamento ou cancelamento na fonte antes de criar o registro. O status real desse confronto não foi verificado nesta etapa.
- **Fases.** FaseTorneio existe, mas Partida não tem hoje um vínculo direto com a fase no Prisma consultado. Preservar rodada, turno e fase na importação. Não duplicar equipes apenas para associá-las a fases. Critérios de classificação e desempate específicos da competição devem ser confirmados antes de apresentar a tabela como oficial.
- **Qualidade.** Há 10.401 pontos compatíveis com totais agregados e oito penalidades confirmadas na súmula. Os 242 restantes estão em dois casos. Preservar o placar e distinguir a confiança nas estatísticas. Não alegar certificação individual dos demais pontos.
- **Horários e rotação.** 5.374 pontos não têm horário confiável. Preservar nulo. Se uma troca, um jogador ou uma posição de saque não puder ser conciliada, manter o fato original pendente. Não inventar quadra anterior ou posterior para preencher lacunas.

## 4. Piloto de importação

Recomendo iniciar no banco relacional de teste, com um torneio isolado. Depois gerar a representação offline a partir dos mesmos identificadores. Não criar duas cópias independentes concorrendo pela mesma identidade. A primeira simulação deve apenas ler os arquivos e mostrar o que seria criado, atualizado, ignorado ou colocado em revisão.

| Jogo CBV | ID das partidas locais de origem | O que demonstrar |
|---|---|---|
| 2584863 | 17276037 | Caminho comum. 187 pontos, 98 ataques, 20 bloqueios, 15 aces e 54 erros. Quatro sets e vitória por 3 × 1 |
| 2584864 | 17276039 | Duas revisões no ponto 74, preservando um único ponto consolidado |
| 2584922 | 17276096 | Quinto set, técnico penalizado, expulsão sem ponto e atleta ativo após vermelho |
| 2584896 | 17276067 | Preservar a divergência da revisão 1 sem forçar autoria ou vínculo |
| 2584907 | 17276082 | Isolar os 200 pontos cujo relatório estatístico é de outro confronto. Usar a súmula para as parciais |
| 2584912 | 17276086 | Manter 17 × 25 na quarta parcial conforme scout e súmula. Sinalizar os 42 pontos afetados pela diferença para o relatório |

### Execução futura em lotes

1. Registrar a versão das fontes e gerar um manifesto com identificação do lote, contagens e pendências. Conferir que cada jogo terminado tem parciais válidas e que nenhum agendado recebe pontos.
2. Resolver torneio, fase, regras, times, atletas e partidas em uma área de preparação. Identificadores externos são referências, não UUIDs internos. Associar o ID CBV ao ID externo da partida do arquivo. Se a associação for ambígua, separar para revisão.
3. Processar uma partida por transação. Usar origem, temporada, partida externa e ordem original para os pontos. Para revisões, usar ID CBV e número do PDF. Para ações, acrescentar posição na jogada. Para ocorrências brutas, guardar índice, set e classe, pois uma entrada pode conter mais de uma ação.
4. Reconstruir placar a partir dos pontos consolidados. Vincular sanções e desafios. Comparar parciais, autor, totais individuais e relatórios disponíveis. Se o placar for impossível ou faltar um vínculo essencial, rejeitar só aquela partida e preservar a última versão válida.
5. Reexecutar o mesmo lote. Esperar zero novos registros. Se o fornecedor corrigir a ordem, comparar o jogo inteiro antes de substituir sua versão. Não reaproveitar cegamente a sequência antiga para associar ações deslocadas.
6. Conferir a visualização no navegador e Android, inclusive sem rede. Somente então ampliar para os 61 jogos finalizados e o calendário disponível. Não publicar automaticamente.

### Critérios de aceite e testes a escrever

| Teste | Resultado esperado |
|---|---|
| Vantagem e desempate | Com vantagem, 25 × 24 continua, 26 × 24 encerra. No desempate, 15 × 14 continua e 16 × 14 encerra |
| Revisão de ponto final | Se o 25º ponto for contestado, aguardar a decisão. Ao inverter de 25 × 23 para 24 × 24, não avançar de set |
| Repetição e desfazer | Restaurar saque e rotação anteriores. Nenhum contato anulado entra nas estatísticas válidas |
| Advertência entre sets | O histórico continua disponível no set seguinte. Conduta e retardamento usam contadores separados |
| Cadastro e eventos | Ausência de atleta identificado não cria camisa zero. Nenhum ponto duplicado por sanção, ace ou desafio |
| Carga completa | 12 equipes, 197 atletas, 61 resultados e 235 sets. 10.651 = 5.923 ataques + 1.044 bloqueios + 484 aces + 3.192 erros + 8 penalidades |
| Casos pendentes | Os 242 pontos permanecem identificáveis. As 20 hipóteses de infração não viram decisões confirmadas |
| Idempotência e falha | Duplo toque, reenvio após timeout e lote repetido não duplicam o ponto. Falha no meio da gravação não deixa placar parcial |
| Compatibilidade | Backup v1, racha e partidas antigas mantêm resultados. Aplicativo antigo não sobrescreve documento novo |
| Modo avião e conflito | Reabrir sem rede preserva o último ponto. Retomar envio e comparar os dois históricos quando houver conflito |

Estes testes são metas para o sistema futuro. Os testes Python da pasta verificam os arquivos de investigação e não cobrem migração, interface ou sincronização do produto.
