# Conferência de pontos da Superliga Masculina A 2026/27

O recorte contém 61 jogos, 235 sets e 10.651 pontos. A versão para revisão é [eventos_auditados_cbv.json](out/eventos_auditados_cbv.json). O arquivo eventos_cbv.json continua sendo a entrada original. Não some os dois. Nenhum dado foi gravado no banco.

## O que a evidência permite afirmar

As [regras FIVB 2025–2028](https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf) distinguem bola no chão adversário, falta adversária e penalidade adversária (6.1.1). Faltas simultâneas de adversários levam à repetição (6.1.2). A advertência amarela não dá ponto. A penalidade vermelha dá ponto e saque. Expulsão e desqualificação têm sinais próprios (21.3 e 21.6). Atraso tem escala separada (16.2).

O [relatório de exemplo](raw/cbv_oficial/relatorios/2584863/relatorio.pdf) agrupa pontos ganhos em saque, ataque, bloqueio e erro do oponente. O [scout da mesma partida](raw/cbv_oficial/2584863.json) separa ação e avaliação, como descreve a [VolleyStation](https://blog.volleystation.com/scouting-without-codes-volleystation/). A correspondência abaixo foi testada neste campeonato. Não foi localizado um dicionário público completo que garanta a interpretação de todos os códigos em qualquer competição.

| Código decisivo | Pontos | Interpretação e limite |
|---|---:|---|
| A# | 5.923 | Ataque vencedor. B/ posterior não transfere a autoria. |
| B# | 1.044 | Bloqueio vencedor. Ataque bloqueado é uma coluna própria no PDF. |
| S# | 484 | Ace. R= posterior não gera outro ponto. |
| S= | 2.000 | Erro de saque. Não identifica rede, bola fora ou infração de execução. |
| A= | 912 | Erro de ataque. A causa exata requer evidência adicional. |
| B= | 129 | Erro associado ao bloqueio. Não prova toque na rede. |
| E= | 96 | Erro associado ao levantamento. Não prova dois toques ou condução. |
| F= | 54 | Outros registros com F= sem penalidade comprovada. Preservar o código. |
| D= | 1 | Erro associado à defesa. Causa específica desconhecida. |
| F= com penalidade | 8 | Vermelho confirmado na súmula e no evento de sanção. |

A causa regulamentar deve ser independente do fundamento, do efeito e de quem recebeu a sanção. As regras 7, 8, 9, 11, 12, 13 e 14 cobrem posição e rotação, limites da quadra, contatos, rede, saque, ataque e bloqueio. Não preencher infração por dedução a partir da posição, do código ou do motivo de um desafio. O campo infracaoRegulamentar fica nulo quando não há decisão específica. Os 280 erros B/E/F/D não têm subtipo correspondente seguro no enum atual. Os PDFs também não discriminam esses quatro grupos por jogador.

## Como interpretar a auditoria

Em [conferencia_relatorios_cbv.json](out/conferencia_relatorios_cbv.json), cada chave contém nível, lado, índice de set (começa em zero) ou camisa, e métrica. A chave de partida é partidaCbvId. As comparações por atleta abrangem o jogo inteiro. Por set são conferidos os quatro grupos de pontos e os erros de saque e ataque de cada lado. A soma das camisas é verificada contra os sets. Para quatro PDFs vetoriais, o leitor identifica os contornos dos dígitos e verifica os totais impressos. O leitor é específico deste layout.

- AGREGADOS_COMPATIVEIS — 10.401 pontos compatíveis com os totais disponíveis. Dois autores trocados em rallies diferentes podem preservar os mesmos totais.
- SUMULA — 8 pontos vinculados pelo set, lado, placar anterior e sancionado. A coluna de penalidade da súmula determina o alvo. O código de jogador do scout pode ser zero ou divergir. Use penalidade e sancao, preservando acaoDecisiva como registro bruto. Três penalidades foram de técnicos e cinco de jogadores. Para reproduzir o relatório estatístico, conte esses pontos junto de erro adversário, uma única vez.
- PDF_INCOMPATIVEL — os 200 pontos de [Minas × Renata](https://cbv.com.br/jogo/2584907) ficam fora das comparações. O [PDF publicado](raw/cbv_oficial/relatorios/2584907/relatorio.pdf) é de Sancor Seguros × Paulistano Barueri. A [súmula](raw/cbv_oficial/relatorios/2584907/sumula.pdf) confirma as parciais do scout.
- PARCIAL_DIVERGENTE e DIVERGENCIA — os 42 pontos do quarto set de [Montes Claros × Minas](https://cbv.com.br/jogo/2584912) estão sinalizados. A [súmula](raw/cbv_oficial/relatorios/2584912/sumula.pdf) confirma 17–25. O [relatório](raw/cbv_oficial/relatorios/2584912/relatorio.pdf) indica 18–25 e oito erros adversários a favor do mandante, contra sete no scout. Os sete recebem DIVERGENCIA por pertencerem ao grupo. Não há base para inventar um oitavo ponto.

[Pendências](out/pendencias_cbv.json) lista os 242 pontos desses dois casos. Nas 56 súmulas disponíveis, as 215 parciais coincidem com o scout. As outras cinco fichas não publicaram súmula. Os IDs estão no resumo. O PDF não certifica a ordem individual dos rallies. As três diferenças intermediárias com o Sofascore continuam registradas em sets_cbv.json.

## Reprodução

Execute na pasta após gerar os arquivos conforme README_cbv.md. A primeira linha instala a dependência isolada e a segunda reaproveita os PDFs existentes. Para auditar offline com o cache e a dependência já presentes, execute apenas as duas últimas linhas.

~~~powershell
python -m pip install --target .pdf_lib pymupdf==2.3
python baixar_relatorios.py
python auditar_relatorios.py
python -m unittest test_cbv test_relatorios
~~~

Os testes de regressão fixam o recorte atual. Ao incluir novas rodadas, revise as contagens e investigue novas diferenças antes de atualizar as expectativas.
