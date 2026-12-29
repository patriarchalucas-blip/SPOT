# Google Play — o que falta e os textos prontos

Escrito em 29/09/2026, revisto em 06/11/2026 (nome e descrição iguais aos
da App Store 1.0.4; links de convite no Android) e **ensaiado em 28/12/2026**
(abaixo). Campo por campo, pra colar.

## Estado da conta no Google Play (lido no console em 29/12)

A conta de desenvolvedor do Lucas JÁ EXISTE e está paga (conta pessoal, no
Google pessoal dele, não no do trabalho). O console ainda não deixa criar app:
"Conclua as verificações da conta para criar apps". Faltam duas, as duas dele:

1. **Provar que tem um aparelho Android de verdade**: abrir o app "Google Play
   Console" num Android, entrar com a conta Google pessoal, escolher a conta de
   desenvolvedor e seguir a tela. Emulador não vale. Dá pra fazer num celular
   emprestado em uns minutos (e tirar a conta do aparelho depois).
2. **Verificar o telefone de contato**: só libera depois da primeira.

Identidade não aparece como pendente. Com as duas feitas, o passo seguinte é
criar o app no console (nome "Spot: Been There", pacote `app.meuspot.spot`).

## Ensaio de 28/12 (o Lucas: "vamos começar a ensaiar a publicação no Android")

Rodado no código do `main` (1.0.6), sem build e sem publicar nada.

- **Compila**: `expo export --platform android` fecha (991 módulos) e os
  plugins nativos rodam no Android sem erro, inclusive os dois do widget
  (`expo config --type introspect`). O manifesto sai com o pacote
  `app.meuspot.spot`, só localização e câmera, e o link `/c/`.
- **Mapa de ruas: desligado no Android** (`temMapaDeRuas`). No iPhone é o
  Apple Maps, sem chave; no Android a mesma biblioteca desenha o Google Maps
  e, sem a chave dele no app, cai ao abrir. Ligar lá = chave do Google Maps no
  `app.json` + ver num Android de verdade. Widgets também são só do iPhone.
- **Entrar com a Apple não existe no Android** (o botão nem aparece). Quem
  criou a conta pela Apple no iPhone não entra no Android. **Decidido pelo
  Lucas em 28/12: aceitar.** Não fazer o login da Apple pelo navegador nem
  reabrir sem pedido.
- **Notificações**: sem o `google-services.json` do Firebase o Android não
  entrega aviso nenhum. Pelo código o app abre normal sem ele (o erro é
  engolido em `pegarEnderecoDeEntrega`); não foi visto num aparelho.
- **Ninguém viu o app num Android.** Nesta máquina não há emulador. A barra
  flutuante, a abertura, o mapa-múndi e o teclado precisam ser vistos num
  aparelho antes do teste fechado: o APK do perfil `preview` instala por link.
- **Regra do Google conferida em 28/12** (Ajuda do Play Console): conta
  pessoal nova continua pedindo teste fechado com 12 testadores por 14 dias
  seguidos, verificação de identidade e **provar que tem um aparelho Android**
  pelo app Play Console. Sem um Android na mão a conta não publica.
- **Capturas**: continuam as de 29/09 (antes do redesenho). Refazer antes do
  primeiro envio: a ficha da loja é pedida já no teste fechado.
- **Pro dia de abrir**, além do passo 7: o aviso "só pra iPhone" está no
  `index.html` (bloco `soNoApp`), em `functions/l/[codigo].js` e em
  `functions/q/[id].js`; e o `/q/` (quiz) pode entrar nos `intentFilters`
  do `app.json` na build do Android (o `?hs=` não: é parâmetro).

---

## A ordem (06/11)

O teste fechado de 14 dias é o caminho crítico: tudo se organiza em volta dele.

1. **Lucas — criar a conta** em `play.google.com/console` (US$ 25, conta
   **pessoal**, verificação com documento — pode levar alguns dias, por isso
   é o primeiro passo).
2. **Lucas — juntar 12 testadores** enquanto a conta é verificada: o Gmail de
   cada um, gente com Android. Mensagem pronta em
   `Downloads/Spot - convite testadores Android.txt`. São também os primeiros
   usuários de verdade: escolher quem vai usar, não só instalar.
3. **Lucas — Firebase** (notificações). Criar projeto em
   `console.firebase.google.com` com a mesma conta Google, adicionar app
   Android com o pacote `app.meuspot.spot`, baixar o `google-services.json` e
   me mandar. O resto (ligar no app e na Expo) é comigo.
4. **Eu — build Android** de produção (AAB) com o código de hoje, já com
   Firebase. O APK de 29/09 é da 1.0.0 e não serve mais.
5. **Lucas — primeiro envio é à mão** (regra do Google: o 1º arquivo sobe pelo
   site). Eu digo o que clicar com a tela aberta.
6. **14 dias de teste fechado** com os 12 inscritos o tempo todo (quem sai do
   teste no meio pode zerar a contagem — chamar uns 15 pra ter folga). Depois,
   pedir acesso à produção; o Google pergunta como foi o teste.
7. **Eu — no dia de abrir:** `assetlinks.json` (precisa da impressão digital
   da chave que o Google mostra no console, em Integridade do app → Assinatura)
   e botão "Google Play" nas páginas /c/, /l/, /sobre e na tela "O Spot é um
   app" — hoje todas só mandam pra App Store.

## Feito em 28/12, depois do ensaio (o Lucas: "faça tudo o que for do seu lado")

- **APK de teste** da 1.0.6, perfil `preview`, build
  `61ff7299-645d-46ca-92b4-a72a920f822e` na Expo (95 MB; o link de instalar vale até
  11/01/2027). Sem Firebase: não recebe aviso. O pacote foi conferido por
  dentro (código do app, as quatro arquiteturas, assinado); ninguém abriu num
  aparelho.
- **A primeira tentativa caiu** (`095b690a`): os textos de permissão do
  iPhone em `mobile/locales/*.json` estavam soltos e iam também pro Android,
  onde o compilador recusa (lint `ExtraTranslation`). Agora ficam dentro de
  `"ios"`; pro iPhone o resultado é idêntico. Teste em
  `tests/idioma.test.mjs`.
- **Capturas e destaque refeitos** (abaixo), no visual de hoje.
- **Link do quiz** (`/q/`) nos `intentFilters`, junto do `/c/`.
- **Texto da localização negada** fala do sistema certo: "Configurações do
  celular → Apps → Spot → Permissões" no Android, "Ajustes do iPhone" no iPhone.
  Era o único texto do app que citava o iPhone pra quem está dentro dele; o
  convite ("Baixe no iPhone...") e as páginas de fora ficam pro dia de abrir.
- **Descrição conferida com a App Store** (consulta pública, 1.0.6): igual à
  daqui, letra por letra. A loja americana também mostra o texto em português:
  a ficha em inglês (`mobile/app-store/ficha-da-loja-en.md`) ainda não foi
  gravada lá. Na Play dá pra subir as duas línguas de uma vez (abaixo).
- **Primeiro retorno de um Android de verdade (28/12)**: abre, entra e
  funciona; "alguns botões desformatados". Causa provável: a letra grande do
  sistema entra no site dentro do app (só no Android). Travada em 100%
  (`textZoom` no `App.js`) e mandada pro APK por EAS Update no canal
  `preview`. Falta conferir naquele aparelho.
- **Tela estreita (28/12)**: varridas todas as telas em 360 e 320 pontos
  (`ferramentas/pente-largura.mjs`). Corrigidos o placar da aba Você, que
  cortava "cidades" e "spots", e o texto dos cartões da folha Adicionar.
  Os "três pontos da viagem" do relato não foram reproduzidos.
- **Não feito, e por quê**: build de produção (AAB) espera o
  `google-services.json`, senão sai sem notificação e gasta uma build;
  `assetlinks.json` e botão "Google Play" são do dia de abrir (passo 7);
  login da Apple no Android não vai ser feito (decisão acima).

## O que já estava feito do meu lado

- A versão Android compila (mesmo código do iPhone).
- **Links de convite** `meuspot.app/c/...` declarados pro Android abrir o app
  (06/11, `intentFilters` no app.json). Só passam a abrir direto depois do
  passo 7; até lá abrem no navegador, como hoje. `/?c=` e `/?salvar=` não
  entram: o Android não filtra por parâmetro, e pegar a raiz inteira faria
  link de confirmação de e-mail abrir o app.
- **Botão voltar do Android**: fecha a janela aberta, volta de tela, vai pra
  aba Viagens e só então sai do app.
- **Ícone adaptativo**: símbolo a 70% do quadro, fundo verde.
- **Permissões**: só localização e câmera.
- Perfil `preview` do `eas.json` gera **APK** pra instalar por link, sem loja.

## Imagens da loja (refeitas em 28/12)

Em `ferramentas/capturas-loja/capturas-android/`, 1080×1920 em JPG (a Play
recusa mais alto que 2:1 e canal alfa), as mesmas cinco telas da App Store, com
a aba Você e a barra de verdade e a faixa de cima do Android:

| arquivo | tela |
|---|---|
| `01-voce.jpg` | Você: mapa, placar, Em casa |
| `02-ficha.jpg` | Ficha do Mercado Municipal, um pouco descida: nota, resenha, "Indicado por 5 perfis", Ana e Rafa |
| `03-hotspots.jpg` | Hotspots, Para você |
| `04-lista.jpg` | Lista "Rio em janeiro" no roteiro |
| `05-amiga.jpg` | Perfil da Ana |

`destaque-1024x500.jpg`: "SPOT" e a tagline na noite verde
(`destaque-play.cjs`). Ícone 512: `icon-512.png` da raiz. Gerar de novo:
receita no `ferramentas/capturas-loja/LEIA-ME.md`, com `LOJA=android` no
`capturar-casca.cjs`.

---

## Nome do app — máx. 30

```
Spot: Been There
```

O mesmo da App Store desde a 1.0.1. (A marca do LOGIN do Google continua
"Spot - seus lugares" — é outra coisa e não muda.)

## Descrição curta — máx. 80

```
Onde ir, pelos seus amigos. Salve seus lugares com nota e veja os deles.
```

Em inglês (en-US), 78 caracteres:

```
Where to go, from your friends. Save your places with a rating and see theirs.
```

## Descrição completa — máx. 4.000

Em inglês: a de `mobile/app-store/ficha-da-loja-en.md`.

Igual à da App Store 1.0.4 (lida pela API em 06/11):

```
Spot é onde você guarda os lugares que importam.

Achou um restaurante num vídeo, um hotel numa conversa, uma trilha num blog? Salva no Spot antes de esquecer. Quando for, marca que foi, dá sua nota e escreve o que achou — do seu jeito, sem precisar agradar ninguém.

O QUE DÁ PRA FAZER

· Salvar restaurantes, hotéis e experiências com uma nota sua
· Separar entre "quero ir" e "já fui"
· Dar nota de meia em meia estrela e escrever uma resenha
· Organizar tudo por viagem e por cidade, com os lugares da sua cidade à parte
· Ver seus lugares no mapa da cidade
· Acompanhar quantos países você já visitou, num mapa-múndi
· Seguir amigos e ver onde eles foram
· Mandar sua lista de uma cidade pra quem for viajar pra lá

POR QUE NÃO É MAIS UM APP DE AVALIAÇÃO

Nota de estranho na internet é média de gente que você não conhece. No Spot a nota que vale é a sua, e a dos seus amigos. O resto é ruído.

Grátis, sem anúncio.
```

## Categoria

**Viagens e turismo** (Travel & Local).

## Contato

- E-mail: o mesmo do suporte da App Store.
- Site: `https://meuspot.app/sobre`
- Política de privacidade: `https://meuspot.app/privacidade`

---

## Segurança dos dados (Data safety)

É a versão Google das etiquetas de privacidade da Apple. **A fonte da verdade
continua sendo `mobile/app-store/etiquetas-de-privacidade.md`** — as mesmas
coisas saem do aparelho nos dois sistemas. Tradução pro formulário do Google:

| Pergunta | Resposta |
|---|---|
| O app coleta ou compartilha dados? | **Sim, coleta** |
| Os dados são criptografados em trânsito? | **Sim** (tudo é HTTPS) |
| A pessoa pode pedir pra apagar os dados? | **Sim** — Você → Ajustes → Excluir conta, e por e-mail (ver privacidade) |
| Compartilha com terceiros? | **Não** no sentido do Google: Supabase, Cloudflare e Google Places são prestadores de serviço trabalhando pro app, o que o formulário diz que não conta como compartilhamento |

Tipos coletados (todos: **funcionalidade do app**, nenhum pra publicidade):

- **Informações pessoais** → nome, e-mail, ID do usuário
- **Localização** → aproximada e precisa (check-in e "perto de você"; só com
  permissão, não em segundo plano)
- **Fotos** → foto de perfil e de spot, quando a pessoa envia
- **Mensagens / conteúdo gerado** → notas, avaliações, comentários
- **Identificadores do dispositivo** → o endereço de notificação (push)

Antes de enviar, conferir de novo contra o código — como foi feito pra Apple.

## Classificação de conteúdo

Questionário IARC. Mesmas respostas do `mobile/app-store/classificacao-etaria.md`:
sem violência, sem conteúdo sexual, sem apostas; **há conteúdo gerado por
usuário e interação entre usuários** (comentários entre amigos), com denúncia e
bloqueio disponíveis.

## Público-alvo

**13 anos ou mais** — é o que os termos de uso dizem (`termos.html`). Marcar
só faixas a partir de 13 mantém o app fora das regras de app pra crianças, que
valem quando o público inclui menores de 13.

## Exclusão de conta

O Google pede um endereço na web onde a pessoa possa pedir a exclusão sem
instalar o app. `https://meuspot.app/privacidade` já explica que basta escrever
pro e-mail de contato; dentro do app é Você → Ajustes → Excluir conta.
