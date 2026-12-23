# Superliga Masculina A 2026/27

Execute nesta pasta com Python 3.10 ou superior. A coleta usa curl_cffi e beautifulsoup4 (testados com 0.17.1 e 4.13.4). Para reprocessar o cache, pule a primeira linha.

~~~powershell
python baixar_cbv.py
python gerar_eventos_cbv.py
python -m unittest test_cbv
~~~

A [tabela do OTD](https://www.olimpiadatododia.com.br/volei/777165-tabela-superliga-masculina-volei-2026-27/) fornece as páginas que apontam para as fichas da CBV. O coletor lê o widget público da VolleyStation e reutiliza os arquivos em raw/cbv_oficial. Para atualizar uma partida corrigida, mova o JSON do seu ID CBV para fora dessa pasta antes da coleta. O protocolo do widget pode mudar.

O conversor precisa de times.json, partidas.json e eventos_originais.json em out. Para novas rodadas, atualize essas entradas também. O vínculo exige mandante, visitante e todas as parciais iguais. Confira auditoria_cbv.json antes de importar, pois jogos sem correspondência ficam fora da saída.

## Importação futura

- Use jogadores_cbv.json como cadastro por timeSlug e codigoCbv. O nome mais longo é o principal. elencos_cbv.json preserva camisa e nome por partida. Os códigos são independentes dos IDs do Volleybox e do banco. Resolva jogadorId durante a importação.
- Use eventos_cbv.json como única sequência de pontos. A chave é partidaExternalId e ordem (a partir de 1). indiceSet começa em 0. O placar vem de scoutData. Para erros, o responsável pertence ao outro time e fica em responsavelErroCodigoCbv. Os subtipos só são definidos para saque e ataque.
- Em acoes, home é mandante, away é visitante e player é a camisa. S indica saque, R recepção, E levantamento, A ataque, B bloqueio, D defesa e F bola fácil. O conversor prioriza S#, A# e B# do vencedor. Na ausência destes, usa a ação final com efeito = do adversário.
- sets_cbv.json contém formação, horários, ordens divergentes do Sofascore e eventos originais da súmula. Cada registro pode conter várias ações. Não some os rallies da súmula aos pontos. O relógio só é associado quando todos os vencedores do set coincidem na mesma ordem.
- enriquecer_eventos.py gera simulações e altera jogadores.json. Ele não participa deste fluxo.
