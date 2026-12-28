# Capturas da App Store

As cinco em `capturas/` são do redesenho "noite verde" (01/12/2026), com a
barra de cinco (Você · Hotspots · + · Explorar · Listas):

| arquivo | tela |
|---|---|
| `01-voce.png` | Você: mapa, placar, Em casa, Viagens |
| `02-ficha.png` | Ficha do Mercado Municipal: nota da Marina, "Indicado por 5 perfis", cartões da Ana e do Rafa |
| `03-hotspots.png` | Hotspots, Para você: nº 1 da semana em São Paulo e a lista |
| `04-lista.png` | Listas V4: a viagem "Rio em janeiro" no roteiro de dois dias |
| `05-amiga.png` | Perfil da Ana: mapa dela, "5 spots da sua lista Quero ir", cidades |

**Tamanho: 1290×2796** (430×932 pontos a 3×), que a App Store aceita no
espaço do iPhone de 6,9" junto com 1320×2868. Não é 1320 porque o `body` do
app tem `max-width:430px`: a 440 pontos a tela sai com uma faixa escura de 5 px
de cada lado.

**Explorar ficou de fora:** o mapa é do Google e a chave vem de
`/api/mapa-chave` em meuspot.app. Sem ela a folha aparece sobre um vazio.

`landing-nova/` tem os quatro JPG da landing (/sobre), 860×1864, saídos das
mesmas telas: `viagens.jpg` = Você, `ficha.jpg` = Ficha,
`perfil.jpg` = Hotspots, `explorar.jpg` = perfil da Ana. Ainda não
substituem `/landing/`. As legendas da /sobre ("Perfil: seus spots em Fui,
Quero ir...") precisam acompanhar a troca.

## Como gerar de novo (24/12/2026: com a casca)

As cinco de `capturas/` saem do `capturar-casca.cjs`, não mais do
`capturar.cjs`. Motivo: no iPhone a aba Você e a barra de baixo são nativas
(`mobile/TelaViagens.js`, `BarraDeAbas.js`) e não se parecem com o que o site
desenha no navegador. A foto do site sozinho o Lucas recusou: "não está com a
versão atual". O `capturar-casca.cjs` empilha como o `App.js`: faixa do relógio,
o site (avisado de que está na casca) e, por cima, a aba Você e a barra de
verdade, o mesmo arquivo do aparelho desenhado pelo react-native-web.

```
npm install --prefix ferramentas/capturas-loja
npm install --legacy-peer-deps --prefix ferramentas/capturas-loja/casca
node ferramentas/capturas-loja/casca/montar.mjs      # imprime a pasta montada
node ferramentas/capturas-loja/srv.js <pasta> . 8796
node ferramentas/capturas-loja/capturar-casca.cjs    # as cinco (SO=01: só uma)
```

- `casca/montar.mjs` tira do git o que está NO AR (`origin/main`, site e
  `mobile/`; `REF=` troca) e compila a casca pro navegador. Não usa a pasta de
  trabalho: ela costuma ter mudança aberta de outra sessão.
- `casca/stubs/` troca o que só existe no iPhone (área segura de 59/34 pt do
  iPhone de 6,7", desfoque, mapa de ruas). `casca/index.html` é a página que
  empilha e desenha o relógio.
- Bandeira: o Chrome do Windows não tem o emoji (sairia "BR"); a captura põe o
  Noto Color Emoji só nesses textos.
- Tela nativa nova (ou mudança na `TelaViagens`): a foto acompanha sozinha,
  porque compila o arquivo de verdade. Biblioteca nativa nova importada por
  ela = um arquivo a mais em `casca/stubs/`.

## A receita de antes: só o site (landing, Android)

Da raiz do projeto:

```
npm install --prefix ferramentas/capturas-loja
node ferramentas/capturas-loja/srv.js . ferramentas/capturas-loja/capturas
node ferramentas/capturas-loja/capturar.cjs          # as cinco
SO=03 node ferramentas/capturas-loja/capturar.cjs    # só uma
```

- `srv.js` — serve o app da raiz do projeto e guarda em cache as fotos
  externas em `%TEMP%/spot-fotos` (sem cache o Wikimedia devolve 429).
  Argumentos: raiz, pasta de saída, porta (padrão 8795).
- `demo.js` — a conta de demonstração (Marina, amigas Ana, Rafa, Bia e Téo,
  todos inventados). O `capturar.cjs` injeta o arquivo antes do app carregar
  (`evaluateOnNewDocument`). Ele troca o `fetch` por um banco falso em memória:
  tabelas, RPC e `/api/` (inclusive a lista de Hotspots) respondem dali. Nada
  toca o Supabase. Escrita responde "ok" e não guarda nada.
- `capturar.cjs` — uma página nova por tela. Antes do print, confere se toda
  foto da tela abriu e avisa em `ERROS:` se alguma falhou. O Chrome sai de
  `CHROME` ou do caminho padrão do Windows.

**Fotos:** todo spot tem foto DAQUELE lugar, do Wikimedia Commons, e cada uma
foi olhada antes de entrar. Lugar sem foto dele mesmo não entra: captura que
representa mal o app é motivo de recusa (2.3.3). O Commons só entrega
miniatura em larguras-padrão: `1280px-` e `1920px-` funcionam, `640px-` dá 400.

## Google Play (28/12/2026)

`capturas-android/` saiu do mesmo `capturar-casca.cjs`, com `LOJA=android`:

```
LOJA=android node ferramentas/capturas-loja/capturar-casca.cjs
node ferramentas/capturas-loja/destaque-play.cjs     # o destaque 1024x500
```

- 405×720 pontos a 8/3 = **1080×1920** em JPG. A Play recusa captura mais alta
  que 2:1 (o 1290×2796 do iPhone não entra) e PNG com canal alfa.
- A página da casca abre com `?so=android`: faixa de cima de 32 pt com o
  relógio à esquerda (sem a ilha do iPhone) e 24 pt embaixo
  (`casca/index.html`, `casca/stubs/safe-area.js`). O site é avisado de que o
  aparelho é Android, como no app de verdade (sem "Entrar com a Apple").
- A ficha (02) desce 250 pt antes da foto: no 9:16 a foto do lugar tomava a
  tela e a nota e os amigos ficavam de fora.
- O `LOJA=android` do `capturar.cjs` (só o site, 360×640) ficou sem uso.
