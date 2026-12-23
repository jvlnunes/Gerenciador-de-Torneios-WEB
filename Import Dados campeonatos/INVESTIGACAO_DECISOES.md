# Desafios, disciplina e proposta de modelagem

Recorte de 61 partidas da Superliga Masculina A 2026/27. A investigação é externa ao sistema. Os nomes de campos propostos são sugestões. O scout e os relatórios vinculados às fichas da CBV são as fontes das ocorrências. As [regras FIVB 2025–2028](https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf) e o [regulamento FIVB de desafios de 2025](https://www.fivb.com/wp-content/uploads/2024/05/Video-Challenge-System-Regulations-2025_final_v03.pdf) servem de referência. Não foi confirmada uma norma complementar da CBV para esta edição. Evite fixar limites de desafios com base apenas nessa referência.

## 1. O que o vídeo permite identificar

Os 61 PDFs contêm 410 solicitações. Existem 409 registros de equipe no scout e um do árbitro somente no PDF. [Arquivo detalhado](out/desafios_cbv.json). O campo indiceSet começa em zero, ordemCandidata começa em 1 por partida e indiceEvento usa a posição no registro original do set. A combinação partidaCbvId e pdf.numero identifica a revisão.

| Assunto | Pedidos das equipes | Hipóteses de infração |
|---|---:|---:|
| Toque no bloqueio | 134 | — |
| Bola dentro ou fora | 127 | — |
| Toque na rede | 90 | 15 |
| Linha de ataque | 20 | 2 |
| Linha central | 17 | 3 |
| Contato com o chão | 11 | — |
| Linha de saque | 6 | — |
| Antena | 4 | — |

Os 409 pedidos se dividem em 257 rejeitados, 144 acolhidos, 3 inconclusivos e 5 admissões da falha. As admissões aparecem sem response no scout. A indicação YES no PDF sozinha não distingue admissão de decisão após revisão. O campo pdf.correta apenas transcreve a presença de YES.

A conferência usa a ordem das solicitações de equipe, o cabeçalho A/B, a equipe solicitante, o set, o placar anterior na perspectiva do solicitante, o motivo, o resultado e a variação de placar. As duplas exportadas seguem casa e visitante. Os horários são preservados à parte. confere indica coerência dos registros, sem certificar uma infração. A ordem candidata vem do placar posterior, ou do anterior quando mantido. O PDF pode descrever ação anterior ao fim do rally. Não se atribui a infração ao último atleta por inferência.

- 136 inversões confirmadas, 9 repetições, 3 decisões explícitas sem mudança e 260 registros sem alteração indicada. As repetições ficam sem ponto associado.
- [Jogo 2584896, revisão 1](raw/cbv_oficial/relatorios/2584896/desafios.pdf) registra admissão em 7–5. O PDF mantém 7–5 e o scout indica inversão. O vínculo ficou pendente.
- [Jogo 2584899, revisão 8](raw/cbv_oficial/relatorios/2584899/desafios.pdf) traz pedido S1 do árbitro, de 23–21 a 24–21. O ponto 178 é candidato. A causa não está publicada.
- As 400 associações candidatas abrangem 396 pontos. Quatro têm duas revisões. No [jogo 2584864](raw/cbv_oficial/relatorios/2584864/desafios.pdf), ponto 74, a revisão 4 por rede altera o placar e a 5 por linha de ataque é rejeitada.

Os 20 casos em hipoteseInfracao exigem revisão acolhida com inversão coerente, ponto para o solicitante e erro adversário no scout. Uma hipótese pertence ao jogo 2584907, cujo relatório estatístico está trocado. Nenhuma foi gravada como infração certa. Em bola dentro/fora a direção da decisão não aparece como campo próprio. Um toque no bloqueio pode explicar um ataque vencedor. Validar esses casos exige vídeo ou decisão explícita da arbitragem. A [auditoria anterior](AUDITORIA_CBV.md) continua válida.

## 2. Sanções, retardamentos e solicitações indevidas

[Ocorrências de disciplina](out/disciplina_cbv.json). A súmula confirma 47 de 48 ocorrências. A advertência ao técnico do mandante no jogo 2584892 só aparece no scout porque falta a súmula. Foram comparados set, lado, grau e camisa ou categoria da comissão. A marca de solicitação indevida confirma só a equipe na partida. A pontuação da tabela disciplinar é normalizada para casa e visitante.

| Ocorrência | Casos | Efeito observado |
|---|---:|---|
| Advertência por conduta | 27 | Sem ponto. 20 atletas, 5 técnicos e 2 terapeutas |
| Penalidade por conduta | 8 | Ponto e saque adversários. 5 atletas e 3 técnicos |
| Expulsão | 1 | Afastamento até o fim do set, sem ponto próprio |
| Desqualificação | 0 | Se aplicada, afastamento pelo resto da partida |
| Advertência por retardamento | 7 | Coletiva, sem ponto |
| Solicitação indevida | 5 | Registro da equipe, sem ponto |

Pelas regras 21.1 a 21.6, amarelo formaliza a advertência da equipe na partida. Vermelho simples penaliza sem afastar. Vermelho e amarelo juntos representam expulsão e separados representam desqualificação. Registrar a decisão explícita do árbitro. Segundo 15.11 e 16.2, a repetição de solicitação indevida constitui retardamento. A primeira demora da equipe gera advertência e as seguintes geram ponto e saque para o adversário. Os históricos de conduta e retardamento são distintos e persistem entre sets.

Exemplo de regressão na [súmula do jogo 2584922](raw/cbv_oficial/relatorios/2584922/sumula.pdf). No quinto set, uma penalidade ao técnico e outra ao camisa 17 levam a 1–1. A expulsão do camisa 5 mantém 1–1. Mais tarde, o camisa 12 recebe vermelho e participa de três rallies posteriores. No [jogo 2584916](raw/cbv_oficial/relatorios/2584916/sumula.pdf), os camisas 44 e 16 participam de nove e quatorze rallies posteriores no mesmo set. participacoesPosteriores lista ordens de pontos com ações da mesma camisa e equipe.

## 3. Diagnóstico do sistema e prioridade

Análise estática do código existente. Nenhuma migração ou alteração de tela foi executada.

| Prioridade | Local no repositório | Constatação e proposta |
|---|---|---|
| Alta | frontend/src/pages/Partida/utils/cartoes.ts, linhas 12–45 e usePartidaCalculos.ts, 36–45 | Um vermelho torna o atleta inativo no set e dois geram desqualificação. O amarelo é consultado só no set ativo. Usar o grau disciplinar explícito e consultar o histórico da partida. |
| Alta | backend/prisma/schema.prisma, EventoPartida, linha 242 e enums 313–341 | lado e tipo de ponto são obrigatórios e o cartão só admite duas cores. Separar ocorrência disciplinar de ponto, lado sancionado de beneficiário e atleta de comissão ou equipe. |
| Alta | backend/src/partidas/partidas.service.ts, 211–260 e usePartidaCalculos.ts, 48–68 | A listagem e o placar final dependem de horário. 5.374 pontos auditados não têm horário seguro. Ordenar por sequência explícita e guardar horário de origem opcional separado de criadoEm. Validar e persistir evento e placar na mesma transação. |
| Alta | frontend/src/local/documento.ts, 238–240, usePartidaCalculos.ts, 63–68 e packages/domain/index.ts, 83–94 | O modo local e a rotação excluem amarelo especificamente. Usar apenas pontos válidos como entrada para saque, rotação e placar, inclusive ao desfazer uma revisão. |
| Média | frontend/src/pages/Partida/modals/ModalCartao.tsx, utils/eventosPartida.ts, components/PainelAcaoJogador.tsx e indexPartida.tsx | Fluxo de cartão exige jogador. Oferecer atleta, comissão e equipe, com grau e prévia do impacto. Para sanções coletivas, não criar um jogador fictício. |
| Média | frontend/src/pages/Partida/modals/ModalAcao.tsx, 26–101 e frontend/src/services/api/types.ts | A lista mistura fundamento e infração. Registrar fundamento, efeito, causa opcional, responsável opcional e evidência. Preservar códigos brutos e admitir causa desconhecida. |

### Estrutura proposta para uma implementação futura

1. Manter um identificador estável de rally e uma sequência por partida para ocorrências. Registrar fonte, identificador externo, set, ordem, horário opcional e placar antes/depois. Garantir unicidade por fonte e evento externo. A ordem do ponto consolidado é separada da ordem dos registros.
2. Permitir zero ou um ponto válido por rally e várias revisões. Uma penalidade pode originar ponto sem rally jogado. Ligar a sanção ao ponto já existente para evitar duplicação. Guardar autor do ponto, responsável pelo erro e alvo da sanção em papéis distintos.
3. Guardar no desafio solicitante, motivo, decisão, admissão, efeito, placares, horários e referência opcional à jogada. Preservar a decisão inicial e as revisões. Uma repetição invalida o resultado provisório. Uma inversão substitui o vencedor. Recalcular saque e rotação desde o estado prévio.
4. Na interface, oferecer ações independentes de desafio e disciplina. Exibir placar provisório, resultado proposto e impacto em saque e disponibilidade. Na importação histórica, associar aos pontos consolidados sem reaplicar alterações. Manter hipóteses fora das estatísticas oficiais.

### Reprodução

Com o cache e as dependências descritas em AUDITORIA_CBV.md, execute na pasta. A primeira linha só é necessária para obter PDFs ausentes. Os testes verificam o recorte atual.

~~~powershell
python baixar_desafios.py
python investigar_decisoes.py
python -m unittest test_cbv test_relatorios test_decisoes
~~~
