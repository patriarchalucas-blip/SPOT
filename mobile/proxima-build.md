# Fila da próxima build do iPhone

Build nova só quando valer a pena (pedido do Lucas, 30/09/2026): a cota grátis
da Expo acabou em 29/09 depois de 16 builds em poucos dias. Mudança no site
(`index.html`, `functions/`) NÃO entra aqui — vai pro ar no push e já aparece no
app. Só entra o que é do app nativo: `mobile/*.js`, `app.json`, `eas.json`,
biblioteca nativa.

Antes de compilar: `npx eslint .` e `npx expo export --platform ios` em
`mobile/`, e conferir esta lista inteira. Depois de compilar, mover os itens
pra "Já compilado".

## Na fila

> **24/12/2026: build 30 (1.0.6) MANDADA PRA REVISÃO às 19:20** (o Lucas: "Manda pra
> revisão"; WAITING_FOR_REVIEW; lançamento automático ao aprovar). **Nada de EAS
> Update pra 1.0.6 até sair da revisão.** Novidades: widgets na tela de início
> e o mapa na tela de início. No TestFlight desde a mesma tarde (o Lucas: "Build nova e revisão";
> EAS build `a9d4bc53-d454-41dd-9bde-afb922dc0f0e`, commit `915324d`, envio
> `d4250252`; a Apple processou em 2 minutos, VALID). Rodou SEM perguntas
> (`--non-interactive` com `EXPO_APPLE_TEAM_ID` e `EXPO_APPLE_TEAM_TYPE` no
> ambiente): as credenciais do app e do widget já estavam na Expo. É a build 29
> mais o que entrou depois: os pedidos de permissão em inglês (item abaixo) e
> o widget que esquece a conta ao sair. **É esta que vai pra revisão**, depois
> do OK do Lucas no texto de novidades (`_local/app-store-connect/enviar-1.0.6.cjs`,
> preparado e não rodado). Depois do envio: nada de EAS Update até sair.

- **22/12/2026, pedidos de permissão do iOS em inglês** (`app.json` → `locales`,
  `mobile/locales/en.json` e `pt.json`): câmera, fotos e localização apareciam em
  português pra quem usa o iPhone em inglês. Só vale com build nova.

> **21/12/2026: build 29 (1.0.6) PRONTA: disparada às 19:29, compilou de primeira
> às 19:35** (pedido do Lucas: "dispara a build agora"; EAS build `5489b3b3-817b-446f-bf7c-018d99cf7051`, a partir do
> commit `d264464` + a versão). Leva os quatro widgets (SpotAI, Adicionar, Spot,
> Mapa) e tudo que já estava no código. **O `app.json` agora diz 1.0.6: `eas
> update` sai só pra runtime 1.0.6.** Pra quem está na 1.0.5 ou na 1.0.4, update
> precisa ser publicado com a versão de volta no `app.json` (só na hora, sem
> commit). **No TestFlight desde 21/12 às 22:51** (o Lucas: "Manda pro TestFlight";
> envio EAS `3b7e283d`; a Apple processou em 3 minutos: VALID, liberada pros
> testadores internos). **24/12: o Lucas instalou pelo TestFlight e os quatro
> widgets "apareceram certo" no iPhone** (mapa, fontes e ícones incluídos; os
> toques um a um ele não detalhou). NÃO enviada pra revisão ainda.
> - Conferido no registro da compilação: as 4 fontes copiadas pra extensão, o
>   catálogo de ícones dela compilado (`Assets.car`), o pacote JS do widget
>   copiado, a extensão assinada com o perfil novo, sem erro. Se o widget
>   DESENHA certo, só o iPhone mostra.
> - Os números 25 a 28 foram gastos por tentativas que pararam nas credenciais
>   (cada tentativa sobe o número antes de conferir). Não atrapalha.
> - **Como foi a primeira build com extensão (pra não repetir o caminho):**
>   sem perguntas (`--non-interactive`) NÃO passa na primeira vez de um alvo
>   novo: a Expo exige confirmar o certificado no alvo. E a chave da App Store
>   Connect guardada na Expo não consegue criar nem ligar o **App Group**: isso
>   a Apple só deixa com login da conta. O que funcionou: (1) no site da Apple
>   (Identifiers), criar o App Group `group.app.meuspot.spot` e marcar nos dois
>   identificadores, `app.meuspot.spot` e `app.meuspot.spot.ExpoWidgetsTarget`
>   (o Lucas logou; os cliques fui eu); (2) rodar `eas build` no Terminal COM
>   perguntas e com a chave no ambiente (`EXPO_ASC_API_KEY_PATH`,
>   `EXPO_ASC_KEY_ID`, `EXPO_ASC_ISSUER_ID`, `EXPO_APPLE_TEAM_ID=JULM2M3YJJ`,
>   `EXPO_APPLE_TEAM_TYPE=INDIVIDUAL`): sem Apple ID, só "Y" pra refazer o perfil
>   do app, reusar o certificado e gerar o perfil do widget. As credenciais dos
>   dois alvos ficaram na Expo: as próximas builds voltam a rodar sem perguntas
>   (com `EXPO_APPLE_TEAM_ID` no ambiente).
> - Compilada a partir de uma cópia limpa do GitHub (`git worktree`), porque a
>   pasta de trabalho tinha mudança aberta de outra sessão no `App.js` (a folha
>   do site por cima da aba nativa): ela NÃO está nesta build. É só JS: pode ir
>   por EAS Update pra 1.0.6 depois.

> **21/12/2026: build 24 (1.0.5) no App Store Connect / TestFlight (envio EAS `d0c69120`), **mandada pra revisão em 21/12 às 14:33** (WAITING_FOR_REVIEW; nada de EAS Update até sair da revisão)** (pedido do Lucas, EAS build
> `3e5c177e-3fe1-48a4-a16f-b854b94ccb78`, commit `1a41fc1`). Leva TUDO que está
> no código: ruas da cidade (`react-native-maps`), abertura escura
> (`expo-splash-screen`), Expo alinhado (57.0.34) e o que já tinha ido por EAS
> Update. **Desde o commit `012f650` o `app.json` diz 1.0.5: `eas update` sai
> só pra runtime 1.0.5.** Pra quem ainda está na 1.0.4, update precisa ser
> publicado com a versão 1.0.4 de volta no `app.json` (só na hora, sem commit).
> Contrato renovado em 21/12 (o License Agreement novo travava a API com 403).

- **Widgets da tela de início: SpotAI, Adicionar, Spot (abas + Trilha) e Mapa**
  (21/12, o Lucas escolheu na prancha claude.ai/artifact/VaGWBEeq8sPkhYDHMrNKjX:
  D, G, H e J). FEITO NO CÓDIGO, **pede BUILD 1.0.6**: bibliotecas nativas novas
  `expo-widgets` 57.0.28 e `@expo/ui` 57.0.26, e o plugin no `app.json` cria
  uma EXTENSÃO no app (`app.meuspot.spot.ExpoWidgetsTarget`) e o grupo
  `group.app.meuspot.spot`, por onde o app entrega os desenhos pra ela.
  - **SpotAI**: pequeno, a pilha com brilho e "Pergunte ao SpotAI"; médio,
    Trilha + SPOT, a pílula e o "+".
  - **Adicionar**: pequeno, o "+" e "Adicionar spot"; médio, Spot · Cidade ·
    País (cada um abre direto o seu caminho da folha do "+").
  - **Spot** (nome `Abas` no código): pequeno, só a Trilha; médio, Trilha +
    SPOT, Você · Hotspots · Explorar · Listas e o "+".
  - **Mapa**: só o mapa, de borda a borda, sem nada escrito. Médio, o mundo;
    pequeno, o lado do mundo onde a pessoa mora (três janelas quadradas do
    mapa; vale a que pega a terra de casa: `widgetMapa.js`). O widget não
    desenha caminho, então o mapa é IMAGEM gerada pelo app: `GeradorDoMapa.js`
    monta o mapa (mesmos contornos, cores e halo da aba Você) num canto
    invisível, pede o PNG ao `react-native-svg` (`toDataURL`), grava na pasta
    dividida com a extensão (`expo-file-system`, que já vinha dentro do Expo e
    agora está no `package.json`) e avisa o widget. Só refaz quando mudam os
    países ou a casa; antes disso o widget mostra a Trilha. Toque abre a Você.
  - Arquivos: `widgetDesenhos.js` (o kit que os três dividem + os desenhos),
    `widgets.js` (a guarda), `widgetLinks.js` (`spot://spotai`, `mais`,
    `novo/<spot|cidades|paises>`, `aba/<aba>`), `App.js` (a ação espera o
    site sair do login; aba troca pela casca), `idioma.js` (inglês).
  - **Guarda da 1.0.5:** os desenhos só carregam com runtime ≥ 1.0.6
    (`temWidgets`), então EAS Update pra 1.0.4/1.0.5 segue seguro.
  - **Na hora da build:** subir `version` do `app.json` pra 1.0.6 (não antes).
    É a primeira build com extensão: a EAS precisa criar na Apple o
    identificador da extensão, o grupo e o perfil dela. NÃO SEI se a chave da
    API guardada na Expo basta ou se vai pedir o login da Apple (que esta
    máquina não alcança): conferir no começo da build, antes de gastar a fila.
  - **Fontes e ícones do app dentro do widget**: a extensão é outro pacote e
    não tinha Archivo, Cinzel nem os ícones. O plugin
    `plugins/recursos-do-widget.cjs` (no `app.json`, ANTES do `expo-widgets`)
    copia os quatro .ttf (UIAppFonts no Info.plist dela), monta o catálogo
    `Assets.xcassets` com os PNG de `assets/widget/` e põe tudo na fase
    "Resources" do alvo. Os PNG saem de `node ferramentas/icones-do-widget.mjs`,
    que lê os caminhos do `ICONS` do site (mudou ícone ou a cor do destaque:
    rodar de novo). ENSAIADO nesta máquina numa cópia descartável (montagem
    do projeto do iPhone com os plugins de verdade): arquivos, Info.plist,
    catálogo e projeto do Xcode saem certos, e montar duas vezes não duplica.
    O que o ensaio NÃO prova é o Xcode compilando e o iPhone achando fonte e
    imagem: fonte não achada cai na do sistema, imagem não achada fica em
    branco (não quebra). O "+" e o brilho da pilha são símbolos do sistema.
  - **Instalação consertada (21/12):** o `@expo/ui` puxava sozinho um
    `react-dom` 19.3 que não casa com o `react` 19.2 do app, e a instalação
    seguinte já recusava (ERESOLVE): a build ia parar no `npm ci`. Agora o
    `react-dom` está fixo em 19.2.3 no `package.json` (o app não usa; é só pra
    a conta fechar). `npm ci --dry-run` passa.
  - **Não visto rodando** (Windows, sem simulador). Passou: `eslint`,
    `expo export`, `tests/widget.test.mjs` e um ensaio dos desenhos com
    componentes de mentira (os três montam nas duas medidas, em português e
    inglês). Conferir no iPhone: os três aparecem na galeria ("SpotAI",
    "Adicionar", "Spot"); a pilha e a Trilha no lugar (são elipses
    posicionadas à mão); título em Archivo condensada e "SPOT" em Cinzel (e
    não na fonte do iPhone); os sete ícones aparecem; a pílula, os três
    cartões e as quatro abas dividindo a largura por igual; cada toque
    (pequeno inteiro, pílula, "+", Spot/Cidade/País, cada aba) com o app
    fechado E em segundo plano; o texto em inglês; os widgets ficam vazios
    até o app abrir uma vez depois de atualizar.
  - **O mapa é a parte mais incerta sem iPhone.** O desenho e as janelas
    foram ensaiados aqui (as mesmas camadas, em SVG: batem com a prancha; São
    Paulo cai nas Américas, Lisboa no meio, Tóquio na direita). O que só o
    iPhone mostra: o PNG sair de um mapa invisível; a gravação na pasta
    dividida; o widget abrir a imagem pelo endereço do arquivo e esticar sem
    cortar; o mapa trocar ao marcar um país novo (abrir o app, esperar uns 4 s
    e olhar o widget). Se ficar só a Trilha, um desses passos falhou.

- **Tela de abertura do iPhone escura** (10/12, pedido do Lucas): era branca
  porque no Expo 57 o `splash` do app.json não faz nada sozinho — quem gera a
  tela é o pacote `expo-splash-screen` (instalado agora) e ele SÓ lê o que vai
  como opção do plugin em `plugins` (sem opção, cai no `#ffffff`). Agora:
  `#072019` (o fundo da `Abertura.js`, pra a passagem não piscar) e
  `assets/splash.png` da mesma cor (sem desenho: quem desenha é a Abertura).
  Conferido no `prebuild` do Android (o do iPhone não roda no Windows):
  `splashscreen_background #072019`. **Pede BUILD** (biblioteca nativa nova),
  com versão nova (1.0.5) pra App Store — e aí o runtime vira 1.0.5: EAS
  Update depois disso tem que ir pros dois runtimes enquanto houver gente na
  1.0.4. O pacote JS não importa o módulo, então EAS Update pra 1.0.4 segue
  seguro.

> **13/10/2026: foi por EAS Update** (canal production, runtime 1.0.4, update group `a7b3d614-9fcf-4b74-9afc-b6bac8ec3cf0`) tudo que era só JS desta lista: abas em inglês (idioma.js), "% do mundo" inteiro, ProtecaoDaAba, tirarAviso, toque na notificação com o pacote, aviso nativo no sistema F e o "Adicionar spot" a menos em Viagens. Quem está na 1.0.4 recebe na próxima abertura (ou na seguinte). A próxima BUILD ainda precisa levar isso tudo junto (já está no código).

- **Casca pede a permissão de localização** (23/10, Explorar v3): o estado "sem localização e sem cidade" tem um botão "Permitir", mas a casca de hoje só LÊ a posição (`pedir-local`, nunca pergunta). Falta em `App.js` ouvir `{tipo:'pedir-permissao-local'}` → `Location.requestForegroundPermissionsAsync()` e responder como o `pedir-local`, e anunciar `window.cascaPedeLocal=true` no `injectedJavaScriptBeforeContentLoaded`. Aí o site liga o botão dentro do app (`exmPodePedirLocal`). Só JS: pode ir por EAS Update. Quem já recusou não é perguntado de novo (o iOS também não deixa).
- **App em inglês nas abas nativas** (13/10, pedido do Lucas): `mobile/idioma.js` (`t()` + dicionário dos textos fixos), `t()` em TelaViagens/TelaAmigos/TelaExplorar/BarraDeAbas/App, e `App.js` ouve `{tipo:'idioma',lang}` do site. Só JS: pode ir por EAS Update. Os textos que o site manda nos pacotes já chegam traduzidos (i18n/motor.js) mesmo nas builds antigas; o que muda com a build é só o texto FIXO das abas (títulos, botões, vazios). Lint ok, `expo export` ok.
- **"Você conheceu N% do mundo" sempre inteiro** (`TelaViagens.js` `fracaoDoMundo`, 13/10, o Lucas: a Natália via "5,6%", tem que ser "6%"). Só JS: pode ir por EAS Update. O site já está inteiro.
- **Proteção das abas nativas** (`App.js` `ProtecaoDaAba`, 11/10, auditoria): se uma Tela*.js quebrar com dado inesperado do site, ela sai da frente e o site aparece no lugar, em vez de derrubar o app em todas as builds. Volta a tentar quando o site recarrega.
- **Aviso nativo some no tempo certo** (`App.js` `tirarAviso` com useCallback): cada mensagem do site reiniciava os 3,5 s.
- **Ainda não feito (da auditoria nativa):** "puxar pra atualizar" na Viagens nativa sem dados; chave dos cards com a foto (`TelaAmigos.js:447`, `TelaExplorar.js:379`, card da casa); `WKAppBoundDomains` pro app abrir sem internet (e o service worker rodar).

- **Toque na notificação repassa o pacote pro site** (`App.js` `aoTocar`/`aplicarToque` → `window.aoTocarNotificacao`, 09/10): comentário abre o spot comentado (o seu ou o do amigo). O servidor já manda `spot` no `data` e o site já tem a função; falta só a casca nova. Casca antiga segue indo pra aba Amigos.
- **Aviso nativo no sistema F** (`App.js` `estilo.aviso*` e `faixaSemSinal`, 09/10): tinta, raio 14, sem borda/sombra/vermelho, igual ao `.toast` do site. A duplicação (site + casca ao mesmo tempo) já foi resolvida no site (`abaNativaNaFrente`).
- **"Adicionar spot" do fim da lista de Viagens saiu** (`TelaViagens.js`, 09/10, o Lucas: repetia o "+" do topo). Feito no código; pode ir por EAS Update (só JS). (A ideia de o site desenhar Viagens/Amigos foi descartada pelo Lucas em 09/10; `App.js` voltou ao que estava.)

- Ainda só com app novo (revisão de 06/10):
  - **Páginas /c/ e /l/ usarem spot://** no botão — só quando a build 21 estiver na maioria (as antigas não entendem o esquema).
  - **Sem internet o app não abre** (PROVÁVEL): WKAppBoundDomains ou tirar a promessa de offline.
  - **Cidades visitadas 10b** na lista nativa; botão "+ Adicionar" com o texto "Adicionar".

- ~~Abas Viagens e Amigos nativas no desenho novo~~ — **decidido 09/10: ficam como estão** (o Lucas viu o comparativo: a diferença era só a lista de viagens em linhas e a busca de amigo no topo; "não vejo motivo"). Nem site desenhando, nem reescrita.
- Depois da 1.0.2 aprovada: tirar o modo "spots" da tela Lista (lista geral).
- **Mapa da Você: contorno 50m + "vivo"** (17/12, `mundo.js`, `MapaMundi.js`,
  `rotulos.js`, `TelaViagens.js`): fronteira em fio, países que respiram,
  cidades que piscam e soltam onda. Só JS e `react-native-svg` que já existe.
  **17/12: foi por EAS Update** (canal production, runtime 1.0.4, iOS, update
  group `ad0704ec-94c4-4f26-acd0-00d82d65d123`), com o OK do Lucas. A próxima
  BUILD leva junto (já está no código). NÃO foi visto rodando antes.
  20/12: as luzes das cidades saíram (o Lucas não gostou); fica o halo.
- **Ruas da cidade no mapa da Você** (20/12, o Lucas escolheu "Ruas, com
  build"). FEITO NO CÓDIGO, **pede BUILD**: biblioteca nativa nova
  `react-native-maps` 1.27.2 (Apple Maps, sem chave nem custo; nada no
  `app.json`, sem plugin). `MapaDeRuas.js`: tocar no nome da cidade (zoom ≥
  1,8) ou pinçar além do zoom máximo em cima dela abre o Apple Maps escuro,
  sem ponto de interesse, com os NOMES dos spots de Fui (sem ponto, nota maior
  escolhe lugar primeiro); tocar no nome abre a ficha (`acao('spot')` →
  `openPlace`); pinçar pra fora volta pro mundo. O site manda `spotsNoMapa`.
  - **Guarda da 1.0.4:** o módulo só carrega com runtime ≥ 1.0.5
    (`temMapaDeRuas`, `Updates.runtimeVersion`), então EAS Update pra 1.0.4
    segue seguro: lá nada aparece.
  - **Na hora da build:** subir `version` do `app.json` pra 1.0.5 (o runtime
    segue a versão). NÃO subir antes: todo EAS Update iria só pra 1.0.5 e quem
    está na 1.0.4 deixaria de receber. Depois da build, update vai pros dois
    runtimes enquanto houver gente na 1.0.4.
  - `npx expo install --check` acusa expo-location, expo-notifications e
    expo-updates atrás da versão esperada (de antes): alinhar antes da build.
  - Não visto rodando (Windows, sem simulador). Conferir no iPhone: a pinça
    além do máximo, o toque no nome da cidade, os nomes não se sobrepondo e a
    volta pinçando pra fora.

## Já foi na build 23 (08/10, 1.0.4)

- **Ponto verde na aba Amigos** com pedido de amizade esperando (`BarraDeAbas.js` prop `pontos`, `App.js` mensagem `{tipo:'pedidos',n}`). Substitui a Atividade abrindo sozinha (o Lucas: "não escala, o Instagram não funciona assim").
- **Placar 15a** (`TelaViagens.js`, handoff `mapa.zip`/placar.md): o anel saiu; "Você conheceu / N% do mundo" entre o mapa e o card; três colunas iguais.
- **Amigos** (`TelaAmigos.js`): Enviados mostra "Esperando aceitar · @ · cidade · spots"; vazio de quem só enviou diz "Pedido enviado · esperando aceitar" (antes "1 pedido de amizade"); busca "Buscar pelo nome ou @".

## Já foi na build 22 (07/10, 1.0.3) — aprovada em 08/10

- **"+" no topo da aba Viagens** (`TelaViagens.js`, ao lado do avatar → `acao('novoLugar')`). O "Adicionar spot" ficava só no fim da tela, depois de todas as viagens; o Lucas reclamou que "arrumamos e não mudou nada" — a arrumação de 05/10 tinha sido só no site, e a aba Viagens do iPhone é nativa.

## Já foi na build 21 (06/10, 1.0.2)

- Foto da pessoa no card grande do feed (`CardDeVisita`).
- `conviteDoLink` aceita `spot://c/<código>` e `spot://salvar/<código>.<id>`.
- Troca de conta: `setDadosDaTela({})` no `onLoadStart`.
- Amigos carregando com puxar-pra-atualizar.
- Pedido recebido com @ / "Mora em · N spots" (`recebidos[].detalhe`).

## Já foi na build 20 (05/10, 1.0.2)

- **Foto do amigo no feed de Amigos** (`TelaAmigos.js`): o Avatar nativo só desenhava iniciais; agora recebe `foto` (o site já manda em `pessoaPraTela`).
- **Botão "Atividade" no topo da aba Amigos** (`TelaAmigos.js`, `acao('atividade')` → `abrirAtividade`), com o ponto verde de `dados.atividadeNova` — feito no código.
- **Anel do placar** (`TelaViagens.js`): o "12%" descia em cima do "de 195" no iPhone (print do Lucas, 05/10). Linha de base fixa pra cada texto, sem alignmentBaseline/dy — conferido desenhando o mesmo SVG.
- ~~Placar com continentes~~ — reprovado pelo Lucas (05/10); o placar continua países · cidades · spots.
- **Pendente de decisão do Lucas:** a aba Viagens e a aba Amigos nativas ainda têm o desenho antigo (sem "Onde você mora" em card, sem lista em linhas, sem busca de amigo, sem Atividade). Ou reescrever as duas em React Native, ou deixar o site desenhar essas abas como já faz com o Explorar (`cascaTemExplorarWeb`).
- Depois desta build: tirar o modo "spots" da tela Lista (lista geral).

## Já foi na build 19 (02/10, 1.0.1)

- **Logo novo "Trilha"** — `ferramentas/icone-trilha.cjs`.
- **Viagens sem nenhum spot**: "Seu primeiro spot" + "Colar uma lista do celular" (`TelaViagens.js`).
- Textos: "spots" no lugar de "lugares" no vazio de Amigos; convite sem "dele".

## Já foi na build 18 (01/10, 1.0.1)


- **Link de convite abre o app** — `ios.associatedDomains` no app.json
  (capacidade já ligada na Apple em 29/09) + leitura do link sem `new URL`.
- **Placar da aba Viagens igual ao do site** — `TelaViagens.js`.
- Barra de abas mais baixa e sem a barra do teclado — já foram na 16, conferir.
- **Explorar com mapa dentro do app** (pedido do Lucas, 30/09): a casca avisa
  `window.cascaTemExplorarWeb` e, quando o site responde `explorarWeb`, não
  cobre a aba com a `TelaExplorar` nativa. O site liga o mapa sozinho nessa
  casca; as builds antigas (inclusive a 11, em revisão) seguem com o nativo.
  Testado simulando as duas cascas no navegador.
- **"Salvar no meu Spot" da lista pública abre o app** (30/09): hoje o link
  `meuspot.app/?salvar=<código>.<id>` abre no Safari, e funciona por lá. Pra
  abrir no app: `conviteDoLink` (App.js) passa a aceitar `salvar=` e repassa
  `SITE + '/?salvar=' + valor` pro WebView. **Só DEPOIS dessa build** entra
  `{ "/": "/", "?": { "salvar": "?*" } }` no
  `.well-known/apple-app-site-association` — antes disso o iPhone abriria o
  app sem saber o que fazer com o link, e o spot não seria salvo.

## Já compilado

- 16 (29/09): categoria automática, foto própria, Explorar sem fim, barra
  menor, teclado sem barra de navegador, botão voltar Android, etc.

## Barra nova do redesenho (18/11/2026)

Só JS: vai por EAS Update, sem build. `BarraDeAbas.js` ganhou `ABAS_NOVAS`
(Você · Hotspots · + · Explorar · Listas) e o `App.js` só usa quando o site
manda `barraNova:true` na mensagem `tela`. Ordem segura: EAS Update primeiro
(com o site de hoje nada muda), depois o merge do `redesenho` no `main`, que
vira a barra de todo mundo. Não visto rodando num iPhone.

## Links da newsletter abrem no app (09/12/2026)

> **09/12/2026: foi por EAS Update** (canal production, runtime 1.0.4, update
> group `0927a728-4fea-47cc-ad9a-4d0524c384a8`), com o OK do Lucas ("Pode
> fazer"), depois do site (`d09c98d`). A próxima BUILD leva junto.

`App.js` (`hotspotDoLink`, chamado no começo de `conviteDoLink`): abre dentro
do app o quiz da sexta (`/q/<data>?r=&teste=`, `spot://q/...`) e a aba
Hotspots ou um lugar dela (`/?hs=1`, `/?hs=<id do Google>`, `spot://hs/...`).
O AASA ganhou `/q/*` e `?hs=`; o iPhone só relê esse arquivo de tempos em
tempos, então o link universal pode levar dias pra abrir o app em quem já tem
o Spot instalado — enquanto isso, a página do quiz no navegador tem "Abrir no
Spot" (spot://). Não visto rodando num iPhone: eslint, `expo export` e
`checar-telas.cjs` ok, e a regra testada fora do RN
(`_local/newsletter/testa-casca.cjs`).

## Barra flutuante, "Pergunte ao SpotAI" e placar que conta (08/12/2026)

> **08/12/2026: foi por EAS Update** (canal production, runtime 1.0.4, update
> group `293e1901-bff6-4f32-85fa-772855c10c2d`), e o site foi pro `main` logo
> depois. O `eas update` sem pergunta agora pede `--environment production`.
> A próxima BUILD leva isto junto (já está no código).

Só JS (`BarraDeAbas.js`, `App.js`, `TelaViagens.js`, `TelaAmigos.js`,
`idioma.js`): pode ir por EAS Update, runtime igual, sem build e sem biblioteca
nova. **NÃO foi visto rodando** (sem simulador nesta máquina): passou no
`npx eslint .`, no `npx expo export --platform ios` e no `node checar-telas.cjs`.

- **Barra flutuante** (só com `barraNova`; a de quatro abas não mudou): pílula
  com Você · Hotspots · Explorar · Listas e o "+" redondo separado à direita.
  Ocupa 54 + 10 + área segura do rodapé, 8 pt a mais que a de antes — as telas
  nativas já reservam (`folgaDeRolagem`); as telas do SITE precisam ter pelo
  menos isso de folga embaixo. O esmaecido atrás dela é gradiente do
  `react-native-svg` (o `expo-linear-gradient` não está instalado).
- **Barra curta**: com `spotai:true` na mensagem `tela` e a rolagem passando de
  24 pt, vira [Você] [Pergunte ao SpotAI] [+]. Nas abas nativas (Você, Amigos)
  quem mede é a casca; nas telas do site, a mensagem `{tipo:'barra',curta}`.
  O toque chama `window.abrirSpotAI()` no site. A casca se anuncia com
  `window.cascaBarraSpotAI=true`. Com o site de antes nada muda.
- **Placar da Você**: países, cidades, spots e o anel "% do mundo" contam de 0
  até o valor em 900 ms, uma vez por abertura do app.

Ordem segura, como na barra de 18/11: EAS Update primeiro (o site de hoje não
manda `spotai` e a barra só muda de forma), depois o site.

## Android (28/12/2026): o que a build de lá leva

A fila acima é do iPhone. A do Android é build à parte (`--platform android`):

- **APK de teste já compilado** em 28/12 (perfil `preview`, 1.0.6, build
  `61ff7299-645d-46ca-92b4-a72a920f822e`). Não foi visto num aparelho.
- **`mobile/locales/*.json`: chave do Info.plist fica dentro de `"ios"`.**
  Solta, vai pros dois sistemas e a build do Android cai no lint
  (`ExtraTranslation`; foi assim a primeira tentativa, `095b690a`). Pro
  iPhone o que a Expo gera é idêntico (conferido antes e depois), então a
  próxima build de lá não muda por isso.
- **Falta pro AAB de produção**: o `google-services.json` do Firebase
  (`android.googleServicesFile` no `app.json`; o arquivo é público por
  desenho, pode ir pro git). Sem ele o Android não recebe notificação.
- **Já no `app.json`**: `/q/` nos `intentFilters` (só abre direto no app
  depois do `assetlinks.json`).
- **Mapa de ruas desligado no Android** (`temMapaDeRuas`). Ligar = chave do
  Google Maps em `android.config.googleMaps` + ver num aparelho.
- Lista inteira da publicação: `mobile/play-store/ficha-da-loja.md`.
