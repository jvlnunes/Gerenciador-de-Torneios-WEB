# Modelo de dados e regras propostas

[Voltar ao planejamento](PLANEJAMENTO.md) · [Migração e testes](PLANO_MIGRACAO.md)

Este é um desenho lógico. Os nomes indicam responsabilidades e podem ser revistos antes de qualquer mudança no Prisma. A proposta reaproveita Partida, JogadorPartida, EscalacaoSet e SubstituicaoPartida. O atual EventoPartida continua disponível para leitura dos dados antigos.

## 1. Onde fica cada informação

~~~mermaid
erDiagram
    PARTIDA ||--o{ SET_PARTIDA : possui
    PARTIDA ||--o{ OCORRENCIA : ordena
    SET_PARTIDA o|--o{ OCORRENCIA : contextualiza
    SET_PARTIDA ||--o{ RALLY : contem
    RALLY ||--o{ ACAO_RALLY : detalha
    RALLY o|--o{ DESAFIO : recebe
    RALLY o|--o{ PONTO : origina
    SANCAO o|--o| PONTO : concede
    OCORRENCIA ||--o| PONTO : registra
    OCORRENCIA ||--o| DESAFIO : registra
    OCORRENCIA ||--o| SANCAO : registra
~~~

O diagrama permite versões de um ponto após revisão. Cada rally admite no máximo um ponto válido por vez. Cada penalidade que concede ponto possui um único ponto associado. Uma penalidade sem bola em jogo não exige rally fictício. Uma ocorrência de início, tempo ou encerramento não exige ponto.

| Registro | Campos principais propostos | Função |
|---|---|---|
| Partida | faseId, rodada, turno, versão das regras, revisão atual | Identificar a fase e impedir duas edições sobre a mesma versão |
| SetPartida | partidaId, indiceSet, situação, primeiro saque opcional, resultado, início e fim opcionais | Distinguir parcial conhecida de histórico completo. Chave única por partida e índice |
| Ocorrencia | id, partidaId, indiceSet opcional, sequência, classe, situação, ocorridoEm opcional, registradoEm, origem, chave externa, corrigeId | Linha do tempo comum. Uma correção aponta para o registro anterior |
| Rally | id, setId, ordem local, estado, saque inicial opcional | Identidade estável mesmo se o vencedor mudar. Estado aberto, em revisão, concluído ou repetido |
| AcaoRally | rallyId, ordem, equipe, jogador opcional, camisa original, fundamento, efeito, código bruto | Manter a sequência de contatos sem produzir pontos extras |
| Ponto | ocorrenciaId, rallyId ou sancaoId, lado beneficiado, tipo estatístico, ação decisiva opcional, autor opcional, responsável pelo erro opcional, infração opcional | Única contribuição positiva ao placar. Versões substituídas ficam inativas |
| Desafio | ocorrenciaId, rallyId opcional, solicitante, motivo, decisão, efeito, antes, depois, início e fim opcionais | Suportar árbitro, múltiplas revisões, repetição e admissão de falha |
| Sancao | ocorrenciaId, equipe alvo, classe, grau, alvo, identificação da pessoa, alcance | Registrar a decisão e o eventual afastamento independentemente da pontuação |
| MembroComissaoPartida | partidaId, timeId, função, nome, código de origem opcional | Evitar jogadores fictícios. Permitir alvo identificado só pela função na súmula |
| Ocorrências operacionais | tempo, substituição, troca de líbero, solicitação indevida, lesão, novo líbero, protesto | Vincular a substituição existente. Troca de líbero não consome uma substituição regular |
| ReferenciaOrigem | fonte, entidade, identificador de origem, id interno, lote, versão e situação da evidência | Reimportar e consultar a origem sem confundir identificadores |

**Um único histórico editável por partida.** Para a versão nova, usar Ocorrencia e seus detalhes como fonte de escrita. Expor uma visão compatível dos pontos para leitores antigos quando a representação for fiel. Evitar gravar o mesmo ponto em duas tabelas editáveis. Os placares armazenados em Partida e SetPartida são resumos que podem ser conferidos contra os pontos válidos. Se só houver resultado oficial, guardar como “somente resultado” e não criar rallies para completar o histórico.

**Ordem e identidade.** Usar índices de set a partir de zero e sequência crescente por partida. A sequência inclui eventos sem ponto, nunca é reutilizada e não depende do relógio. A ordem do ponto na fonte é outro campo. Se a ordem entre dois eventos históricos for incerta, preservar as duas posições originais e marcar a ordem relativa como desconhecida. Não inferir a rotação histórica por uma ordenação arbitrária.

**Integridade.** Exigir unicidade de partida e sequência, rally e ordem de ação, fonte e chave externa no escopo da competição, e identificador de comando por partida. Validar pertencimento ao mesmo jogo, set e equipe. Para cada ocorrência, a classe deve coincidir com seu detalhe. Exigir no máximo um ponto válido por rally e por sanção por restrição no banco ou transação serializada. Controlar concorrência também no modo local.

## 2. Vocabulário para a interface e para a importação

Separar o que aconteceu, quem se beneficiou, quem executou a ação e o que foi sinalizado. As listas abaixo são propostas de produto apoiadas nas [regras FIVB](https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf), nos [critérios de desafio](https://www.fivb.com/wp-content/uploads/2024/05/Video-Challenge-System-Regulations-2025_final_v03.pdf) e na amostra. Elas não constituem um dicionário oficial universal de códigos.

| Dimensão | Valores iniciais |
|---|---|
| Tipo estatístico do ponto | Ataque, bloqueio, saque, erro adversário, penalidade adversária. Manter CARTAO_ADVERSARIO para leitura compatível das penalidades por cartão |
| Fundamento | Saque, recepção, levantamento, ataque, bloqueio, defesa, bola livre, outro ou desconhecido |
| Efeito resumido | Ação vencedora, erro, continuidade, desconhecido. Preservar o símbolo original para manter a avaliação técnica detalhada |
| Infração ou causa | Bola fora, toque na rede, invasão, falta de linha central, de ataque ou de saque, dois toques, quatro toques, condução, rotação, posição, antena, outra ou desconhecida |
| Origem da conclusão | Decisão explícita, código estatístico, hipótese para revisão ou informação ausente. Separar a evidência por campo |
| Solicitação de desafio | Equipe da casa, visitante ou arbitragem. Motivo separado da decisão e do efeito |
| Decisão e efeito | Acolhido, rejeitado, inconclusivo, admissão ou pendente. Efeito de manter, inverter, repetir ou indeterminado |
| Disciplina | Conduta ou retardamento. Advertência, penalidade, expulsão ou desqualificação conforme a classe. Alvo atleta, comissão ou equipe |
| Escopo do afastamento | Nenhum, restante do set ou restante da partida |

### Como traduzir os eventos atuais

| Entrada | Informação que pode ser preservada | O que fica em aberto |
|---|---|---|
| ERRO_SAQUE ou ERRO_ATAQUE | Fundamento correspondente e efeito erro | Causa exata, como bola fora |
| TOQUE_REDE, INVASAO, BOLA_FORA, DOIS_TOQUES, QUATRO_TOQUES, CONDUCAO, ERRO_ROTACAO | Causa original, sem alterar o grau de especificidade | Fundamento ausente. INVASAO não prova qual linha foi violada |
| S#, A#, B# decisivos | Saque, ataque ou bloqueio do vencedor | Local de queda, velocidade e outras informações sem fonte |
| S=, A=, B=, E=, D= decisivos | Fundamento do erro do adversário | Infração regulamentar |
| F= | Preservar o código. Procurar primeiro penalidade na súmula | Nos demais casos não assumir causa nem identificar atleta zero |
| AMARELO ou VERMELHO legado | Cor, lado conforme a convenção histórica e efeito no placar já registrado | Não converter retroativamente em expulsão ou desqualificação pela contagem |
| Hipótese de desafio | Motivo e evidência no histórico de revisão | Atribuição definitiva depende de confirmação explícita |

Um ponto por erro não credita ponto individual ao adversário. Um atleta pode ser responsável por um erro sem ser autor de ponto. Para o relatório agregado da Superliga, as oito penalidades já estão incluídas nos 3.200 pontos de erro adversário. Na visão detalhada são 3.192 erros e oito penalidades. Nunca somar 3.200 mais oito.

## 3. Como calcular o estado da partida

Proposta para o módulo compartilhado em packages/domain. As rotas do servidor e as operações locais devem usar as mesmas transições. O cliente transmite a intenção, o identificador do comando e a revisão esperada. O servidor confere permissão, situação da partida, participantes e regras. O placar enviado pela interface é uma expectativa para conferência.

1. Ler o estado anterior e verificar a revisão. Reenvio idêntico obtém o resultado já salvo. Comando diferente com a mesma chave ou base antiga exige revisão do operador.
2. Registrar a ocorrência e decidir se existe ponto efetivo. Para ponto normal, incrementar um único lado. Para revisão, invalidar o resultado anterior antes de calcular o novo.
3. Calcular saque e rotação a partir do estado imediatamente anterior ao rally. Se quem já sacava pontuou, mantém o saque e a rotação. Se a equipe receptora ganhou o direito de sacar, ela gira uma posição. Para sanções entre sets, aplicar a decisão no set indicado pela arbitragem e respeitar o saque e a escalação desse set.
4. Atualizar parciais, estatísticas e disponibilidade. Aplicar alvo normal ou de desempate e a regra de vantagem configurada. A função atual verificarFimSet exige diferença de dois mesmo havendo vantagemDoisPontos no Prisma. Definir explicitamente a opção sem vantagem para torneios personalizados.
5. Enquanto houver revisão aberta ou substituição obrigatória pendente, impedir o próximo saque ou o encerramento definitivo. Uma correção anterior a eventos dependentes exige recalcular o trecho afetado e verificar escalações. Se as informações forem insuficientes, bloquear a correção automática e mostrar o conflito.
6. Salvar ocorrência, detalhes, estado e revisão em uma única transação. Na falha, conservar o estado anterior. Publicar os novos valores só após confirmar a gravação.

| Decisão | Ponto | Disponibilidade e histórico |
|---|---|---|
| Advertência formal | Nenhum | Histórico de conduta da equipe na partida, sem afastamento |
| Penalidade por conduta | Um para o adversário | Não afasta. Guardar o alvo real, inclusive comissão |
| Expulsão | Nenhum por si só | Afastar até o fim do set. Verificar substituição se estava em quadra |
| Desqualificação | Nenhum por si só | Afastar pelo restante da partida |
| Primeira solicitação indevida sem atraso | Nenhum | Registrar por equipe na partida. Reincidência segue a escala de retardamento |
| Primeiro retardamento | Nenhum | Advertência coletiva válida pela partida |
| Retardamento posterior | Um para o adversário | Penalidade coletiva, sem atribuir erro individual |
| Tempo, troca de líbero ou substituição | Nenhum | Atualizar respectivos contadores e formação. Não girar por conta da ocorrência |
| Desafio mantido ou inconclusivo com placar mantido | Nenhum adicional | Conservar resultado. Controlar a cota segundo o regulamento |
| Desafio com inversão | Substituir o ponto | Recalcular desde o estado anterior, preservar as duas decisões |
| Repetição | Retirar o ponto provisório | Restaurar placar, saque e rotação da jogada. Preservar sanções independentes |
| Desfazer lançamento | Reverter apenas o efeito correspondente | Manter autor, justificativa e vínculo da correção |

A progressão de conduta auxilia a arbitragem. O sistema registra a decisão explicitamente informada e alerta sobre inconsistências. A quantidade permitida de desafios, tempos e substituições precisa ser configurável por regulamento. Os dados desta amostra não bastam para definir todos esses limites.

## 4. Estatísticas que permanecem confiáveis

- Placar, parcial, pontuação da equipe e resultado usam somente pontos válidos. Separar cartões concedidos, erros cometidos e pontos recebidos.
- Ataques vencedores, bloqueios e aces contam no atleta identificado. Para percentuais, exigir denominador conhecido. Uma partida com poucos contatos digitados não permite calcular aproveitamento de ataque de todo o elenco.
- Para 10.651 pontos há 55.000 ações registradas. A contagem bruta de 10.677 registros de rally da súmula não substitui a sequência consolidada.
- As 20 hipóteses de infração continuam fora dos totais confirmados. Exibir cobertura e origem em filtros e exportações. Uma evidência estatística compatível não certifica cada contato individual.
