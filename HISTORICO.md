# SPOT — Histórico (o diário do projeto, de 09/2026 a 12/12/2026)

Este é o CLAUDE.md como estava em 12/12/2026, inteiro e sem cortes. O CLAUDE.md
virou o mapa do presente; aqui fica o PORQUÊ de cada decisão, com data. Procure
aqui (grep) antes de reabrir algo que o Lucas já recusou.

Atenção: muito do que está escrito abaixo descreve um estado ANTIGO (o visual
claro "F", a fonte Inter Tight, telas que saíram). Em caso de conflito, vale o
CLAUDE.md e o código.

---

# SPOT — Contexto do projeto

Este arquivo é lido automaticamente pelo Claude Code ao abrir esta pasta. Ele existia antes como um documento colado manualmente em cada novo chat no claude.ai; a partir de agora, vive aqui.

## Quem é o usuário

**Lucas** — Estagiário de FP&A na Sólides Tecnologia (HR tech B2B SaaS, SP), estudante da FGV EAESP. Estilo: direto, sem rodeios, português brasileiro casual, odeia over-explanation e retrabalho evitável. Quando o Claude erra, quer reconhecimento direto + solução, sem desculpa longa. Prefere que o Claude verifique o código antes de pedir pra ele testar. Não tolera hardcode/gambiarra. Quando não sabe algo, quer que o Claude diga isso, não chute.

## O projeto

App de lugares pro DIA A DIA e pra VIAGEM — "Letterboxd dos lugares", do bar do bairro à viagem (o Lucas, 26/10: "não é só viagem"). Salva lugares (restaurante/hotel/experiência) com nota pessoal, marca "quero ir"/"já fui", avalia. Tagline: "seus lugares · sua voz". Caso de uso: viagem aos Bálcãs (Croácia + Montenegro + Bósnia) com grupo de 6 amigos. Lucas está pensando em profissionalizar isso como produto de verdade (não é urgente, é intenção de médio prazo).

## O Spot é SÓ o app (05/10/2026)

Decisão do Lucas: ninguém usa pelo navegador. Aberto fora do app, `index.html`
mostra "O Spot é um app — Baixar na App Store" (bloco `soNoApp` no começo do
script; reconhece o app por `window.enderecoDeVoltaDoLogin` ou
`ReactNativeWebView`). Seguem abrindo: links de confirmação de cadastro/troca de
senha, `/l/`, `/c/`, `/sobre`, `/privacidade`, e localhost (testes). Mudança
nas telas do site chega em TODOS os apps (App Store e TestFlight) na hora: não
há área de teste — ver Dívida técnica 4.
Desde 01/12 (divulgação) o aviso sai em inglês pra navegador fora do pt, no Android diz "só pra iPhone" (sem botão, sem prometer versão), e todo link da loja vai SEM país (`apps.apple.com/app/id6814856044`: a Apple leva pra loja de quem abre). Cadastro com o teto do Resend estourado mostra `ERRO_ENVIO_EMAIL` (manda pra Apple/Google).

## Redesenho NO AR desde 18/11/2026

O branch `redesenho` (noite verde, Archivo, Listas V4 com roteiro, Hotspots com "Indicado por N perfis") foi juntado no `main` em 18/11/2026, com o OK do Lucas. Antes do merge foi um EAS Update (branch `production`, runtime 1.0.4, grupo `67417e9d`) com as abas nativas escuras e a barra de cinco: Você · Hotspots · + · Explorar · Listas (`ABAS_NOVAS` em `mobile/BarraDeAbas.js`). A casca só usa a barra nova quando o site manda `barraNova:true` na mensagem `tela`. O login da Expo é o token de `mobile/build.ps1` (fora do git); o Lucas autorizou o uso em 18/11 — pedir de novo antes de usar. A consulta à Apple deu 403 "required agreement missing or expired": falta ele aceitar o contrato em Business. As seções de design abaixo (direção "F", claro) descrevem o visual ANTERIOR.

## Experiência "Pierre" (08/12/2026) — NO AR desde 08/12/2026

Publicada com o OK do Lucas ("Publicar"): EAS Update primeiro (canal
`production`, runtime 1.0.4, grupo `293e1901-bff6-4f32-85fa-772855c10c2d`),
depois o `redesenho` no `main` (commit `ef38175`, avanço direto). Foi junto o
conserto do nº 1 dos Hotspots (`6f6905d`). `/api/busca-ia` responde
`ligado:true` em produção. Nada foi visto num iPhone antes de publicar.

O Lucas trouxe o app Pierre (finanças) como referência de sensação ("comfort,
agradável de mexer"). Depois de nove rodadas de desenho da aba Você, a decisão
dele foi: **o layout das telas é o de hoje; do Pierre entra a experiência**.
Desenho aprovado: página "Proposta" do canvas no Claude Design (arquivos
`F*.dc.html` em `_local/design-pais/project/`; pra olhar um antes de publicar:
`node _local/design-pais/ver2.cjs <Arquivo.dc.html>`). O que entrou no código:

- **Barra flutuante** (`barraNova` + CSS `.bn-*`): pílula com as quatro abas e o
  + separado. Rolou a tela (`marcarRolou`, classe `body.rolou`, limiar
  `ROLOU_APOS`), ela vira **"Pergunte ao SpotAI"** — só com a busca com IA
  ligada (`body.tem-spotai`, `temSpotAI()`). O site avisa a casca:
  campo `spotai` na mensagem `tela` e mensagem `{tipo:'barra',curta}`; a casca
  chama `window.abrirSpotAI()`. **SpotAI** é o nome da busca com IA que já
  existia (`BIA`, `/api/busca-ia`): não há servidor novo.
- **Topo curto** (`#topoCurto`, `TOPO_CURTO`): ao rolar em Listas e Hotspots o
  título grande vira uma faixa translúcida. Fica por cima; não empurra nada.
- **Sub-abas em pílula** (`.lp-abas`, `.hv-abas`, `.exm-sub2`). Nomes pra não
  repetir "lista": no Explorar de um país é **Spots | Mapa**; nas Listas é
  **Suas | Compartilhadas**. O filtro "Listas" de dentro da aba Listas NÃO
  mudou (propus "Dia a dia", ele não confirmou).
- **Explorar um país** (`EXM.paisTodas`, `exmPaisInteiro`): abre em Spots (folha
  cheia), todas as categorias juntas, agrupado por cidade. O resumo do país
  (`ov-pais`) leva pra lá pela linha dos amigos (`paisVerDosAmigos`).
- **Hotspots**: a cidade fica no topo e QUALQUER pessoa troca (`hsAbrirCidades`,
  folha `ov-hscid`) — isto DESFAZ a regra de 11/11 ("sem lista na cidade, só o
  feed dos amigos"): quem mora fora abre nos Amigos, com "Para você" ao lado.
  Cada lugar diz quantos amigos foram ou querem ir (`hsQuantos`; com um só, o
  nome, porque não se sabe o gênero).
- **O que cada aba faz** (`ABA_EXPLICA`, folha `ov-aba`): no lugar do tutorial
  antigo, que apontava a barra de quatro abas. Uma vez por conta no aparelho;
  a marca usa `resumoDaConta()` (não o id: nada da conta sobra no aparelho).
- **Ajustes** (`pintarTopoDosAjustes`): foto, nome, @ e dois atalhos no topo.
- **Pop-up de localização** (`talvezPedirLocal`, folha `ov-local`): só depois
  do 1º spot salvo; recusou, volta em 30 dias, no máximo 2 vezes; nunca pra
  quem já mediu a posição. Sem nome de lugar (a posição não é precisa).
- **Placar da Você conta** ao abrir (`pintarContando`).
- **Nativo** (`mobile/`, só JavaScript, ver `mobile/proxima-build.md`): barra
  flutuante que vira SpotAI e placar contando. Passou no eslint e no
  `expo export`; **não foi visto rodando**. Foi por EAS Update em 08/12.

### 2ª rodada (08/12, tarde) — NO AR desde 08/12/2026 (commit `d29a49c`)

Publicada com o OK do Lucas ("pode aplicar no app já", depois de ver o vídeo e
escolher a marca do SpotAI). Só site: sem EAS Update. Conferido em produção:
código novo servido, `/api/busca-ia` ligado. **Não visto no iPhone antes de
publicar**, e a IA de verdade entendendo "mais barato" (`antes`) só foi testada
com resposta simulada.

O Lucas viu a 1ª no iPhone ("ficou bom, mas ainda vi pouca mudança"). Entrou
no código, só no site (nada nativo):

- **Movimento entre telas** (`marcarMovimento`, `body[data-mov]`): ir pra dentro
  entra pela direita, voltar pela esquerda, aba só esmaece. Quem se move são os
  FILHOS da `.screen`, pela propriedade `translate` — `transform` na `.screen`
  tira do lugar tudo que é `position:fixed` (ver o comentário no CSS), e
  `transform` nos filhos apagaria o de quem já tem. Botão cede ao toque
  (`button:active{scale:.96}`).
- **Topo que encolhe nas telas de dentro** (`TOPO_DENTRO`, `marcarRolouDentro`,
  `body.rolou-dentro`): aparece quando o NOME da tela passa por baixo do topo;
  o voltar e o "mais" tocam nos botões que a própria tela já tem
  (`topoCurtoToca`). Tela nova de dentro: pôr o seletor do nome em `TOPO_DENTRO`.
- **Silhueta no lugar de "Carregando..."** (`esqueleto(tipo,n)`, CSS `.esq`):
  Hotspots, feed dos amigos, Listas, Atividade, Amigos, perfil do amigo.
- **Ficha**: Quero ir | Fui | Não recomendo num trilho só. O resto da ficha já
  era o da Proposta.
- **SpotAI em conversa** (`biaPerguntar`, `biaOrdem`, `biaFraseHTML`, `BIA.fio`):
  pergunta em balão, resposta numa frase MONTADA NO APARELHO (a IA não escreve
  texto: não inventa fato), lugares onde amigo já foi primeiro, e dá pra
  continuar ("Mais barato"): `/api/busca-ia` aceita `antes` (a pergunta
  anterior) e a IA junta os dois. Sem `antes`, chaves e custo iguais aos de
  antes. **Estrutura do "Pierre AI"** (o Lucas mandou o print): tela cheia,
  fechar no alto à esquerda, abertura com a marca + "Onde você quer ir?" + três
  sugestões em linhas (`biaSugestoes`: a do meio é a próxima viagem; SEM
  preposição com nome de lugar), e a barra de pergunta EMBAIXO com uma luz
  rodando na borda (`.bia-campo::before`, gradiente cônico com `@property`).
  A barra é fixa no HTML (`biaEnviar`), só a conversa é repintada. Com o
  teclado aberto ela encosta nele pela mesma conta das outras folhas
  (`--vv-h`) — **não visto no iPhone**. Visual (o Lucas achou a 1ª versão
  "bem simples"): **a marca do SpotAI é a pilha de pedras com um brilho**
  (`biaLogo`, `BIA_PILHA` + `BIA_BRILHO`) — escolhida pelo Lucas entre três
  ("esse aqui ficou top"; as outras eram o logo inteiro e a pilha personagem
  de óculos, em `_local/design-pais/spotai-marcas.png`). É a pilha em que a
  trilha do logo do Spot termina. Na abertura as pedras pousam e o brilho
  acende; pensando, acendem em fila (`.bia-logo.anda`, no lugar dos três
  pontos); sem o brilho e pequena (`biaPilha`) assina cada resposta. **Fundo
  pontilhado com brilho** num canvas (`biaFundo`, semente fixa, refeito só
  quando o tamanho muda). A barra de baixo ("Pergunte ao SpotAI", site e
  casca) ganhou a pilha em 10/12.
- **SpotAI: UMA conversa só + histórico (08/12, noite) — NO AR (commit
  `328485e`); migração 042 RODADA em 08/12/2026 com o OK do Lucas ("Rodar e
  publicar"), 5/5 true, e conferido por fora que sem login dá 401.** Rodada
  pela conexão direta (`NOVO_DB_URL` do `_local/migracao-sao-paulo.env` com o
  pacote `pg` do Node, em transação): o `SUPABASE_TOKEN` desse arquivo NÃO vale
  mais (401 "Invalid access token") e não há psql nesta máquina. Não visto no
  iPhone antes de publicar. O Lucas, depois de usar no iPhone:
  "pedi um bar, ele me trouxe 15, eu peço um mais barato. precisa ser uma única
  conversa" e "perco a conversa, não tem histórico; seria bom armazenar".
  `BIA.turnos` em ordem, uma pergunta embaixo da outra (`biaTurnoHTML`; as de
  cima mostram 3 lugares + "Ver os N"); a pergunta nova sobe pro alto da tela;
  TODAS as perguntas anteriores vão em `antes`. Fechar e abrir volta pra
  conversa (`abrirSpotAI` não zera mais). Guardada na conta a cada resposta
  (`biaGuardar` → tabela `spotai_conversas`, **`migrations/042`**: só o dono,
  20 perguntas por conversa, 50 conversas por pessoa, some com a conta). O
  relógio do canto abre "Conversas" (`ov-biahist`): Nova conversa, as
  anteriores, Apagar histórico. Sem a tabela o SpotAI funciona, só sem
  histórico (`BIA.histOk=false`) — **rodar a 042 ANTES de publicar**. Ensaio
  da 042 em PGlite com 13 checagens de RLS: `_local/ensaio-042/ensaio-042.mjs`.
  Privacidade atualizada (SpotAI → Anthropic já devia estar escrito desde
  19/11; conversas guardadas). Jornadas conferem: guarda, mesma conversa,
  outra conta não lê, reabre.
- **IA fora do Explorar (08/12, noite) — NO AR.** O Lucas, com print do
  iPhone: o campo do Explorar ainda mostrava "Peça do seu jeito" ("não deveria
  mais existir, a busca com AI é o SpotAI"). Saíram os exemplos
  (`exemplosDaIA`/`BIA_EXEMPLOS`) e o "ou peça algo" do campo; ficou só a ponte
  `linhaDaIA` (texto que é um pedido oferece "Perguntar ao SpotAI"), que ele
  aprovou ("boa! pode aplicar"). Publicado sozinho (commit `6d44f90`).
- **Perfil e Ajustes numa tela só + Próximas viagens em Listas (08/12, noite)
  — NO AR.** O Lucas: "a aba de perfil está ridícula"; recusou a 1ª tentativa
  (topo novo em cima do perfil antigo) e escolheu o quadro "Perfil" da
  Proposta (`FPerfil.png`). Tela nova `conta` (`abrirConta`, topo em
  `pintarTopoDoPerfil`): foto (toque troca), nome, @, bio, cartões Amigos e
  Onde mora; grupos Seus spots (Todos os seus spots, Países que visitei, Colar
  uma lista) · Conta (Editar perfil, Idioma, Pessoas bloqueadas) · Ajuda ·
  Sobre; Sair e Excluir conta. O avatar da Você, a engrenagem da aba nativa e
  tocar na própria foto abrem a `conta`. A folha "Ajustes" virou só "Editar
  perfil". **"Seus melhores" saiu** ("não gosto da ideia"): sem entrada; o
  código do ranking ficou (`#pfBlocoMelhores` escondido). **Próximas viagens
  foram pra Listas** ("pode levar pra listas"): `lsProximas`/`lsItemPx` põem as
  viagens `proxima` (sem Fui) em Listas → Suas, na prateleira e no filtro
  "Viagens" e na busca; abrir volta pra Listas (`VIAGEM_VOLTA`,
  `voltarDaViagem`). O DADO NÃO MUDOU: continua sendo viagem em `trips`, não
  `listas` — por isso não tem data nem roteiro como uma lista de viagem
  (juntar os dois modelos ficou pra depois). A tela `profile` segue existindo
  (testes e voltas apontam pra ela), sem entrada no app. Perfil do AMIGO com a
  foto no centro (só CSS, `#friend .am-cab` com `order`).
- **Folha do "+" em três cards (08/12, noite) — NO AR.** O Lucas achou a
  folha "Adicionar" amadora; recusou o caminho do "+" que abria direto a busca
  ("ficou confuso") e pediu "três cards perguntando se é spot, cidade...".
  Escolheu entre duas versões no Claude Design a "folha, estilo Pierre"
  (`FMaisCardsB`): três cards de vidro (Spot · Cidade · País) sobre o
  pontilhado com brilho do SpotAI, entrando em fila (`#ov-adicionar`,
  `.ad-folha`, `.ad-card`). Mesmo `adEscolher`; o "+" da barra, do topo e da
  casca abrem a mesma folha.
- **Países que visitei (08/12, noite) — NO AR.** A 1ª versão (contador + mapa
  + "No seu mapa" primeiro) o Lucas achou "pouca mudança"; a que foi ao ar tem
  o mapa grande em que dá pra TOCAR pra marcar (`qvDesenharMapa`, clique em
  `.wm-country`), pílulas de continente (`QV_REG`, "No seu mapa" primeiro) e
  grade de bandeiras (`.qv-card`) no lugar da lista; o país marcado acende com
  brilho no mapa e o card dá um pulo (`qvAcende`, `QV_AGORA`); recém-escolhidos
  vão pro começo de "No seu mapa" na ordem do toque; a folha inteira rola com
  busca e pílulas presas; o botão só aparece com escolha. Busca diz só "Buscar
  país" ("é implícito"). Modo "onde moro" (`modo-casa`) sem mapa nem contador.
- **Cidades "Onde você já foi?" (08/12, noite) — NO AR (folha; o primeiro
  acesso, modo 'onb', não mudou).** Cinco rodadas: cards com foto do spot
  ("as fotos" e "tela vazia"), cards com foto da cidade, linhas ("não ficou bom
  em formatos de cards"), linhas sem "+ Cidade" ("muito botão") e "tá bem
  ruim". Ele escolheu entre três caminhos a versão MÍNIMA: contador, busca e
  as cidades como etiquetas (`cvChip`), AGRUPADAS por país (rótulo pequeno com
  bandeira, até 4 e "+N" — `CV.abertos`, `cvAbrirPais`) depois de ver lado a
  lado uma conta de 56 cidades sem grupo virando parede. Sugestões dos amigos
  em etiquetas vazadas ("Seus amigos foram"). Remendos `_local/lote38`→`43`.
- **Nome cortado no "s" (08/12) — CONSERTADO.** `nomeDeExibicao` fazia
  `split(/s+/)` (a LETRA s) desde a auditoria de 09/10: "Lucas" virava "Luca",
  "Isabella" viraria "I". O topo do Perfil agora mostra o `display_name`
  inteiro como a pessoa escreveu.
- **Seus spots em prateleiras (09/12)**: "bem ruim", "confusa e bagunçada".
  Topo curto ("Seus spots" + "N spots · X cidades · Y países"), UMA fileira:
  Fui | Quero ir + ícones buscar e filtrar (`ssFiltrar` → Tipo · Lugar ·
  Ordem; filtro ligado vira etiqueta com ✕ em `#ssLinha`), cada cidade uma
  prateleira de pôsteres (`ssPosterHTML`, até 12, `<img loading="lazy">` —
  ele perguntou do custo: foto repetida sai da memória do servidor) e uma
  cidade aberta em grade de três. Substitui o de 08/12 abaixo.
- **Seus spots (08/12)**: voltar redondo e os filtros numa fileira só de
  pílulas (Tudo ▾ abre `perguntar` com os tipos — `ssEscolherCat` —, Todos os
  lugares ▾, ordem ▾); as abas de categoria saíram da tela.
- **Atividade no jeito do Instagram (09/12)** — o Lucas mandou o print da
  atividade do Insta ("vamos nos espelhar"): pílulas Tudo · Seus spots ·
  Listas · Amigos; faixas Hoje / Últimos 7 dias / Últimos 30 dias / Antes
  (`atFaixa`; a regra antiga "sem Esta semana / Antes" caiu); linha = rosto,
  frase com tempo curto (`atTempoCurto`) e foto do spot ou "Ver perfil"
  (`.ig*`); mesmo spot (nome+cidade) e tipo na mesma faixa junta numa linha
  com dois rostos; no Tudo as amizades da faixa se juntam. Pedidos no topo
  como linhas; mais de 3 vira "Pedidos de amizade · Ana + N". Substituiu a
  foto-com-rosto (08/12) e a linha do tempo dos amigos (09/12, escolhida e
  trocada no mesmo dia).
- **Ponte pro SpotAI no Explorar (08/12)**: "Padaria em Montevidéu" não
  oferecia (só pedido com palavra de condição). Agora todo texto de 2+ palavras
  oferece "Perguntar ao SpotAI" (`linhaDaIA`): no topo se `pareceDePedido`,
  senão no fim das sugestões. Só a oferta; o Enter não mudou.
- **Países do mapa-múndi (09/12)** — pedido de um amigo do Lucas: cada linha
  diz quantas cidades (`cvCidadesNoPais`) e tocar abre as cidades embaixo
  (`mpAbrirPais`, `mpCidadesHTML`; cidade com spot abre a tela dela, "Ver
  tudo" leva pro país). País sem cidade abre direto, como antes.
- **"+" estreito (09/12)**: num iPhone em inglês a folha passava da tela
  ("Where you've been" sobre o card do lado). Cards em grade
  `repeat(3,minmax(0,1fr))` e `.ad-folha{min-width:0}`.
- **Números da Você em cartões vivos (09/12) — NO AR: EAS Update (production,
  runtime 1.0.4, grupo `b294c2e1-2032-42f7-ab91-b78f3bff6377`) + site `fc5feb0`.**
  O Lucas: "o que me incomoda não é o mapa, mas os números" (o MAPA FICA como
  está; globo 3D, pontos, rotas, vidro em volta do mapa, luz atrás, pílulas de
  continente e gráfico de linha foram todos recusados nesse dia). Ficou: três
  cartões de vidro (`Placar` em `mobile/TelaViagens.js`): Países (globo dentro
  do anel "% do mundo" + bandeiras), Cidades e Spots (fotos em leque, selo
  "+N este mês"). Vida: entram em fila, contam do zero (de novo a cada volta
  do app pra frente, `AppState`), bandeiras caem quicando, fotos abrem em
  leque, um brilho atravessa uma vez, luz correndo na borda do Países.
  Inclinar com o dedo foi RECUSADO. O site manda os dados em
  `dadosDosCartoes()` (campo `cartoes` do pacote `viagens`). Prévia/vídeo:
  `_local/design-pais/numeros.js` ('cards'). O que ele pediu de lição: "queria
  algo que me encantasse... fui eu quem trouxe 100% a ideia" — trazer o
  encanto (movimento, detalhe) sem esperar ele ditar.
- **Você com mais mapa + abertura (09/12) — NATIVO, por EAS Update.** "quero
  mais presença do mapa", "o card de são paulo está ganhando muito espaço",
  "vejo o mapa muito esmagado". Mapa enquadrado (`QUADRO`/`PROPORCAO_VOCE` em
  `MapaMundi.js`: corta 3% dos lados, slice 1,9), placar compacto (uma linha
  por cartão, leque de 2 fotos, "+N" verde ao lado do rótulo) e Em casa com 104
  de altura. ABERTURA (`mobile/Abertura.js`, prévia em
  `_local/design-pais/abertura.html`): o logo Trilha se monta (pedras do S,
  pilha caindo, brilho discreto, SPOT em Cinzel), só na 1ª carga, mínimo
  2,3 s, sai quando a página está pronta. "menos brilho e mais apagado" —
  pedras #DCDDD6, fundo quase sem luz. O splash fixo do iOS ainda é CLARO
  na build no ar; o escuro (`expo-splash-screen` com #072019, 10/12) espera
  a próxima BUILD.
- **Adicionar spot (09/12)**: "TELA DE ADD SPOT TA FEIA". `#ov-search` com o
  pontilhado do "+" (`.av-fundo`), a luz que roda na borda do campo (a do
  SpotAI), e o vazio com conteúdo (`addVazio`): "Perto de você" (pílula, ou a
  lista já buscada em `AV_PERTO_HTML`) + "Dos seus amigos · que você ainda não
  salvou" (`addPintarAmigos`, cartões de 100 — "cards mt grande" na 1ª prévia;
  + salva em Quero ir com `from_user_id`). Apagar o texto NÃO refaz a busca
  paga do perto. Google Places no rodapé.
- **Agentes simulando usuários (09/12)** — 5 agentes (novo, dia a dia, viagem,
  inglês, designer) usaram o app local pelo roteiro
  `scratchpad/simular/sessao.cjs` (conta demo, opções `en`/`vazia`/
  `primeira`). Fase 1 consertada (`_local/lote57`→`59`): Excluir conta em
  inglês (aceita DELETE); 1º Fui no meio da viagem não fecha mais a lista
  (`lsPodeFechar`: com data, só depois do fim; `lsCarregar` fecha as que
  acabaram) nem sobe a folha da viagem antiga (`conferirViagensQueViraram(true)`);
  tirar Fui pela lista e "Tirar dia" perguntam; lugar digitado sem Google entra
  na cidade de casa (`S.lugarManual`); Você atualiza depois do + dos amigos;
  placar aparece com spot mesmo sem país; abrir folha esconde a faixa "Salvo";
  voltar de cidade em Seus spots volta às prateleiras; "+ Amigo" sem amigos
  oferece convidar; "cidades dele" → "todas as cidades"; inglês (nota com
  ponto, data "Fri Jan 15", placeholder de textarea traduzido no motor, "and
  {n} others" na FRENTE dos modelos). FASE 2 (design: voltar/título/nota/Fui
  num padrão só; mapa-múndi, lista aberta, viagem, Listas, folha Filtrar) e
  FASE 3 (juntar próximas viagens e listas de viagem: duplicata "Brasil"/"Rio",
  data x roteiro, "Lisboa e Porto" vazia, Compartilhadas) — o Lucas concordou,
  esperam prévia/decisão.
- **2ª rodada de agentes (10/12, `_local/lote62`/`63`)**: social, descobridor
  (SpotAI/Explorar/Hotspots), estresse (arrumar/apagar), designer 2ª volta e
  inglês 2ª volta. Consertado: linha de baixo dos AVISOS invisível (creme sobre
  creme, em todo aviso); spot salvo pelo SpotAI SEM CIDADE (`cityOf` só lê
  `.city`; agora `cidadeDoEndereco`); "Você foi/quer ir" no SpotAI e Hotspots;
  "Ver" da faixa abre no lado/categoria do spot e volta pra origem; "Perto de
  você" sem permissão não apaga os amigos; campo do SpotAI não some ao fechar;
  toque duplo na estrela não zera a nota; "Tirar do mapa" atualiza o mapa-múndi;
  spot excluído sai das listas (`spot_id` nulo some); Fui N/Quero ir N da
  cidade acompanham; arrastar pra tirar da lista pergunta; nome vazio no perfil
  avisa; Não recomendo marcado em Seus spots; Vida noturna/Bem-estar; RENOMEAR
  lista (`lsRenomear`, `pedirTexto` = `perguntar` com `acoes.campo`); nos
  menus a ação destrutiva é palavra cinza no fim; mapa vazio "Marcar países";
  bloqueado some das listas compartilhadas; letra certa no avatar de quem pede;
  pedidos recebidos x enviados; lista aberta pela Atividade volta pra ela;
  inglês (calendário S M T W, países na ordem e na busca em inglês, frases com
  nome). FICOU (decidir/desenhar): cabeçalho de folha em 6 jeitos, nota em 5
  grafias, Quero ir|Fui em 4 desenhos, "Adicionar spot" (folha de nota), ficha
  do spot, folha Nova lista sem margem, Adicionar amigo, cidade do amigo no
  desenho antigo, "Alguém" depois de desfazer amizade, feed repetindo spot.
  Depois (10/12, sozinho, o Lucas: "vai seguindo"): folhas Nova lista
  (margem) e Adicionar amigo (X), bio "Uma frase sobre você", botão Enviar
  dos comentários (era branco sobre creme), e a 3ª volta em inglês (en.js no
  fim: "Ana's been", "Added by", "Your rating" = estrelas x "Your note" =
  texto, "Comments"). Resto do inglês (10/12, `_local/lote66.py`): datas
  no jeito americano escritas já em inglês (`MES_EN`: "Jan 15–17, 2027",
  "Fri, Jan 15", "Apr 6, 2025"); categoria de UM spot no singular
  (`catUm`: "Stay"; `catLabel` não muda porque vai pro banco em
  place_type); citação da Atividade cortada pelo espaço que sobra (a data
  no fim não some); "Adicionar sua foto" virou pílula com câmera. Marca do
  SpotAI (pilha + brilho) na barra "Pergunte ao SpotAI" e no campo, no
  site e na casca (`MarcaDoSpotAI` em BarraDeAbas.js; EAS Update 11/12,
  grupo `fe1d1496-bef2-4151-89e1-e627ed0a2ebb`). Splash escuro na
  fila da build (`mobile/proxima-build.md`).
- **Fase 2 do design, 1ª leva (10/12, `_local/lote60.py`)**: voltar redondo
  (44) no mapa-múndi e na lista aberta; MAPA-MÚNDI com topo "Países" + "18 de
  195 · 9% do mundo", sem a dica sobre o mapa, linhas sem "—"/"×" (país só
  marcado → `mpSoMarcado`: Ver o país / Tirar do mapa); LISTA ABERTA com "+"
  creme e "•••" ao lado do nome (`lsMais`: Adicionar dia, Tirar um dia, Apagar
  roteiro, Apagar/Sair), sem botão largo, sem frases de ajuda; VIAGEM com a
  CAPA DA CIDADE em cada linha (`pendurarCapaDasCidades`; o Lucas: a foto de
  spot confundia) e "•••" no alto (`viagemMais`: Adicionar spot, Marcar
  cidade, Excluir viagem). 2ª leva (`_local/lote61.py`): LISTAS com lupa e
  "+" discretos no topo (`lsAbrirBusca`; a busca só aparece pela lupa), sem
  as pílulas Tudo/Viagens/Listas, pilhas sem contorno; folha FILTRAR em linhas
  "Rótulo · valor ›" (`perguntar` com `acoes.linhas=true`).
- **Duas sessões na mesma pasta (08/12):** a sessão dos Hotspots commita e
  sobe pro main daqui mesmo. Commit meu SÓ com caminho explícito (nunca o que
  estiver preparado), e antes de subir: montar os meus arquivos em cima do
  `origin/main` e `git reset origin/main` (só o índice) — num commit meu foi
  junto o trabalho dela, sem querer.
- **Feed dos Amigos**: FICA COMO ESTÁ (o Lucas, 09/12, depois de rever as
  opções A/B/C da página Proposta). Não reabrir sem pedido.
- **Vídeo do app sem ffmpeg**: quadros do Chrome (screencast) tocados num
  canvas e gravados com MediaRecorder em mp4. Receita no scratchpad da sessão
  (`gravar.cjs`); vale copiar pra `ferramentas/` se for usar de novo.

Recusado pelo Lucas nesse dia (não reabrir sem pedido): verde-limão como
destaque, mapa-múndi dentro de cartão, cartões só de número, viagens em linhas
de lista, saudação por horário, mapa que pisca quando amigo salva.

## Arquitetura atual

- **Frontend:** `index.html` — single file, HTML+CSS+JS inline, sem framework, sem build step. ~10.500 linhas em 24/09/2026 (este número envelhece rápido; ver Dívida técnica 3).
- **Backend:** Supabase (auth + Postgres via REST direto — **nunca usar o SDK JS pra writes**, tem bug de schema cache que trava infinito; toda a camada de dados usa `fetch` direto com `apikey`+`Authorization: Bearer <token>`).
- **Deploy:** Cloudflare Pages, auto-deploy a cada push no branch `main` do GitHub.
- **Repo:** `github.com/patriarchalucas-blip/SPOT`
- **Site:** `meuspot.app` — domínio próprio, comprado no Cloudflare Registrar em 13/09/2026. O endereço antigo (`spotted-38b.pages.dev`) continua no ar em paralelo e não deve ser desligado: é o que estava gravado em versões anteriores.

### Credenciais
```
Supabase URL:      https://hkbynilmpsfamsqochnk.supabase.co   (São Paulo, desde 11/11/2026)
                   o antigo, Oregon, era kzidnilsyrvauzgelsqd — ver "Banco em São Paulo"
Supabase anon key: no <script> do index.html — é PÚBLICA por desenho, quem
                   protege os dados é o RLS (migração 008)
Google Places:     NÃO está no client. Vive como env var no Cloudflare,
                   atrás de /api/places e /api/place-photo
Unsplash:          idem, atrás de /api/city-photo
```
Nenhuma chave da Anthropic está no projeto ainda — e **não pode** ir direto no client (ver "Próximos passos").

**Como conferir que nenhuma vazou:** `grep -n "const GAPI\|UNSPLASH_KEY" index.html`
tem que voltar vazio. Os únicos `/api/` que o client chama são `city-photo`,
`place-photo`, `places`, `climate`, `find-instagram`, `notificar`, `mapa`,
`mapa-chave`, `lugar` (sugestões e detalhe do Explorar), `hotspots` (só o dono: a página de aprovar), `apple` (guardar/revogar o "Entrar com a Apple") e `denuncia-aviso` (notificação no celular do moderador quando
chega denúncia — sem isso o "respondemos em até 24 h" era promessa no escuro).

## Banco de dados (Supabase)

```sql
trips: id, user_id, name, destinations[], dates, date_start, date_end, status, created_at
spots: id, user_id, trip_id, name, category(food/hotel/experience), my_note, city, address,
       photo_url, place_type, status(want/been/skip), my_rating, my_review, rating_google, created_at
profiles: id (=auth.users.id), email, display_name, username, created_at
follows: id, follower_id, following_id, status(pending/accepted), created_at
```

- `profiles` tem trigger `handle_new_user` que popula automaticamente no signup.
- `follows` tem RLS: só vê quem tem vínculo (próprio, pedido pendente, ou aceito). Busca por username passa por uma função `find_profile_by_username(uname text)` (security definer) que **nunca** devolve email — só id/nome/username. Isso existe pra impedir qualquer usuário logado de varrer a tabela de emails de todo mundo via chamada direta à API (a anon key é pública no código).
- **Pegadinha já mordida uma vez:** a tabela `trips` não tinha política de UPDATE (só INSERT/DELETE foram testados originalmente). Se qualquer feature nova precisar dar UPDATE numa tabela, confirma que a política existe antes de assumir que vai funcionar.
- Trips com `dates==='__quickvisit__'` e sem spots são o recurso "marcar país que já visitei" (Perfil → botão dedicado) — contam pro mapa/stats mas **não** aparecem na lista "Minhas viagens" do Dashboard (ver `isQuickVisit()` no JS).

## Sistema de design — direção "F" (aplicada em 20–21/09/2026)

O visual anterior (creme + serifada de alto contraste + acento terracota + rótulos
em monoespacada caixa-alta) é um dos padrões mais reconhecíveis de "app feito por
LLM". Lucas percebeu, encomendou uma direção de design por fora e mandou aplicar.
O que está no app hoje é essa direção, tela por tela.

### Fichas (`:root`)
```css
--base:#F5F5F3      /* fundo da página e da nav */
--surface:#E9E9E6   /* blocos secundários: ações, campos, segmentado */
--map-bg:#E4E8E4    /* o mar, no mapa */
--map-dot:#C8CFC9   /* sobrou da trama de pontos, que saiu */
--ink:#111111  --ink2:#6B6B67  --ink3:#9A9A96
--green:#0B3D2E    /* ÚNICO acento: país visitado, botão, nav ativa, estrela */
--on-green:#F5F5F3
--photo-empty:#6E7F73  /* fundo de quando não há foto */
--r-photo:18px  --r-card:14px  --r-btn:10px  --r-sheet:28px
```

**As regras duras, que valem pra qualquer tela nova:**
- **Nenhuma borda de 1px. Nenhuma sombra.** O que separa é o espaço ou a superfície.
- **Um acento só** (`--green`). Erro e ação destrutiva são `--ink3`, não vermelho.
- **Nenhum gradiente**, com duas exceções: o escurecido no rodapé de foto com texto
  por cima (`linear-gradient(to top,rgba(0,0,0,.55),transparent 55%)`) e nada mais.
- **Uma família só: `Inter Tight`.** Cinzel sobrou só no wordmark. Fraunces, DM Sans
  e IBM Plex Mono saíram. Nenhum `text-transform:uppercase`, nenhum tracking positivo.
- Escala de espaço 4·8·12·16·20·24·32·48. **Margem lateral 20.**

**Pontes:** os nomes velhos (`--terra`, `--amber`, `--white`, `--dark`, `--border`,
`--mono`, `--shadow-*`) continuam no `:root` apontando pro sistema novo. Elas existem
pra que o CSS que ainda não foi reescrito já saia no visual certo — foi o que evitou
300 edições de uma vez. Ao mexer numa regra antiga, troque a ponte pelo token real.

### Componentes
- **Linha de lista** (spot, cidade, país, amigo): foto 64 raio `--r-card` · nome 16/600
  · meta 13 `--ink2` · valor à direita 13. Sem card, sem divisor.
- **Abas de texto** (categoria, filtro, Amigos): 15/600 `--ink3`; ativa `--ink` com
  `box-shadow:inset 0 -2px 0 var(--ink)`. Pílula preenchida saiu do app inteiro.
- **Segmentado** (só onde é escolha de estado — quero ir / fui / pular): trilho
  `--surface`, opção escolhida com o fundo `--base` por cima.
- **Estrela**: duas empilhadas, a de baixo `--ink3` e a de cima `--green`, com
  `clip-path` cortando a de cima — 0% cheia, 50% meia, 100% vazia. Meia estrela existe
  desde a migração 020; o toque na metade esquerda vale x,5.
- **Ação destrutiva**: palavra escrita no fim da tela, em `--ink3`. Nunca ícone de
  lixeira num canto de foto.

### Logo

São **duas peças, com papéis separados** — e isso é deliberado, decidido em
21/09/2026 depois de as duas conviverem por algumas horas e ficar claro que
competiam.

**1. O wordmark: "SPOT"**, em Cinzel maiúsculo (`letter-spacing` 6), e mais nada.
Aparece na tela de carregamento, no cabeçalho da tela inicial e no login.
- **Cor por fundo:** `#0B3D2E` sobre fundo claro · `#F5F5F3` sobre a foto do login.
- `viewBox="3 77 273 76"`, com a linha de base em `y=150` e `font-size` 100.
  **Medido, não a olho:** com a Cinzel de fato carregada, a tinta de "SPOT" vai de
  x=5 a x=274.5 e sobe 72 acima da linha de base (o S passa da altura de maiúscula
  — overshoot de letra redonda) e desce 2 abaixo. O `viewBox` antigo começava em
  y=81 e cortaria 3px do topo do S. **Mexeu na fonte ou no espaçamento, remede** —
  dá pra medir no navegador com `measureText` depois de `document.fonts.load`.

**2. O símbolo — desde 02/10/2026: "Trilha"**, um S feito de pedras de trilha que termina numa pilha de pedras, claro `#F5F5F3` sobre o verde `#0B3D2E` (escolha do Lucas, "por enquanto"). Original em `ferramentas/marca-trilha-original.webp`; todos os tamanhos saem de `node ferramentas/icone-trilha.cjs` (o original já é claro sobre verde: repinta pela luminância, limiares medidos 0,27–0,92; desenho com margem própria, escala 1; Android 70%). Prévia de link: `compartilhar-v3.png`.

**Símbolo anterior (28/09–02/10): "Travessia"**, um S em fita dando a volta no
mundo, claro `#F5F5F3` sobre o verde `#0B3D2E` (o Lucas escolheu a versão de fundo
verde). Original em `ferramentas/marca-travessia-original.webp`; todos os tamanhos
saem de `node ferramentas/icone-travessia.cjs` (repinta, 88% do quadro, sem alfa).
Simulado no tamanho real antes da troca: forte na tela inicial, confuso a 29 pt
(Ajustes) por causa dos continentes — avisado e aceito; uma versão simplificada
pra ícone (menos continentes, fita mais grossa) ficou como melhoria possível.
O wordmark "SPOT" em Cinzel NÃO mudou.

**Símbolo anterior (21–28/09): uma estrada em "S" com o sol nascendo**, claro sobre azulejo verde.
É o ícone do app, e só isso — não entra em tela nenhuma junto do wordmark.
- Desenho do Lucas (opção "01" de uma folha que ele gerou), entregue em 1024 sem
  cantos arredondados, que é como a Apple pede: ela aplica a máscara dela, e arte
  já arredondada sai com borda dupla.
- **Repintado**, porque as cores dele eram de outra família: verde `#345C44` e creme
  `#F4ECE4` (quente) viraram `#0B3D2E` e `#F5F5F3`. Importa porque o ícone fica ao
  lado de coisas pintadas no verde exato — botão, nav ativa — e verde quase-igual
  aparece como desleixo.
- Em `icon-180/192/512.png`, `mobile/assets/icon.png` (1024) e
  `mobile/app-store/icon-1024.png`. O favicon é PNG, não SVG: o desenho veio como
  imagem, não como vetor.
- **Pra repintar de novo:** `ferramentas/repintar-marca.html` (o original dele está
  em `ferramentas/marca-original-do-lucas.webp`). Ele mede as duas cores dominantes
  do arquivo e reconstrói cada pixel como a mesma mistura entre as duas cores de
  destino — trocar por igualdade exata deixaria halo da cor velha em cada curva,
  porque o contorno tem centenas de tons intermediários. A zona morta nas pontas é
  o que faz o chapado bater exatamente no `#0B3D2E`.
- Todo PNG de ícone sai **sem canal alfa** (`ferramentas/png-sem-alfa.cjs`): a Apple
  recusa o ícone de 1024 com transparência, e não há sharp nem PIL nesta máquina.

**A esfera armilar saiu.** Ela era o "O" de SPOT e foi a marca do app por um tempo;
está no histórico porque custou muitas rodadas. Histórico de rejeição, pra não
reabrir sem pedido: pin de localização → anel tracejado + ponto → círculo com elipse
sozinha ("parece um olho") → círculo com elipse + equador ("bola de basquete" —
simetria + laranja) → esfera com o anel inclinado -22° (o que resolveu, quebrando a
simetria) → aposentada quando a estrada em S virou o símbolo.
### Vocabulário
A unidade chama **spot**, não "lugar". Vale no placar, na lista, nos botões e nos
avisos. As exceções são a tagline ("seus lugares · sua voz") e o texto de divulgação
do site, onde "lugares" é a palavra que explica o que é um spot pra quem nunca entrou.

### Telas já na direção nova
Início, nav, Viagem, Cidade, Lista, Perfil, Ficha do lugar, Amigos, Explorar, Login,
folhas, mapa-múndi, perfil/viagem/cidade de amigo, comentários.

As **quatro abas nativas** (`mobile/Tela*.js`, `BarraDeAbas.js`) saíram do escuro em
21/09: as cinco listas de cor que cada arquivo declarava viraram um `mobile/cores.js`
só. Os NOMES lá são os de antes (`INK`, `ESCURO`, `ELEV`, `TERRA`...) pra não
reescrever nenhum lugar de uso — então alguns mentem, e `ESCURO` hoje é a cor mais
CLARA da tela. Está anotado linha por linha no módulo.

A fonte delas também já é a Inter Tight (`@expo-google-fonts/inter-tight`, um
arquivo por peso — no React Native `fontWeight` é ignorado com fonte carregada), e
o "+" flutuante da aba Viagens saiu em 22/09. **Nada do nativo é visto rodando
nesta máquina** (Windows, sem simulador de iPhone): a verificação é `npx eslint .`
mais `npx expo export --platform ios`, que pega import quebrado — o erro que vira
tela branca no celular. Ver na tela depende do TestFlight no iPhone do Lucas.

## Estado da App Store (01/10/2026)

**1.0.4 (build 23) APROVADA e no ar em 09/10/2026** (enviada 08/10 19:01 UTC, AFTER_APPROVAL, versão `09958714-5d29-4b32-8cc6-a0eace7a5cad`, script `_local/app-store-connect/enviar-1.0.4.cjs`; ponto na aba Amigos, placar 15a, Enviados com "esperando aceitar"). Enquanto estiver em revisão: nada de EAS Update. **1.0.3 (build 22) APROVADA e no ar em 08/10/2026** (enviada 07/10 20:55 UTC, AFTER_APPROVAL, versão `0ca9f896-72ae-437e-b456-d8ff99349021`, script `_local/app-store-connect/enviar-1.0.3.cjs`): só o + no topo da aba Viagens. Liberada também em Portugal, EUA e Suíça (07/10; app e ficha só em pt-BR).

**1.0.2 (build 21) APROVADA e no ar em 07/10/2026** (READY_FOR_SALE). Enviada em 07/10 02:03 UTC ( `AFTER_APPROVAL`, versão `f3bfd337-e0ea-4487-a567-62bf91a54378`, script `_local/app-store-connect/enviar-1.0.2.cjs`). Leva o da build 20 (anel do placar, Atividade, foto no feed) + build 21 (foto no card grande, pedido com @/cidade/spots, troca de conta limpa as abas, spot://c e spot://salvar). Enquanto estiver em revisão: nada de EAS Update. As páginas /c/ e /l/ só passam a usar spot:// quando a 1.0.2 estiver na maioria.

**1.0 APROVADA e no ar desde 01/10** (só Brasil, grátis): https://apps.apple.com/br/app/spot-seus-lugares/id6814856044 — a busca por nome leva até 1–2 dias pra indexar. **1.0.1 criada** no App Store Connect (id `8587766a-0ea8-4ac7-be0b-31ca3d087584`) com o **nome novo "Spot: Been There"**, subtítulo "Onde ir, pelos seus amigos", palavras-chave e novidades já gravadas; **1.0.1 APROVADA e no ar (05/10)**, build 19. Enviada em 03/10 03:03 UTC (logo Trilha + Viagens "Seu primeiro spot"), WAITING_FOR_REVIEW, `AFTER_APPROVAL` (aprovou, publica sozinho). Script: `_local/app-store-connect/enviar-1.0.1.cjs`. `?salvar` entrou no AASA em 05/10. **Ainda dizem "Spot - seus lugares" e NÃO podem mudar sem cuidado:** a marca verificada no Google (tela de login — trocar pede nova verificação) e a /sobre, que precisa ter escrito o nome da marca do Google.

### Histórico (29/09/2026)

**Em revisão: versão 1.0, build 11** (WAITING_FOR_REVIEW desde 28/09 17:21 UTC,
só Brasil, grátis, `releaseType AFTER_APPROVAL` — aprovou, publica sozinho).
Duas rejeições "2.1" já respondidas: 26/09 pediram vídeo + 5 respostas
(`mobile/app-store/resposta-revisao-2.1.md`); 28/09 a conta demo estava sem
conteúdo de amigo (resolvido com `demo2@meuspot.app` como amiga, SQL em
`ferramentas/conta-demo/`). **Build 16** (tudo de 27–29/09) está no TestFlight e
vai na 1.0.1, com o texto de `mobile/app-store/novidades-1.0.1.md`.

**Não usar EAS Update enquanto a 1.0 estiver em revisão:** a atualização pelo ar
alcança o runtime da build que o revisor está testando.

**Android (29/09):** preparado, não publicado — o Lucas pausou. APK de teste pelo
perfil `preview`; textos, capturas 1080×1920 e destaque 1024×500 em
`mobile/play-store/` e `ferramentas/capturas-loja/capturas-android/`. Falta dele:
conta Google Play (US$ 25), 12 testadores por 14 dias, Firebase pras notificações.

**Mexer na submissão pela API** (`_local/app-store-connect/asc.cjs`): trocar a build
é `PATCH appStoreVersions/{id}/relationships/build`. Reenviar depois de rejeição dá
409 "Version is not ready" até marcar o item rejeitado
`reviewSubmissionItems {resolved:true}`; aí `PATCH reviewSubmissions {submitted:true}`.

**Atualização pelo ar existe:** `runtimeVersion: appVersion` no app.json — mudança
só de JS nas telas nativas pode ir por EAS Update sem passar pela Apple. Mudança
de config/permissão/biblioteca nativa pede build.

O resto do histórico (build 4, App Store Connect) está em
`_local/PASSAGEM-DE-BASTAO.md` (fora do git: tem IDs de conta). O contexto completo —
o que foi feito no App Store Connect, decisões e pendências — está em
`_local/PASSAGEM-DE-BASTAO.md` (fora do git: tem IDs de conta). Os textos da loja e
as respostas dos questionários estão em `mobile/app-store/` (`ficha-da-loja.md`,
`etiquetas-de-privacidade.md`, `classificacao-etaria.md`, `login-apple.md`), e as
capturas e a receita que as gera em `ferramentas/capturas-loja/`.

**Entrar com a Apple** (diretriz 4.8, obrigatório porque existe Google) é nativo —
ver `mobile/app-store/login-apple.md`. Pede um build novo que substitui a build 4.
## Features construídas (funcionando em produção)

- Auth (Google OAuth + email/senha; Apple nativo só no app de iPhone, a partir do
  build que vier depois da 4), CRUD de viagens/spots, foto do lugar via Google
  Places e foto de destino via Unsplash — as duas atrás de Pages Function, com cache
  compartilhado no KV (ver Dívida técnica).
- **Nota de 0,5 em 0,5** no spot: toque na metade esquerda da estrela vale x,5
  (migração 020).
- Em spot de comida: botão de **Ligar** (telefone do Places), cardápio/site e
  Instagram. O TheFork saiu — busca genérica caía no lugar errado.
- **Amigos:** pedido de amizade por username (não por email — decisão explícita do Lucas), aceitar/recusar/cancelar, feed de atividade dos amigos (viagens marcadas, spots com status "been" — spots "want" não entram no feed, decisão deliberada pra não virar mural de lista de desejos).
- **Perfil:** mapa-múndi (d3-geo + world-atlas), username editável, "X/243 países" (lista completa ISO 3166-1 em pt-BR, gerada via pycountry — antes só tinha 47 países hardcoded).
- 243 países com bandeira + região + nome geo (pra bater com o TopoJSON do mapa) — tudo numa fonte única (`COUNTRIES`), não existe mais lista duplicada.
- **Explorar (26–27/09):** abas **Para você** (Google) e **Amigos** (spots dos amigos
  DENTRO da área buscada, pela coordenada do spot; ordem: 1º quantos amigos foram,
  2º nota) acima da busca. Busca aceita **rua, bairro, cidade ou país**: primeiro
  `resolverLugarDoExplorar` acha o retângulo do lugar (pede 5 resultados e fica com
  o 1º geográfico — "São Paulo" voltava um HOSPITAL em 1º), depois procura dentro
  (`locationRestriction.rectangle`, aceito no proxy). Tipo de comida é uma linha
  "Japonesa ▾" que abre folha com fotos de prato (`fotos-cozinha/`, domínio
  público, procedência em `creditos.json`); sem contagem por cozinha (decisão do
  Lucas: contar pediria uma busca paga por cozinha).
- **Foto de spot de amigo** sem foto ou com foto QUEBRADA (o `photos[].name` do
  Places expira): `fotoParaVer` busca a foto atual do lugar e só exibe.
- **Cidade onde mora** (`dates='__casa__'`): o card abre a mesma tela das viagens;
  lá "Excluir viagem" some. Desde 29/09 todo spot da cidade de casa vai pra ela:
  `saveSpot` redireciona na hora de salvar e `juntarSpotsDeCasa` move os antigos
  (só `trip_id`, nunca apaga viagem). O inverso também: lugar de fora salvo da
  tela de casa vai pra viagem dele.
- **Adicionar spot sem "Qual categoria?" (29/09):** `categoriaDoLugar` decide pelo
  tipo do Google (`primaryType` primeiro); a categoria aparece na folha da nota
  e troca num toque. A folha de categoria só sobrou pro "Mudar categoria" de spot
  salvo. **Foto própria** opcional na mesma folha (`NOTA_FOTO`, sobe só ao salvar).
- **Explorar sem fim (29/09):** esgotadas as 3 páginas da consulta, segue a fila
  de cozinhas/tipos vizinhos (`filaDoExplorar`); duas consultas seguidas com
  menos de 5 lugares novos encerram — trava contra rajada de busca paga.
- **Perfil do amigo (29/09, desenho 2b/3a/3b):** lista de Cidades com 3 fotos, busca por cidade/país (>6 cidades) que sobe pro topo; mostra Fui E Quero ir.
- **Explorar no mapa v3 (23/10, handoff `explorar-mapa-v3`, Claude Design):** é o Explorar de todo mundo (site e app a partir da build 17). Uma tela: mapa de borda a borda + campo flutuante (localizar dentro) + folha peek 96 / média 300 / cheia / prévia. Regra: nada aparece antes de ser preciso. Pinos HTML numa OverlayView (`exmCriarCamada`): amigo = foto do lugar com anel verde (alguém foi) ou claro (só quer ir) + avatares; os SEUS spots também aparecem (pedido do Lucas); Google = ponto verde (some abaixo do zoom 13); grupos com avatares + número abaixo do zoom 14. Amigos vêm de `plnSpotsDeles` (todos, de graça) somados aos da busca da área. Foto de pino SÓ a salva, nunca busca. Folha média: título-seletor "Comer por aqui ▾" + "Filtros" (folha `ov-exfiltros`: Comer/Ficar/Fazer, Dos amigos/Quero ir/Aberto agora, Cozinha). Arrastar o mapa pra um lugar novo busca as sugestões SOZINHO (o botão "Buscar aqui" saiu em 25/10: o Lucas não viu utilidade) — espera parar 900 ms, só fora da área já buscada, zoom 13+, grade guardada 24 h, até 25 por abertura. País inteiro (`EXPLORE.modoPais`): grupos por cidade, sem Google; a busca é ao tocar na cidade. Prévia com a frase do amigo + Quero ir/Fui + Salvar → faixa "Salvo em…" com Desfazer 4 s (apaga o spot). O mapa termina onde a folha começa (logo do Google visível). Busca paga só: abrir (leva por área, 24 h no servidor), escolher sugestão, parar o mapa num lugar novo, trocar categoria/cozinha. **Fora (depois):** "em alta da semana" (precisa de conta no servidor + cuidado de privacidade) e o "Permitir" localização dentro do app (casca nova, ver proxima-build.md). Código em `EXM`/`exm*`.
- **Lista pública `/l/<código>` (30/09):** compartilhar cidade OU país inteiro (janela `ov-compartilhar`). Tocar num spot abre folha com "Salvar no meu Spot" (`/?salvar=<código>.<id>` → `SALVAR_GUARDADO` no localStorage → depois do login `salvarSpotPendente` pede o spot a `/api/lista` op `spot` e salva em Quero ir) e "Ver no mapa". O `?salvar=` NÃO abre o app de iPhone (o AASA só tem convite): vai pelo site. Confirmação de cadastro por email aberta em outro navegador perde o pedido.
- **Planejar com amigos (30/09, desenho 4a–4g + pedido do Lucas):** só uma VISÃO (`PLN`/`pln*`), sem viagem do grupo. Destinos = vários países E cidades misturados (`PLN.destinos`). Spots dos amigos vêm TODOS de uma vez (cache 2 min) e o país de cada um sai da viagem ou, se ela não é de país (casa "São Paulo"), do ENDEREÇO. Fim do fluxo: **Montar minha viagem** (marca o que entra → salva como Quero ir na viagem de cada país, com `from_user_id`) e **Mandar pro grupo** (texto por cidade via `mandarTextoPraFora`). Entradas: tela do país/cidade e perfil do amigo (só amizade aceita). Texto evita preposição com país. **Entrada pelo Explorar: o Lucas é contra — não sugerir.** Fora: link `/p` (4h).
- **Importar notas (01/10, desenho 2a–2e):** `functions/api/importar.js` (Claude Haiku 4.5 com saída estruturada, até 150 lugares/15 mil caracteres, tetos 40/pessoa e 3.000/mês com aviso no celular; chave `ANTHROPIC_API_KEY` como Secret no Cloudflare; GET diz se está ligado e o app esconde a entrada sem chave). No app: `IMP`/`imp*`; a busca de cada lugar no Google pede só campos da faixa Pro. Entradas: "Colar uma lista" no Adicionar spot, texto com 2+ vírgulas na busca, vazio do Planejar. Privacidade cita a Anthropic.
- **Perfil, Explorar e feedback da Chu (05/10, handoff `ferramentas/design/perfil-explorar-chu/`, branch `perfil-explorar-chu`):**
  - **Próximas viagens** = SÓ viagem criada como próxima (`trips.proxima`: "Nova viagem" no Perfil ou "Montar minha viagem") e ainda sem Fui (`viagemPlanejada`). Decisão do Lucas, 05/10: "fui pra Argentina e deixei restaurantes em Quero ir não é planejar viagem" — viagem só com Quero ir fica na aba Viagens e só não pinta o mapa (`viagemConta`). Placar continua países · cidades · spots (continentes reprovado); feed continua na aba Amigos. Mora SÓ no Perfil (`naAbaViagens` tira da aba Viagens, do placar e do nativo). "Quem vê" por viagem (`trips.privada`, padrão Só eu vejo) — quem garante é o RLS da **028** (Quero ir de viagem privada, e viagem privada sem Fui, não chegam a amigo). Viagem criada sozinha só com Quero ir vira privada (`marcarViagemNova`/`fecharViagensNovas`). Primeiro Fui: folha `ov-virou` 1x por viagem + "Acabou de chegar".
  - **Meus spots**: Fui (inclui Não recomendo) | Quero ir, agrupado por cidade, 8 linhas + "Ver os N" no lugar. Rodapé: países, onde moro, Ajustes.
  - **Explorar**: `/api/lugar` sugere em 2 grupos (`sugestoes` + `spots`, 2 pedidos ao Google, KV `lugar_sug2_`); spot abre a prévia da ficha (`EXPLORE.avulso`, índice 'avulso'). Confirmação de salvar = faixa verde (`mostrarFaixaSalvo`), também depois do "Salvar spot".
  - **Ficha única**: spot de amigo abre a MESMA ficha (`abrirFichaDoSpotDeAmigo`: se é seu, a sua; senão a prévia, com `_comentId` = o spot dele). Bloco "Ana foi 5★ / Rafa quer ir" (`pintarDelesNaFicha`), Conversa N, preço em 4 níveis, carrossel de até 5 fotos (`montarCarrossel`, baixa só a visível + a próxima; `chaveDaFoto` lê o `ref` decodificado). A tela `friendPlace` saiu.
  - **Viagens**: placar países · cidades · continentes; "Onde você mora" em card; lista em linhas; "+ Adicionar" = só cidade/país, entra como viagem feita. Cidade: segmentado Fui | Quero ir. Fundo das telas = --base.
  - **Amigos**: busca "Buscar amigo ou @" (sem amigo, procura no Spot), "De {cidade}", e a tela **Atividade** (pedidos + Quero ir no que você indicou / também foi / comentou).
  - **Lista geral (Melhores/A–Z) saiu do site**; a tela fica no código só porque o placar nativo da build 19 ainda abre ela.
- **Robô dos Hotspots (26/10):** `functions/api/hotspots.js`. Quinta 23h (GitHub Actions, `.github/workflows/hotspots.yml`, sem segredo: as ops se protegem sozinhas) lê as fontes (canais do YouTube pela descrição; páginas de guia), a IA (Haiku) separa lugar + QUEM indicou (+ próprio/negativo/publi), acha no Google 1x (KV `hs_g_`, 1 ano), conta vozes diferentes com peso pro recente e monta a lista de SP e Rio (KV `hs_semana`; ≥2 vozes, 12 por cidade). Avisa o dono no celular; página de aprovar em Ajustes → "Hotspots da semana" (só aparece pro dono, tabela `moderadores`): Tirar/Voltar, Publicar agora, Buscar novidades, Fontes (colar link). Sexta 17h publica sozinho: viagem "Hotspots em <cidade>" na conta `oqms_previa`, spots Quero ir com nota neutra, sem nome de ninguém. Instagram fica fora (pede login). **Falta:** a parte que o USUÁRIO vê (tela/aviso "Hotspots em São Paulo" pra quem mora lá). A `oqms_previa` saiu da busca (037). **05/11:** a rodada automática é 1 por SEMANA (`hs_rodada_auto` = a sexta, `semanaDe`) — a trava de 6 dias desde qualquer rodada deixou o "Buscar novidades" do dono barrar a de sexta; o feed RSS do YouTube dava 404 pra todo canal e a playlist agora também cai pra página (`/playlist?list=`); fonte nova: playlist "Favoritos da cidade - São Paulo". **12/12:** a newsletter do Rio de 12/12 saiu SEM história (a vitrine foi publicada antes de as histórias existirem; só o teste do dono preenchia) e com a lista de 04/12 repetida (`semanaDe` contava pra trás a partir da sexta: com a rodada na quinta 02h UTC desde 08/12, a de 10/12 caiu na semana da de 04/12 e pulou). Agora toda edição busca a história que falta (`hs_hist_`, e `_nao` 5 dias quando a IA não acha fato) e `semanaDe` = a PRÓXIMA sexta. O GitHub atrasou a publicação de sexta 17 h (saiu sábado 01h06).
- **Cidade sem localidade no Google** (praia, parque): `cidadeDoEndereco` tira do
  endereço escrito — a Barceloneta virava "Catalunha".
- **Voltar do Android:** `window.voltarDoAndroid` (o site não usa histórico).

## Banco em São Paulo desde 11/11/2026 — projeto `hkbynilmpsfamsqochnk` (sa-east-1, Micro), org "Spot", plano **Pro** (backup diário de 7 dias; US$ 25/mês no cartão do Lucas, lançado no /gastos)

**A virada (11/11/2026, 16:37 UTC):** o Supabase não troca região de projeto;
foi projeto NOVO + cópia. Oregon (`kzidnilsyrvauzgelsqd`, us-west-2) ficou de
pé, intacto, como plano B — **apagar só com o Lucas**, depois de uns dias (cada
projeto Micro custa ~US$ 10/mês por hora de uso; o Pro cobre um). Também
apagar o token "migracao" da conta Supabase. Ninguém salvou nada em Oregon na
janela da troca (conferido).
- **Como foi copiado** (`_local/migracao/`, fora do git, com a cópia de Oregon):
  o roteiro EXATO do `supabase db dump --dry-run` (CLI 3.1) rodado com o
  pg_dump 17 portátil da EDB (o CLI local pede Docker). No pg_dump de Windows
  `--quote-all-identifier` tem que virar `--quote-all-identifiers` (não aceita
  abreviação). O dump do CLI deixa de fora auth/storage: o gatilho
  `on_auth_user_created` e as 4 políticas do bucket `uploads` foram recriados à
  mão (`extras.sql`). Fotos (17) copiadas pela API de storage, conferidas byte a
  byte; 19 links de foto no banco reescritos (`links.sql`).
- **Pegadinha que pegou:** o projeto novo dá EXECUTE/ALL pra `anon` em toda
  função e tabela criada (privilégio padrão + "Automatically expose new tables").
  O pg_dump não revoga o que o padrão deu, então funções e tabelas que Oregon
  tinha fechado (`moderadores`, `spot_fotos`, `cidades_visitadas`, as RPCs)
  nasceram abertas. Corrigido copiando as permissões exatas (`permissoes.sql`) e
  comparando 335 pontos entre os bancos (linhas, RLS, políticas, grants,
  funções, gatilhos, índices): idênticos. **Migração nova: escrever o REVOKE
  de anon/public explicitamente** — o padrão deste projeto abre.
- **Sessões:** copiadas com o banco; renovam no projeto novo (testado com conta
  de teste criada em Oregon). O `index.html` leva a sessão guardada de
  `sb-kzidnilsyrvauzgelsqd-auth-token` pra `sb-hkbynilmpsfamsqochnk-auth-token`
  com `expires_at` 0, então ninguém precisou entrar de novo.
- **Configuração de login copiada pela Management API**; a API devolve senha só
  como hash, então a chave do Resend é NOVA e o Google ganhou um 2º client
  secret. Google Cloud tem as DUAS URLs de callback (a de Oregon pode sair
  quando Oregon for apagado).
- **Cloudflare:** as Functions leem `SUPABASE_SERVICE_KEY_SP` (nome novo, pra
  virada não depender de trocar a chave na hora). A `SUPABASE_SERVICE_KEY`
  antiga ainda está lá e é de Oregon: pode sair junto com Oregon.
- **Conferir o banco sem pedir SQL ao Lucas:** `pg/pgsql/bin/psql` portátil +
  Session pooler (`_local/migracao-sao-paulo.env`; a senha tem `@`, codificar)
  ou a Management API (`POST /v1/projects/{ref}/database/query` com o token).

**Antes (histórico):** saiu da conta da Sólides em 12/10/2026 por "Transfer
project" pra org pessoal "Spot" (falta tirar o e-mail da Sólides do Team).
Oregon dava ~0,3 s mínimo por consulta só de distância, 0,7–1,5 s nas reais.

## Auditoria de 09/10/2026 (3 agentes: viagens/spots, Explorar/fotos/custo, perfil/privacidade)

**Migração 034 (`migrations/034_aceite_sem_troca.sql`) — RODADA em 09/10/2026 (o Lucas confirmou):** a
política de UPDATE em `follows` (008) não prendia o `follower_id`; um PATCH
direto na API num pedido recebido de uma 2ª conta virava amizade ACEITA com
qualquer pessoa (lê viagens/spots dela, passa por cima de bloqueio). Gatilho
`follows_sem_troca` + aceite checa `ha_bloqueio`.

Corrigido no site em 09/10: medição de posição na abertura do app (gastava a cota
paga sem abrir o Explorar); "Perto de você" reaproveitado prendia a busca da
cidade; "carregar mais" durante a atualização por trás trocava o termo; país sem
foto caía na do Google; re-escolha de foto de país perdia a foto em falha; foto
do Google com validade de 30 dias (o link expira); posição guardada arredondada;
convite pela conexão só pra conta < 48 h CONFERIDO NO SERVIDOR; convite/salvar
pendentes saem no logout; lojas da mesma rede na mesma cidade (>150 m) são spots
diferentes (`outraLoja`); nota da ficha capturada antes do await; retry de
insert de spot só em coluna desconhecida (não duplica); viagem do Montar nasce
"Só eu vejo" (`privadaSeMontando`); "Seu nome" como a pessoa escreveu.

Bugs de dados corrigidos em 09/10 (depois): viagem vazia que sobrava quando o
spot falhava (`desfazerViagemCriadaAgora`); cidades marcadas "zumbis" ao excluir
viagem/desmarcar país (`limparCidadesDePaisQueSaiu`); país só marcado vira a
viagem do spot novo em vez de nascer uma 2ª; cidade de mesmo nome em 2 países
(`viagemQueCobreEm` checa o país); `juntarSpotsDeCasa` não move Quero ir de
viagem privada.

**Pendente da auditoria (não feito):** Explorar
mostra "Nada encontrado" quando a cota estoura (e places.js sem aviso 50/80/100);
"Nesta área" do mapa sem arredondar (cada arrasto é busca paga); `lugar.js` sem
sessionToken (autocomplete cobrado por pedido); faixa de preço do Places
(Enterprise vs Pro) — conferir no faturamento do Google; `ha_bloqueio` com 2
argumentos deixa qualquer um consultar bloqueio de terceiros; `fui_em`/
`created_at` editáveis pelo cliente; sem CHECK de tamanho/formato em
display_name/username; `delete_my_account` apaga denúncias contra a pessoa.

## Auditoria de 11/10/2026 (2ª rodada: app nativo, Amigos/feed, desempenho)

**Migração 035 (`migrations/035_pontas_de_seguranca.sql`) — RODADA em 16/10/2026 (3/3 true):**
`ha_bloqueio` só responde sobre quem pergunta; `fui_em`/`created_at` de spots
decididos pelo banco em qualquer escrita; limites no perfil por GATILHO
`profiles_nos_limites` (nome cortado em 60, bio em 300, @ `^[a-z0-9_]{3,30}$`
conferido só quando muda) — CHECK foi descartado: mesmo NOT VALID ele vale em
toda edição, e perfil antigo com @ fora do padrão não salvaria mais nada; nome
do Google com 60+ letras quebraria o cadastro.

Feito no site/servidor em 11/10: card "Onde você mora" abre direto a cidade
(`abrirCasa` → `openCityScreen`, voltar = Viagens via `CIDADE_VOLTA`); filtro
Fui/Quero ir da cidade respeita o toque mesmo com o lado vazio; aviso no celular
em 50/80/100% da cota de busca (places.js); "Limite de buscas do mês" e falha
de rede no Explorar não viram "Nada encontrado"; "Nesta área" do mapa em grade
(potência de 2) — reaproveita cache; token de sessão no autocomplete
(`/api/lugar`, `SESSAO_LUGAR`); cidade "onde estou" por DISTÂNCIA; foto de amigo
no Explorar com teto; resposta num Quero ir privado não manda o nome do spot;
"comentou no seu spot"; "+ minha lista" com viagem PENDENTE (sem viagem vazia);
"Não recomendo" do amigo rotulado e contado como Fui; Atividade: data do Fui,
amizades por accepted_at, aceite próprio não acende o ponto, amigos carregados
se faltarem; ficha sem "nenhum amigo salvou" junto de "Ana foi"; Conversa N
atualiza; toque em notificação com o app fechado guarda o pacote até o login
(`NOTIF_PENDENTE`); 1ª carga com mais tentativas; **página do app com ETag no
middleware + `no-cache`** (304 em vez de 348 KB a cada abertura); preconnect das
fontes; mensagens técnicas trocadas.

**Pendente (ideias de desempenho que pedem migração ou mais cuidado):** Perfil
desenhando da memória; spots dos amigos via RPC; `(select auth.uid())` nas
políticas; pintar o cache antes de renovar o token; `sbFetch` renovando token em
todo 403. (Feitos: salvar spot sem esperar o `loadDashboard`; índices na 037;
comentários em 1 ida — 06/11, `amigosEmCache`.)

**Capa de cidade com foto do Google morta (06/11):** o link do Places às vezes
expira antes dos 30 dias do cache (Roma e Rio davam 404). `city-photo.js`
confere a foto guardada (`fotoMorta`) e escolhe de novo; o app testa a guardada
no aparelho (`fotoAbre`) antes de usar.

**Fotos de spot morrendo (11/11): 97 de 161 spots do Lucas sem foto.** Três
buracos no `place-photo.js`, todos fechados no servidor (vale pra toda tela,
nativa inclusive): (1) o link do CDN guardado 30 dias vencia antes — agora é
conferido com HEAD (grátis) antes de usar; (2) o CÓDIGO da foto gravado no spot
vence — Google responde 400/404 e o servidor pede a foto ATUAL do lugar
(`fotoAtualDoLugar`, KV `fotolugar_<id>`); (3) às vezes o Google aceita o código
velho e entrega link que já nasce morto — também conferido. Etiqueta da borda
`/_foto3/`; redirecionamento 1 h no celular. 61 spots ainda tinham o endereço
direto do Google com a chave antiga dentro: convertidos no banco. Conferido:
586/586 fotos de spot abrindo. No app, capa guardada no formato antigo (só o
link do Google) era usada sem teste e ficava vazia pra sempre: agora é esquecida.

## Aura Hackathon (Replit + Lucas Abreu) — o Lucas vai participar (19/10/2026)

Imersão de 2 semanas, online, grátis. Portal: `aura-hackathon.replit.app`.
- **21–27/out · Fase 1 (construção aberta):** entrada livre, sem seleção. Perfil
  completo (o Lucas já mandou) destrava um **código individual de créditos da
  Replit** no painel, a partir de 21/out. Lives abertas a todos.
- **28/out · curadoria:** Lucas Abreu escolhe **20 projetos** pra seguir
  (procura "substância: clareza de quem entendeu o problema"). Só os 20 pegam 2ª
  leva de créditos, office hours (Google Meet) e vão à final.
- **4/nov · final:** banca decide os vencedores.
- Equipe de até 3 (líder + 2); dá pra convidar o **Jezler** como colaborador na
  Fase 1. Cadastro do projeto no portal pede descrição, vídeo curto e link do app.

**O encaixe, que define a estratégia:** o hackathon é "nasce e vai ao ar NA
REPLIT" — link em `*.replit.app`. O Spot é nativo (App Store) e NÃO foi feito na
Replit, então apontar pra App Store não compete pela curadoria. **Jogada
acordada:** construir o **roteiro com IA como app web na Replit** (os dados do
Spot por trás) — tem `*.replit.app` de verdade pra mostrar, tese forte ("o Spot
já é real, isto é a próxima peça") e é a mesma feic que já estava na fila
("Montar roteiro", rascunhada em 19/10 — ver "Próximos passos"). Rascunho do
projeto no portal: Descrição e Tese já preenchidas; link e vídeo são da Fase 1.

## Pen test de 16/10/2026 (eu + 1 agente em paralelo, revisão defensiva)

**Feito e no ar:**
- **XSS armazenado via `category` (grave) — fechado.** A categoria do spot caía
  num `onerror="...('+cat+')"` (string JS dentro de atributo HTML): o `esc()`
  vira `&#39;` mas o navegador decodifica ANTES do JS rodar, então um `category`
  gravado via API direta (o RLS de spots não checa o VALOR) com aspa+payload
  escapava e executava no app de quem abrisse o spot (amigo vendo a cidade, ou
  quem salvasse de uma lista `/l/`) — roubo de sessão. `catSegura()` força os 3
  valores no render (mata linha já gravada torta) e no `salvarSpotDireto`; `CHECK
  (category in ('food','hotel','experience'))` no banco é o backstop (rodado
  16/10). Lição geral em [[spot-xss-esc-em-atributo-js]]: `esc()` NÃO basta pra
  dado em string JS dentro de `on*=""` — tem que ser valor de lista fixa, uuid
  ou `data-*`. Os ids de spot/usuário ali são uuid, por isso passam.
- **Cópia antiga do app servida na web — fechado.** `/ferramentas/instagram/fonte/app-real/app`
  (e `jornadas.mjs`, `demo.js`, prévias de dev) davam 200: app vencido falando
  com o Supabase real e dividindo a sessão com o app. `_middleware.js` bloqueia
  `/ferramentas`, `/_dev-previews`, `/_local`, `.mjs/.cjs` (conferido: 404).
- **Busca raspava a cidade de todo mundo — fechado (036).** `search_profiles`
  não mostra mais `home_city` de quem não é amigo aceito.

**Pendente (o Lucas decide; nenhum é urgente):**
- **Chaves velhas no histórico do Git:** a do Google ("Maps Platform API Key",
  sem restrição, 33 APIs, era a do servidor) foi APAGADA em 28/10/2026; o
  servidor usa a "Chave de API 4" (só Places API New) e a velha responde "API
  key expired". A do Unsplash continua ativa (o Unsplash não regera chave: só
  criando app novo) — o Lucas adiou, risco só de cota, sem custo.
- **Cota paga drenável com contas descartáveis** (busca 5.000/mês global cabe em
  ~4 contas; `place-photo` sem login). Segura no volume de hoje.
- Cache de 10 min do login deixa token revogado passar nos endpoints pagos;
  `/l/` revogado visível na borda por até 5 min. (Conferido 05/11: `/api/erro`
  só buzina com login e com texto fixo, e a busca do Instagram já é montada no
  servidor — esses dois saíram da lista.)

## Central dos sócios (meuspot.app/socios, 23/10/2026)

Hub protegido por senha com links pro que importa aos sócios: os docs
(Insights & decisões, Pauta pra conversa — Google Docs editáveis), o painel de
gastos, e atalhos (repo, App Store, Supabase, hackathon). Mesmo esquema do
`/gastos`: `socios.html` pede a senha e decifra `socios-dados.json` no navegador
(AES-GCM/PBKDF2, **mesma senha do gastos**, que mora só em `_local/` — NUNCA
escrever a senha neste arquivo: o repositório é público). **PENDENTE (28/10):
trocar a senha** — ela ficou escrita aqui até 28/10 e continua no histórico do
git; o Lucas escolhe a nova, eu cifro de novo os dois painéis. Os links em claro,
a senha e o sal ficam em `_local/socios/` (fora do git). **Mudar os links:**
editar `_local/socios/dados.json`, `node ferramentas/socios-cifrar.mjs`, commit
+ push de `socios-dados.json`.

## Painel de gastos dos sócios (meuspot.app/gastos, 12/10/2026)

Sócios: **Lucas Patriarcha** (paga tudo nos cartões dele) e **Lucas Jezler**,
meio a meio. O painel só documenta o que foi gasto e o "valor pra cada" —
dívida e transferências entre os dois o Lucas conversa por fora (pedido dele).
`gastos.html` pede a senha e decifra `gastos-dados.json` no navegador
(AES-GCM, PBKDF2 600 mil voltas). Dados e senha ficam em `_local/gastos/`
(fora do git). **Lançar um mês:** editar `_local/gastos/dados.json` (gasto pelo
MÊS DE USO; Google cobra no dia 1 o mês anterior; dólar a 5,40 por decisão
dele), `node ferramentas/gastos-cifrar.mjs`, commit + push do
`gastos-dados.json`. Link público do Claude não existe na conta da Sólides.
**Recibos:** arquivo em `_local/gastos/recibos/` + `recibos:[{arquivo,nome}]` no gasto; o script
cifra em `gastos-recibos/<id>.bin` (mesma chave, sal fixo em `_local/gastos/sal.txt`).

## Decisões de 13/10/2026 (o Lucas)

- **Planejar com amigos SÓ no Perfil e no perfil do amigo** (saiu de país/cidade: botão demais).
- **Pedidos SÓ na Atividade**; a aba "Pedidos" saiu (site e pacote da aba nativa).
- **"Recente" = só spots** que os amigos adicionaram (sem viagem planejada nem comentário).
- **Prévia de spot (Explorar/amigo): Quero ir/Fui só escolhe; quem grava é o botão Salvar.**
- **"% do mundo" sempre inteiro** (site já; nativo na fila da build).
- **Perfil do amigo mostra o mapa dele.** Perfil próprio: pedido pro Claude Design em Downloads.

## App em inglês (13/10/2026, pedido do Lucas: "o app inteiro em inglês")

- **Como liga:** começo do `<head>` do index.html decide `window.IDIOMA`: `localStorage spot_idioma` (Ajustes → Idioma, `trocarIdioma`) ou a língua do aparelho (pt → pt, qualquer outra → en). **Em português nada a mais carrega** — o app de quem usa em português é o de antes.
- **Como traduz:** o app continua escrevendo em português; `i18n/motor.js` traduz o que chega na tela (MutationObserver) e o pacote das abas nativas (`trObj` em `falarComACasca`; `voltar()` destraduz o que a aba devolve numa ação, ver o fim do script). Dicionário em `i18n/en.js` (`SPOT_EN` frase→frase; `SPOT_EN_MODELOS` com `{n}`/`{x}`; modelo estrito = cada {x} tem que ser nome próprio ou texto do app, senão nota de usuário sairia meio traduzida). País: inglês pela bandeira (Intl.DisplayNames; `window.COUNTRIES`). Cidade, nome de lugar e nota do usuário ficam como estão (são dado).
- **Texto novo no app:** `node ferramentas/i18n-extrair.mjs --faltando` lista o que não tem tradução; `IDIOMA=en node ferramentas/pente-fino.mjs` e `IDIOMA=en node ferramentas/jornadas.mjs` rodam o app em inglês e gravam em `_local/i18n-faltando-*.json` o que apareceu sem tradução. Os testes rodam em português por padrão (o Chrome deles é em inglês: `spot_idioma=pt` forçado). Em inglês o pente-fino tem que dar ERROS (0); as jornadas dão ~10 falhas que são só checagem de TEXTO em português ("Mora em", "pedido enviado") — o resto, que é o banco, tem que passar.
- **Abas nativas:** `mobile/idioma.js` (ver proxima-build.md). **Notificações:** `notificar.js` op `idioma` grava `idioma_<uid>` no KV (o app manda 1x por mudança, em `guardarEnderecoPush`) e o envio usa `TEXTOS_EN`. **/c/** pela Accept-Language (Vary); **/l/** carrega o motor quando o navegador não é pt. **Termos, privacidade e suporte** com as duas versões na página (`ferramentas/pagina-bilingue.cjs`). **/sobre** continua só em português (marketing + verificação do Google).
- **Falta (do Lucas):** colar os e-mails bilíngues no Supabase (`ferramentas/emails-de-login/`); a ficha da App Store em inglês (`mobile/app-store/ficha-da-loja-en.md`) e capturas em inglês; mandar as abas nativas (EAS Update ou build).

## Custo e cotas (27/09/2026) — o Lucas disse: "isso não pode falhar"

- **Google Cloud (projeto spot-499219), cotas por dia na Places API (New)**, postas
  pelo Lucas: SearchTextRequest e GetPhotoMediaRequest. Conferir no painel antes de
  afirmar valor — em 27/09 os números no painel não eram os que eu tinha sugerido.
- **Brave (Instagram): pago** desde 26/09, US$ 5 por mil. Teto do mês 20.000 em
  `find-instagram.js` é só rede contra desastre; o que segura o gasto é a MEMÓRIA
  por restaurante no KV (`ig_<hash nome|cidade>`, 180 dias achado / 30 não).
- **Foto é o gasto do Google (12/10/2026):** em 1–12/10 o Google cobrou
  R$ 109,02 de uso, TUDO no SKU "Places API Place Details Photos" (busca e
  detalhe: zero), com pouquíssimos usuários — +48% sobre 19–30/09. Feito:
  `place-photo.js` guarda a foto por LUGAR + `s` (tamanho original + resumo do
  autor, `idDaFoto`, mesmo cálculo no app e no servidor) além do código, que
  vence e pode mudar entre buscas; a busca do "Adicionar spot" só baixa foto
  700 ms depois de a pessoa parar de digitar, e só a visível. NÃO medido ainda
  qual dos dois pesava mais: conferir o relatório do Google (Faturamento →
  Relatórios, SKU) uma semana depois de 12/10.
- **Busca do Adicionar spot pela sugestão (11/11/2026):** era a busca de texto
  (US$ 32/mil, 5.000 grátis), o pedido que cresce com o número de pessoas. Agora
  `/api/lugar` op `buscar` usa o Autocomplete (US$ 2,83/mil, 10.000 grátis) e
  devolve no formato da busca de texto; a foto vem do detalhe pedindo SÓ
  `photos` (não cobrado). Vazio/falha → o app cai sozinho na busca de texto;
  "Ver mais resultados" chama a de texto de propósito. Preços conferidos na
  tabela do Google em 11/11: campo `rating`/telefone/horário/preço joga a busca
  na faixa Enterprise (US$ 35/mil, só 1.000 grátis) — o Explorar e a ficha
  pedem esses campos. **Falta conferir no faturamento** que o SKU de Text
  Search caiu e que o detalhe só-foto segue sem cobrança. Próximos, se
  precisar: guardar o id do Google no spot (as buscas de manutenção por nome
  viram detalhe por id) e o check-in por perto (searchNearby, sem cache).
- **Aviso no celular do Lucas** em 50/80/100% das cotas de Instagram e de fotos
  (`functions/api/_aviso-dono.js`, acha o dono pela tabela `moderadores`).

## Dívida técnica conhecida (Lucas já está ciente, discutido explicitamente)

> Os dois primeiros itens desta lista **já foram resolvidos** e ficaram desatualizados
> aqui por semanas — em 21/09/2026 eu repeti pro Lucas que o Unsplash era um problema
> aberto sem conferir o código, e estava errado. **Confira antes de repetir.**

1. ~~Chaves de API expostas no client~~ — **resolvido.** Google Places e Unsplash
   vivem como env var no Cloudflare, atrás de Pages Functions. A anon key do Supabase
   continua no client porque é pública por desenho; quem protege é o RLS (008).
2. ~~Unsplash 50 req/hora~~ — **resolvido.** O cache saiu do localStorage (que era por
   aparelho: dez pessoas abrindo "Split" gastavam dez requisições pela mesma foto) e
   virou KV compartilhado com validade de 6 meses, em `functions/api/city-photo.js`.
   Hoje só cidade **inédita** gasta cota: pra estourar, 50 cidades nunca vistas por
   ninguém na mesma hora. Há ainda teto mensal (1200) e por usuário (80).
   **O que sobra:** a chave é de app "Demo" no Unsplash, e os termos deles pedem
   aprovação de produção antes de publicar. **A documentação deles diz 1.000/hora**;
   o número 5.000 aparece na central de ajuda e em artigos de terceiros, e pode ser
   antigo. De todo jeito é de graça nos dois níveis. Pede-se em
   `unsplash.com/oauth/applications`, ou por `partnerships@unsplash.com`; eles revisam
   à mão em ~5 dias úteis e pedem capturas — as mesmas que a App Store precisa.
   As três exigências técnicas (hotlink da URL da API, disparo do endpoint de
   download, crédito com link e `utm_source`) já estão atendidas em
   `functions/api/city-photo.js`.
3. **Single HTML file gigante** — ótimo pra iterar rápido em chat, ruim pra qualquer dev revisar/testar depois. Candidato natural a virar múltiplos arquivos agora que o projeto migrou pro Claude Code.
4. **Sem staging** — cada push no `main` vai direto pra produção. Existe CI
   (`.github/workflows/ci.yml`: `node --test` + sintaxe do script e das functions),
   mas ele roda EM PARALELO com o deploy: avisa, não impede. Rodar `node --test`
   antes de todo push. Desde 06/10, também `node ferramentas/pente-fino.mjs` (ERROS (0)) e
   `node ferramentas/jornadas.mjs` (FALHAS (0)): duas contas no mesmo banco falso que imita
   o RLS — pedido, aceite, comentário, Planejar, bloqueio, troca de conta. Os dois pedem o
   servidor estático local na porta 8935. **Desde 11/11/2026, um comando só faz tudo:
   `node ferramentas/antes-de-subir.mjs`** (instala o puppeteer-core se faltar, sobe o
   servidor na 8935, roda os três e diz "Pode subir" ou não). Roda em qualquer clone: o
   caminho da máquina do Patriarcha saiu dos testes (`ferramentas/_base-de-teste.mjs` acha
   a raiz, o puppeteer e o Chrome). **O Jezler (sócio, colaborador `ljezler` no GitHub)
   sobe direto no main, sem aprovação do Patriarcha** — decisão dele, 11/11; por isso este
   comando é a única trava: sempre `git pull` antes de mexer e o comando antes do push.
   Chave pra testar na máquina só em variável de ambiente ou `.dev.vars`/`.env` (estão no
   `.gitignore`; o repositório é público).

## Próximos passos discutidos (não construídos ainda, sem ordem de prioridade fechada)

- **IA dentro do Spot** — duas ideias concretas already discutidas com o Lucas:
  1. **Recapitulação de viagem**: gerar texto narrativo juntando notas+spots de uma viagem, pra compartilhar.
  2. **Buscar sugestões via blogs** (complementaria a aba "Explorar", que hoje busca por cidade e mostra o que os amigos marcaram; o Lucas chamou a ideia de "SpotAI" em 23/09, sem decisão): backend chama Claude com a ferramenta de web search ativada, pesquisa blogs de viagem reais sobre o destino, devolve lugares sugeridos com motivo — usuário confirma e adiciona (cai no fluxo normal de Google Places + nota pessoal). Enquadrar como sugestão, nunca como fato.
  - As duas precisam da MESMA peça de infra (function serverless escondendo a chave Anthropic) — construir uma vez, os dois recursos em cima.
  - Modelo sugerido: Claude Haiku (rápido/barato, mais que suficiente pra essas tarefas). Não confiar em preço de cabeça — checar docs.claude.com antes de decidir volume de uso.
- ~~**Rebranding do app inteiro**~~ — **feito** em 20–21/09/2026. Os emoji de
  interface já tinham virado ícones SVG (`icon()`/`ICONS`/`data-ic`) numa leva
  anterior; a direção "F" cobriu o resto, tela por tela (ver "Sistema de design").
  **O que sobrou dessa frente:**
  - A aba **Explorar** existe e funciona (busca por cidade + o que os amigos
    marcaram), mas ainda é a mais fraca — foi a única que o pacote de design não
    desenhou, só herdou os tokens.
- **Placar entre amigos** (gamificação) — Lucas achou "fraco", não vale reintroduzir sem uma abordagem nova.
- **Importar notas soltas via IA** — colar bagunçado (bloco de notas/WhatsApp) e a IA separa em lugares estruturados. Mesma peça de infra do recap/explorar.

## Email de autenticação (Resend)

O Supabase manda confirmação de cadastro e recuperação de senha por SMTP
próprio, configurado em **Authentication → Emails** — não em Settings; a tela
mudou de lugar e procurar por "SMTP Settings" não acha.

```
Host:     smtp.resend.com    Port: 465
Username: resend             (a palavra literal, não um email)
Password: a chave do Resend, começa com re_
De:       nao-responda@meuspot.app
```

**Por que isto existe:** o remetente embutido do Supabase entrega **2 emails
por hora no projeto inteiro** e é documentado como não sendo pra produção. Na
prática, ninguém conseguia criar conta no Spot — o email de confirmação
simplesmente não chegava, e o sintoma parecia problema do usuário.

**Pegadinha que já mordeu:** o Resend verifica o domínio RAIZ (`meuspot.app`).
O subdomínio `send.meuspot.app` que aparece no DNS é só o caminho de retorno
das mensagens. Mandar **de** `@send.meuspot.app` devolve
`unexpected_failure: Error sending confirmation email` — erro que não diz nada
sobre a causa e custou uma rodada inteira pra achar.

**Os dois tetos, e qual aperta primeiro:**

| onde | limite |
|---|---|
| Supabase → Rate Limits → sending emails | 100/hora (configurável, de graça) |
| **Resend plano grátis** | **100 por DIA**, 3.000/mês |

O do Resend é o que aperta. Se estourar, o plano Pro custa US$ 20/mês, dá
50.000 e acaba com o limite diário — dois minutos, sem tocar em código.

**Login com Google não gasta email nenhum.** Só cadastro por email/senha e
recuperação de senha consomem a cota, e os dois dividem o mesmo bolo.

**Como testar sem pedir nada ao Lucas:** um POST em `/auth/v1/signup` com a
anon key devolve **200 + `confirmation_sent_at`** quando o SMTP está de pé, e
**500 `unexpected_failure`** quando não está.

## Estado do banco (migrações aplicadas)

001 a 042 já foram rodadas no Supabase (**042** = tabela `spotai_conversas` (as conversas do SpotAI guardadas na conta: só o dono lê e escreve, 20 perguntas por conversa, 50 conversas por pessoa por gatilho, ON DELETE CASCADE com a conta); ensaiada em PGlite com 13 checagens de RLS e rodada 08/12/2026 com o OK do Lucas, 5/5 true. **041** = `delete_my_account` guarda as denúncias CONTRA a pessoa (`dono_id = null`) em vez de apagar; rodada 01/12/2026 com o OK do Lucas, ensaio dry_run ok, grants iguais. **040** = as 58 políticas de RLS com `(select auth.uid())` em vez de `auth.uid()` (calcula uma vez por consulta, não por linha); rodada 01/12/2026, 6 contas × 16 tabelas enxergando o mesmo antes/depois. **039** = V4 das Listas: `listas.data_ini/data_fim/feita_em/roteiro_dias`, `lista_spots.dia/turno` (roteiro; UPDATE por quem é da lista, gatilho `lista_spots_so_roteiro` só deixa mexer em dia/turno) e RPC `lista_feita(l)`; rodada 16/11/2026 pelo Lucas, 5/5 true. **038** = listas compartilhadas (`listas`, `lista_membros`, `lista_spots`; só o dono chama, só amigo aceito; cada spot guarda quem pôs), `spot_curtidas`, `comentario_curtidas` e `spot_comments.responde_a`; testada em PGlite com 26 checagens de RLS; rodada 09/11/2026 pelo Lucas, tudo true. **037** = `profiles.oculta` (a `oqms_previa` sai da busca de pessoas; `find_profile_by_username` não filtra, o @ segue reservado) + índices em spots(user_id/trip_id), trips(user_id), follows(following_id/follower_id); rodada 05/11/2026, 4/4 true. **036** = `search_profiles` esconde `home_city` de quem NÃO é amigo aceito — pen test 16/10, a busca raspava nome+@+cidade de todo mundo; rodada 16/10/2026, anon false/logado true. **035** rodada 16/10 (ver acima). Fora das migrações, o pen test de 16/10 também pôs `CHECK (category in ('food','hotel','experience'))` em `spots` — backstop do XSS armazenado via category, ver "Auditoria de 16/10". **034** = gatilho `follows_sem_troca` (UPDATE não troca os lados do pedido) + aceite checa bloqueio; rodada em 09/10/2026. **033** = `follows.accepted_at` + gatilho `follows_aceito_em`: a hora do ACEITE, que a Atividade usa no "agora são amigos" — antes era a do pedido e aceite tardio ficava escondido; rodada em 08/10/2026, 2/2 true. **032** = tabela `cidades_visitadas` (marcar cidade sem spot; dono escreve, amigo lê), `spots.fui_em` + gatilho (feed ordena pelo Fui, não pela criação), RPC `perfis_da_conversa(spot)` (nome de quem comentou sem ser amigo), `pending_request_profiles` com home_city/spots, `handle_new_user` usa o nome do Google/Apple em vez do começo do e-mail (e corrigiu os nomes antigos), pedido de amizade recusado no banco se houver bloqueio (`ha_bloqueio`); rodada em 06/10/2026, 8/8 true. **031** = `search_profiles` devolve `home_city` e `spots` (Fui fora de viagem privada) e põe conta com uso antes da vazia — três contas "Lucas Patriarcha" iguais na busca fizeram o pedido da Isabella ir pra conta errada; rodada em 06/10/2026, anon false/logado true. **030** = tabela `spot_fotos`: várias fotos suas por spot (até 10, no app), vê quem vê o spot, põe só o dono; rodada em 05/10/2026. **029** = `spots.tipo` (tipo do Google, monta "O melhor de cada tipo") + `profiles.ranking` jsonb (ordem arrastada e desempate do "Seus melhores"); rodada em 05/10/2026, 2/2 true. **028** = próximas viagens: trips.privada/proxima + RLS que esconde de amigo os Quero ir de viagem privada; rodada em 05/10/2026, 4/4 true. Efeito colateral esperado: consulta SEM login a trips/spots agora dá 401 "permission denied for function" em vez de []; o servidor usa a service key e não é afetado) — 001–025 conferidas coluna a coluna em
23/09/2026, 026 rodada e conferida (`anon = false` nas duas) em 25/09/2026, **027**
rodada em 27/09/2026 (5/5 "true" na conferência; RPCs novas recusam anon).
**027** = cadastro não quebra com username repetido (`handle_new_user` com sufixo);
bloqueio desfaz amizade no banco e `redeem_invite` recusa bloqueado; **e-mail saiu
de `profiles`** (gatilho zera; o dono do app mora em `moderadores`, lida só pelo
servidor); spot só em viagem do dono; busca de pessoas sem curinga;
`registrar_aparelho`; bucket `uploads` 5 MB só imagem.
**Pegadinha da 026:** função criada sem `revoke ... from public` continua
executável por `anon` mesmo depois de `revoke ... from anon`, porque o EXECUTE
padrão do Postgres vai pra PUBLIC. Função nova precisa dos DOIS. Destaques:

- **008** — RLS de verdade em `follows`, `profiles`, `trips` e `spots`. Antes disso a
  política de INSERT em `follows` não checava o `status`, então dava pra virar amigo
  de alguém sem ser aceito. Rodar `migrations/008_verificar.sql` devolve 8 linhas OK.
- **009** — `spots.subcategory` (subcategoria de experiência).
- **010** — `spots.phone` (o botão "Ligar" que substituiu o TheFork).
- **011** — tabela `invites` + `invite_owner()` + `redeem_invite()` (convite por link).
- **020** — `my_rating` virou `numeric(2,1)`: a nota aceita meia estrela. Antes era
  `integer`, e mandar 4.5 devolvia **400 `22P02`** — o PostgREST valida o TIPO da
  coluna antes da permissão, então o erro não tem nada a ver com RLS.
- **012** — tabela `spot_comments` (comentar no spot de um amigo). Ficou pendente por
  uma semana enquanto o código já estava em produção: comentar simplesmente não
  funcionava, e a mensagem de erro ("Tenta de novo em alguns segundos") sugeria
  problema passageiro. **Tabela** que não existe devolve **404 `PGRST205`** — diferente
  de coluna, que é 400 `42703`.

**Como conferir o schema sem pedir SQL ao Lucas:** a anon key está no `index.html` e o
PostgREST valida a coluna antes da permissão. Então
`curl "$SB_URL/rest/v1/spots?select=<coluna>&limit=1"` com `apikey`+`Authorization`
devolve **400 `42703`** se a coluna não existe e **200 `[]`** se existe (o `[]` é o RLS
barrando, o que de brinde confirma que ele está ligado).

## Login com Google: a marca na tela de consentimento

A tela do Google mostrava "para continuar em kzidnilsyrvauzgelsqd.supabase.co".
Em 25/09/2026 a marca foi mandada pra verificação no Google Cloud (projeto
`spot-499219` → Google Auth Platform → Branding), com o nome
**"Spot - seus lugares"** — "Spot" sozinho foi recusado por poder ser
confundido com outras marcas. **Verificada e publicada no mesmo dia**, SEM
logo: o logo foi recusado duas vezes ("não identifica a marca") mesmo aparecendo
na /sobre, e é opcional — o nome é o que tira o endereço do Supabase da tela.
Público-alvo em produção.

O que a verificação exige e já está no ar — **não apagar nada disto**:
- `meuspot.app/sobre` (`sobre.html`): a página inicial pública. A raiz do
  site é o app (um login), e o Google recusa login como página inicial. Ela
  precisa ter o nome exato "Spot - seus lugares" escrito.
- `functions/googlee9a933c6e0f8cda5.html.js`: a verificação do domínio no
  Search Console. É function e não arquivo porque a Cloudflare redireciona
  `.html` pro endereço sem extensão (308). O Google reconfere de tempos em
  tempos; se sumir, a propriedade cai e a marca junto.
- `privacidade.html`: a linha do que o app recebe do Google/Apple no login.
- Logo de 120×120: `ferramentas/capturas-loja/logo-google-120.png`.

## Acesso ao GitHub

O push é por **SSH** (`git@github.com:patriarchalucas-blip/SPOT.git`), com a chave em
`~/.ssh/id_ed25519` registrada na conta como "Claude Code - notebook Lucas".

**A porta 22 é bloqueada em algumas redes** (funcionou de casa e falhou com
`Connection timed out` no dia seguinte, provavelmente na rede do trabalho). Por isso
`~/.ssh/config` aponta `github.com` para `ssh.github.com:443` — a porta do HTTPS, que
nenhuma rede fecha. Se o push falhar por timeout, confira se esse arquivo existe.

Não havia credencial HTTPS do GitHub nesta máquina em momento nenhum — as guardadas no
Windows Credential Manager são do GitLab. O que funcionava antes vinha do ambiente do
agente e se perdia a cada reinício de sessão, o que gerou uma tarde inteira de upload
manual pela interface do GitHub. **Se o push falhar com "could not read Username",
confira se o remote voltou pra HTTPS** — não tente autenticar por HTTPS, não há
credencial pra isso.

## Como Lucas trabalha (importante pro Claude Code também)

- Prefere que decisões de escopo grande (redesign, arquitetura) sejam **discutidas antes de executar** — ele literalmente diz "não execute ainda" quando quer só pensar junto, e "execute" quando quer que rode. Respeitar isso.
- Detesta ficar subindo SQL manualmente no Supabase repetidas vezes — sempre que possível, preferir soluções client-side/migração automática em vez de pedir mais uma rodada de SQL, e quando for inevitável, avisar antes e agrupar tudo num único script.
- Valoriza diagnóstico antes de pedir pra ele testar às cegas — checar código, simular localmente (ex: headless browser) antes de afirmar "deve estar funcionando".


## 10/12/2026 — Oregon apagado

A invoice do Supabase de 10/12 veio US$ 33,61: US$ 25 do Pro + US$ 8,61 do banco de Oregon ligado (dois bancos Micro passam do crédito de US$ 10 do Pro). Conferido que nada foi gravado em Oregon depois da virada de 11/11; o Lucas disse "sim, vamos apagar oregon" e o projeto foi apagado pelo painel. Ficaram, sem efeito: a `SUPABASE_SERVICE_KEY` antiga no Cloudflare e a URL de callback de Oregon no Google.

## 12/12/2026 — Painel de gastos mais visual e Próximos passos na central

- O Lucas achou o acerto confuso: pediu um check em cada gasto já pago. Regra: a transferência do Jezler paga a parte dele dos gastos mais antigos primeiro (mês de uso, depois ordem do lançamento); o que sobra em aberto soma o "Falta transferir".
- "Mais visual, e o Jezler também acessa": mostrei 3 variantes (anel, cartões por mês, trilha de pedras). Ele escolheu o **anel** (A): anel de quanto da parte do Jezler já entrou, mês a mês em barras pago/falta, "Pra onde foi" em blocos (squarified).
- Central dos sócios ganhou **Próximos passos** que os dois editam (escolha dele, contra "só eu atualizo"). Lista cifrada no navegador e guardada no KV (`socios_passos`); o servidor confere um passe tirado da senha (bytes 32–63 do PBKDF2) contra o SHA-256 dele no `socios-dados.json`. Conflito: o segundo refaz o toque sobre a versão nova. Começou com os dois exemplos dele (influencers de Salvador, Dionísio AI).

## 14/12/2026 — Hotspots em Salvador, pelo TikTok

- O Lucas pediu Hotspots em Salvador e "mais fonte". O YouTube de lá é fraco: Comer em SSA parou em 2023, e só o Vibe Culinária faz resenha com frequência. A imprensa (Alô Alô Bahia, Correio, A Tarde) mistura comida com cultura. Quem indica comida em Salvador está no TikTok/Instagram.
- O TikTok barra robô na página do perfil, mas a de incorporar perfil (`/embed/@nome`) traz os ~10 vídeos recentes com a legenda, e a data sai do número do vídeo. Novo tipo de fonte `tiktok` (`videosDoTiktok`); colar o link do perfil na página de aprovar também funciona.
- Entre 7 perfis ativos, ele escolheu os 4 de comida: @ondecomeremsalvador, @comeremssa, @pietro.chef, @salvadordicaas. Ficaram de fora @amoramota (muita publi), @avidaemsalvador (bairro/passeio) e @alice.visita. Ainda não entraram, mas estão à mão: Vibe Culinária (YouTube) e o Prêmio Melhores da Gastronomia Salvador 2026 (lista fixa).
- Cupom de desconto da casa passou a contar como publi no texto da IA (no TikTok de Salvador aparece muito).

## 14/12/2026 — Folha Adicionar spot com as fotos do lugar

- O Lucas: a folha "não carrega foto do spot e é horrível, muito poluída". A foto nunca foi mostrada ali: o lugar já trazia a do Google, mas a folha desenhava só o ícone da categoria.
- Mostrei 3 variantes (foto em cima, cartão enxuto, foto de capa). Ele escolheu a **A, foto em cima**, sem a categoria, e pediu pra **rodar as fotos** e reconhecer se é aquele lugar mesmo. Perguntou se dá pra trocar a categoria depois: dá, pelo menu da ficha.
- Saíram o título "Adicionar spot", o endereço com CEP, os ícones de Quero ir | Fui, o "Aparece em / escolhido pelo Google", a subcategoria e o rótulo da nota.
- Ideia em aberto, sem resposta dele: a foto em que a pessoa parar vira a capa do spot. Por ora a capa segue a 1ª do Google.
- De carona: as estrelas de "Sua avaliação" eram pintadas de preto 10% (sobra do tema claro) e sumiam no fundo verde.
- Depois ele pediu também o @marcadeoxente (comida em Salvador, 7,6 mil seguidores): 5ª fonte de lá.

## 14/12/2026 — Para onde vai o SpotAI (conversa com o Jezler)

- Dores combinadas: memória ("onde era aquele lugar?") já está bem resolvida; o buraco é a **descoberta**. O SpotAI de hoje só traduz o pedido pra uma busca do Google e mostra a lista, sem texto (de propósito, pra IA não inventar fato), e por isso perde pra um Claude/GPT comum, ainda mais pra quem não tem amigo no app.
- Citar curador pelo nome ("indicado por @fulano") está **fora**: precisaria de autorização de cada um. A base dos curadores pode ordenar os resultados por trás, sem aparecer o nome.
- Desenho escolhido (canvas "SpotAI que conversa", Claude Design): uma **mistura**. A pergunta curta (almoçar/passear? saindo de onde?) só quando o pedido é vago; depois a indicação com opinião, em texto, com os cards dos spots, que nunca depende do que a pessoa salvou; se ela tem salvos que combinam ("Quero ir", "Fui, nota 5"), o SpotAI lembra embaixo.
- "Não gostei, quero outra": nunca repetir o que já mostrou na conversa; com motivo, mexer só nele; sem motivo, trazer opções diferentes das recusadas; ampliar a área por último, avisando.
- A praia repetida que o Lucas viu: o servidor não sabe o que já foi mostrado. Ele preferiu **não remendar o SpotAI atual** e esperar a versão nova, que já nasce sem repetir.

## 14/12/2026 — SpotAI novo, etapa 1: a base de indicações

- Plano do SpotAI que conversa em 5 etapas (base de indicações, cérebro novo, tela da mistura, teste com ~30 perguntas reais, liga primeiro só pros sócios). Custo estimado por pergunta: Haiku 5.5 ~US$ 0,002, Sonnet 5.5 ~US$ 0,04. O Lucas perguntou se o Haiku dá conta: a aposta é que sim se as regras que não podem falhar (não repetir, ordem das fontes, ampliar por último, separar os salvos) ficarem no código; o teste decide.
- Etapa 1 no ar: tabela `indicacoes` (migração 043, rodada com o OK dele). Todo lugar citado pelos curadores nos últimos 6 meses e achado no Google, com vozes, primeira e última data; quem indicou não vai pro banco. RLS ligado e nenhuma política, de propósito: só o servidor (service key) lê e grava. O robô grava a cada rodada; `op: 'indicacoes'` (dono) enche com o que já foi lido, sem gastar IA nem Google. Ainda não há o "motivo" de cada indicação: o robô não extrai isso hoje.

## 14–15/12/2026 — Mapa da Você: toque, enquadramento e nomes das cidades

- Jezler: tocar nos países visitados só abria os EUA; mapa apertado, Austrália na ponta. Causa: o onPress do react-native-svg errava o alvo com viewBox deslocado + slice + zoom. Agora o toque é medido e o país sai de uma conta (`acharPais.js`); quadro novo sem corte. Turquia e Saara Ocidental não casavam com o nome do mapa (Türkiye / Western Sahara) e não pintavam: corrigido. EAS Update + site.
- Lucas: o mapa é "igual ao do Been" e feio. Prancha com variantes (contorno 50m com fronteira em fio, "vivo" com cidades piscando, zoom até o spot com ruas de Lisboa). Recusados: país com foto, linha do tempo, mapa do amigo ("ficou uma bosta"). Gostou da fronteira melhor; achou o vivo ainda pouco vivo.
- Decidido: nome das cidades no mapa, sem letra em cima de letra e sem poluir; depois "tira os pontinhos". No ar (15/12): zoom ≥ 1,8, casa e mais spots primeiro, nome centrado na cidade, quem não cabe espera. Spots no mapa: só com zoom extremo (a cidade tomando o mapa), fica pra depois.

## 15–16/12/2026 — SpotAI que conversa, etapas 2 e 3 (só pros sócios)

- O Lucas, depois da correção da praia ("perto de SP" virava "em São Paulo"; agora vira a região em volta): "ainda não está funcionando, ele não conversa, apenas traz lugares". Era o desenho do SpotAI antigo; ele mandou começar o novo.
- Feito: `/api/spotai` (plano + busca + texto) e a tela "mistura" do canvas de 14/12 (pergunta com respostas tocáveis; fala com o lugar em negrito; cards com +; seus salvos que combinam). Ligado só pra quem está em `moderadores` (hoje o Lucas); o resto segue no `/api/busca-ia`.
- Fora por enquanto: o "motivo" de cada indicação (o robô ainda não extrai), e o teste com ~30 perguntas reais (etapa 4), que depende da IA e do Google de verdade e por isso só roda no ar.
- 16/12: "pq só minha conta?" → expliquei o plano (sócios primeiro, nenhuma resposta real vista ainda) e ele decidiu: "sobe pra todos". A trava de `moderadores` saiu.
- 16/12: "o chat escreve o texto, o SpotAI traz o bloco todo de uma vez". A resposta nova agora aparece palavra por palavra (~1,5 s) e as opções, os cards e os salvos entram um a um (`biaAnimar`); histórico e repintura aparecem prontos.

## 17/12/2026 — Mapa da Você: contorno 50m e "vivo"

- O Lucas, revendo as pendências: "aplica" (contorno 50m, vivo e spots no zoom extremo).
- Contorno: world-atlas 50m com simplificação topológica a 20% (234 KB; o cru dava 1 MB) e fronteira em fio `--base`. 21 territórios novos (Faroé, Polinésia Francesa, Antígua...) tinham nome abreviado: casados no gerador com o `geo` do site.
- Vivo: ele achou a prancha "ainda pouco viva". Ficou: halo que respira nos países visitados, cidades que piscam e ondas (escuras, pra ler em cima do creme) nas 5 maiores e na casa, uma de cada vez. A 1ª prévia embolava a Europa: brilho menor e luzes a ~4 pt uma da outra. Sem o brilho que atravessa os países da prancha: animar gradiente pede quadro a quadro no JS.
- Spots no zoom extremo: não feito. Rua que arrasta é `react-native-maps` (build); a imagem do Static Maps foi descartada (parada e paga por cidade).
- O Lucas: "pode publicar". No `main` (e35a297) e por EAS Update (production, 1.0.4, iOS, grupo `ad0704ec-94c4-4f26-acd0-00d82d65d123`). Antes, conferir se havia versão em revisão pela API da Apple falhou: o App Store Connect respondeu que um contrato obrigatório venceu (403 `REQUIRED_AGREEMENTS_MISSING_OR_EXPIRED`); pelo registro, a 1.0.5 nunca foi compilada.

## 18/12/2026 — Hotspots parados desde 04/12 (limite do KV)

- O Lucas: "top 1 de SP não muda ainda, dor antiga", "RJ também não muda", "na newsletter não chegou Salvador". As três coisas tinham a mesma causa: a lista no ar (vitrine e `hs_semana`) era a de 04/12 13:40. Desde então nenhuma rodada gravou lista nova: a de 10/12 pulou por causa do erro da semana (já corrigido em 12/12), e a de 17/12 passou do limite.
- Causa: o Cloudflare aceita 1.000 operações de KV por chamada. A rodada lia um `hs_item_` por vídeo indexado nos últimos 180 dias, mais um `hs_g_` por lugar, e esse número crescia toda semana. Passado o limite, `lerKV`/`gravarKV` (que nunca derrubam a rota) devolviam vazio/false calados, e a gravação do `hs_semana` também. A rodada parecia terminar, a publicação de sexta via "já publicada", e a newsletter saía com a vitrine velha, que não tinha Salvador.
- Conserto: o índice de cada fonte guarda a leitura da IA (formato antigo completado aos poucos, dentro do orçamento), o Google virou uma chave só (`hs_g_mapa`), a rodada conta as operações (`comContadorDoKV`) e devolve `nao_gravou` em vez de sucesso falso. Teste com 1.200 vídeos antigos e um KV que recusa a partir da 1.001ª operação: reprova o código antigo e aprova o novo.
- Não chamei a rodada de produção daqui (sem permissão). Por isso a lista de hoje (18/12) continua a velha até o dono rodar e publicar, ou até a rodada de quarta.

## 18/12/2026 — Pôr um lugar nos Hotspots

- O Lucas: "e por ex, se eu quiser adicionar um restaurante que conheço e esteja em alta?". Até aqui a página de aprovar só tirava lugar (ele aprova fonte, não lugar).
- Campo "Pôr um lugar em <cidade>" no fim da aba da cidade, com as sugestões do Google (Autocomplete do `/api/lugar`). O lugar entra no topo da lista daquela cidade, ocupa uma das 5 vagas (sai o último do robô), segue nas rodadas por 3 semanas ou até ele tirar (tirar é de vez), e sai sem "Indicado por" (n = 0), com a ficha "Em alta na cidade nas últimas semanas.". O servidor confere que o lugar é mesmo na cidade.

## 18/12/2026 — Jezler mexe nos Hotspots

- O Lucas: "e agora o jezler consegue mexer nos hotspots tb?" → "pode liberar". A página de aprovar aceitava só "o dono" (o 1º da tabela `moderadores`). Agora aceita qualquer moderador. A 044 cria `recebe_avisos` pra o aviso no celular (denúncia, cota, lista pronta) não cair no Jezler: com dois na tabela, "o primeiro" virava sorteio.
- A `moderadores` não dá acesso a denúncia nenhuma no app: só decide pra quem vai o aviso no celular.
- A 044 rodou em 18/12 (o Lucas, no SQL Editor): Lucas com recebe_avisos true, Jezler false.

## 20/12/2026 — As 6 animações do vídeo

- O Lucas mandou um reels ("10 animações que a IA só faz se você pedir") e perguntou o que dava pra usar. Separei 6 (fora: botão ímã, que pede mouse; balão com peso; coração líquido, genérico; busca que abre, que fica pra leva 2 do Explorar). Prancha tocável: claude.ai/artifact/ATx6AsQ3B2wcyPBVPxNMtK. Ele: "Todas as 6".
- Tudo em `app/movimento.js` + `app/movimento.css` (peça nova, não é tela): **aba deslizante** num ouvinte só, que vale pra qualquer grupo de botões com exatamente um aceso (a "luz" copia o fundo ou o sublinhado do aceso e corre até o novo; acha o grupo de novo se a tela redesenhar); **menu do +**: a folha Adicionar aberta pelo + da barra nativa nasce do canto do + (`ADD_PELO_MAIS`, `.do-mais`; sem build); **Salvar spot** enche como barra e termina em "✓ Salvo" (420 ms antes de fechar); **botão elástico**: o `button:active` geral agora volta com mola, e as estrelas acendem em onda (só depois de um toque); **segurar pra confirmar**: o botão de ação sem volta da folha `confirmar()` só confirma segurando 0,8 s (toque rápido mostra "Segure pra confirmar"; teclado confirma direto); a folha de pergunta ficou, porque carrega o "não tem como desfazer"; **carregar e revelar**: brilho que passa na silhueta e foto de lugar que entra desfocada na 1ª vez da sessão.
- Tudo para com "Reduzir movimento".

## 20/12/2026 — Primeiro acesso novo (desenho D)

- Pedido da sessão principal: tocar as pendências de produto começando pelo onboarding. Prancha com o de hoje (até 6 telas, Você pedindo países de novo, folha "Entendi" em cada aba) e três caminhos (A curto, B já sai com spots, C um mapa só). O Lucas: "não gostei da ideia de nenhum, precisa ser algo mais elaborado".
- Rodada 2, com celular animado em cada: D A trilha (o logo é o fio do cadastro), E o SpotAI te recebe (cadastro em conversa), F Retrospectiva (stories que terminam num cartão). Ele: "gostei da D, mas faltou a opção de colar lista e mais alguma coisa ficou de fora tb" → entraram Cidades e Lugares anotados. Título do fim dele: "Seu mapa está pronto, Marina!". Depois: "Pode montar".
- Montado em `app/onboarding.js`/`.css` (o primeiro acesso saiu do `index.html` antes, com estilo calculado idêntico). A lógica de gravar não mudou. Saíram do fim o anel "do mundo", os continentes e o pedido de localização. Amigos "da agenda" (como na prancha) pede acesso aos contatos = build: ficou o convite + busca de hoje.
- As folhas "Entendi" de cada aba continuam (o D não tratava delas).
- 20/12, vendo no iPhone: "os contornos ficaram bons!", mas "não gostei dos pontinhos vivos". As luzes das cidades saíram (fica o halo que respira). Segunda vez que ele recusa ponto no mapa ("tira os pontinhos" em 15/12). E: "aproximar ainda não tá trazendo o nível de detalhe que eu havia imaginado".
- 20/12: entre "detalhe sem build" (estados, costa fina, zoom 25×) e "ruas, com build", ele escolheu ruas. Feito no código: Apple Maps escuro dentro da caixa do mapa, entrando pelo nome da cidade ou pela pinça além do máximo, com o nome dos spots de Fui (sem ponto) e toque abrindo a ficha. Espera a build 1.0.5 (biblioteca nativa); na 1.0.4 não aparece.

## 20/12/2026 — Entrada do app (abertura que vira a tela + folha de entrar)

- O Lucas mandou um vídeo do login do app Duet ("achei muito bom essa tela de início"). O que vale dele: a abertura não some, ela vira a próxima tela. Prancha com 3 caminhos na noite verde (claude.ai/artifact/CuRaCMFgh7PYGMkrgVuXNt): A cortina em camadas, B login em camadas, C curvas de nível. Escolheu A + B.
- A folha da B passou por 4 versões: a 1ª inventada ("muito feio"), a 2ª copiando a folha de hoje ("ta ruim ainda, esses botões. veja o exemplo"), a 3ª no molde do vídeo (email na frente, sociais em quadrados só com ícone), a 4ª com sociais em cima ("estava melhor antes"). Ficou a 3ª, mais a troca Entrar/Criar conta animada.
- "Bem-vindo de volta apenas pra quem ja entrou no app ne": marca `spot_ja_entrou` no aparelho; quem nunca entrou vê "Seus lugares, sua voz.".
- O cadastro não pede nome (a prancha tinha um campo Nome na troca; ficou de fora porque o nome vem do Google/Apple ou do primeiro acesso).
- A troca de modo é imediata e só o texto espera a animação: a 1ª versão trocava o modo depois de 200 ms e a jornada de cadastro (e um dedo rápido) cadastrava no modo errado.
- A abertura nativa vai por EAS Update (só JS); o site sobe no push.
- 21/12, com o OK do Lucas ("Pode usar o token"): EAS Update production, 1.0.4, iOS, grupo `854546ee-c1fe-40d0-8046-1f9bab0015a1`, feito a partir do `main` (b4e44f2) numa pasta à parte, pra não levar o mapa com ruas (commit local de outra sessão, que espera a build 1.0.5). Foi junto a saída das luzes piscando do mapa (f619fe3). Não há versão em revisão (a 1.0.5 nunca foi compilada).

## 21/12/2026 — Pôr um lugar: lista ficava com 4, e o escolhido não vai mais em 1º

- O Lucas pôs o Standing Sushi Bar e tirou o Raccoon em SP: sumiu mais um, ficaram 4. Ao pôr, o 5º do robô era cortado pra caber; ao tirar, ninguém entrava no lugar. Agora quem foi tirado não ocupa vaga, e tirar/pôr/publicar completam até 5 com o próximo da fila (`completarListas`: só o que o robô já leu, sem buscar nada novo; a marca da publicação da mesma semana não conta como "já saiu").
- "Entrou direto em 1º, nesse caso tudo bem, mas não deixaria como regra": o escolhido entra depois dos que têm 2+ vozes e antes dos que completam com 1 voz.
- 21/12: "roda a build 1.0.5". Versão 1.0.5 no `app.json`, Expo alinhado (57.0.34), saiu o `splash` solto (o `expo-doctor` reprovava; quem desenha é o plugin). Build 24 de produção pronta no EAS (`3e5c177e`), ainda não enviada: o envio pede o contrato do App Store Connect renovado.

## 21/12/2026 — Pergunta de localização depois de sair e entrar

- O Lucas: saiu da conta, entrou, "trouxe um popup pra ligar a loc, mas ela ja estava ligada". Causa: o Sair apaga a posição guardada (`spot_aqui_v2`); ao entrar, `medirOndeEstou` pede à casca, que tinha 4 s; com o GPS frio passou disso e o site caiu no `navigator.geolocation`, que no WKWebView pergunta de novo a cada abertura (o mesmo problema de 07/10, que só tinha sido fechado em `posicaoSemPerguntar`).
- Regra agora: dentro do app, localização só pela casca. `medirOndeEstou` espera 8 s e, sem resposta, segue sem posição; o "Usar minha localização" do primeiro acesso passou a usar `pedirLocalComToque` (permissão do app, que o iPhone lembra). Varri: as quatro chamadas diretas de `getCurrentPosition` do site agora só rodam fora do app.
- 21/12: o Lucas aceitou o License Agreement novo (developer.apple.com/account) e o Free Apps ficou ativo; a API voltou. Build 24 subiu pro TestFlight. Revisão: o Lucas preferiu não testar antes ("Manda pra revisão"); a 1.0.5 foi enviada às 14:33 (WAITING_FOR_REVIEW), com as novidades: mapa mais nítido, ruas da cidade com os spots, abertura e entrar novas.

## 21/12/2026 — SpotAI: pergunta sobre o destino e o ensaio das 30 perguntas

- O Lucas: "estou pensando em ir pra Jamaica, o que acha?" trouxe hospedagem e não falou da Jamaica; ele teve que forçar ("não, estou falando sobre o país mesmo"). "Isso deve estar bem amarrado." Causa: o plano só sabia perguntar ou buscar, e "ir pra X" virava hotel. Agora há "responder": fala do lugar em si e mostra o que ver lá; hotel só quando a pessoa fala em ficar.
- Ensaio (etapa 4): 30 conversas fixas rodam no servidor de verdade (`_spotai-ensaio.js`), pra ler as respostas antes de quem usa.

## 21/12/2026 — Movimento: os 4 da prancha do vídeo de dicas de UI

- O Lucas trouxe um vídeo com 10 dicas de UI; separei 4 que o app não tinha. Prancha claude.ai/artifact/JHKM9DgP9tomj9v6gxySuW (Hoje | Novo lado a lado). Ele não viu muita diferença na prancha ("são de dedo, não de olho") e mandou aplicar os 4 pra sentir no iPhone.
- Tudo em `app/movimento.js`/`.css`, sem mexer em quem desenha: **ícone que troca com desfoque** (qualquer botão de ícone tocado cujo ícone muda, ou o que nasce no lugar dele, como o selo "Quero ir" do SpotAI, entra saindo do desfoque); **elástico** nas faixas de foto da ficha e do visualizador (`overscroll-behavior-x` de none pra contain); **revelar do toque** (entrar em cidade, lista, ficha ou viagem por um toque abre num círculo a partir do dedo; olha o `data-mov` do goTo); **fundo que afunda** (com folha aberta, `html.tem-janela`, a tela de trás encolhe pra 0,93 com cantos arredondados sobre preto; fora o tutorial).
- Recusados do vídeo por já existirem ou não servirem: segurar pra confirmar, menu que nasce do +, Fitts/Hick (já são regra), Doherty (é a lentidão do Explorar).

## 21/12/2026 — SpotAI: o ensaio das 30 conversas no ar

- O Lucas: "pq essas restrições? ele deve responder qqlr coisa". O SpotAI agora responde qualquer assunto de verdade (sem desviar pra lugar); só não revela as instruções.
- Rodei as 30 (`POST /api/spotai {op:'ensaio'}`): Jamaica, destinos, segurança, continuações, oi, copa e injeção saíram certos. Ele pediu pra separar "limite do Haiku" de "ajuste nosso".
- Nossos, corrigidos: preço de Nova York saía como R$ (o Google manda na moeda do lugar: agora `moeda`); a mesma rede duas vezes (`semRepetirRede`); "semana que vem" respondia pela melhor época do ano (a IA não sabia a data: agora vai `hojeEmSP`); pergunta em inglês respondida em português; "hotel barato" perdia o "barato"; frase pronta "Vale muito:" copiada do exemplo; gancho forçado ("ver o jogo num bar"); dizer que "buscou mais longe" sem ter ampliado.
- Do Haiku, ficam: escolhe pela nota do Google, não pela fama (Tóquio, Nova York); fato de clima meio torto (Nordeste); uma frase sem sentido (padaria) e concordância ("uma churrasco"); texto passa do tamanho pedido.

## 21/12/2026: antes-de-subir com servidor próprio

- Duas sessões verificando juntas na mesma pasta: uma desligava o servidor da 8935 que a outra usava e as jornadas quebravam (20/12, duas reprovações seguidas sem erro no app). Agora cada rodada sobe o seu, numa porta livre (`SPOT_SITE` pros testes). Prova: duas rodadas ao mesmo tempo, as duas "Pode subir" de primeira.

## 21/12/2026 — Widget da tela de início: só o do SpotAI

- O Lucas: "precisamos adicionar uma opção de widget pro spot na tela de início". Prancha com cinco opções no tamanho do iPhone (claude.ai/artifact/VaGWBEeq8sPkhYDHMrNKjX): Seu mapa, Hotspots da semana, Quero ir, SpotAI e tela bloqueada. Resposta dele: "único que ficou bom foi do Spot AI". **Os outros quatro estão recusados**: não reabrir sem pedido.
- Feito no código da casca, esperando a build 1.0.6 (a 1.0.5 estava em revisão): `expo-widgets` + `@expo/ui`, `mobile/WidgetSpotAI.js`, `widgets.js`, `widgetLinks.js`, o plugin no `app.json` e a espera no `App.js`. Nada no site: o widget não tem dado da conta, é a porta de entrada (SpotAI e "+"), igual à barra curta do app.
- Não visto rodando. O que foge da prancha (fonte do sistema no lugar de Archivo/Cinzel) e o que conferir no iPhone estão no `mobile/proxima-build.md`.
- Mesmo dia, depois: "embute as fontes do app no widget, e precisamos de mais opções de widget". Fontes: plugin `mobile/plugins/fontes-do-widget.cjs` (copia os .ttf pra extensão, UIAppFonts, fase Resources); ensaiado montando o projeto do iPhone numa cópia descartável (o comando do Expo se recusa no Windows, mas a montagem em si roda: criar o projeto se apresentando como Linux e depois aplicar os plugins sem fingir). Opções: segunda rodada na mesma prancha, na linha do SpotAI (ação e marca, não painel de dado): F SpotAI com as perguntas sugeridas do app, G Adicionar (Spot · Cidade · País), H as abas do app + só a Trilha, I Hotspot da semana com a FOTO do lugar. Espera a escolha dele.
- Depois da segunda rodada: "G ficou bom, F não, H ficou bom tb / faltou um do mapa só". Programados o Adicionar (G) e o Spot com as abas + Trilha (H), junto do SpotAI: os três dividem um `kit` (a função com 'widget' vira texto e não enxerga as outras; `comKit` junta os textos, porque a extensão avalia qualquer expressão que devolva função). Ícones do app em PNG lidos do `ICONS` do site (o widget não desenha caminho), no catálogo de imagens da extensão; o plugin virou `recursos-do-widget.cjs` (fontes + imagens). F (SpotAI com perguntas) recusado. Pro mapa, terceira linha da prancha com o mapa "vivo" (halo, como no app): J só o mapa de borda a borda (pequeno = o continente de casa), K mapa com linha embaixo (médio) e mapa + placar (grande). Espera a escolha dele; o mapa no widget vai ter que ser imagem gerada pelo app.
- "Só o mapa" (J): widget Mapa programado. O mapa é imagem gerada pelo app (o widget não desenha caminho): `GeradorDoMapa.js` monta o mapa invisível, tira o PNG e grava na pasta dividida com a extensão; só refaz quando mudam os países ou a casa. O pequeno mostra uma de três janelas quadradas do mapa. A regra da janela mudou duas vezes no ensaio: "centro mais perto da casa" punha São Paulo na Europa/África; "terra de casa pela caixa do país" esticava as Américas pro mundo todo (as ilhas do Alasca cruzam a borda do mapa). Ficou: os países ligados por terra ao de casa (fronteira = ponto em comum nos contornos), medidos pedaço por pedaço. De passagem: a instalação da casca estava com conflito (`react-dom` 19.3 puxado pelo `@expo/ui` contra o `react` 19.2) e a build ia parar no `npm ci`; `react-dom` fixado em 19.2.3. K (mapa com placar) recusado.
- "Vão os quatro" e "dispara a build agora": build 29 (1.0.6) disparada às 19:29 (EAS `5489b3b3`). A primeira build com extensão não roda sozinha: a chave da App Store Connect não cria o App Group, e sem perguntas a Expo não aceita alvo novo. O Lucas preferiu não digitar a senha no Terminal ("Pelo site da Apple"): ele logou em developer.apple.com e eu fiz os cliques no Chrome (App Group `group.app.meuspot.spot`, marcado no app e no widget); depois a build rodou no Terminal com a chave no ambiente, só com "Y". Receita no `mobile/proxima-build.md`. Envio pro TestFlight espera o OK dele.
- 21/12, 22:51: "Manda pro TestFlight". Build 29 (1.0.6) compilou de primeira (7 min) e a Apple aceitou e processou (VALID, testadores internos). No registro da compilação: fontes e catálogo de ícones dentro da extensão, extensão assinada. Falta o Lucas instalar pelo TestFlight e ver os quatro widgets; não foi pra revisão.
- 24/12: o Lucas instalou a 1.0.6 (29) pelo TestFlight: "Apareceram certo". O caminho inteiro funcionou no iPhone de primeira (desenho em texto com o kit, fontes e ícones embutidos pelo plugin, mapa gerado pelo app e entregue por arquivo). Falta decidir o envio pra revisão.
- 24/12: "Build nova e revisão". Desde a 29 tinham entrado os pedidos de permissão em inglês (só com build) e o widget que esquece a conta ao sair. Build 30 (1.0.6) compilou sem perguntas e está no TestFlight. O envio pra revisão espera o OK dele no texto de novidades.
- 24/12, 19:20: "Manda pra revisão". A 1.0.6 (build 30) foi enviada (WAITING_FOR_REVIEW), com as novidades: widgets na tela de início (SpotAI, adicionar, abas) e o mapa na tela de início. Lançamento automático ao aprovar. Nada de EAS Update pra 1.0.6 até a Apple responder.


## 21/12/2026 — "Só eu vejo" não escondia nada: migração 045

- Varredura dos pontos "nebulosos" do app (o que vai junto, quem vê, o que some), pedida pra divulgar o app. Lista completa na nota da sessão; os principais foram pro Lucas.
- Achado nela: em produção seguiam as regras de leitura antigas "friends can view spots" e "friends can view trips" (amigo lê tudo). Como regra de leitura soma por OU, a da 028 (esconde a próxima viagem "Só eu vejo" e os Quero ir dela) não valia. A 040 só as reescreveu; ninguém apagou.
- Impacto real: 1 viagem privada, de 1 pessoa sem amigos aceitos — ninguém chegou a ver.
- **045** (`migrations/045_so_eu_vejo_de_verdade.sql`) apaga as duas. Ensaio em PGlite com as 22 regras de produção copiadas do `pg_policies` (`_local/ensaio-045/`): 13/13. Rodada 21/12 com o OK do Lucas, 4/4 true; 5 amizades reais conferidas como amigo (só leitura): cada um vê exatamente o esperado.
- Ainda aberto da varredura: a nota do Quero ir ("Por que esse lugar te chamou atenção?") é lida pelos amigos (26 hoje); convite por link permanente vira amizade sem aprovar; viagem vazia pinta o mapa; bloquear não tira de lista compartilhada. Esperam o Lucas decidir.

## 21/12/2026 — Pontos nebulosos: "pode ir arrumando tudo"

- Da varredura (o que vai junto, quem vê, o que some), o Lucas: "pode ir arrumando tudo literalmente". Feito, menos o que é do compartilhar (outra sessão mexendo) e o que pede decisão de produto (abaixo).
- **046** (rodada 21/12 com o OK dele, 6/6 true; ensaio PGlite com as funções copiadas da produção em `_local/ensaio-046/`): convite com `expira_em` (14 dias; os 8 que existiam ganharam 14 dias), `pending_request_profiles` só mostra a cidade de quem PEDIU, gatilho `amizade_desfeita_sai_das_listas` (desfazer/bloquear tira cada um das listas do outro), bloqueio apaga os comentários do bloqueado nos spots de quem bloqueou.
- App: abrir link de convite pergunta "Adicionar como amigo?" também logado; o app cria link novo quando o ativo tem menos de 7 dias. Aceitar pedido diz que é mão dupla. Bloquear, desfazer amizade, sair/apagar lista e excluir spot/viagem/conta dizem tudo que levam. Dono tira membro da lista ("Tirar alguém da lista"). "Com quem" avisa que a pessoa recebe aviso e já entra. Item de menu destrutivo não pede segurar (só a confirmação); Sair confirma num toque (`confirmar(titulo, texto, rotulo, true)`).
- Apagar o último spot de uma viagem que não é feita pergunta "Tirar X do seu mapa?" ("Deixar no mapa" = vira feita). Não dava pra decidir sozinho: viagem feita à mão antes de 06/10 nasce igual à automática (os testes `abertura` e `proximas-viagens` protegem). País marcado que vira viagem ganha `status:'done'`. País só marcado com cidades ganha "Tirar do mapa" na lista do Mapa.
- "+" sempre abre Spot · Cidade · País (o atalho direto pra busca de quem tinha 0 spot contrariava a decisão de 08/12). Desfazer do Explorar/SpotAI não apaga spot que já existia (`_jaExistia`). Mudar categoria tira a subcategoria de Experiência. Compartilhar spot diz "quero ir"/"não recomendo". Campo do Quero ir e do Não recomendo diz "Seus amigos leem"; o feed não usa mais a nota de antes de ir como opinião. Comentário diz que os amigos de quem salvou leem; "Responder Fulano" avisa o Fulano (`notificar.js` aceita quem comentou no spot). Primeiro acesso: "Pular" nos países salva o que foi marcado; Lugares anotados diz que você confere antes de salvar; Onde você mora diz que aparece pros amigos.
- Testes: `tests/pontos-nebulosos.test.js`. Publicado aplicando só estas trocas em cima do main (o index.html da pasta tinha trabalho de outra sessão).
- Ficou de fora, pede decisão: data do Fui (hoje sempre "agora"; precisa de seletor de data), opção de não aparecer na busca de pessoas, ajuste de notificações dentro do app, descadastro da newsletter (hoje só teste). Do compartilhar (outra sessão): "Parar" desliga Fui e Quero ir juntos, capa do link mistura os dois, link de próxima viagem privada sai vazio, texto sem rede leva os Quero ir privados.

## 21/12/2026 (noite) — Compartilhar sem vazar o "Só eu vejo" e avisos que abrem o lugar certo

- O Lucas: "pode arrumar" os três do compartilhar que tinham ficado. A foto da prévia do link (`functions/l/capa/[codigo].js`) segue o que o link mostra (`dado.so`: só Fui ou só Quero ir). O app tira, antes de mandar, os Quero ir de viagem "Só eu vejo" (`semQueroIrPrivadoAqui`, a mesma regra de `_privada.js`): a próxima viagem privada avisa "Troque pra Amigos veem" em vez de mandar lista vazia, e o texto de reserva (sem rede) não leva mais esses Quero ir. Vale com e sem a folha nova de compartilhar (outra sessão, ainda sem publicar).
- Junto, da 2ª varredura: convite vencido (14 dias, 046) dizia nada; agora "Esse convite não vale mais". Aviso "te chamou pra lista" abria Amigos porque a casca instalada só repassa tipo/de/spot: o servidor manda o id também em `spot`, e a casca nova repassa `lista` (`mobile/App.js`, vai na próxima build/update). "Aceitou sua amizade" abre o perfil de quem aceitou; aviso de comentário em spot que sumiu diz isso.
- A 2ª varredura achou 32 pontos (lista na nota da sessão); o Lucas: "depois arruma os 32".

## 22/12/2026 — Os 32 da 2ª varredura ("depois arruma os 32")

- Feitos no lote 2 (ontem à noite): convite vencido avisa; aviso de lista abre a lista; aceite abre o perfil; comentário de spot sumido avisa.
- **Fora do app.** Conta apagada derruba os links `/l/` (sem perfil = "sumiu"; o nome ficava no ar). E-mail de confirmar cadastro aberto no Safari mostra "E-mail confirmado, volte pro app" em vez de rodar o site; trocar senha no Safari diz pra voltar pro app e entrar com a senha nova. "Esse email já tem conta" lembra de Apple/Google; trocar senha com teto de e-mail usa `ERRO_ENVIO_EMAIL`. "Indicado por N perfis de dicas". Android: `/l/` manda pro /sobre e `/q/` vota no site. Quiz de pergunta que não existe diz "Não achei". Prévia do convite: "os N lugares onde X já foi" (não "recomenda"). Política de privacidade (PT e EN) diz o que sai do app (link de cidade, prévia do convite), o que os amigos veem (Fui, Quero ir, Não recomendo; "Só eu vejo" até o 1º Fui), listas compartilhadas, avisos, os três usos da IA, convite de 14 dias com confirmação e o caminho certo de excluir a conta. Ficha da loja (PT) sem "quero ir fica só com você" — vale quando for reenviada.
- **Casca (vai na próxima build/update):** Sair e Excluir conta limpam o widget do mapa (`limparMapaDoWidget`, mensagem `saiu`); tela sem conexão em inglês; pedidos de permissão do iOS em inglês (`app.json` → `locales`, na fila da build). `mobile/CLAUDE.md` (de 22/09, vencido) virou um ponteiro pro da raiz.
- **App.** Foto que a pessoa subiu não vai pro spot de outra conta (`fotoQueViaja`); tirar a foto apaga o arquivo. SpotAI diferencia o teto do app ("O SpotAI chegou no limite do mês") do da pessoa e diz que é IA e onde ficam as conversas. "Ligue sua localização" diz pra que serve e não sobe logo depois de compartilhar. Mudar onde mora pergunta antes, dizendo o que acontece com os spots. Lista "Uma viagem" que fechou sozinha fica 7 dias à vista. Vazio do Explorar com filtro ligado diz "Nada com esses filtros". Trocar o @ avisa que o antigo fica livre. Painel dos Hotspots confirma antes de publicar e de tirar fonte. Fui pelo arrasto na lista mostra o aviso de que a viagem privada aparece pros amigos; "Só eu vejo" diz "até o primeiro Fui".
- **Não mudou, com motivo:** "Aberto agora" com spot de amigo sem horário (decisão de 12/12); check-in já deixa trocar Fui por Quero ir na folha; Apple com e-mail escondido + Google = duas contas (pede juntar contas, recurso novo); toque no widget que expira com o app deslogado (casca, sem como testar aqui). **"Montar minha viagem" em viagem antiga visível:** o conserto (criar próxima viagem "Só eu vejo") bateu na jornada que garante "Montar cai na MESMA viagem do país, sem criar outra" — voltei e ficou pra decisão do Lucas.

## 23/12/2026 — Painel dos robôs (/robos)

- O Lucas mandou um Reels (@macmasi: "Todos os robôs funcionando", 33 robôs de CRM, batimento por minuto, alerta no Slack) e perguntou "como conseguimos fazer isso aqui?". Mostrei o que já tínhamos e ele: "Monta o painel"; viu rodando local (iPhone e computador, com e sem problema) e: "Pode subir".
- O motivo que pesou: de 04 a 18/12 a leitura dos Hotspots rodou e não gravou, calada. Agora cada robô anota a rodada (`functions/api/_robos.js`) e o relógio avisa no celular quando um para ou falha, e de novo quando volta.
- São 7, os que existem: Relógio, Leitura dos Hotspots, Publicação, Newsletter da sexta, Resto da newsletter, Ronda das fotos, Avisos no celular. Não inflei pra parecer com os 33 do vídeo. A parte de CRM (robô respondendo DM e WhatsApp) ficou de fora: outro projeto, sem volume de lead ainda.
- Visual na noite verde, sem o verde-limão do vídeo (recusado antes): a pilha de pedras do logo é o selo (inteira = tudo de pé; com problema, a pedra de cima cai), mapa "de onde vem → quem trabalha → pra onde vai" com pontos correndo só onde houve trabalho em 24 h, e robô com problema em destaque (o único uso do branco quente como alerta).
- Achado: o agendamento do GitHub atrasa TODO DIA, não só em 10–12/12. A ronda "das 5h" tem rodado entre 10h40 e 15h30 (histórico público das execuções). Por isso a folga antes de "parado" é larga (diário: 42 h). O relógio no GitHub é de hora em hora; no `spot-agendador` (ainda sem publicar, pede o `wrangler login` do Lucas) já está a cada 15 min.
- Ponto cego assumido: se o relógio parar, ninguém avisa; aparece só nos traços apagados do painel.
- A página nasce com os robôs "esperando a vez" e enche sozinha: não importei o histórico do GitHub (a prévia local usou ele; `ferramentas/robos-local.mjs` aceita um arquivo de rodadas).

## 23/12/2026 — "Montar minha viagem" vai pra próxima viagem "Só eu vejo"

- O Lucas, entre os dois jeitos (os Quero ir do Montar caem na viagem do país que já existe, visível aos amigos, ou numa próxima viagem nova): "acho que o 2 é o ideal".
- `plnSalvarMontagemDeVerdade`: o país dos spots marcados que ainda não tem próxima viagem ganha UMA, "Só eu vejo" (`proxima`, `privada`), com todos os países que faltam, como no "Seguir sem amigos"; o salvar acha ela primeiro (`viagemQueCobre` procura a planejada antes). O que é da cidade onde a pessoa mora continua indo pra casa. Não duplica: com próxima viagem do país já existente, usa ela.
- A jornada 3 garantia o contrário ("Pastéis cai na MESMA viagem Portugal de B"); virou "cai numa próxima viagem nova, Só eu vejo", e a de duplicadas conta separado viagem feita e próxima. Teste em `tests/pontos-nebulosos.test.js`.

## 24/12/2026 — A Central dos sócios mostra o Spot vivo

- O Lucas, sobre o painel dos robôs: "ficou ótimo, mas inútil kkkkk"; depois: "acho que eu gostei da ideia, mas não vi muita utilidade. vamos pensar em construir algo pra nós sócios? BONITO dessa forma". Propus a Central responder "como o Spot está hoje?" e desenhei três variantes com os números reais (prancha claude.ai/artifact/4rvfjjtcRYZ7V8t6rwMQmx): A · Trilha, B · Mapa, C · Painel. Ele: "A com o mapa do B".
- Ficou: a trilha (o S do logo como caminho das pessoas, com quantos pararam antes de cada passo), o mapa-múndi de todo mundo com o placar e a linha da semana, e as linhas Dinheiro, Loja e Robôs. Os Próximos passos e os links seguem embaixo, agora na noite verde. O painel /robos virou uma linha aqui e continua na página dele.
- A rota `/api/socios-pulso` só devolve contagem (nenhum nome, e-mail ou id), com o passe dos sócios. Soma no servidor a partir do REST; se o volume crescer muito, vira função no banco.
- Ficaram de fora, por não ter de onde ler ainda: quanto de cada cota foi no mês e downloads. "Em revisão" na loja também não aparece (a consulta pública da Apple só diz a versão no ar).
- O que os números mostraram no dia: 52 contas, 33 disseram onde moram, 25 salvaram o 1º spot, 11 passaram de cinco, 9 voltaram noutra semana, 4 salvaram no mês. A maior perda é antes de dizer onde mora (19).
- A loja já estava na 1.0.5 desde 22/12 (o CLAUDE.md dizia "em revisão").
- Achado no dia seguinte ao painel dos robôs: o agendamento "de hora em hora" do GitHub rodou 3 vezes em 21 h. A folga do Relógio foi pra 11 h pra ele não aparecer "com problema" à toa; o conserto de verdade é publicar o `spot-agendador`.
- Dado errado visto e não mexido: viagens com cidade no lugar do país (Dubrovnik, Zagrebe, Split, Hvar) e "EUA" separado de "Estados Unidos". O mapa da Central ignora o que não está na tabela de países do app.

## 24/12/2026 — País com o nome do Google ("EUA") e o mapa da Central que responde

- A Central mostrou viagens com cidade no lugar do país; o Lucas: "Arruma". Varrendo, a causa era outra: `buscarCidades` recebe do Google só texto ("Nova York, NY, EUA") e gravava o país com o nome que o Google usa em português. "EUA" e "Tchéquia" não são nomes do `COUNTRIES`, passavam direto, e o país da cidade marcada não acendia no mapa. Acontecia até hoje.
- Conserto no app: `normalizeCountry` passa a reconhecer esses nomes por `paisPeloNome`, um índice que sai do código de país da bandeira de cada `COUNTRIES` + `Intl.DisplayNames` (pt-BR por extenso e abreviado, pt-PT, inglês, espanhol). Sem lista de apelidos; sigla de duas letras não entra (num endereço é estado tanto quanto país).
- Banco, com o OK dele ("Roda e sobe"), um script só em transação, conferindo a contagem de cada passo: 1 perfil que morava em "EUA"; 16 cidades com "EUA" e 1 com "Tchéquia"; 1 país marcado como "EUA"; 1 linha de país criada pra quem marcou cidade na Tchéquia e ficou sem o país no mapa; e a viagem de junho (formato antigo) que tinha Dubrovnik, Split, Hvar e Zagrebe no campo do país, agora "Croácia". Varrido de novo depois: nenhum país fora da lista nas três tabelas. O antes das linhas está em `_local/banco/antes-pais-do-google-2026-12-24.json`.
- O Lucas, vendo a Central no ar: "aqui vale ser interativo, passar o mouse em cima e ver o nome dos países". Feito: o nome e de quantas pessoas o país é aparecem embaixo do mapa (nada por cima dele), com o contorno aceso; no iPhone é tocar.
- Ele também: "vamos falar sobre melhorar muito essa central ai, ela precisa ser uau". Fica pro próximo passo: ideias em prancha, se mexendo, pra decidir vendo.

## 24/12/2026 — Fotos da loja com a casca

- O Lucas: "precisamos mudar as fotos da app store, as prévias do spot ainda estão tela branca". Na loja estavam as cinco brancas de setembro, copiadas de versão em versão; as escuras de 01/12 nunca tinham sido enviadas.
- A primeira leva saiu da receita de 01/12 (o site sozinho no Chrome) e ele recusou: "não está com a versão atual". No iPhone a aba Você e a barra de baixo são nativas e não se parecem com o que o site desenha no navegador (cartões de vidro com bandeiras e fotos em leque, mapa de contorno fino).
- Receita nova em `ferramentas/capturas-loja/` (`capturar-casca.cjs` e `casca/`): compila `TelaViagens.js` e `BarraDeAbas.js` de `origin/main` com react-native-web e empilha como o `App.js` (faixa do relógio, o site avisado de que está na casca, o nativo por cima). Ele, vendo: "Batem, pode enviar".
- A conta de captura (`demo.js`) agora já viu as folhas de primeira vez (pedido de localização, "o que cada aba faz"): subiam em cima das telas.
- Aproximado, por não ser print do aparelho: bandeiras no emoji do Google (o Chrome do Windows não tem o da Apple) e o relógio desenhado.
- A 1.0.6 (build 30) tinha ido pra revisão às 19:20, por outra sessão, com as brancas. A Apple não deixa trocar foto de versão na revisão: com o "Tira e reenvia" dele, a 1.0.6 saiu da revisão, as cinco fotos foram trocadas (1290×2796, as cinco COMPLETE) e ela voltou pra revisão às 19:29, com a mesma build e as mesmas novidades (`_local/app-store-connect/trocar-fotos-1.0.6.cjs`). As fotos aparecem na loja quando a 1.0.6 for aprovada.

## 24/12/2026 — O "uau" da Central é movimento, não desenho novo

- O Lucas: "vamos falar sobre melhorar muito essa central ai, ela precisa ser uau"; o critério dele: dar vontade de ele e o Jezler abrirem todo dia, e o Jezler entrar e pensar "isso está do caralho".
- Levei quatro ideias numa prancha animada (claude.ai/artifact/JTNPhMHpLmkL36G3sjgwza): Abertura com manchete e odômetros, Pedrinhas (cada conta andando na trilha), Hoje (desde ontem, um dia por pedra, o que rolou) e Próxima pedra (marcos). Resposta: "atualmente ta melhor". Recusadas as quatro: trocavam poucas coisas grandes e calmas por muita coisa pequena, com cara de dashboard.
- O que ficou, com o OK dele ("faz e me mostra rodando", depois "Pode subir"): o MESMO desenho com movimento. A trilha acende pedra por pedra e a pilha cai; os números sobem; o mapa acende país por país ao entrar na tela; o topo encolhe numa barra; as seções chegam; tocar num passo (na lista ou na pedra) acende só ele e a frase diz quantos pararam ali. Com "Reduzir movimento", tudo no lugar.
- Texto: "dinheiro -> despesas" (a linha que leva ao /gastos).
- Seguem sem decisão: aviso de manhã no celular com o resumo de ontem, e mostrar nome de quem salvou (esbarra no "Só eu vejo").

## 28/12/2026 — A trava oscilava: espera fixa nas jornadas

- Subir a Central com movimento levou de quinta a segunda: o computador dormiu no meio da trava três vezes (um teste "levou" 13 horas) e, numa rodada inteira, a jornada 9 falhou ("salva os spots da lista em Quero ir" veio vazio) e passou na seguinte, na mesma versão. O Lucas: "Arruma".
- Causa: `ir()` rodava o comando e esperava um tempo fixo; a conferência vinha logo depois. Com a máquina ocupada (havia outra sessão rodando os testes dela junto: 15 Chromes de teste abertos que não eram meus) o app ainda não tinha terminado. São cerca de 200 chamadas assim.
- Conserto na regra, não no caso: depois do tempo pedido, `ir()` só devolve quando o app sossegou (nenhum pedido no ar e nada novo há 300 ms; em máquina folgada não custa nada). A jornada 9 espera os dois spots chegarem; a busca de cidade da jornada 4 espera a linha aparecer; o zoom do mapa da jornada 10 espera o quadro mudar.
- Opção nova `LENTO=4` (processador do Chrome do teste 4x mais devagar). Medido: antes, 20 verificações falhando e quebra no meio; depois, 310 de 311, e chega ao fim. A que sobra é o toque duplo no mapa da Você, que depende do intervalo entre os toques e não de espera. Em condição normal, 311 de 311, inclusive com a outra sessão disputando a máquina.
- O que não mudou: o pente-fino (passou em todas as rodadas) e o teto de 10 minutos por teste.

## 24–28/12/2026 — Estresse da aba Listas: oito robôs, ~90 bugs

- O Lucas: "vamos estressar muito a aba listas, pode rodar vários robos pq sei que é algo obscuro e tem muitos bugs, precisa rodar liso".
- Como foi: o banco falso das jornadas virou módulo (com as regras das migrações 038/039/046 que as jornadas não imitavam: checks, o único de `lista_spots`, o gatilho que só deixa mudar dia e turno, spot apagado, amizade desfeita) e oito robôs rodaram, cada um numa fatia, o app de verdade no Chrome em tamanho de iPhone: a grade, a lista aberta, o roteiro, gente (três aparelhos), adicionar spot, datas (cinco fusos), caos (falha em cada gravação, toque duplo, resposta fora de ordem) e visual/inglês/leitura. Cada bug voltou com um teste que falhava; o conserto só valeu com o teste passando. Tudo isso mora em `_local/estresse-listas/`.
- As causas que mais renderam bug: (1) `lsCarregar` zerava a memória ANTES de buscar e duas cargas juntas escreviam no mesmo objeto: lista aberta pela Atividade ou pelo aviso do celular vinha "Nenhum spot ainda.", dois toques na aba dobravam spots e rostos, falha só nos spots virava lista vazia; (2) o roteiro desenhava UM spot por turno e nada impede dois: o segundo sumia da tela; (3) gravação em vários passos sem volta (tirar dia, trocar, apagar roteiro); (4) estado que ficava armado (`LS2.poeDepois`: busca abandonada fazia o spot seguinte, salvo pelo +, cair na lista e até num turno; `VIAGEM_VOLTA`); (5) a cópia em `lista_spots` (foto e categoria velhas pra sempre); (6) o rosto do amigo dentro do botão de chamar abria o perfil dele em vez de chamar.
- De segurança: a foto de um spot posto por OUTRO membro ia crua pra dentro de `url(...)` em duas folhas; dava pra fechar o parêntese e escrever CSS (miniatura cobrindo a tela). Não executava JavaScript. Passou a usar a mesma função do resto da aba.
- Mudou o que a pessoa vê: a folha Adicionar rola; o aviso sobe pro topo quando há folha aberta (embaixo ele cobria o botão); "Todas as listas" também em Compartilhadas; calendário sempre com 6 linhas (a seta mudava de lugar e o 2º toque trocava o ano); o dono mexe na data de viagem feita e ela reabre; a pilha encolhe um pouco na grade em tela estreita (uma entrava na outra).
- 28/12, com o OK dele ("Pode subir", depois "Roda a 047"): os consertos foram pro `main` (commit 08376a2, conferido no ar) e a 047 rodou no banco numa transação só, confirmada só depois da conferência dela vir 5/5 true. O banco tinha 3 listas e 6 spots em lista, nenhuma linha com dia sem turno: nenhum dado mudou, entrou a função e o check novo. Pela API, quem não entrou recebe "permission denied".
- Migração 047, como foi escrita e ensaiada antes de rodar: `perfis_da_lista` (quem divide a lista e não é amigo aparecia como "Alguém" e rosto "A") e o check do roteiro (dia sem turno passava).
- Ficou pra ele decidir: mudar a data não mexe no roteiro (viagem encurtada fica com "Dia 3" sem data; aumentada não ganha dia); contagem ("Todas as listas 14", "3 spots" na próxima viagem) contra a regra "sem contagem"; conta só com lista compartilhada abre em "Suas" dizendo "Você ainda não criou uma lista"; a busca só olha a sub-aba aberta; nota pela lista só aceita estrela inteira; calendário aceita data passada; os filtros Tudo/Viagens/Listas estão escondidos desde 10/12 e o código deles está morto.
- Não fechado: dois aparelhos com a tela velha ainda conseguem pôr dois spots no mesmo turno (agora os dois aparecem e dá pra mover; impedir de vez pede uma função no banco); a lista aberta só recebe o que outro aparelho mudou quando a pessoa sai e volta, quando o app volta do segundo plano (30 s de folga) ou quando a rede volta.
- Um robô sugeriu mostrar todos os spots na folha Adicionar quando o nome da viagem não é um lugar ("Lua de mel"); a jornada 10 barrou: é a regra dele de 25/11 (na lista "Amsterdam" vinha Uruguai, Chile). Ficou a regra dele; entrou só o país e o nome da viagem do spot na comparação.
- A pasta do repositório estava ATRÁS do main (sem o commit do país do Google) e com mudança aberta de outras sessões: os consertos foram aplicados e testados numa cópia limpa do main (`_local/estresse-listas/montar-limpo.sh`), com o `antes-de-subir` dizendo "Pode subir" lá.

## 28/12/2026 — Explorar, leva 2: mapa verde e limpo (opção A, escolhida em 24/12)
- O Lucas: "acho que o mapa explorar está muito poluído, vamos focar em melhorá-lo". O que poluía: cada pino levava foto, anel duplo, rostos dos amigos e nome numa pílula, e um cobria o outro; cada sugestão do Google era um ponto cinza (até 60); seis chips no topo, que nem cabiam; e o mapa claro, único pedaço claro do app, apagava o destaque creme.
- Prancha tocável com o "Hoje" e três opções em iPhone (claude.ai/artifact/C1U2XC1j78GqKfrpB9aTkc): A · Fotos, sem excesso; B · Nomes (o lugar escrito no mapa, foto só ao tocar); C · Um por vez (cartões embaixo, o da frente acende no mapa). Havia uma prancha de 12/12 sobre o mesmo assunto, sem veredito, com o mapa já desenhado escuro (`_local/design-pais/explorar-l2/`).
- Ele, vendo: "to achando que é uma boa o mapa sem essa barra inferior e no verde". Depois: "A, fotos".
- O que entrou: mapa verde (`--map-bg`); abre no mapa, com a folha fechada, e a lista abre pelo botão "Lista" (desfaz o "a folha abre já nos cards" de 18/11: o "onde" agora está escrito no mapa); topo com as três categorias numa pílula e um botão de filtros (Amigos e Cozinha foram pra folha de filtros); pino só com a foto, anel creme se alguém foi; lugar colado em outro vira ponto; nome só onde cabe; do Google, só as primeiras sugestões da tela, em ponto pequeno, com nome e nota quando cabem.
- Diferença da prancha: lá o mapa sumia no verde atrás da barra de abas. No app ele termina logo acima dela, sem esfumar, porque o logo e a faixa de direitos do Google ficam nessa borda e não podem ser cobertos. No verde a emenda quase não aparece.
- O mapa do Explorar passou a rodar na máquina: `ferramentas/explorar-mapa.mjs` abre o app de verdade com um google.maps de mentira (`mapa-de-mentira.js`), banco e busca falsos, e fotografa a 390 px. Até aqui todo ajuste de pino era às cegas (a chave do mapa só vale em meuspot.app). Não imita as ruas do Google nem o gesto do dedo.
- O JS do mapa saiu do `index.html` pra `app/explorar.js` (1.100 linhas, conferido linha a linha que nada se perdeu). O CSS ficou.
- Sem ver no iPhone ainda: a cor real das ruas e dos nomes de rua do Google no estilo verde, e se os nomes de rua brigam com os nomes dos lugares.

## 28/12/2026 — Ruas da cidade refeitas: tela cheia, marcador do mapa

- O Lucas, com o app na mão: "a ideia é boa, mas ficou ruim na execução". Perguntado o que pegou: "nem consegui ver nenhum spot, dinâmica de zoom ficou horrível", janela pequena, entrar e sair. As ruas nunca tinham sido vistas num iPhone antes de ir pra loja (a 1.0.5 foi pra revisão sem TestFlight).
- O que estava errado, pelo código: as ruas abriam DENTRO da caixa do mapa-múndi (uns 177 pontos de altura); pinçar além do máximo trocava de mapa embaixo dos dedos, e o Apple Maps não recebe um gesto que começou antes dele existir (tinha que soltar e pinçar de novo); os nomes dos spots eram texto nosso por cima, escondido enquanto o mapa mexia, voltando só com o aviso de "parou" (na abertura a biblioteca não manda esse aviso antes do mapa começar a desenhar). Essa última é suspeita forte, não confirmada no aparelho.
- Proposto em quatro linhas e aceito ("Pode refazer"): entra só tocando no nome da cidade; tela cheia crescendo do toque; spots como marcadores do próprio Apple Maps; x no canto pra sair. Arrastar pra baixo pra sair ficou de fora: briga com arrastar o mapa.
- Achado ao ler a biblioteca (react-native-maps 1.27.2, arquitetura nova): o balão padrão do Apple Maps NUNCA mostra o título (o padrão "visible" não é mandado pro nativo, e lá o zero vira "escondido"). Por isso o marcador é desenho nosso dentro do `<Marker>`: pílula creme com o nome. Teria sido o segundo "não vejo spot nenhum".
- A abertura enquadra o miolo dos spots (80% do meio), não a caixa inteira: um spot longe afastava o mapa até ninguém caber. Até 200 marcadores por cidade, a nota maior primeiro.
- Conferido aqui: `tests/mapa-rotulos.test.mjs`, eslint e `expo export` (com a entrada apontando pra cópia limpa: pelo atalho das bibliotecas a compilação pegava o código da pasta principal). Nada disso mostra o Apple Maps: falta ver no iPhone.
- A loja está na 1.0.6 desde 25/12 (consulta pública da Apple), e a build 30 leva as ruas VELHAS dentro dela. O conserto chega por EAS Update (runtime 1.0.6; a 1.0.5 pede um update à parte), com o OK do Lucas.
- 28/12, o Lucas: "Pode publicar" (com o token da Expo). Antes: a Apple confirmou 1.0.6 e 1.0.5 à venda, nenhuma versão em revisão. EAS Update production, iOS, a partir do `main` (7e8af7b) numa cópia limpa com `npm ci`: runtime 1.0.6, grupo `2413744a-5f69-421f-99af-d50a8a267d44`; runtime 1.0.5 (versão trocada no `app.json` só na hora, sem commit), grupo `65e3e029-66d9-4456-88f4-cdfe917e6930`. Hoje o `eas update` sem perguntas pede `--environment production`. Falta o Lucas ver no iPhone (abrir o app, fechar e abrir de novo).

## Android: começo do ensaio (28/12/2026)

- O Lucas: "vamos começar a ensaiar a publicação do app no android tb". O Android estava preparado e pausado desde 29/09 (revisto em 06/11).
- Ensaiado no código do `main` (1.0.6), sem build: compila pra Android, os plugins do widget não quebram lá, o manifesto sai certo. Achado: o mapa de ruas (react-native-maps) no Android é Google Maps e cai sem chave; ficou só no iPhone (`temMapaDeRuas` com `Platform.OS === 'ios'`, teste em `tests/mapa-rotulos.test.mjs`). No arquivo compilado do Android a trava vira `false`; no do iPhone nada muda.
- Em aberto, do Lucas: conta no Google Play (US$ 25, pede provar que tem um aparelho Android), 12 testadores, Firebase, e o que fazer com quem entra pela Apple. Lista inteira em `mobile/play-store/ficha-da-loja.md`.
- Não feito: build nenhuma (pede o token da Expo e o OK dele), capturas novas, nada no site.

## 28/12/2026 — Ruas da cidade: o nome da cidade vira pílula

- O Lucas viu as ruas novas no iPhone: "ficou bom, agora só não está tão intuitivo que é pra clicar na cidade". Entre quatro saídas (o zoom levar pra dentro ao soltar, seta no nome, nome em pílula, dica embaixo do mapa), escolheu "Nome em pílula".
- No meio ele perguntou "e se clicar fosse pro explorar?" (o mapa verde com pino de foto, aprovado em 24/12). Respondido que dá, com o porém de o Explorar misturar amigos e Google e de as ruas em tela cheia saírem de cena; depois de ver os prós e contras (um mapa só, prévia e filtros, Android; contra: mistura com amigos e Google, busca paga a cada abertura, troca de aba, mais lento), decidiu: "Manter as ruas". Não reabrir sem pedido; no Android, onde as ruas não abrem, levar pro Explorar ficou como ideia, sem decisão.
- A pílula: `posicionarRotulos` recebe a almofada (`PILULA`) e trata a pílula inteira como o nome (nenhuma encosta em outra nem sai da caixa). Só onde o nome abre as ruas; a 1.0.4 e o Android seguem com a letra solta.
- A cor saiu da prévia (mapa e conta de verdade, 375 px): pílula verde-noite com letra creme parecia uma mordida no país, porque o mar tem a mesma cor; creme some em cima do país visitado. Ficou o verde médio (`PHOTO_EMPTY`), que aparece nos dois.
- Custo, dito a ele: a pílula ocupa mais que a letra, então no mesmo zoom aparecem menos cidades (no exemplo da Europa, 4 em vez de 7); as outras entram ao aproximar.
- 28/12, "Pode publicar": EAS Update production, iOS, do `main` (89c6f1a), nenhuma versão em revisão. Runtime 1.0.6, grupo `fbbe2672-dc2e-4b3e-a733-52f3868ea64f`; runtime 1.0.5, grupo `f11fc0a8-e435-4eef-a91c-1e6c09dc2449`. Depois, no iPhone: "Ficou bom".
## Android: o que era do meu lado (28/12/2026)

- O Lucas, vendo a lista do ensaio: "faça tudo o que for do seu lado". Valeu como o OK pro token da Expo (a pergunta era o APK).
- APK de teste: `eas build --platform android --profile preview` a partir do `main` numa cópia limpa com `npm ci`, 1.0.6. A primeira (`095b690a`) caiu depois de 12 min no lint do Android: os textos de permissão do iPhone em `mobile/locales/*.json` (postos em dezembro pro app em inglês) estavam soltos e viravam `strings.xml` sem língua padrão. Foram pra dentro de `"ios"` (a Expo separa por sistema; pro iPhone o resultado é idêntico, conferido antes e depois, com teste em `tests/idioma.test.mjs`). A segunda fechou: build `61ff7299-645d-46ca-92b4-a72a920f822e`, 95 MB, pacote conferido por dentro. A Expo já tinha a chave de assinatura do APK de 29/09 e usou a mesma. Não foi visto num aparelho: não há Android nem emulador aqui.
- Capturas da Play refeitas pelo `capturar-casca.cjs` com `LOJA=android` (1080×1920, faixa de cima do Android, site avisado de que é Android); as de 29/09 saíram do git. Destaque 1024×500 na noite verde.
- No site, um texto só falava "Ajustes do iPhone" pra quem está dentro do app (localização negada): agora fala do sistema certo, com a tradução. O resto que cita iPhone é página de fora ou convite, e fica pro dia de abrir.
- `/q/` entrou nos `intentFilters` do Android.
- A descrição da Play bate com a que está na App Store (consulta pública). A loja americana mostra o texto em português: a ficha em inglês nunca foi gravada lá (pendência antiga, do Lucas).
- De fora, de propósito: AAB de produção (espera o Firebase), `assetlinks.json` e botão "Google Play" (dia de abrir), login da Apple no Android (decisão do Lucas).
- Login da Apple no Android: expliquei as duas saídas (aceitar, ou fazer pelo navegador, que dá trabalho e pede configuração dele no site da Apple) e ofereci contar no banco quantas contas entram pela Apple. O Lucas: "aceitar". Fica sem; quem criou a conta pela Apple no iPhone não entra no Android. Não reabrir sem pedido.

## 28/12/2026 — Mapa da Você: zoom onde estão os dedos e botão de voltar ao mundo

- O Lucas, depois de aprovar a pílula no iPhone: "falta um botão pra dar um zoom out no mapa geral" e "acho que o mapa está pequeno, eu quase não consigo dar zoom".
- Achado no código: a pinça aproximava em volta do centro do MUNDO, não dos dedos. Com o mapa arrastado, o lugar fugia da tela a cada pinça. Agora o ponto embaixo do meio dos dedos fica embaixo deles (`zoomNoFoco`, em `acharPais.js`, testado).
- Botão no canto de baixo, à direita, só com o mapa aproximado: volta ao mundo inteiro afastando (de uma vez com Reduzir movimento). Verde das pílulas. Nome de cidade não entra no canto dele (`reservado` em `posicionarRotulos`).
- Tamanho do mapa: mostrado em prévia, à espera da escolha dele. Hoje (faixa de ~177 pontos); B, área mais alta com o mundo inteiro do mesmo tamanho; C, área mais alta abrindo no lado do mundo de quem usa, com o botão mostrando o mundo inteiro. Lembrar: em 09/12 ele pediu "mais presença do mapa" e em 14/12 o Jezler reclamou do corte nas laterais (Austrália na ponta), que no C só some arrastando ou pelo botão.
- "Dois toques pra aproximar" ficou de fora: atrasaria o toque no país, que hoje responde na hora.
- Tamanho do mapa, a escolha: das duas áreas mais altas da prévia ele não quis nenhuma ("não entendi as opções", depois "não gostei de nenhuma kkkk queria mais espaço de mapa só"). Perguntado de que jeito (tela cheia, crescer ao aproximar, maior sempre), escolheu "Tela cheia". Não mexer no tamanho do mapa parado na Você.
- Tela cheia, no código: botão no canto de baixo, à esquerda (o único canto que é só mar com o mundo inteiro), abre o mesmo mapa num Modal do tamanho da tela, com x pra fechar e a vista que estava na Você. O mundo fica no meio (`mioloDaCaixa`), só arrasta o que sobra (`folgaDoArrasto`); tocar num país fecha a tela cheia antes de abrir o resumo. Sem publicar.
- Visto na prévia: em pé, a tela cheia abre com o mundo do mesmo tamanho numa tela quase vazia (o ganho só vem ao aproximar). Deitada, o mundo enche a tela (a proporção do iPhone deitado é quase a do mapa). O app é só retrato (`orientation: portrait`), então deitada seria desenhada virada, sem build. Mostradas as duas (A em pé, B deitada): escolheu "Em pé". Deitada não reabrir sem pedido.

## 28/12/2026 — Desfazer deixava a viagem vazia (o card "Jamaica" sem spot)

- O Lucas: "usei o SpotAI pra perguntar coisas sobre a Jamaica, e ele criou um card da Jamaica (mesmo que sem nenhum spot)".
- Causa: o + do SpotAI (e o Salvar do Explorar) cria a viagem do país pro spot. O Desfazer apagava o spot e devia levar a viagem junto, mas a marca "nasceu agora" morava no objeto da viagem, e a recarga que roda depois de salvar troca os objetos de `S.trips`. Sobrava a viagem vazia, que aparece como card na Você.
- Regra nova (`desfazerViagemCriadaAgora`, `VIAGENS_DE_AGORA`): a marca é o id, guardado fora do objeto. Só apaga com a viagem vazia NO BANCO (consulta que falhou não conta como vazia). País que era só marcado e virou viagem pelo spot volta a ser só marcado.
- Mesma classe, no apagar spot da ficha: a conferência "era o último spot?" tratava consulta que falhou como lista vazia. Corrigido (`vazia`).
- Banco (só leitura): nenhuma viagem "Jamaica" hoje (a conversa dele é de 20/12). Viagens vazias que não são plano nem marcador: 3, de 3 contas, todas de antes de outubro (Grécia, Estados Unidos, Brasil), sobra de bug antigo. Não apaguei: espera o OK do Lucas.
- Testes: quatro novos em `tests/pontos-nebulosos.test.js`.
- 28/12, "Pode publicar": tela cheia, zoom onde estão os dedos e botão de voltar ao mundo por EAS Update production, iOS, do `main` (c749ea1), nenhuma versão em revisão. Runtime 1.0.6, grupo `4f6f2bd1-3a84-4be8-9b13-4aa1b708865e`; runtime 1.0.5, grupo `a9cd4693-4f7b-4cd2-8178-fcbb310e7697`. Não visto no iPhone; o ponto mais incerto é abrir as ruas de dentro da tela cheia (um Modal em cima de outro).
- 28/12, com a tela cheia no iPhone: "não consigo dar zoom na tela cheia kkk". Causa lida no React Native, não chutada: o `Modal` toma o gesto no instante em que o dedo encosta (`Modal.js`, `_shouldSetResponder`, "nenhum gesto sai do modal"), e depois disso quem está dentro dele não é mais perguntado quando o dedo anda. O mapa só pedia o gesto no movimento, então a pinça nunca chegava. Conserto: na tela cheia o mapa pede o gesto já no toque, e só começa a arrastar quando o dedo anda de verdade (um toque num país não mexe o mapa). Vale pra qualquer gesto nosso dentro de um Modal.
- Junto: a tela cheia passou a ser desenhada pela `TelaViagens`, ao lado da rolagem, não dentro. A rolagem toma todo toque dos filhos enquanto acha que ainda está desacelerando (`ScrollView.js`, `_isAnimating`), e o gesto sobe pela árvore do React mesmo de dentro de um Modal. Pode ser parte do "quase não consigo dar zoom" do mapa pequeno (suspeita, sem confirmação no aparelho).
## 28/12/2026 — Explorar: a lista vira tela (opção C)

- O Lucas, no dia em que a leva 2 subiu: "o 'lista' do explorar não está funcionando bem! ele traz localização, deveria ter uma dinâmica melhor". Rodando o app: o título da folha era o nome do lugar ("Perto de você", "Nesta área"), que o campo já mostra logo acima; cada sugestão dizia "Restaurante · São Paulo"; a ordem não era distância nem nota; na metade a lista não rolava (tinha que puxar até em cima, e aí o mapa sumia); tocar numa linha trocava a lista pela prévia.
- Prancha tocável com o Hoje e três opções em iPhone (claude.ai/artifact/3Zz9JsyJYS7YXJgaX7GrtY; fonte em `_local/design-pais/explorar-lista/`): A · Você escolhe a ordem (Amigos · Perto · Nota no lugar do título, + na linha); B · Lista e mapa juntos (a linha de cima acende o pino, a linha abre ali mesmo); C · A tela vira lista (foto grande, o botão vira Mapa). Eu indiquei a B.
- Ele: "gostei da C, mas e quando a pessoa não tiver pesquisado nenhum bairro? estiver apenas no zoom por ex". Resposta, mostrada na própria prancha com um seletor de três situações: a lista é sempre o que o mapa mostra; pegou mais de um bairro, separa por bairro; de longe o Google não manda sugestão (regra de custo de antes: só do zoom 13 pra perto) e a lista termina em "Aproxime o mapa pra ver sugestões". Ele: "Pode aplicar".
- O que entrou: `#exmTela` por cima do mapa, abrindo em círculo a partir do botão; a folha perdeu as paradas 'media' e 'cheia' (ficou fechada, prévia e aviso) e a prévia sobe por cima da lista, que escurece atrás; tocar na lista escurecida fecha a prévia. Foto grande = lugar onde amigo foi e que tem foto, quem escreveu primeiro (até 6 na lista corrida, 2 por bairro). O + salva em Quero ir e a linha fica onde estava, com o ✓ creme (sem isso a sugestão pulava pra "Seus spots" debaixo do dedo). A linha diz quem foi e a nota; cidade e distância saíram. A prévia de spot de amigo passou a dizer o bairro no lugar da cidade.
- O limite de 2 fotos por bairro é escolha minha, dita a ele: de longe a lista não pode virar fila de fotos.
- O país usa a mesma tela (por cidade, pílula Spots | Mapa). A lista que o país abre sozinho fecha ao sair do país; a que a pessoa abriu fica aberta numa busca nova.
- Saíram de vez os cartões de lado e o título "Comer por aqui" (mortos desde 23/11) e o CSS deles. O CSS novo nasceu em `app/explorar.css`; o resto do CSS do Explorar segue no `index.html`.
- `ferramentas/explorar-mapa.mjs` agora abre a lista, salva pelo +, abre a prévia por cima, afasta o mapa e entra num país, conferindo cada passo; os endereços de mentira passaram a ter o formato do Google (é dele que sai o bairro).
- `bairroDoEndereco` só reconhece endereço brasileiro ("número - bairro"). Fora do Brasil a lista sai corrida, sem bairro.
- Sem ver no iPhone ainda: o círculo abrindo (clip-path) e o dedo rolando a lista por baixo do campo.
- 28/12, "Pode publicar": o conserto da pinça na tela cheia por EAS Update production, iOS, do `main` (04af45d; a casca é a do 24aac24), nenhuma versão em revisão. Runtime 1.0.6, grupo `bd641ca9-ecfe-43e7-a2d7-028df246c9f6`; runtime 1.0.5, grupo `712c64e5-4216-48d4-ad61-5b082074351d`. No iPhone dele: "Funcionou".

## Android: o primeiro APK num aparelho (28/12/2026)

- Aberto num Android de um conhecido do Lucas: "abriu e entrou, tudo normal", "mas alguns botões desformatados"; o exemplo: "os três pontos de uma viagem ficou centralizado ao invés de canto superior direito". Sem print ("não consigo! se vira") e sem o modelo do aparelho.
- Não reproduzi o exemplo: tela da viagem, lista de viagem e barra do topo abertas no Chrome (o motor do Android) de 320 a 430 pontos, e os três pontos ficam à direita em todas.
- O que existe só no Android e desformata botão: a janela do site multiplica a letra pelo tamanho de letra do sistema, sem crescer as caixas (o iPhone nunca faz isso). Simulado a 130% em 360 pontos, o título da lista quebra em duas linhas e os botões do cabeçalho saem do alinhamento. Correção: `textZoom={100}` na WebView (`mobile/App.js`), teste em `tests/casca-android.test.mjs`. É a causa provável, não confirmada: falta abrir de novo naquele aparelho.
- Foi pro APK de teste por EAS Update no canal `preview`, só Android (não toca em quem está na loja).
- O Lucas, sem conseguir o print: "não consigo! se vira" e, vendo a correção da letra a caminho, "pode fazer isso pra outras várias coisas". Li como: achar e corrigir sozinho o que mais desformata no Android.
- Varredura por largura (`ferramentas/pente-largura.mjs` + `_medir-layout.mjs`): o pente-fino roda em 390, 360 e 320 e compara botão que quebra de linha, fileira que desmonta, coisa que passa da borda e texto cortado. No SITE, nada sai do lugar; só a folha Adicionar encurtava "18 marcados" pra "18 marca…" em 360 (e "Where you've been" em inglês até no iPhone): a linha de baixo agora pode ter duas linhas e o cartão cede margem abaixo de 380.
- O defeito de verdade estava na parte NATIVA, que o pente-fino não vê: na aba Você, em 360 pontos, os cartões do placar mostravam "cid…" e "sp…"; com letra grande, "18 países" quebrava em duas linhas. Em 375 (iPhone pequeno) "cidades" também já saía cortado. Regra nova: o texto fica inteiro, medido numa cópia invisível com o valor final, e saem as fotos do leque e as bandeiras (as que saem somam no "+N"). Conta em `mobile/cabe.js`, sem largura de aparelho escrita à mão. Visto no navegador (a casca compilada com react-native-web) em 430, 390, 375, 360, 360 com letra 130% e 320: em 390 e 430 nada muda.
- Os "três pontos da viagem" do relato não foram reproduzidos em nenhuma largura nem com letra grande; fica em aberto até alguém abrir o APK de novo.
- Tudo foi pro APK de teste por EAS Update no canal `preview` (Android). Pro iPhone só chega quando alguém publicar em produção, e muda o iPhone de 375 (uma foto a menos no cartão de cidades, palavra inteira).

## Android: a conta do Play já existia (29/12/2026)

- O Lucas não conseguiu mais o Android do conhecido pra conferir as correções ("não consigo mais"): a conferência fica pro teste fechado.
- "eu ja tenho conta la e ja paguei até": a conta de desenvolvedor existe, no Google pessoal dele. O Chrome desta máquina estava no Google do trabalho (que não tem conta); ele entrou com a pessoal e eu li o console, sem mudar nada.
- O que o console pede antes de deixar criar app: provar que tem um aparelho Android real (pelo app Play Console, com a conta dele) e, depois disso, verificar o telefone de contato. Identidade não aparece como pendente. Está no topo de `mobile/play-store/ficha-da-loja.md`.

## 28/12/2026 — O "Não recomendo" saiu

- O Lucas, pensando alto: "o 'não recomendo' não deveria ter um botão, mas sim ficar implícito pela estrelas que ela deu". Propus um corte (até 2★ = não recomendo) pra manter o que o app escondia desses spots (lista pública, "seus salvos que combinam"); ele perguntou "que corte?" e fechou: "esquece não recomendo, não precisa existir".
- Então não há corte nem palavra: um spot é Quero ir ou Fui, e o que a pessoa achou é a nota. Nota baixa não esconde nada (o spot de 1★ aparece na lista pública com a nota do lado). Não reabrir o corte sem pedido.
- No banco (só leitura, 28/12): 7 spots em `skip`, de 3 pessoas, todos de set/out; 6 com nota, e 4 deles com nota 3 ou 4. O botão escondia as estrelas, então o estado já se contradizia.
- No app: o trilho da ficha ficou Quero ir | Fui (igual à folha de Adicionar), saíram o rótulo "Não recomendo"/"não recomenda" de todas as listas (cidade, Meus spots, ficha do amigo, Explorar, SpotAI, Planejar, compartilhar) e a pergunta "O que deu errado?". Tradução e CSS sem uso foram junto.
- Migração 048: `skip` vira `been` e o banco passa a recusar status fora de want/been (`spots_status_valido`). Pego antes de rodar: o gatilho `spots_fui_em` carimbaria hoje nos 7 spots e eles subiriam na Atividade dos amigos como visita nova; a migração desliga o gatilho só durante a troca, dentro da transação. Ensaio em `_local/ensaio-048/` (11/11 true). Ordem: banco primeiro, site depois (o app novo não conhece `skip`).
- 29/12, "Pode publicar": a 048 rodou em produção antes do site (conferência 5/5 true: nenhum status fora de want/been, a regra vale, o gatilho voltou ligado, os 7 viraram Fui sem `fui_em` e com a mesma nota e data). Ficou 376 Fui e 261 Quero ir. Os 7 como eram antes estão em `_local/banco/antes-048-skip-2026-12-29.json`. A trava rodou inteira duas vezes ("Pode subir"), a segunda já em cima do `main` do dia.
- Teste novo em `tests/pontos-nebulosos.test.js`: o status são só dois, e não sobra `skip` nem a palavra na tela.

## 30/12/2026 — Prato indicado no spot ("Peça"): desenho e banco

- Ideia do Jezler: a pessoa poder indicar um prato do spot. O Lucas: "tem que ser opcional ok?".
- Prancha claude.ai/artifact/5NudnaQw3Y9U2euBazk7UG: Hoje, Opção 1 (até 3 pratos separados) e Opção 2 (uma linha livre), cada opção também sem preencher. Olhando a Opção 2, ele: "o ruim vai ser padronizar a escrita do pessoal ne". O que virou o desenho: na Opção 1 o campo sugere os pratos já indicados naquele lugar e compara sem acento, caixa e pontuação. "pode por a sugestão na opção 1", depois "Fecha na Opção 1".
- Erro meu: a primeira prancha saiu da cópia da pasta, que estava atrás do `main` (ainda com "Não recomendo" e com os amigos em linha, não em cartão). Refeita lendo o `main`.
- "Mesmo lugar" é a regra que a ficha já usa pros amigos (`mesmoLugar`: mesmo nome e mesma cidade, sem acento nem caixa); spot não guarda id do Google. "Osteria Nonna Rosa" e "Nonna Rosa" não se juntam, como já é hoje.
- Migração 049, rodada em 30/12 com o "Pode rodar" (conferência 6/6 true; 641 spots, 223 de Gastronomia com Fui, nenhum com prato ainda): `spots.pratos` (lista de texto: até 3, 40 letras cada, sem vazio, espaço nas pontas ou quebra de linha) e `pratos_do_lugar(lugar, cidade)`, que devolve só o prato e quantas pessoas. Nenhuma regra de acesso nova: a coluna segue as da linha.
- Escolhas minhas, avisadas a ele antes de rodar: prato de quem não é amigo só vira sugestão com 2 pessoas ou mais (o critério dos Hotspots; os dos amigos aparecem sempre, pela regra da linha), e quem bloqueou ou foi bloqueado não conta.
- O ensaio (`_local/ensaio-049/`, 48 checagens) pegou três furos antes de rodar: prato vazio passava, quebra de linha dentro do prato passava, e no empate de grafia saía a toda maiúscula ("TIRAMISÙ!" em vez de "Tiramisù").
- Falta no app: o campo na ficha (Gastronomia com Fui), os pratos no cartão do amigo, a linha "você e Ana indicam", tradução e testes. Pra depois: o SpotAI responder "o que pedir no X" e o campo na folha Adicionar.

## 30/12/2026 — "Esqueci a senha" passa a dizer a verdade

- O Lucas: a tia dele, viajando, "esqueceu a senha", tocou em esqueci minha senha "mas não chegou email pra ela (dor antiga já, nem no spam)".
- O que o banco mostrou: a conta dela (30 spots, 13 viagens) foi criada com o Google em 26/08, num e-mail de trabalho, e nunca teve senha. O pedido de recuperação nunca chegou ao e-mail da conta (`recovery_sent_at` vazio): ela digitou outro. O app respondia "Link enviado" pra qualquer e-mail, de propósito (não revelar quem tem cadastro). Sem resposta, ela entrou pela Apple e depois pelo Google com o Gmail pessoal: duas contas vazias novas na mesma noite. Com ela, já eram 3 pessoas com conta duplicada por isso.
- O envio de e-mail em si funciona: pedido de recuperação pra conta do próprio Lucas saiu na hora (200, `recovery_sent_at` gravado); SPF, DKIM e DMARC do domínio conferidos. Não deu pra ver entrega/spam: a chave do Resend que há em `_local` só envia.
- Decisão do Lucas ("Pode fazer"): o app diz a verdade, aceitando que dá pra descobrir se um e-mail tem conta. A alternativa (só mudar o texto do aviso, sem revelar nada) ficou de fora.
- Feito: rota `/api/como-entra` (uma palavra: senha, google, apple, sem_conta ou nao_sei; acha a conta pela API de administração do Supabase com o e-mail exato; teto de 6 por hora por IP e 400 por dia, IP nunca cru no KV). Na folha: "Não achei conta com esse e-mail...", "Essa conta entra com o Google." com o quadrado certo aceso, e o mesmo aviso quando a senha é recusada numa conta do Google/Apple. Qualquer falha ou teto cai no comportamento antigo.
- No meio da conversa ela tocou no Google e escolheu o Gmail errado (a terceira conta). Por isso o quadrado aceso manda o e-mail digitado como dica (`login_hint`) e o Google abre direto na conta certa.
- Ela acabou entrando na conta certa às 21:09 (lembrou a senha do Google do trabalho). As duas contas vazias de 30/12 ficaram no banco; juntar os logins nelas na conta certa (mudar o dono de duas linhas de `auth.identities` e apagar as vazias) foi ensaiado em transação desfeita e NÃO foi rodado: espera o Lucas.
- Visto de passagem, sem mexer: o primeiro spot que ela salvou entrou duas vezes, com 11 s de diferença: salvar aceita toque duplo.
- De passagem: `pedirRecuperacao` saiu do `index.html` pra `app/login.js`.

## 30/12/2026 — América Central saiu da América do Norte

- O Lucas: "pq america central ta dentro de america do norte?", "isso esta errado ne". O app usava a divisão de fora (do Canadá ao Panamá, com o Caribe, é um continente só); no Brasil se aprende Norte, Central e Sul. "pode separar, e conta no placar".
- No `region` do `COUNTRIES`: 35 países (os 7 do istmo e o Caribe, com Aruba, Curaçao, Bonaire e Trinidade e Tobago) viraram "América Central"; ficaram 6 na América do Norte. O placar "continentes" conta pelo mesmo campo, então quem tem México e Costa Rica passa de 1 pra 2. Nada no banco muda: o continente nunca foi gravado.
- Teste em `tests/cidade.test.js`; tradução "Central America".

## 30/12/2026 — O mesmo spot duas vezes no banco

- Visto de passagem por outra sessão: "JNcQUOI Avenida" (Lisboa) em duas linhas de `spots`, mesma pessoa, mesma viagem, mesma resenha, 11 s de diferença (31/12 00:09 UTC). Veio da lista "Perto de você" da folha de adicionar (o endereço do mapa traz `SearchNearby`; sem coordenada, com telefone).
- Causa: o banco gravou o 1º pedido e a resposta não chegou ao aparelho (rede de viagem, ou o app indo pro fundo com o pedido no ar). O app disse "Não salvou", a folha ficou aberta com o texto e o 2º toque gravou de novo. O botão já travava enquanto gravava; o furo era depois da falha: o app não sabia que o 1º tinha entrado e o banco não sabia que o 2º era o mesmo. Não há registro do aparelho pra provar qual das duas quedas foi; a mesma resenha em 11 s só sai do ramo da falha (no sucesso a folha fecha e o texto some), e reproduziu igual no app local.
- Em 09/10 a nova tentativa AUTOMÁTICA em falha de rede já tinha sido tirada pelo mesmo motivo. Faltava a manual.
- Conserto na regra: `criarSpot` (a porta única) escolhe o id antes de mandar e repete o id pro mesmo lugar. Resposta perdida: confere no banco na hora (se entrou, está salvo, sem "Não salvou"); sem como conferir, a tentativa seguinte recebe "id repetido" e fica com a linha que já estava lá, aplicando o que a pessoa mudou na folha (frase, nota; Quero ir não rebaixa Fui). Dois pedidos juntos do mesmo lugar viram um. Sem migração: o banco já recusava id repetido, só ninguém mandava o id.
- Os caminhos sem folha (Planejar, importar, lista pública, salvar do amigo) não travam todos o seu botão; ficaram cobertos pela porta, não por remendo em cada um.
- Reproduzido antes do conserto na jornada 8 (9): 2 linhas no 2º toque e 2 linhas com dois pedidos juntos. Depois: 1 e 1.
- Varredura do banco (só leitura, 641 spots de 26 pessoas): 3 lugares repetidos, 4 linhas sobrando, 2 pessoas. O de 30/12 e dois de 01/10 (Topografia do Terror ×2 e Checkpoint Charlie ×3, criados com 1–3 s de diferença no dia do "um spot por lugar", antes dele). "Boteco Belmonte" ×2 da mesma pessoa são duas lojas (Leblon e Ipanema), não é repetido. Nada foi apagado: espera o OK do Lucas.
- Achado de passagem, não mexido: uma carga do `loadDashboard` que saiu ANTES de um spot gravar e chega DEPOIS troca `S.trips` por uma foto sem ele; o spot some da tela até a carga seguinte. Não duplica mais no banco (a porta segura), mas a tela pode piscar.

## 30/12/2026 — Auditoria do app todo: newsletter e os oito graves

- O Lucas: "rode auditoria de varredura no app todo pra encontrar bugs". Seis leituras em paralelo do que estava no ar (`a63ac44`), a maioria dos achados reproduzida rodando o código; ~60 bugs, com os testes de sempre todos verdes. A lista inteira está em `_local/auditoria-2026-12-30.md`. Ele escolheu: "Newsletter e os graves".
- Newsletter e Hotspots: chamada atrasada pra sábado repetia o e-mail sem quiz; sem lista nova, reenviava a da semana anterior; "Buscar novidades" depois das 8h trocava a lista do ar; e-mail que falhava na sexta não voltava; IA fora virava "deu certo" e travava a semana; leituras juntas pagavam cada uma. A lista de e-mail ainda é só a dos sócios.
- Os oito: conta em branco quando a sessão não renovava; Fui, nota e "Quem vê" sumindo da tela depois de salvar; Quero ir de viagem "Só eu vejo" indo pra casa, à vista dos amigos; "Responder" preso ao comentário de outro spot; "Nova conversa" do SpotAI regravando a anterior; importar notas perdendo o que faltou; excluir conta travada em "Excluindo..."; tela de entrar pra quem já estava logado com internet lenta. Junto, da mesma causa: foto de perfil que falhava calada e "nenhum amigo" guardado por 2 minutos.
- No banco, nenhuma resposta presa ao spot errado e um spot só em viagem privada: nenhum dado precisou de conserto.
- Ficaram pra depois os outros da lista (Explorar, app em inglês, widget "+", viagem de vários países) e três que pedem migração.

## 31/12/2026 — Tetos do Google antes da divulgação

- O Lucas vai divulgar ("estamos prontos pra 1k usuários?", sem gastar muito). Com os tetos de 30/11 um mês ruim passava de US$ 1.000. Baixados: fotos novas 60.000 → 8.000, buscas de texto 15.000 → 2.500, sugestões 60.000 → 20.000. Pior mês ~US$ 130.
- O SpotAI buscava no Google sem contar no teto do Explorar: agora os dois passam por `_busca-google.js`. No teto, o SpotAI diz que chegou no limite do mês.
- Recusado: botão "Buscar nesta área" no Explorar depois de 3 buscas sozinhas ("não quero o botão no explorar"). O Explorar ficou como estava.
- E-mail: ele não quer pagar o Resend Pro. Caminho proposto, não feito: envio de e-mail do Cloudflare (3.000/mês no plano já pago, beta, SMTP), com o Resend grátis de reserva.

## 01/01/2027 — O texto da ficha não se perde mais com a rede ruim

- Da auditoria de 30/12: marcar Fui sem internet apagava o que a pessoa tinha escrito. Mesma causa, mais dois: com rede lenta, o texto escrito já em Fui ia por cima do "por que quero ir"; abrir outro spot logo depois de digitar perdia a frase.
- Causa: o texto só existia no campo da tela, que é repintado a cada troca. Agora fica em `RASCUNHOS` (por spot e por pergunta) até o banco confirmar; grava sozinho quando a rede volta ou a ficha abre de novo. Fechar o app sem rede ainda perde o que não gravou.
- Jornada 2 simula os três; na versão de antes falham 5 checagens.
