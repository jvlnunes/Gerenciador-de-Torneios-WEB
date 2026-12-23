# Superliga Masculina A 2026/27 no gerenciador

**Relatório de produto e adequação esportiva · 61 jogos finalizados · 235 sets · 10.651 pontos**

[Experimentar o replay local](REPLAY_SUPERLIGA.html) · [Consultar a auditoria dos tempos](out/auditoria_tempos_cbv.json) · [Rever as divergências estatísticas](AUDITORIA_CBV.md)

## 1. Decisão recomendada

**Entregar primeiro o campeonato navegável no app.** O primeiro resultado útil é abrir a Superliga, selecionar uma rodada, consultar o placar, entrar em um set e reproduzir um ponto. A seguir, usar as mesmas partidas para testar a operação ao vivo. A captura individual de todos os toques pode ser adicionada depois.

Esta ordem substitui a prioridade anterior de concluir toda a migração antes da carga. A base de desenvolvimento pode ser recriada. Para a primeira entrega, dispensar conversão do histórico antigo, leitura de backups legados e convivência de dois motores de partida. Manter os arquivos de origem, a carga repetível e o isolamento entre uma partida histórica e um ensaio de marcação. Os demais torneios e o modo racha não precisam incorporar todas as exigências da Superliga.

**Estado atual.** O relatório e o demonstrador funcionam fora do app. Não houve reset, migração, escrita no banco ou edição do sistema. A expressão “campeonato oficial” identifica a competição e as fontes. Homologação de súmula eletrônica pela CBV, integração com arbitragem e transmissão de vídeo estão fora desta etapa.

### Roteiro de cinco minutos

1. Abra o [demonstrador](REPLAY_SUPERLIGA.html) no navegador. No jogo 1, primeiro set e ponto 1, pressione Reproduzir. O relógio percorre 17,181 segundos. Experimente pausa, avanço na barra e velocidade 4×.
2. Ainda no jogo 1, abra o quarto set. As jogadas continuam disponíveis. O Play fica indisponível porque os registros de tempo e os vencedores não coincidem em todo o set.
3. No jogo 60, quinto set, o primeiro ponto é uma penalidade. O ponto existe sem uma troca de bola. A duração não é zero, ela não se aplica.
4. No jogo 25, confira o aviso de data divergente. Um importador que apenas subtraísse os horários exibiria 25 h 47 min sem explicar a inconsistência.

## 2. O que é exigência esportiva e o que é escolha de produto

Aplicar primeiro as normas específicas da competição, depois a regra geral correspondente. A configuração observada nos 61 scouts ajuda a parametrizar o perfil da edição. Ela não substitui o regulamento técnico integral, que não foi confirmado nesta pesquisa. A [CBV anunciou expressamente as oito substituições e o foco em condução e ataques irregulares](https://cbv.com.br/noticias/volei-de-quadra/2026-10-01/cbv-lanca-superliga-2026-2027-na-cob-expo-em-sao-paulo). A [FIVB descreve testes de 2026](https://www.fivb.com/fivb-board-of-administration-approves-rule-tests-for-2026-competitions/) que não devem ser ativados em bloco para a competição brasileira.

| Área | Regra ou evidência relevante | Mudança recomendada e critério de aceite |
|---|---|---|
| Campeonato | O calendário local tem 12 times, 66 jogos de turno e 65 de returno | Identificar temporada, fase, turno e rodada. Abrir as 131 partidas conhecidas, incluindo 70 agendadas. Sinalizar a lacuna da rodada 21. Não criar placar fictício |
| Classificação | A tela usa pontos, saldo de sets e saldo de pontos | Reconciliar resultados dos 61 jogos. Parametrizar pontuação, ordem dos desempates, índices e tratamento de W.O. Confirmar com regulamento e classificação publicada antes de rotular a tabela oficial |
| Elencos | Os 61 arquivos indicam 14 relacionados por equipe. Há 197 atletas e 1.674 vínculos de jogo | Distinguir elenco da temporada, relação da partida, seis titulares do set, banco, capitão, líberos e comissão. O teto de 14 vale para a relação do jogo |
| Vitória | Três sets vencidos, sets de 25, quinto de 15, dois de vantagem | Compartilhar a regra de encerramento entre servidor, web e dispositivo. 24–24 e 14–14 no desempate continuam. Não fechar com revisão aberta |
| Formação e saque | Ordem de saque, rotação e troca de lados têm efeitos diferentes | Confirmar formação inicial e primeiro saque. Girar só a equipe receptora que ganha o direito de sacar. Trocar lados visuais no set decisivo aos oito pontos sem inverter mandante e visitante. Registrar a escolha do quinto set |
| Substituições | Oito regulares por equipe por set na edição. Em 23 sets, pelo menos um time passou de seis | Remover o seis fixo e descontar as trocas efetivas. Contar cada atleta que entra em troca regular, controlar retorno e vínculo com titular. Separar substituição excepcional e guardar autorização. A nona regular exige bloqueio |
| Líbero | 6.523 registros de entrada ou saída. Os 61 scouts desabilitam o saque do líbero | Controlar jogador substituído, retorno, posições de fundo e restrições de atuação. Manter o líbero fora da cota regular. Tratar nova designação em caso de impossibilidade |
| Tempos | 726 pedidos. Os 61 scouts configuram dois de 30 s por equipe e set, intervalo de 180 s e nenhum tempo técnico automático | Contadores separados por equipe, contagem regressiva com aviso, histórico e retorno à espera do saque. Não parar o tempo decorrido do set |
| Infrações | Condução, ataque irregular e outras faltas dependem da decisão de arbitragem | Separar fundamento, efeito e causa. Aceitar responsável desconhecido. Cobrir linha de saque, linha de ataque, rede, posição, rotação, antena, contato ilegal, invasão, bola fora e demais causas sem presumir uma infração pelo código |
| Disciplina | 27 advertências, 8 penalidades, 1 expulsão, 7 advertências por retardamento e 5 solicitações indevidas | Registrar grau, alvo e alcance. Vermelho simples concede ponto e saque sem afastar. Expulsão afasta pelo set. Desqualificação afasta pelo jogo. Ambas sem ponto adicional por si. Tratar comissão e equipe |
| Retardamento | Escala coletiva durante a partida, independente de conduta | Registrar a primeira solicitação indevida sem efeito quando não atrasa o jogo. Reincidência constitui retardamento. Primeiro retardamento gera advertência, seguintes geram penalidade |
| Desafios | Os scouts indicam limite de dois por set. Houve 409 pedidos de equipe e um do árbitro | Exibir saldo conforme decisão, sem limitar a dois o total bruto de pedidos. Permitir admissão, inconclusivo, manutenção, inversão e repetição. Separar pedido do árbitro. Confirmar regras locais de restituição |
| Interrupções | Há lesão, nova designação de líbero e protesto nos registros | Registrar motivo, início, fim, providência, observação e identidade do operador. Não inferir abandono ou W.O. pelo relógio |
| Encerramento | Um placar provisório pode ser corrigido | Conferir sets, resultado, ocorrências, pendências e responsáveis. Travar a partida concluída e registrar toda reabertura. Gerar relatório de conferência com origem e versão |

Referências esportivas para a implementação futura: [Regras oficiais FIVB 2025–2028](https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf), regras 4–7, 8–14, 15–19, 21 e 25–26, e [regulamento de desafios da FIVB](https://www.fivb.com/wp-content/uploads/2024/05/Video-Challenge-System-Regulations-2025_final_v03.pdf). Antes de afirmar conformidade integral, validar os critérios da edição para classificação, playoffs, inscrições, substituições excepcionais, desafios, interrupções especiais, protestos e fechamento da súmula.

## 3. Tela de partida ao vivo

### Proposta de disposição para a mesa

Exemplo ilustrativo de operação. Os relógios abaixo não correspondem a um instante auditado.

~~~text
SUPERLIGA  •  RODADA 1        AO VIVO       Salvo no aparelho
Partida  01:12:08       3º set  00:19:14        Rally  00:07.2

       CASA                17 × 16               VISITANTE
       1 set                 ● saque casa             1 set
  Tempos 1/2 restantes                         Tempos 2/2 restantes
  Trocas 4/8 restantes                         Trocas 3/8 restantes
  Desafios 2 disponíveis                       Desafios 1 disponível

     Formação e nº do sacador               Formação e líbero em quadra

   [ Ponto casa ]         [ Fim do rally ]        [ Ponto visitante ]
   [ Tempo ] [ Troca ] [ Líbero ] [ Desafio ] [ Disciplina ] [ Mais ]

Última decisão  •  Ataque nº 10  •  17 × 16     [ Corrigir ] [ Histórico ]
~~~

**No celular**, fixar placar, saque e relógios no topo. Manter os dois botões de ponto ao alcance do polegar. Abrir os detalhes em painel inferior sem cobrir o placar. Em tablet, usar as duas quadras e histórico lateral. Exibir nome e ícone além da cor. Separar a visão pública, sem controles de edição, da mesa do apontador. Cada atualização pública carrega a revisão do placar e a hora de referência para que recarregar a página não reinicie o jogo.

### Sequência de marcação

1. **Antes do jogo.** Verificar ginásio, equipes, relacionados, comissão, árbitros e regras salvas para a partida. Permitir preparar o próximo set sem adiantar o relógio.
2. **Aguardando saque.** Mostrar o sacador, a rotação e pendências. Um comando separado pode marcar a autorização do árbitro e iniciar a referência de oito segundos. A autorização não inicia o rally.
3. **Play no contato do saque.** Iniciar a medição do rally. No primeiro saque efetivo, iniciar os relógios operacionais do set e da partida se ainda não tiverem sido abertos. Preservar separadamente horários de súmula e horário agendado.
4. **Bola morta.** Tocar no lado vencedor encerra imediatamente a medição e abre fundamento e autor. Se o lado ainda estiver indefinido, “Fim do rally” captura só o instante. Não incluir o tempo de preenchimento. Impedir duplo lançamento.
5. **Classificação.** Oferecer ataque, bloqueio, ace, erro do adversário ou pendente. A penalidade vem da tela de disciplina. Se o apontador começou pelo atleta que errou, mostrar explicitamente o time que receberá o ponto. Confirmar sem exigir todos os contatos.
6. **Revisão.** Guardar o resultado inicial. Enquanto pendente, impedir novo saque e fechamento. Manter, inverter ou repetir usando o estado anterior ao rally. Preservar sanções independentes. Na repetição, o relógio daquele rally continua no histórico e não há ponto válido.
7. **Retomada.** Exibir o novo sacador, rotação, cota de tempos e substituições. Oferecer correção de lançamento e histórico. Se o operador esqueceu o Play, permitir registrar o ponto sem duração. Nunca usar o intervalo desde o ponto anterior como duração do rally.
8. **Fim.** Marcar o instante do último ponto válido, fechar após confirmação e iniciar o intervalo quando houver novo set. Se houver revisão, guardar hora da decisão e hora final reconhecida pela mesa. No último set, finalizar a partida sem incluir o tempo gasto preenchendo o relatório.

## 4. Relógios e Play

| Relógio | Começa | O que acontece nas paradas | Termina |
|---|---|---|---|
| Partida decorrida | Abertura efetiva registrada pela mesa | Continua durante tempos, trocas, desafios e intervalos | Encerramento reconhecido pela mesa |
| Set decorrido | Início efetivo do set | Continua durante as interrupções do set | Encerramento do set. O intervalo posterior fica fora |
| Rally | Contato de saque | Para quando a bola fica fora de jogo. Revisão posterior não estende o rally | Bola morta, mesmo quando haverá repetição |
| Operacional | Autorização de saque, pedido de tempo, fim de set ou início de desafio | Referência independente, progressiva ou regressiva conforme o evento | Aviso à mesa ou decisão do árbitro. Nunca atribui ponto automaticamente |

A regra 6.1.3 da FIVB define os limites esportivos do rally. O botão Play, a visualização contínua e a análise de duração são recursos de produto. O relógio do app registra a operação humana e pode ter atraso. Para paralisação extraordinária, manter tempo decorrido bruto e segmentar a suspensão. Exibir separadamente eventual ajuste da mesa com justificativa.

**Persistência.** Guardar início e fim reais, precisão, origem e correções. Calcular tempo pela diferença entre instantes. O contador da tela só atualiza a exibição. Usar relógio monotônico no aparelho durante a captura e um instante de referência persistido para recuperação. Ao voltar do segundo plano, restaurar os relógios e pedir conferência se a hora do aparelho mudou. Não salvar uma linha por segundo. Ocultar o relógio não o pausa. Pausar o replay nunca altera o jogo ao vivo.

### O que o recorte da Superliga permite reproduzir

| Cobertura | Comportamento |
|---|---|
| 5.269 pontos em 117 sets de 55 partidas | Início e fim associados pela sequência de vencedores. Play em velocidade real, pausa, barra e aceleração. Apresentar como intervalo registrado |
| 5.374 pontos sem associação segura | Mostrar placar e ações em ordem. Relógio indisponível, sem preencher com média |
| 8 penalidades | Mostrar a decisão no histórico sem duração de rally |
| 55.000 ações brutas | Há equipe, número, fundamento e efeito. Não há instante individual por toque. Exibir sequência, sem indicar que o toque aconteceu em um segundo específico |
| 235 sets | Todos têm duração no scout. As 56 súmulas disponíveis coincidem com os minutos registrados em 215 sets. Para os outros 20 identificar a fonte como scout |

O intervalo registrado não prova tempo exato de bola em jogo. Onze intervalos abaixo de 1 s e dois acima de 60 s foram destacados para revisão. São limites de triagem e não regras. O [jogo 25](raw/cbv_oficial/relatorios/2584887/sumula.pdf) registra 27, 36 e 38 minutos nos sets, mas o total impresso e as datas indicam 25 h 47 min. O demonstrador oculta o total duvidoso. O [jogo 52](raw/cbv_oficial/relatorios/2584913/sumula.pdf) informa 143 minutos no terceiro set. Preservar a informação e investigar o motivo antes de usá-la em recordes.

**Recursos futuros.** Ordenar por duração, filtrar rallies por atleta, fundamento, set, lado e revisão, comparar duração mediana por set com a cobertura da amostra, gerar mapa de sequência de saques e mostrar placar antes e depois da revisão. Exibir bola em jogo apenas nos trechos medidos. Para vídeo real, será necessário material autorizado e sincronização da gravação com os eventos, inclusive após cortes. O demonstrador não contém vídeo.

## 5. Onde o app precisa mudar

| Componente atual | Constatação | Entrega proposta |
|---|---|---|
| frontend/src/pages/Partida/indexPartida.tsx e components/BarraRegras.tsx | Contador local incrementado por segundo e iniciado ao confirmar escalação | Três relógios persistidos, preparação separada do início, recuperação após recarregar |
| components/PlacarHeader.tsx, utils/usePartidaAoVivo.ts e utils/eventosPartida.ts | Placar e escolha da ação dependem da interface | Capturar instantes antes dos modais, enviar intenção com identificador único e sincronizar a confirmação |
| modals/ModalSubstituicao.tsx | MAX_SUBS_POR_SET vale seis e o desconto de subsUsadas está comentado | Ler oito do perfil, contar por partida, set e equipe, separar líbero e validar também no servidor |
| modals/ModalAcao.tsx e ModalCartao.tsx | Erro e infração na mesma lista. Cartão exige jogador | Separar fundamento, causa e responsável. Incluir técnico, comissão e equipe |
| utils/cartoes.ts e usePartidaCalculos.ts | Vermelho simples inativa o atleta. Dois vermelhos implicam desqualificação. Amarelo é consultado por set | Registrar decisão explícita. No recorte, três atletas voltaram a participar no mesmo set após vermelho |
| packages/domain/index.ts e frontend/src/local/documento.ts | A rotação depende da lista de lados e a validação local trata amarelo como exceção | Passar só pontos válidos ao cálculo. Compartilhar saque, placar, rotação, conclusão e desfazer |
| backend/prisma/schema.prisma e backend/src/partidas/partidas.service.ts | Tipo e lado de ponto obrigatórios, horário usado na ordenação, gravação do evento e placar em operações separadas | Ordem persistente, hora real opcional, ocorrência independente, ponto ligado a rally ou penalidade, escrita transacional e revisão |
| frontend/src/pages/Torneio/TorneioClassificacao.tsx e TorneioOverview.tsx | Tabela e resumo usam resultados e conjuntos de parciais | Uma classificação compartilhada, validar cobertura dos sets, desempates e origem das estatísticas |
| frontend/src/local/storage.ts, sync.ts e backend/src/json.ts | Documento integral acima do limite de sincronização | Resumo do torneio e detalhes por jogo. Os pontos compactados sem espaços ocupam 11,6 MB, acima de 5 MB. Maior conjunto medido por partida tem 329 KB |

Os caminhos abreviados da tela são relativos a frontend/src/pages/Partida. Ver [modelo lógico](PLANO_MODELO.md) e [investigação de cartões e desafios](INVESTIGACAO_DECISOES.md).

## 6. Plano de entrada do campeonato no app

**Entrega A — campeonato navegável.** Criar um perfil Superliga 2026/27 e uma base de demonstração reproduzível. Separar no banco temporada, fase, calendário, set, ocorrência, rally, ação, ponto, sanção e revisão. Usar IDs da origem e ordem, sem depender de horário obrigatório. Escolher o armazenamento efetivamente lido pela instalação alvo. No modo local, criar o documento e detalhes de partida. No modo servidor, preencher a base relacional. Um seed Prisma sozinho não alimenta automaticamente o SQLite do app.

**Entrega B — leitura e replay.** Importar os jogos 1, 2 e 60 para cobrir caso comum, oito trocas e desempate com sanções. Conferir 187 pontos do jogo 1 e o primeiro ataque de Guarulhos. Testar duas revisões do ponto 74 do jogo de ID CBV 2584864. Em seguida, carregar o recorte completo numa cópia privada. Disponibilizar classificação provisória, histórico, relógios, filtros e indicação de qualidade.

**Entrega C — marcação oficial em ensaio.** Duplicar uma partida em branco mantendo equipes e escalações. Escrever os eventos com a nova interface e comparar, jogada a jogada, placar, rotação conhecida, autor e estatísticas. Isolar o ensaio do histórico oficial e da classificação. Só depois habilitar a operação dos próximos jogos.

**Entrega D — robustez e publicação.** Testar navegador e Android, modo avião, tela bloqueada, reinício, conflito entre aparelhos e gravação duplicada. Confirmar calendário, classificação, regulamento completo e tratamento das pendências. Validar com um apontador. Uma tela pública deve ser somente leitura e expor apenas dados esportivos necessários.

### Verificações de aceite

- Reexecutar a carga e obter os mesmos 12 times, 197 atletas, 61 resultados, 235 sets e 10.651 pontos. Não duplicar por reenvio ou por vínculo de sanção.
- Conciliar 5.923 ataques, 1.044 bloqueios, 484 aces, 3.192 erros e oito penalidades. As oito já integram os 3.200 erros oponentes na visão agregada da fonte.
- Separar as 242 pendências estatísticas dos jogos 2584907 e 2584912. Não transformar 20 hipóteses de infração em fatos. Não somar os 10.677 registros brutos de rally aos pontos consolidados.
- Para o calendário de 132 partidas esperado em turno e returno, confirmar Monte Carmelo como mandante contra Sada Cruzeiro. Não preencher a lacuna por dedução.
- Confirmar que o quinto set termina com dois de vantagem e que uma inversão de 25–23 para 24–24 reabre a disputa sem avançar de set. Uma repetição restaura saque e rotação.
- Conferir que o oitavo substituto regular é aceito, a nona troca regular é bloqueada, uma troca de líbero não consome a cota e uma penalidade ao técnico não cria atleta fictício.
- Reabrir a partida durante um tempo e recuperar os relógios corretos. Um período sem marcação fica desconhecido. A tela mostra a cobertura e mantém disponíveis os pontos sem Play.

### Arquivos de apoio

O [plano anterior de migração](PLANO_MIGRACAO.md) permanece como referência de riscos e testes. Com o reset autorizado para a futura base de desenvolvimento, as etapas de conversão do legado são opcionais. O demonstrador externo pode ser regenerado com python -B gerar_replay.py e verificado com python -B verificar_replay.py, com PyMuPDF e Playwright/Chromium instalados. Esses scripts não inicializam o sistema.
