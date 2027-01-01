# SPOT — o mapa do presente

Lido automaticamente pelo Claude Code. Diz **como o projeto é HOJE** e as regras
que valem pra qualquer mudança. O porquê de cada decisão, com data, está em
**`HISTORICO.md`** (o diário até 12/12/2026, inteiro): antes de reabrir uma ideia,
`grep` lá, porque muita coisa já foi recusada pelo Lucas.

**Como manter este arquivo:** mudou como o app funciona → atualize a seção certa
AQUI, no presente, em poucas linhas. A história da mudança (o que ele disse, o que
foi recusado, o lote) vai no fim do `HISTORICO.md`, com data. Não deixe este
arquivo virar diário de novo.

## Quem é o Lucas e como trabalhar com ele

- Estagiário de FP&A na Sólides, estudante da FGV EAESP. Português casual, direto,
  odeia over-explanation e retrabalho. Errou: reconhecer em uma linha + solução.
- **Não execute decisão grande sem combinar**: "não execute ainda" = só pensar
  junto; "execute"/"pode aplicar" = rodar. Publicar no ar pede o OK dele.
- Decide **vendo**, não lendo: variantes lado a lado, no tamanho real do iPhone.
  Traga ideia e encanto próprios (movimento, detalhe), não espere ele ditar.
- Quer **conclusão, não diagnóstico**; técnico fica comigo. Quando não sei, digo.
- Odeia hardcode/gambiarra e remendo pontual: bug de dado = achar a regra e
  varrer o banco atrás do mesmo erro.
- Verificar antes de pedir pra ele testar (rodar o app local, tocar em tudo).
- SQL: evitar; quando inevitável, um script só, colado no chat, avisado antes.
- Sócio: **Lucas Jezler** (`ljezler` no GitHub) sobe direto no `main`, sem
  aprovação. Não propor PR obrigatório.
- **Sem área de teste**, por decisão dele (12/12/2026). A trava é o
  `antes-de-subir` (abaixo) e o meu cuidado.

## O produto

"Letterboxd dos lugares", do bar do bairro à viagem (**nunca "só viagem"**).
Salva spots (comer/ficar/fazer) com nota, Quero ir / Fui (só os dois: o "Não recomendo" saiu em 28/12, o que a pessoa achou é a nota), amigos,
listas, mapa-múndi. Tagline "seus lugares · sua voz". A unidade chama **spot**.

- **É só app de iPhone** (App Store, nome "Spot: Been There", id 6814856044).
  Aberto no navegador, o `index.html` mostra "Baixar na App Store" (bloco
  `soNoApp`); abrem no navegador só `/l/`, `/c/`, `/q/`, `/sobre`, `/privacidade`,
  confirmação de e-mail e localhost. Android: em ensaio desde 28/12
  (o que falta: `mobile/play-store/ficha-da-loja.md`); ruas, widgets e
  "Entrar com a Apple" só no iPhone (a Apple, por decisão dele: não reabrir).
- **A casca nativa** (`mobile/`, Expo) carrega `https://meuspot.app` numa WebView
  e desenha por cima: barra flutuante (`BarraDeAbas.js`, `ABAS_NOVAS`: Você ·
  Hotspots · + · Explorar · Listas), aba Você (`TelaViagens.js`: mapa-múndi e
  placar), abertura (`Abertura.js`). Conversa com o site por mensagens
  (`falarComACasca` no site; mensagem `tela`, `barraNova`, `spotai`).
- **Android (mesma casca; APK de teste desde 28/12)**: lá o site não cresce com
  a letra grande do sistema (`textZoom={100}` no `App.js`; no iPhone nunca
  cresceu). A tela mais comum tem 360 pontos, mais estreita que qualquer
  iPhone: o placar da Você mede o texto e tira foto ou bandeira em vez de
  cortar a palavra (`mobile/cabe.js`, `useSobra` na `TelaViagens.js`).
  `node ferramentas/pente-largura.mjs` roda o pente-fino em 360 e 320 e diz o
  que só a tela estreita quebra (~17 min, fora do `antes-de-subir`). O APK de
  teste recebe EAS Update pelo canal `preview` (não toca na loja). Testes:
  `tests/casca-android.test.mjs`.
- **Widgets da tela de início (21/12; vistos no iPhone; na loja com a 1.0.6, build 30, desde 25/12)**: SpotAI,
  Adicionar (Spot · Cidade · País), Spot (as abas do app; no pequeno, só a
  Trilha) e Mapa (só o mapa, sem texto: médio o mundo, pequeno o lado do
  mundo onde a pessoa mora), cada um em pequeno e médio. Escolhidos na prancha
  claude.ai/artifact/VaGWBEeq8sPkhYDHMrNKjX (D, G, H, J); recusados: Hotspots
  em lista, Quero ir, tela bloqueada, SpotAI com perguntas, mapa com placar; o
  Hotspot com foto (I) ficou sem resposta. O mapa entra como IMAGEM que o app
  gera (`GeradorDoMapa.js`; o que desenhar e a janela em `widgetMapa.js`). `expo-widgets`: os desenhos (`mobile/widgetDesenhos.js`)
  viram texto e rodam na extensão do iPhone, sem enxergar nada de fora; o que
  dividem fica no `kit`, juntado por `comKit`. Toque = `spot://...`
  (`widgetLinks.js`, lista fixa); a casca manda o site agir quando ele saiu
  do login. Só carregam com runtime ≥ 1.0.6 (`widgets.js`). Archivo, Cinzel e
  os ícones do app (PNG de `ferramentas/icones-do-widget.mjs`, lidos do
  `ICONS`) vão embutidos por `plugins/recursos-do-widget.cjs` (no
  `app.json`, antes do `expo-widgets`). Testes: `tests/widget.test.mjs`.
- **Abas e telas principais**: Você (mapa + placar + perfil/`conta`), Hotspots
  (lista da semana por cidade + feed dos amigos), Explorar (mapa de borda a
  borda, `EXM`/`exm*`), Listas (Suas | Compartilhadas, com roteiro por dia e as
  próximas viagens), "+" (folha Spot · Cidade · País), **SpotAI** (busca em
  conversa, `BIA`/`bia*`, `/api/busca-ia`, histórico em `spotai_conversas`).
- **SpotAI que conversa (15/12; pra todos desde 16/12)**:
  `/api/spotai` (GET diz se a conta usa; o app troca sozinho, `BIA.novo`). Duas
  chamadas de Haiku: o PLANO (responder, perguntar ou buscar) e o TEXTO
  (indica com opinião, nome em **negrito**, só fato dos dados). "Responder"
  (17/12) = pergunta SOBRE o destino ("vou pra Jamaica, o que acha?"): fala do
  lugar (prompt `SOBRE`) e mostra o que ver lá; "ir pra X" nunca vira hotel. Regras no código, não na
  IA: pergunta no máximo uma vez por conversa, nunca repete lugar mostrado,
  amplia (`lugar_amplo`) só quando sobra <3 e avisa, indicado (`indicacoes`)
  vem antes do Google. Tela "mistura": fala, cards com + (Quero ir) e "seus
  salvos que combinam" (mesma cidade e tipo, Quero ir ou Fui nota 4+).
  Testes: `tests/spotai-conversa.test.mjs`. **Ensaio** com 30 conversas reais
  fixas (`functions/api/_spotai-ensaio.js`): `POST /api/spotai {op:'ensaio',parte:N}`
  roda no ar com IA e Google de verdade (sem login, lista fixa, teto 15/dia);
  `GET /api/spotai?ensaio=N` lê o último. Caso novo que falhou = conversa nova lá.
- **Mapa da Você (nativo, `mobile/MapaMundi.js`, 14–15/12)**: o toque acha o país
  pela conta (`acharPais.js`, não o onPress do svg); quadro da terra inteira
  (Alasca à Nova Zelândia); ao aproximar (zoom ≥ 1,8) aparece o nome das cidades
  com Fui, sem ponto, centrado na cidade e sem encostar em outro (`rotulos.js`;
  o site manda `cidadesNoMapa`: mediana dos spots de cada cidade). Desde 17/12
  (prancha claude.ai/artifact/RENDZREHZT3nM5w96tZVqL, OK do Lucas): contornos
  50m simplificados (`gerar-mundo.mjs`, que grava a `PROJECAO` junto e casa os
  nomes dos territórios com o `geo` do site), fronteira em fio da cor do fundo,
  e o "vivo": países visitados respiram (halo, driver nativo, parado com
  "Reduzir movimento"). As cidades piscando saíram em 20/12 ("não gostei dos
  pontinhos vivos"): ponto em cima do mapa, nunca. **Ruas da cidade**
  (`MapaDeRuas.js`; refeito em 28/12, o Lucas com a 1.0.5 na mão: "a ideia é
  boa, mas ficou ruim na execução"): tocar no NOME da cidade abre o Apple Maps
  escuro (`react-native-maps`) em TELA CHEIA, crescendo do toque, com um x no
  canto. Cada spot de Fui (`spotsNoMapa` do site) é um marcador do próprio
  mapa, uma pílula creme com o nome; quem esconde o que encosta é o Apple Maps
  (`prioridadeDoSpot`), sem conta nossa; toque → fecha e abre a ficha. A pinça
  do mapa-múndi não troca mais de mapa. Onde abre as ruas, o nome da cidade
  no mapa-múndi é uma PÍLULA verde média (`PILULA` em `rotulos.js`; 28/12,
  "não está tão intuitivo que é pra clicar na cidade"): creme some no país
  visitado e verde-noite some no mar. A pinça aproxima ONDE ESTÃO OS
  DEDOS (`zoomNoFoco`), e com o mapa aproximado um botão no canto de baixo
  volta ao mundo inteiro (`voltarAoMundo`; nome nenhum entra no canto dele).
  **Tela cheia** ("o mapa está pequeno"; a Você parada NÃO muda de tamanho):
  botão no canto de baixo, à esquerda, abre o mesmo mapa num Modal do tamanho
  da tela, EM PÉ (deitada foi mostrada e não escolhida), com x pra fechar
  (`MapaCheio`, desenhado pela `TelaViagens` AO LADO da rolagem; o mundo no
  meio, `mioloDaCaixa`). **Gesto nosso dentro de `Modal` tem que pedir o gesto
  no TOQUE** (`onStartShouldSetPanResponder`): o Modal do React Native toma o
  gesto quando o dedo encosta, e pedir só no movimento nunca chega (foi o
  "não consigo dar zoom na tela cheia"). Não usar o balão padrão: na 1.27.2 ele
  nunca mostra o título. Só carrega com runtime ≥ 1.0.5. No ar por EAS Update
  desde 28/12 (1.0.6 e 1.0.5); o Lucas viu as ruas e a pílula no iPhone
  ("ficou bom").
- **Explorar, leva 1 (12/12/2026; o Lucas: "não acho o que quero", "mapa
  confuso", "lento")**, sem mudar o visual: o campo separa o QUÊ do ONDE
  (`lerPedidoDoExplorar`: "japonês em Pinheiros" → cozinha + lugar; "bar"
  sozinho = cozinha na vista do mapa, `exmAreaDaVista`; `EXPLORE.assunto` pra
  o que não é cozinha); pinos só da vista com meia tela de folga (`exmPinos`,
  `naVista`), foto do pino `loading=lazy`; busca sem lugar achado enquadra as
  sugestões; a busca sozinha roda também ao APROXIMAR dentro da área (>4× a
  tela) e não repete o mesmo quadro; "carregar mais" também na folha média;
  amigos do Explorar filtrados no aparelho a partir de `plnSpotsDeles`
  (`lugaresDosAmigos`; o banco só se falhar); "Aberto agora" não some com spot
  de amigo sem horário; a folha diz por que não veio nada. Testes:
  `tests/explorar-pedido.test.js`.
- **Explorar, leva 2 (24/12; o Lucas: "muito poluído"; opção A da prancha
  claude.ai/artifact/C1U2XC1j78GqKfrpB9aTkc)**: mapa VERDE, da cor do app
  (`ESTILO_DO_EXPLORAR` = `--map-bg`). Abre no mapa, com a folha fechada
  (`EXM_PEEK=0`); tocar num pino sobe a prévia; recado só quando há o que
  dizer (`exmPintarRecado`). Topo: as três
  categorias numa pílula + botão de filtros (Dos amigos, Quero ir, Aberto
  agora, Cozinha). Pino = só a foto, anel creme se alguém foi; lugar colado em
  outro vira ponto; nome escrito no mapa só onde cabe; do Google, só as
  primeiras sugestões da tela, em ponto pequeno (regras em `exmPinos`).
  O mapa termina acima da barra de abas: logo e direitos do Google têm que
  ficar à vista, nada por cima. Não escolhidas: B (só nomes) e C (cartões embaixo).
  **O mapa roda aqui**: `node ferramentas/explorar-mapa.mjs` abre o Explorar
  de verdade com um Google de mentira (`mapa-de-mentira.js`) e fotografa a
  390 px; rodar sempre que mexer no Explorar. Ruas do Google e gesto do dedo,
  só no iPhone. Testes: `tests/explorar-mapa.test.js`.
- **Lista do Explorar (28/12; o Lucas: "ele traz localização, deveria ter uma
  dinâmica melhor"; opção C da prancha claude.ai/artifact/3Zz9JsyJYS7YXJgaX7GrtY)**:
  o botão "Lista" vira a TELA em lista, crescendo dele, e o mesmo botão vira
  "Mapa" (`exmMostrarLista`, `#exmTela`, `EXM.lista`). Não é mais parada da
  folha: a folha ficou só pra prévia e pro aviso de cota, e sobe por cima da
  lista. Entra o que o mapa mostrava (`EXM.vista`), com busca ou sem. Lugar
  onde amigo foi e que tem foto sai em foto grande com o que ele disse (até 6;
  `exmDestaques`); o resto em linha; o + salva em Quero ir na linha e ela fica
  onde estava (`exmSalvarNaLinha`). A tela pegou mais de um bairro: separa por
  bairro (`bairroDoEndereco`, que só lê endereço brasileiro; sem bairro, lista
  corrida), o que tem mais spots de amigos primeiro, até 2 fotos grandes cada.
  País: a mesma lista por cidade, aberta pela pílula Spots | Mapa. Sem título
  com o nome do lugar, sem cidade e sem distância na linha. Não escolhidas: A
  (ordenar por Amigos · Perto · Nota) e B (a linha acende o pino).
- **Hotspots** (`functions/api/hotspots.js`): robô semanal lê YouTube/TikTok/guias, a IA
  separa lugar + quem indicou, ≥2 vozes viram Hotspot. Cidades: São Paulo, Rio
  e **Salvador** (desde 14/12, só por 5 perfis do TikTok; o TikTok é lido pela
  página `/embed/@perfil`, porque a do perfil barra robô). **Limite do KV: 1.000
  operações por chamada**, e passar dele falha CALADO (`_kv.js`): o índice de cada
  fonte (`hs_idx_`) guarda a leitura da IA dentro e o Google é uma chave só
  (`hs_g_mapa`); a rodada conta as operações (`kv` no resultado) e devolve
  `nao_gravou` se a lista não gravar. O dono aprova em Ajustes →
  "Hotspots da semana" e pode **pôr um lugar** que conhece (campo no fim da aba da
  cidade, `lugar_por` → `hs_manuais`): entra depois dos de 2+ vozes, 3 semanas ou até tirar, sem
  "Indicado por". A lista sempre fecha em 5: tirar puxa o próximo da fila
  (`completarListas`, só com o que já foi lido). Publica na sexta. **A sexta** (30/12): publica
  sozinho uma vez por sexta (`sextaDaJanela`); a edição da newsletter é a data da
  sexta mesmo se a chamada chegar no sábado (`dataDaEdicao`); sem lista nova não
  sai e-mail (`sem_lista_nova`); IA fora na leitura = `ia_fora`, sem travar a
  semana (tenta de novo na quinta 9h). Testes: `tests/newsletter-sexta.test.mjs`. **Newsletter** da sexta por cidade
  (`_newsletter.js`, história de cada lugar em `_historia.js`) com o **quiz**
  (`_quiz-perguntas.js`, página `/q/<data>`, `/api/quiz`).
- **Listas depois do estresse (24–28/12)**: oito robôs rodaram a aba no Chrome
  com banco falso e saíram ~90 bugs; as regras que ficaram (`ls*` no `index.html`):
  a carga (`lsCarregar`) monta tudo e só então troca a memória, falha de qualquer
  parte é erro e carga velha não vale; a linha mostra o spot de AGORA quando ele
  é seu (`lsV`), não a cópia de `lista_spots`; o roteiro desenha TODOS os spots
  de um turno (o banco não impede dois no mesmo); o que grava em vários passos
  (tirar dia, trocar de turno, apagar roteiro) desfaz se falhar no meio; a
  viagem só fecha sozinha com Fui dado desde a ida, e o dono sempre mexe na
  data (data nova no futuro reabre); "põe na lista quando salvar"
  (`LS2.poeDepois`) só vale pra busca que a própria lista abriu; coração só em
  spot que a pessoa enxerga (`LS2.visiveis`); o nome de quem divide a lista e
  não é amigo vem de `perfis_da_lista` (migração 047, rodada 28/12). Banco falso e os testes dos robôs: `_local/estresse-listas/`
  (`node rodar.mjs`). Testes: `tests/listas-estresse.test.js`.
- **Primeiro acesso (desenho D, 20/12; prancha claude.ai/artifact/UBjjHJAVHhaAiGzN39K2sR)**
  em `app/onboarding.js`/`.css`: o logo Trilha se monta e diz "Oi, <nome>", encolhe
  e vira o progresso no topo (cada passo acende pedras do S). Passos: Casa (o
  país acende e o mapa chega perto), Países (toque no mapa ou lista, onda no
  país), Cidades (mapa nos países marcados), Lugares anotados (a lista colada
  vira spot ao vivo: `onbPintarChegados`, chamado pelo importador; a revisão
  segue no fim), Amigos, e o fim "Seu mapa está pronto, <nome>!" com a pilha
  caindo e o mapa respirando. Sem anel/continentes e sem pedido de localização
  no fim. Cidade continua obrigatória; o resto tem Pular.
- App em **inglês**: o site escreve em português e `i18n/motor.js` traduz na tela
  (`i18n/en.js`). Texto novo: `node ferramentas/i18n-extrair.mjs --faltando`.

## Arquitetura

| Peça | Onde | Nota |
|---|---|---|
| Site/app | `index.html` (~24.000 linhas) + telas já separadas em `app/` | sem framework, sem build (só o carimbo `?v=`) |
| Servidor | `functions/` (Cloudflare Pages Functions) | `_` no nome = não é rota |
| Banco | Supabase `hkbynilmpsfamsqochnk` (São Paulo, plano Pro) | REST direto com `fetch` |
| Casca | `mobile/` (Expo; o `app.json` diz 1.0.6, a loja está na 1.0.6 desde 25/12) | JS vai por EAS Update, por runtime; nativo pede build |
| Deploy | push no `main` → Cloudflare Pages, na hora, pra todos | não há staging |
| Robôs | `.github/workflows/` (`hotspots.yml`, `ronda-fotos.yml`, `vigia.yml`, `ci.yml`) | cada um bate o ponto no painel `/robos` (ver "Fora do app") |
| Agendador | `ferramentas/agendador/` (Worker `spot-agendador`, Cron Trigger) | chama os Hotspots na hora e o relógio dos robôs a cada 15 min; o GitHub atrasa 5–10 h todo dia e fica de reserva. Deploy: `npx wrangler deploy` ali (pede `wrangler login` do Lucas). **Ainda não publicado (12/12)** |

- Repo `github.com/patriarchalucas-blip/SPOT` (**público**: nada de segredo).
  Push por SSH; `~/.ssh/config` manda `github.com` pela porta 443. Remote HTTPS não
  tem credencial nesta máquina.
- Site `meuspot.app` (Cloudflare Registrar). `spotted-38b.pages.dev` fica no ar.
- **Memória do app (30/12)**: o `loadDashboard` ATUALIZA os objetos de `S.trips`
  (`juntarNaMemoria`), não troca: a ficha aberta segura o dela. O que `dbUpdate` e
  `dbDelete` gravam durante a carga é reposto (`GRAVADOS`). Logado sem token é
  falha de rede, nunca consulta anônima. Sessão que demora a renovar abre com a
  cópia do aparelho (`entrarComOAparelho`). Testes: `tests/auditoria-3012.test.js`.
- **Nunca usar o SDK JS do Supabase pra escrever** (trava no schema cache): tudo é
  `fetch` com `apikey` + `Authorization: Bearer`.
- `_local/` é fora do git: IDs de conta, `.env` da migração, rascunhos de design
  (`_local/design-pais/`), remendos `loteNN`. `_local/PASSAGEM-DE-BASTAO.md` tem o
  histórico da App Store.
- `functions/_middleware.js` bloqueia `/ferramentas`, `/_dev-previews`, `/_local`,
  `.mjs/.cjs`. Arquivo interno novo na raiz: confira que não fica público.

### Endpoints (`functions/api/`)
Fotos: `place-photo` (Google, com cura de foto morta), `foto` (mesmo, endereço de
exibição), `city-photo` (Unsplash/Google). Busca: `lugar` (sugestão e detalhe,
Autocomplete barato), `places` (busca de texto, cota mensal), `busca-ia` (SpotAI),
`importar` (colar notas → lugares). Outros: `mapa`, `mapa-chave`, `climate`,
`find-instagram` (Brave, pago), `pais`, `posicao`, `lista` (link `/l/`),
`convite-conexao`, `notificar`, `denuncia-aviso`, `apple`, `erro`, `versao` (a
casca recarrega quando o site muda), `hotspots`, `quiz`, `robos`, `socios-pulso`, `como-entra` (pública, antes do
login: por onde a conta de um e-mail entra; só a service key lê as contas). Páginas: `functions/l/`,
`functions/c/`, `functions/q/`, `entrar.js` (login Google no iPhone).
**Toda rota que gasta cota pede login** (`_auth.js`) e grava no KV por `_kv.js`
(nunca derruba a resposta).

### Chaves e segredos
- Anon key do Supabase: no `index.html`, **pública por desenho**; quem protege é o RLS.
- Google Places, Unsplash, Brave, Anthropic (`ANTHROPIC_API_KEY`), Resend: só
  como Secret no Cloudflare. Service key: `SUPABASE_SERVICE_KEY_SP`.
- Conferir vazamento: `grep -n "const GAPI\|UNSPLASH_KEY" index.html` vazio.
- Token da Expo em `mobile/build.ps1` (fora do git): **pedir ao Lucas antes de usar**.
- Senha do `/gastos` e `/socios`: só em `_local/`. Nunca escrever aqui.

## Banco (Supabase)

Tabelas centrais: `profiles`, `trips` (viagem; `dates='__casa__'` = onde mora,
`'__quickvisit__'` = país só marcado; `privada`, `proxima`), `spots` (category
food/hotel/experience com CHECK, status want/been com CHECK (migração 048), `my_rating` em meia
estrela, `fui_em`), `follows`, `listas`/`lista_membros`/`lista_spots` (roteiro
`dia`/`turno`), `spot_comments`, curtidas, `spot_fotos`, `cidades_visitadas`,
`invites`, `moderadores` (quem mexe nos Hotspots: o Lucas e o Jezler; o aviso no celular vai só pra quem tem `recebe_avisos`, migração 044), `spotai_conversas`, `indicacoes` (todo lugar
que os curadores citaram, com a contagem de vozes e sem quem indicou; o robô dos
Hotspots grava toda rodada; só o servidor lê; é a base do SpotAI novo).

- Migrações em `migrations/`, **001–046 rodadas** (046, 21/12: convite vale 14 dias, pedido não mostra a cidade de quem recebe, fim de amizade tira das listas em comum, bloqueio apaga os comentários do bloqueado; 045, 21/12: apagou as regras
  velhas "friends can view spots/trips", que anulavam o "Só eu vejo"; regra de
  leitura soma por OU, então conferir no `pg_policies` se não sobrou outra).
  **047 rodada em 28/12** (`perfis_da_lista`, que dá nome e foto de quem divide
  uma lista comigo sem ser amigo, e o check do roteiro: dia e turno andam
  juntos; conferência 5/5 true, ensaio em `_local/ensaio-047/`).
  **048 rodada em 29/12** (o "Não recomendo" saiu: `skip` virou `been` e o
  banco recusa status fora de want/been; ensaio em `_local/ensaio-048/`).
  **049 rodada em 30/12** (`spots.pratos`: até 3 pratos indicados no spot, 40
  letras cada; e `pratos_do_lugar(lugar, cidade)`, que devolve só o prato e
  quantas pessoas indicaram, a partir de 2 pessoas e sem bloqueado, pra sugerir
  enquanto a pessoa digita; conferência 6/6 true, ensaio em
  `_local/ensaio-049/`). **O campo "Peça" ainda não está no app**: desenho
  fechado na prancha claude.ai/artifact/5NudnaQw3Y9U2euBazk7UG (Opção 1, com
  sugestão), só em Gastronomia com Fui e opcional.
  Trocar `status` por SQL dispara o gatilho `spots_fui_em`, que carimba
  `fui_em` = agora e joga o spot no topo da Atividade dos amigos: desligar o
  gatilho dentro da transação, como a 048 fez. Toda migração nova:
  1. escrever `REVOKE ... FROM anon, public` explícito (o projeto abre por padrão);
  2. ensaiar em PGlite com checagens de RLS (modelo em `_local/ensaio-042/`);
  3. conferir que existe política pra cada operação (UPDATE já faltou uma vez);
  4. rodar só com o OK do Lucas.
- Rodar SQL: conexão direta (`NOVO_DB_URL` em `_local/migracao-sao-paulo.env`)
  com o pacote `pg` do Node, em transação. Não há psql nesta máquina; o
  `SUPABASE_TOKEN` desse arquivo não vale mais.
- Conferir coluna sem SQL: `GET /rest/v1/<tabela>?select=<coluna>&limit=1` com a
  anon key → 400 `42703` = não existe; 200 `[]` = existe. Tabela inexistente =
  404 `PGRST205`.
- **País é sempre o nome do `COUNTRIES`** (em `trips.destinations`,
  `profiles.home_country` e `cidades_visitadas.pais`). O Google escreve "EUA",
  "Tchéquia", "Países Baixos": tudo que vem dele passa por `normalizeCountry`,
  que reconhece esses nomes pelo código da bandeira + `Intl.DisplayNames`
  (`paisPeloNome`, sem lista de apelidos). Em 24/12 o banco foi varrido e
  corrigido; a Central ignora país fora da lista. Testes:
  `tests/pais-do-google.test.js`.
- **Continente é o `region` do `COUNTRIES`**, na divisão que se aprende no
  Brasil (30/12): América do Norte (Canadá, EUA, México, Groenlândia, Bermuda,
  São Pedro e Miquelon), **América Central** (o istmo e o Caribe) e América do
  Sul. Pílulas do "+ País", listas, pastas de viagem e o placar "continentes"
  saem desse campo: México + Costa Rica contam 2.
- Oregon (`kzidnilsyrvauzgelsqd`), o banco antigo, foi **apagado em 10/12/2026** com o OK do Lucas. A cópia dele está em `_local/migracao/`.

## Design atual: a "noite verde" (desde 18/11/2026)

- Fichas no `:root` do `index.html`: fundo `--base #072019`, `--surface #1A312A`,
  texto `--ink #F5F5F3` / `--ink2` / `--ink3`, **um destaque só**: `--green`, que
  hoje é o branco quente `#F2EDE3` (o nome ficou). Raios 18/14/10/28.
- Fonte **Archivo**; títulos condensados (`font-stretch:68%`). Wordmark "SPOT" em
  Cinzel. Símbolo "Trilha" (S de pedras que termina numa pilha); a marca do SpotAI
  é a pilha com um brilho.
- As variáveis antigas (`--terra`, `--white`, `--border`...) são **pontes** pro
  sistema novo. Ao mexer numa regra antiga, troque pela ficha real.
- Regras duras: um destaque só; erro e ação destrutiva em `--ink3` (palavra cinza
  no fim, nunca lixeira); sem borda de 1px; nada de caixa-alta nem tracking
  positivo; margem lateral 20; mobile-first (~375 px).
- Sensação de referência: o app **Pierre** ("comfort"): barra flutuante, topo que
  encolhe, movimento entre telas, silhueta no lugar de "Carregando".
- Desenhos aprovados ficam no Claude Design (página "Proposta", arquivos
  `_local/design-pais/project/F*.dc.html`; ver com `node _local/design-pais/ver2.cjs`).
- **Movimento** (20/12): `app/movimento.js`/`.css`. Aba deslizante automática
  em todo grupo de botões com um aceso (`.on`/`.active`/`aria-pressed`...):
  seletor novo ganha de graça. Ação sem volta no `confirmar()` = segurar 0,8 s.
  Botão que grava: `progressoNoBotao(b,'enche'|'feito')`.
  21/12: ícone tocado troca saindo do desfoque; faixa de foto com elástico;
  entrar em cidade/lista/ficha abre em círculo do dedo; folha aberta encolhe a
  tela de trás. Tudo sozinho, a partir do toque.
- Texto: títulos sem frase informal ("Amigos", não "Quem foi"); foto de cidade sem
  legenda; nada cobre o mapa-múndi; usar os nomes do app (Gastronomia/Hospedagem/
  Experiência), sem contagem e sem textão.

## Como mudar algo com segurança

1. `git pull` antes de mexer (o Jezler e outras sessões sobem no `main`).
2. Rodar o app local (servidor estático na porta 8935; `file://` quebra o script)
   e **tocar em tudo**, a ~375 px, com folhas, foco e filtros abertos.
3. **`node ferramentas/antes-de-subir.mjs`** tem que dizer "Pode subir" (roda
   `node --test`, pente-fino com ERROS (0) e jornadas de duas contas com FALHAS (0)).
   Em inglês: `IDIOMA=en node ferramentas/pente-fino.mjs`.
   Nas jornadas, `ir()` espera o tempo pedido E o app sossegar (nenhum pedido
   no ar); conferência depois de gravar espera o RESULTADO (`ate`), nunca um
   tempo cravado. `LENTO=4 node ferramentas/jornadas.mjs` roda com o
   processador 4x mais devagar: é como se acha teste que depende de tempo.
   O computador dormindo ou outra sessão testando junto derruba a trava sem
   o app ter culpa: rodar de novo antes de desconfiar da mudança.
4. Casca (`mobile/`): `npx eslint .` + `npx expo export --platform ios`. Nada
   nativo roda nesta máquina (Windows, sem simulador): ver no iPhone só depois.
   Mudança de config/biblioteca nativa entra em `mobile/proxima-build.md`
   (builds com parcimônia).
5. Commit **só com caminho explícito** (`git add <arquivos>`), nunca o que já está
   preparado: há outras sessões na mesma pasta. Push em seguida.
6. Escrever dado de usuário em `onclick=""` ou `onerror=""`: `esc()` NÃO protege
   string JS em atributo. Só valor de lista fixa, uuid ou `data-*`.

## Custo e cotas ("isso não pode falhar")

- **Tetos do Google por mês (31/12, antes da divulgação; pior mês ~US$ 130)**:
  8.000 fotos novas (`place-photo.js`), 2.500 buscas de texto (`_busca-google.js`,
  um teto só pro Explorar, a foto de cidade e o SpotAI: busca nova passa por
  `podeBuscar`) e 20.000 sugestões (`lugar.js`). Estourou = para até virar o mês.
- Google Places: cota diária no Cloud (projeto `spot-499219`); foto é o maior
  gasto. Busca do "Adicionar spot" vai pelo Autocomplete. Pedir `rating`/telefone/
  horário joga a busca na faixa Enterprise (cara).
- Brave (Instagram) pago, com memória por restaurante no KV. Unsplash com teto
  mensal e por usuário. Anthropic: tetos por pessoa e por mês em cada rota de IA.
- Aviso no celular do Lucas em 50/80/100% das cotas (`_aviso-dono.js`).
- E-mail: SMTP do Resend (grátis: **100/dia**), remetente
  `nao-responda@meuspot.app` (domínio raiz, nunca `send.`). Estourou = mostrar
  `ERRO_ENVIO_EMAIL`; o Pro custa US$ 20/mês.
- Supabase Pro (US$ 25/mês) e Cloudflare Workers Paid (US$ 5/mês) já pagos.

## Fora do app (não apagar)

- `/sobre`, a verificação do Google (`functions/googlee9a933c6e0f8cda5.html.js`) e
  a linha da `privacidade.html` sustentam a marca "Spot - seus lugares" na tela do
  login do Google. Mudar o nome lá pede nova verificação.
- `/gastos` e `/socios`: painéis cifrados dos sócios (`ferramentas/gastos-cifrar.mjs`,
  `socios-cifrar.mjs`, dados em `_local/`). Pendente: trocar a senha (e rodar os
  dois scripts: o passe dos Próximos passos sai dela). O `/gastos` marca, gasto
  por gasto, o que o Jezler já pagou (transferência paga o mais antigo primeiro).
  Os **Próximos passos** do `/socios` os dois editam na página: vão cifrados pro
  KV por `/api/socios-passos`.
- **A Central (`/socios`) mostra o Spot vivo** (24/12, desenho "A com o mapa do B",
  prancha claude.ai/artifact/4rvfjjtcRYZ7V8t6rwMQmx): a TRILHA (o S do logo: até
  onde as pessoas chegaram, pedra mais acesa = mais gente), o mapa de todo mundo
  junto com o placar, e as linhas Despesas, Loja e Robôs; embaixo seguem os
  Próximos passos e os links. Os números vêm de `/api/socios-pulso` (só
  contagens, com o passe dos sócios, 10 min de memória no KV); a versão na loja,
  da consulta pública da Apple; o dinheiro, do `/gastos-dados.json` aberto na
  página com a mesma senha; os contornos, do `/socios-mundo.json`
  (`node ferramentas/socios-mundo.mjs`, a rodar quando entrar país no app).
  No mapa, passar o mouse ou tocar num país diz o nome e de quantas pessoas
  ele é, embaixo do mapa (nada por cima dele). Movimento (o "uau" é
  acabamento, não desenho novo): a trilha acende pedra por pedra ao abrir e a
  pilha cai, os números sobem, o mapa acende país por país ao entrar na tela,
  o topo encolhe numa barra, e tocar num passo da trilha acende só ele.
  Testes: `tests/socios-pulso.test.mjs`.
- **`/robos`: o painel dos robôs** (23/12; `robos.html`, `functions/api/robos.js`,
  registro em `_robos.js`), com a senha do `/socios`. Todo robô bate o ponto ao
  terminar (`comRegistro`/`registrarRodada`; uma chave `robo_<id>` por robô no
  KV, pra um não apagar o outro). O relógio (`op:'vigiar'`, `vigia.yml` de hora
  em hora) avisa no celular quando um para ou falha e quando volta; se o próprio
  relógio parar, não sai aviso. Robô novo = uma linha em `ROBOS` + bater o
  ponto; o que roda fora do Cloudflare (ronda das fotos) bate por POST assinado
  (`assinaturaDoPonto`). A folga antes de "parado" é larga por causa do atraso
  do GitHub (o "de hora em hora" de lá roda a cada 7–8 h): apertar quando o
  `spot-agendador` for publicado. Ver a Central e os robôs local:
  `node ferramentas/socios-local.mjs`. Testes: `tests/robos.test.mjs`.
- App Store: textos em `mobile/app-store/`; enviar pela API em
  `_local/app-store-connect/`. Nada de EAS Update com versão em revisão.
  **Fotos da loja** (24/12): `ferramentas/capturas-loja/capturar-casca.cjs`, que
  fotografa o site COM a aba Você e a barra nativas por cima (o site sozinho
  não é o que o iPhone mostra); as de `mobile/app-store/capturas/` são as
  brancas de setembro. Foto só troca com a versão fora da revisão.

## Dívida técnica e pendências (conferir no código antes de repetir)

- **`index.html` único e gigante**: tudo é global, 600+ `onclick` inline.
  **Decisão do Lucas (12/12/2026): partir AOS POUCOS, junto com o trabalho.**
  Nenhuma sessão só de arrumação. Pediu mudança numa tela que ainda está no
  `index.html` → na mesma entrega, mova o JS (e o CSS) dela pra `app/<tela>.js`
  (`app/<tela>.css`), sem mudar comportamento, e diga isso em uma linha. Pedido
  de uma linha não precisa: mova quando o pedido já mexe a fundo na tela.
  **Como mover uma tela** (montado em 12/12 com o SpotAI):
  1. Recortar o bloco de JS e o de CSS da tela (por marcador, não por número
     de linha). No `index.html` fica só a tag: `<script src="/app/x.js?v=">`
     logo ANTES do `<script>` principal e `<link rel="stylesheet"
     href="/app/x.css?v=">` logo depois do `</style>`. O pedaço .js só pode
     DEFINIR (função/constante); código que roda na carga fica no principal.
     HTML da tela continua no `index.html`.
  2. `node ferramentas/carimbar.mjs`: põe no `?v=` a impressão do arquivo. É
     isso que faz o iPhone recarregar (`/api/versao` olha só o `index.html`).
     `tests/pedacos.test.js` reprova carimbo velho, arquivo fora do index e
     pedaço depois do principal.
  3. CSS movido vem DEPOIS no cascateamento: conferir o estilo calculado antes
     e depois (receita: fotografar a tela com puppeteer e comparar
     `getComputedStyle` de cada elemento; foi assim com o SpotAI: idêntico).
  - Testes não mudam: `lerIndex()` (tests/_ajuda.js) devolve o `index.html`
    com os pedaços de volta no lugar; `scriptDoApp()` junta tudo. O extrator
    de tradução e o CI (sintaxe de `app/*.js`) já leem os pedaços.
  - Sem rede: o `sw.js` guarda qualquer arquivo do site que já baixou (com o
    `?v=` no endereço), então o pedaço abre offline sem mexer nele.
  Já separados: **Mapa do Explorar** (`app/explorar.js`, 24/12: `EXM`/`exm*` e o
  estilo do mapa; `app/explorar.css` só com a lista em tela cheia, 28/12; o
  `EXM_LIGADO`, a busca (`runExplore`, `EXPLORE`) e o resto do CSS seguem no
  `index.html`);
  **SpotAI** (`app/spotai.js`, `app/spotai.css`, 12/12);
  **Primeiro acesso** (`app/onboarding.js`, `app/onboarding.css`, 20/12; `desfazerCasa`,
  `buscarCidades` e `salvarSpotDireto`, que outras telas usam, ficaram no `index.html`);
  **Cidade** (`app/cidade.js`, só o JS, 12/12; o CSS da cidade segue no
  `index.html`, espalhado, e o compartilhar/lista pública também).
  **Adicionar spot** (`app/adicionar.js` com escolher o lugar, folha e salvar;
  `app/adicionar.css` só da folha; 14/12). Classes da folha usam `nv-`: o
  `ad-` já é da folha de adicionar do + (`#ov-adicionar`).
  **Folha de entrar** (`app/login.js`, `app/login.css`, 20/12; `handleAuth` e
  `authMode` seguem no `index.html`; `pedirRecuperacao` foi pra lá em 30/12).
- **Entrada do app (20/12, do vídeo do Duet)**: a abertura nativa sai como
  cortina em 3 camadas de verde com borda em onda (`Abertura.js`; com Reduzir
  movimento, só apaga). A folha de entrar é feita de 3 ondas que sobem; email e
  senha na frente, Apple e Google em dois quadrados só com ícone. "Bem-vindo de
  volta" só com a marca `spot_ja_entrou` (gravada ao logar, sobrevive ao Sair);
  quem nunca entrou vê "Seus lugares, sua voz.". Criar conta rola as ondas.
- **"Esqueci a senha" diz a verdade (30/12, decisão do Lucas)**: antes de mandar
  o link, a folha pergunta a `/api/como-entra` por onde a conta daquele e-mail
  entra. Sem conta: "Não achei conta com esse e-mail". Conta do Google ou da
  Apple (não há senha pra recuperar): "Essa conta entra com o Google." e o
  quadrado certo acende (`avisarEntradaCerta`, `.lg-social.chama`); tocar no
  Google aceso leva o e-mail como dica (`login_hint`), pra não cair no outro
  Gmail do aparelho. Senha recusada numa conta do Google/Apple diz o mesmo.
  O custo aceito: dá pra descobrir se um e-mail tem conta; o freio é o teto da
  rota (6 por hora por IP, 400 por dia), e passou dele ou deu falha vale o
  jeito antigo, que não afirma nada. Testes: `tests/como-entra.test.mjs`,
  `tests/erro-login.test.js`.
- **Criar spot tem uma porta só (30/12)**: `criarSpot(rec)` no `index.html`,
  usada pela folha (`saveSpot`) e pelo salvar sem folha (`salvarSpotDireto`).
  O app escolhe o id do spot antes de mandar e usa o mesmo id pro mesmo lugar
  (nome + endereço) até recarregar: resposta perdida seguida de outro toque, ou
  dois pedidos juntos, não criam outra linha (o banco recusa o id repetido e o
  app fica com a que já entrou). Nunca `dbInsert('spots')` direto. Testes:
  `tests/spot-uma-vez.test.js` e a jornada 8 (9), que derruba a rede no caminho
  de volta (`REDE` no `jornadas.mjs`).
- **Folha Adicionar spot (14/12)**: fotos do lugar no topo, arrastar pro lado
  (até 5; só a 1ª baixa ao abrir, as outras quando a pessoa arrasta), o nome é
  o título, embaixo bairro e cidade (`bairroDosComponentes`), Quero ir | Fui,
  nota, salvar. Sem categoria na folha: fica a do Google, e muda na ficha
  (menu "Mudar categoria"). A capa do spot segue a 1ª foto do Google (ou a da
  pessoa, se ela puser).
- **Tela da cidade com categoria (12/12)**: o redesenho de 06/11 tinha
  escondido as abas Gastronomia/Hospedagem/Experiência; voltaram como fileira
  de texto embaixo de Fui | Quero ir (`setCityCat`, `.cid-cats`), só com as
  categorias que a cidade tem e só com 2+. As abas antigas (`#city .cat-tab`)
  seguem no HTML, escondidas.
- **Sem staging**: escolha do Lucas. O CI (`ci.yml`) roda em paralelo ao deploy,
  então avisa mas não impede.
- Remendos por script em `_local/loteNN.py`: preferir editar o código direto.
- Pendentes de produto: Fase 3 (juntar próximas viagens e listas de viagem);
  inconsistências de desenho (cabeçalho de folha em 6 jeitos, nota em 5 grafias,
  Quero ir | Fui em 4 desenhos); splash escuro e "% do mundo" inteiro esperam a
  próxima build; e-mails bilíngues no Supabase e ficha em inglês da loja (do Lucas).
- Pendentes de segurança/custo (nenhum urgente): cota paga drenável com contas
  descartáveis; chave antiga do Unsplash no histórico do git; cache de 10 min do
  login nas rotas pagas.
- Recusado e não reabrir sem pedido (detalhe no histórico): feed dos Amigos
  (fica como está), "Seus melhores", entrada do Planejar pelo Explorar, placar
  entre amigos, verde-limão, globo 3D, inclinar cartão com o dedo, saudação por
  horário.
