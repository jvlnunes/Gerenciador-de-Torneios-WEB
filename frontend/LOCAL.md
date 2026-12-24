# VolleyHub Local

## Torneios na versão 1.7

Em **Meus torneios**, o Android lê somente os torneios da sessão atual no SQLite. Na web, entram os torneios que a conta organiza e os vinculados pelo aplicativo. Administradores podem expandir a seção de administração para consultar os demais.

**Torneios públicos** usa `GET /torneios/publicos` no site e no aplicativo. A lista atualiza a cada 30 segundos enquanto visível e a tela do espectador consulta a partida em andamento a cada 5 segundos. No Android, entre como convidado para consultar sem conta. Sem conexão, a lista oferece a cópia local da Superliga. Os IDs com prefixo `web-` representam consultas remotas no aplicativo e não entram na sincronização pessoal.

Para publicar um torneio criado no portal, abra **Configurações → Informações básicas → Editar → Mostrar em Torneios públicos**. A publicação controla a inclusão na lista. O compartilhamento de um link direto continua sujeito às regras de cada rota da API. Torneios salvos como documentos do dispositivo não são publicados por essa opção.

Antes de distribuir a versão, aplique a migração `20261223000000_superliga_publica` e verifique a resposta da API. Confirme também a disponibilidade do APK no destino do redirecionamento de downloads antes de anunciar a atualização.

O build padrão usa a API existente. O modo offline carrega .env.offline com VITE_MODE=local. Os dados ficam separados por aplicativo ou origem do navegador. Escolha Entrar ou Continuar como visitante. O login inicial exige conexão. Os torneios anteriores ficam disponíveis no acesso de visitante.

## Teste no Windows

Na pasta frontend, com Node 22, execute npm ci --legacy-peer-deps se necessário. Use npm run dev:local e abra o endereço exibido. Mantenha a mesma porta para acessar o mesmo IndexedDB. O servidor Vite entrega a interface no navegador. O APK já contém esses arquivos.

Execute npm run test:local para rodar os testes do domínio e da persistência com sql.js e IndexedDB simulado.

## Gerar APK de teste

Com JDK 21 e Android SDK 36 configurados em JAVA_HOME e ANDROID_HOME, execute em frontend no PowerShell.

    npm run android:sync
    Set-Location android
    .\gradlew.bat assembleDebug

O arquivo é app/build/outputs/apk/debug/app-debug.apk. A versão de teste usa com.volleyhub.local e a chave de depuração da máquina. Preserve os dados exportando antes de desinstalar ou limpar o armazenamento.

## Roteiro em modo avião

1. Na página inicial, toque em Entrar e em Continuar como convidado. Crie um torneio normal com uma fase e dois times. Cadastre seis jogadores em cada time.
2. Crie uma partida entre eles e inicie o aquecimento. Confirme os seis titulares por lado e o saque. Para trocar posições, toque no jogador e depois no destino.
3. Registre pontos em ambos os lados e anule o último ponto. Feche e reabra o aplicativo e confira o placar.
4. Termine os sets e confirme o encerramento. Confira o resultado na classificação.

## Limites

O Drizzle grava um documento JSON por torneio em SQLite. A implementação lê os documentos a cada operação e prioriza testes pequenos. O painel de fases e grupos mantém dados auxiliares em localStorage, incluídos na exportação. Sem importação, racha, recuperação em uma nova instalação ou distribuição de produção. Use as regras do torneio para a pontuação. Não há regras diferentes por fase no modo local.

## Envio de torneios

O app grava no SQLite primeiro. Envia uma cópia JSON por torneio (até 5 MB por requisição) ao abrir o acesso correspondente, após edições, ao recuperar a conexão ou foco e a cada minuto enquanto aberto. A exclusão deixa apenas a revisão no servidor. A opção Trocar acesso preserva a fila de cada perfil. Volte ao perfil com pendências para concluir. O visitante é compartilhado entre pessoas que usam a mesma instalação.

No backend, revise as migrações pendentes com npx prisma migrate status antes de aplicar npx prisma migrate deploy no ambiente escolhido. Publique a API atualizada. Configure JWT_SECRET e, se usar CORS_ORIGIN, inclua https://localhost para Android e a origem exata do Vite. A tabela TorneioOffline separa as cópias de visitante e conta por origem. A web mostra os torneios vinculados na lista normal do titular e do administrador. Apenas o administrador acessa a aba Torneios sem vinculação.

No navegador, o padrão é http://localhost:3000. O APK usa https://srvtorneios.curl-sargas.ts.net. Para substituir apenas o destino Android inclua VITE_ANDROID_API_URL=https://seu-servidor em frontend/.env.offline.local e execute npm run android:sync antes de compilar o APK. A URL do servidor é definida no build. A sessão usa localStorage nesta versão de teste. Evite dados sensíveis e aparelhos compartilhados.

Teste com dados fictícios. Crie um torneio offline, confira o envio pendente e retome a rede. Verifique na tabela TorneioOffline se há uma linha com usuarioId nulo para o visitante, edite o placar e confira se a revisão da mesma linha aumentou. A mensagem Em dia indica ausência de pendências locais.

## Atualização 1.4

Antes de editar pela web, exporte um JSON e confirme que o tablet está em dia. Aplique a migração 20261213010000_edicao_web e publique a API. Atualize o APK sobre a instalação anterior, mantendo a assinatura e os dados. Não desinstale o aplicativo. A versão 1.2 não recebe edições da web e seus envios ficam bloqueados após uma edição pelo portal.

Para testar, abra a Copa teste em Torneios sem vinculação como administrador, altere o nome de um time, toque no ícone Sincronizar ao lado do seletor de tema no tablet e em Atualizar tela. Confira o nome, faça uma alteração no tablet e recarregue a página web após o envio.

Cada instalação consulta os torneios que já existem no seu SQLite. Os torneios criados originalmente no portal continuam no fluxo web. As alterações feitas com conexão são gravadas com verificação de revisão. Em caso de edições concorrentes, recarregue a web se ela rejeitar uma alteração. No aplicativo, escolha qual torneio inteiro preservar. Os dados das duas versões não são mesclados. Exporte a cópia local antes de resolver um conflito. A exclusão também é propagada.

## Publicar versões a partir da 1.5

Aumente versionCode e versionName em android/app/build.gradle. Em frontend, execute npm run android:sync e compile assembleDebug com a mesma chave. Volte a frontend e execute npm run android:preparar. Esse comando copia o APK para downloads e grava a versão anunciada pela API em backend/src/android-release.json. Execute npm run build e publique o site com o arquivo antes de atualizar a API da EC2. Não use este fluxo de depuração para distribuição de produção.

A engrenagem consulta GET /app/android na abertura e ao recuperar a rede, com cache de até uma hora. Verificar atualizações ignora o cache. Uma versão com código maior habilita o download pelo domínio do Amplify. O Android solicita a confirmação da instalação. No primeiro upgrade da versão 1.4, use o link do site.
