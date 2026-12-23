# Planejamento da evolução do gerenciador de vôlei

**Proposta para revisão.** Nenhuma mudança foi aplicada ao aplicativo, ao banco ou aos dados coletados. As escolhas abaixo são recomendações. As quantidades descrevem a amostra de 61 partidas finalizadas da Superliga Masculina A 2026/27.

**Minha recomendação é começar pelo placar e pela disciplina.** O organizador deve continuar conseguindo registrar um ponto sem descrever o rally inteiro. O sistema precisa distinguir uma decisão que altera o placar de uma ocorrência que apenas fica no histórico.

| Para entender | Onde ler |
|---|---|
| O que muda para quem opera a partida | Este documento, seções 1 a 4 |
| Como guardar cada informação e calcular o placar | [Modelo de dados e regras](PLANO_MODELO.md) |
| Como preservar torneios e testar a Superliga | [Migração, modo offline e importação](PLANO_MIGRACAO.md) |
| De onde vieram as conclusões | [Auditoria dos pontos](AUDITORIA_CBV.md) e [investigação das decisões](INVESTIGACAO_DECISOES.md) |

## 1. O que o organizador verá

Proponho dois níveis de preenchimento sobre o mesmo histórico. A escolha pertence à interface e pode mudar durante o jogo. As regras esportivas são configuradas separadamente antes do início.

| Ação | Registro rápido, padrão sugerido | Registro detalhado |
|---|---|---|
| Marcar ponto | Escolher equipe e fundamento, com opção sem autor | Acrescentar atleta e ações do rally |
| Registrar erro | Escolher a equipe que errou. Mostrar quem ganhará o ponto | Registrar fundamento, responsável e causa conhecida |
| Aplicar medida disciplinar | Escolher alvo e decisão. Ver o efeito antes de confirmar | Consultar histórico de conduta e retardamentos |
| Rever jogada | Corrigir lançamento acidental ou registrar desafio se habilitado | Preservar motivo, solicitante, decisão e placares |
| Consultar estatísticas | Placar, sets, pontos e erros | Fundamentos, ações e cobertura dos dados por atleta |

O modo rápido não exige informar cada toque. Os dados detalhados podem vir de um apontador ou de uma importação. Se o apontador registrar só o fim do rally, a tela deve mostrar “Recepção sem dados” em vez de apresentar zero recepções. A partida não precisa de vídeo, internet ou scout completo para funcionar.

**Evitar inverter quem recebe o ponto.** Hoje a API de pontos espera o lado beneficiado. Quando o operador partir do painel de uma equipe e selecionar erro, mostrar “Erro de Monte Carmelo · ponto para Guarulhos”. Se entrar pelo botão de ponto de Guarulhos, exibir “Erro do adversário · Monte Carmelo”. Os dois caminhos produzem o mesmo registro. O placar só muda uma vez.

## 2. Exemplos de tela e comportamento

### Um ponto comum

No primeiro rally do [jogo 2584863](raw/cbv_oficial/relatorios/2584863/relatorio.pdf), Guarulhos pontuou com o camisa 10. No registro rápido, basta selecionar ataque e o atleta ou “Sem autor”. Ao abrir os detalhes, se disponíveis, aparecem as ações na sequência.

~~~text
1º set       Guarulhos  1 × 0  Monte Carmelo
Ataque       Guarulhos · nº 10

  Monte Carmelo   14   Saque
  Guarulhos        7   Recepção
  Guarulhos        5   Levantamento
  Guarulhos       10   Ataque vencedor
  Monte Carmelo   19   Tentativa de bloqueio
~~~

A última ação foi do bloqueador. O ponto pertence ao atacante. Um ace seguido de erro de recepção também rende um único ponto, creditado ao sacador.

### Um erro com causa desconhecida

Ao selecionar erro de bloqueio, o apontador pode indicar o atleta e deixar a causa em branco. Se a arbitragem sinalizou toque na rede, o operador pode registrar também essa infração. A estatística passa a responder a duas perguntas diferentes. Quantos erros ocorreram em bloqueios? Quantas vezes houve toque na rede? O mesmo ponto pode aparecer nas duas análises, mas soma apenas uma vez no placar.

Esse desenho atende aos 280 erros sem subtipo seguro no cadastro atual. Um código de scout não basta para afirmar que houve invasão, condução ou dois toques.

### Uma penalidade e uma expulsão

Exemplo da [súmula de Goiás × Guarulhos](raw/cbv_oficial/relatorios/2584922/sumula.pdf), no quinto set.

| Registro | Goiás × Guarulhos | Quem pode continuar |
|---|---|---|
| Início | 0 × 0 | Escalações iniciais |
| Vermelho ao técnico de Guarulhos | 1 × 0 | O técnico não é expulso por esse cartão |
| Vermelho ao nº 17 de Goiás | 1 × 1 | O atleta continua elegível |
| Expulsão do nº 5 de Guarulhos | 1 × 1 | O nº 5 fica fora até o fim do set |

A tela proposta exibe “Disciplina → Equipe → Atleta, comissão ou equipe → Decisão”. Antes de confirmar, apresenta o novo placar e se haverá afastamento. Se o expulso estiver em quadra, abrir o fluxo de substituição. Não preencher automaticamente uma substituição sem identificar quem entrou. Se não houver substituto elegível, exigir a decisão oficial de continuidade antes de retomar o jogo.

### Duas revisões da mesma jogada

No [jogo 2584864, revisões 4 e 5](raw/cbv_oficial/relatorios/2584864/desafios.pdf), o segundo set estava em 15 × 12. O ponto inicialmente dado ao visitante levou a 15 × 13. O primeiro desafio foi acolhido e o placar passou a 16 × 12. O segundo foi rejeitado e o placar permaneceu 16 × 12.

~~~text
2º set · Ponto 74                 Casa 16 × 12 Visitante
Decisão inicial                   15 × 13
Revisão 4 · Rede                  Acolhida      16 × 12
Revisão 5 · Linha de ataque       Rejeitada     16 × 12
Resultado válido                  Um ponto para a casa
~~~

O botão “Desfazer” corrige erro do operador. O botão “Desafio” registra uma decisão de arbitragem. Ambos preservam o histórico. Se a decisão for repetir o rally, restaurar 15 × 12 neste exemplo e não contabilizar as ações anuladas nas estatísticas válidas. A importação histórica já recebe 16 × 12 e apenas associa as duas revisões.

## 3. O que manter e o que mudar

| Tema | Recomendação | Custo ou risco |
|---|---|---|
| Cinco tipos de ponto | Preservar os nomes atuais na primeira versão. Separar a causa da pontuação | O valor legado CARTAO_ADVERSARIO não descreve toda penalidade. Exibir o nome real da decisão |
| Tipos de erro | Separar fundamento, efeito e infração opcional | Filtros antigos exigem tradução e dados históricos podem ficar incompletos |
| Cartões | Substituir a contagem automática de vermelhos pela decisão explícita | Requer revisar a disponibilidade de atletas e a tela de substituição |
| Histórico | Ordem própria por partida e hora real opcional | Exige adaptar listagem, último evento, desfazer e fechamento dos sets |
| Detalhamento | Ações do rally opcionais e carregadas por partida | Mais armazenamento, sincronização e testes |
| Regras | Salvar a versão usada em cada partida | Alterar uma configuração futura não deve recalcular o passado |
| Superliga | Começar com cópia privada para demonstração e validar antes de publicar | Calendário incompleto e duas partidas com ressalvas estatísticas |

## 4. Sequência recomendada para uma futura implementação

| Etapa | Entrega | Como decidir que está pronta |
|---|---|---|
| 1. Referência | Congelar exemplos e resultados atuais, inclusive racha, jogos em andamento e backups | Abrir e consultar dados antigos sem diferenças |
| 2. Placar | Ordem, pontos válidos, correção e cálculo compartilhado | Mesmo resultado no servidor e no dispositivo, inclusive após desfazer e reabrir |
| 3. Disciplina e erros | Alvos, afastamento, retardamentos e formulário rápido | Os exemplos acima funcionam. Um vermelho simples não bloqueia o jogador |
| 4. Armazenamento | Compatibilidade de versões, detalhes por partida, retomada e restauração | Sincronização interrompida não duplica nem perde dados |
| 5. Desafios e scout | Revisões independentes e ações opcionais | Duas revisões cabem no mesmo rally e repetições não pontuam |
| 6. Importação piloto | Jogos selecionados, depois torneio privado completo | Reimportação sem duplicações e relatório de pendências reproduzível |

A simulação dos arquivos pode começar na etapa 1. A demonstração completa depende das demais. Não é preciso esperar a coleta de todas as infrações para testar o placar. O que não estiver comprovado permanece sem classificação definitiva.

## 5. Decisões para sua revisão

1. **Experiência inicial.** Recomendo o preenchimento rápido como padrão e detalhes opcionais por partida. Exigir todas as ações ao vivo demandaria um apontador dedicado.
2. **Regras antigas.** Recomendo preservar torneios encerrados e terminar partidas já iniciadas com as regras vigentes no início. Novas partidas podem usar a versão revisada após testes.
3. **Exibição da Superliga.** Recomendo mostrar os placares confirmados e sinalizar estatísticas pendentes. Para uma demonstração com validação estrita, excluir dos rankings individuais as partidas com pendências e informar a cobertura.
4. **Offline.** Recomendo guardar todos os detalhes das partidas em edição e deixar o histórico completo disponível para download por partida ou por torneio. O organizador deve poder preparar o aparelho antes de ir ao ginásio.

A decisão mais importante é manter a operação simples mesmo com uma estrutura capaz de representar jogos profissionais. Separar o detalhamento do regulamento permite, por exemplo, registrar só pontos em uma partida que usa a disciplina completa.
