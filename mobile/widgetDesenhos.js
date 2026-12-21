// OS WIDGETS DA TELA DE INÍCIO (21/12/2026). O Lucas escolheu na prancha
// claude.ai/artifact/VaGWBEeq8sPkhYDHMrNKjX: D (SpotAI), G (Adicionar) e
// H (as abas do app + só a Trilha) e, depois, J (só o mapa).
//
//   SpotAI     pequeno: a pilha com o brilho e "Pergunte ao SpotAI"
//              médio:   Trilha + SPOT, a pílula "Pergunte ao SpotAI" e o "+"
//   Adicionar  pequeno: o "+" e "Adicionar spot"
//              médio:   Spot · Cidade · País, os três da folha do "+"
//   Abas       pequeno: só a Trilha
//              médio:   Trilha + SPOT, Você · Hotspots · Explorar · Listas e o "+"
//   Mapa       pequeno: o lado do mundo onde a pessoa mora, de borda a borda
//              médio:   o mundo, de borda a borda. Nada escrito em cima.
//              (a imagem quem gera é o app: GeradorDoMapa.js)
//
// COMO ISTO RODA: função com 'widget' NÃO roda no app. O Babel a transforma
// em texto, o app guarda esse texto e quem desenha é a extensão do iPhone, num
// JavaScript à parte. Por isso ela não enxerga NADA de fora: nem import, nem
// constante deste arquivo, nem hook, nem outra função daqui. Os componentes
// (VStack, Text...) e os modificadores (frame, font...) existem lá como
// globais; os imports abaixo são só pro lint.
//
// O QUE OS TRÊS DIVIDEM fica em `kit` (cores, fontes, a Trilha, a marca do
// SpotAI, o "+", os ícones). Como um desenho não enxerga o outro, `comKit`
// junta os dois TEXTOS num só: a extensão recebe uma função que monta o kit e
// chama o desenho com ele. É por isso que cada desenho recebe (props,
// ambiente, k).
//
// SÓ CARREGAR POR widgets.js: este arquivo puxa `expo-widgets` e `@expo/ui`,
// bibliotecas nativas que só existem a partir da build 1.0.6.
//
// FONTES E ÍCONES: a extensão é outro pacote. Archivo, Cinzel e os ícones do
// app (em PNG, de `ferramentas/icones-do-widget.mjs`) entram nela pelo plugin
// `plugins/recursos-do-widget.cjs`. Aqui a fonte é chamada pelo nome INTERNO
// do arquivo e o ícone pelo nome do PNG. Fonte não achada cai na do sistema.
// O "+" e o brilho da pilha são símbolos do sistema ("plus", "sparkle").
//
// ENDEREÇOS: todo toque é um `spot://...` de widgetLinks.js. Mudou lá, mude aqui.

import { createWidget } from 'expo-widgets';
import { Circle, Ellipse, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  offset,
  padding,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';

function kit() {
  'widget';
  const cor = {
    fundo: '#072019',
    superficie: '#1A312A',
    claro: '#F2EDE3',
    tinta: '#F5F5F3',
    tinta2: '#9BA4A0',
    sobreClaro: '#0C1714',
  };
  const fonte = {
    titulo: (tamanho) => font({ family: 'ArchivoExtraCondensed-Bold', size: tamanho }),
    texto: (tamanho) => font({ family: 'Archivo-Regular', size: tamanho }),
    forte: (tamanho) => font({ family: 'Archivo-Bold', size: tamanho }),
    marca: (tamanho) => font({ family: 'Cinzel-Medium', size: tamanho }),
  };

  // O logo no quadro de 1024 (o mesmo de Abertura.js e do primeiro acesso):
  // cada pedra é [cx, cy, rx, ry].
  const TRILHA = [[283, 797, 60, 55], [430, 822, 55, 50], [571, 792, 54, 47], [674, 720, 51, 44], [624, 620, 49, 43],
    [500, 569, 51, 45], [375, 513, 51, 44], [368, 410, 49, 41], [474, 341, 46, 40], [585, 302, 40, 33]];
  const PILHA = [[745, 302, 95, 34], [742, 230, 66, 28], [743, 170, 38, 24]];

  // Desenha pedras dentro de uma caixa [x, y, largura, altura] do quadro de
  // 1024, com `lado` pontos de largura na tela.
  const pedras = (lista, caixa, lado) => {
    const escala = lado / caixa[2];
    return lista.map((p, i) => (
      <Ellipse
        key={i}
        modifiers={[
          foregroundStyle(cor.claro),
          frame({ width: p[2] * 2 * escala, height: p[3] * 2 * escala }),
          offset({ x: (p[0] - p[2] - caixa[0]) * escala, y: (p[1] - p[3] - caixa[1]) * escala }),
        ]}
      />
    ));
  };
  const quadro = (caixa, lado) => frame({ width: lado, height: (caixa[3] * lado) / caixa[2], alignment: 'topLeading' });

  // A Trilha inteira: o S de pedras que termina na pilha.
  const CAIXA_TRILHA = [200, 130, 660, 760];
  const trilha = (lado) => (
    <ZStack alignment="topLeading" modifiers={[quadro(CAIXA_TRILHA, lado)]}>
      {pedras(TRILHA.concat(PILHA), CAIXA_TRILHA, lado)}
    </ZStack>
  );

  // A marca do SpotAI: só a pilha, com o brilho no canto.
  const CAIXA_PILHA = [640, 56, 250, 284];
  const marcaDoSpotAI = (lado) => (
    <ZStack alignment="topLeading" modifiers={[quadro(CAIXA_PILHA, lado)]}>
      {pedras(PILHA, CAIXA_PILHA, lado)}
      <Image systemName="sparkle" size={lado * 0.3} color={cor.claro} modifiers={[offset({ x: lado * 0.66, y: 0 })]} />
    </ZStack>
  );

  // Trilha + SPOT, o cabeçalho dos médios.
  const marca = () => (
    <HStack spacing={8} alignment="center">
      {trilha(34)}
      <Text modifiers={[fonte.marca(19), foregroundStyle(cor.claro)]}>SPOT</Text>
      <Spacer />
    </HStack>
  );

  // O "+" no círculo claro. Só o desenho: quem põe o toque é quem usa.
  const mais = (lado) => (
    <ZStack modifiers={[frame({ width: lado, height: lado })]}>
      <Circle modifiers={[foregroundStyle(cor.claro)]} />
      <Image systemName="plus" size={lado * 0.4} color={cor.sobreClaro} />
    </ZStack>
  );
  // O "+" que abre a folha de adicionar (nos médios, onde cabe mais de um toque).
  const botaoMais = (lado, rotulo) => (
    <Link destination="spot://mais" modifiers={[accessibilityLabel(rotulo)]}>
      {mais(lado)}
    </Link>
  );

  // Ícone do app (PNG de 24 pontos embutido na extensão).
  const icone = (nome) => <Image assetName={'spot-' + nome} />;

  // O fundo do widget e, se houver, o endereço do toque no widget inteiro.
  // Um widget só pode ter UM widgetURL; os outros toques são Link.
  const base = (endereco) => [containerBackground(cor.fundo, 'widget')].concat(endereco ? [widgetURL(endereco)] : []);

  // Ocupa a largura que sobrar, dividindo por igual com os irmãos.
  const largo = frame({ maxWidth: 10000 });

  return { cor, fonte, trilha, marcaDoSpotAI, marca, mais, botaoMais, icone, base, largo };
}

function SpotAI(props, ambiente, k) {
  'widget';
  const pergunte = (props && props.pergunte) || 'Pergunte ao SpotAI';
  const adicionar = (props && props.adicionar) || 'Adicionar';

  if (ambiente && ambiente.widgetFamily === 'systemSmall') {
    return (
      <HStack modifiers={k.base('spot://spotai')}>
        <VStack alignment="leading" spacing={0}>
          {k.marcaDoSpotAI(40)}
          <Spacer />
          <Text modifiers={[k.fonte.titulo(26), foregroundStyle(k.cor.tinta)]}>{pergunte}</Text>
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={0} modifiers={k.base('spot://spotai')}>
      {k.marca()}
      <Spacer />
      <HStack spacing={10} alignment="center">
        <Link destination="spot://spotai">
          <HStack
            spacing={10}
            alignment="center"
            modifiers={[padding({ horizontal: 18 }), frame({ height: 52 }), background(k.cor.superficie), clipShape('capsule')]}>
            {k.marcaDoSpotAI(20)}
            <Text modifiers={[k.fonte.texto(15), foregroundStyle(k.cor.tinta)]}>{pergunte}</Text>
            <Spacer />
          </HStack>
        </Link>
        {k.botaoMais(52, adicionar)}
      </HStack>
    </VStack>
  );
}

function Adicionar(props, ambiente, k) {
  'widget';
  const p = props || {};

  if (ambiente && ambiente.widgetFamily === 'systemSmall') {
    return (
      <HStack modifiers={k.base('spot://mais')}>
        <VStack alignment="leading" spacing={0}>
          {k.mais(48)}
          <Spacer />
          <Text modifiers={[k.fonte.titulo(28), foregroundStyle(k.cor.tinta)]}>{p.adicionarSpot || 'Adicionar spot'}</Text>
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  // Os três da folha do "+" do app: cada um abre direto o seu caminho.
  const cartao = (icone, titulo, sub, endereco) => (
    <Link destination={endereco} modifiers={[k.largo]}>
      <HStack modifiers={[padding({ top: 12, bottom: 10, leading: 12, trailing: 8 }), background(k.cor.superficie), clipShape('roundedRectangle', 14)]}>
        <VStack alignment="leading" spacing={0}>
          {k.icone(icone)}
          <Spacer />
          <Text modifiers={[k.fonte.forte(15), foregroundStyle(k.cor.tinta)]}>{titulo}</Text>
          <Text modifiers={[k.fonte.texto(12), foregroundStyle(k.cor.tinta2)]}>{sub}</Text>
        </VStack>
        <Spacer />
      </HStack>
    </Link>
  );

  return (
    <VStack alignment="leading" spacing={10} modifiers={k.base('spot://mais')}>
      <HStack>
        <Text modifiers={[k.fonte.titulo(24), foregroundStyle(k.cor.tinta)]}>{p.adicionar || 'Adicionar'}</Text>
        <Spacer />
      </HStack>
      <HStack spacing={8}>
        {cartao('pin', p.spot || 'Spot', p.spotSub || 'Um lugar', 'spot://novo/spot')}
        {cartao('cidade', p.cidade || 'Cidade', p.cidadeSub || 'Onde já foi', 'spot://novo/cidades')}
        {cartao('pais', p.pais || 'País', p.paisSub || 'Pinta o mapa', 'spot://novo/paises')}
      </HStack>
    </VStack>
  );
}

function Abas(props, ambiente, k) {
  'widget';
  const p = props || {};

  // Pequeno: só a marca. Sem endereço: o toque abre o app onde ele estava.
  if (ambiente && ambiente.widgetFamily === 'systemSmall') {
    return (
      <VStack modifiers={k.base('')}>
        <Spacer />
        <HStack>
          <Spacer />
          {k.trilha(84)}
          <Spacer />
        </HStack>
        <Spacer />
      </VStack>
    );
  }

  // Médio: a barra do app na tela de início.
  const aba = (icone, rotulo, endereco) => (
    <Link destination={endereco} modifiers={[k.largo]}>
      <VStack alignment="center" spacing={3}>
        {k.icone(icone)}
        <Text modifiers={[k.fonte.texto(11), foregroundStyle(k.cor.tinta)]}>{rotulo}</Text>
      </VStack>
    </Link>
  );

  return (
    <VStack alignment="leading" spacing={0} modifiers={k.base('')}>
      {k.marca()}
      <Spacer />
      <HStack spacing={10} alignment="center">
        <HStack spacing={0} alignment="center" modifiers={[padding({ horizontal: 10 }), frame({ height: 58 }), background(k.cor.superficie), clipShape('capsule')]}>
          {aba('voce', p.voce || 'Você', 'spot://aba/dashboard')}
          {aba('hotspots', p.hotspots || 'Hotspots', 'spot://aba/hotspots')}
          {aba('explorar', p.explorar || 'Explorar', 'spot://aba/explore')}
          {aba('listas', p.listas || 'Listas', 'spot://aba/listas')}
        </HStack>
        {k.botaoMais(58, p.adicionar || 'Adicionar')}
      </HStack>
    </VStack>
  );
}

function Mapa(props, ambiente, k) {
  'widget';
  const p = props || {};
  const pequeno = !!ambiente && ambiente.widgetFamily === 'systemSmall';
  // O endereço do PNG que o app gravou na pasta dividida com a extensão.
  const imagem = pequeno ? p.recorte : p.mundo;

  // O app ainda não entregou o mapa (não abriu com os dados depois de
  // atualizar): a Trilha no lugar. O toque leva pra aba Você, onde o mapa mora.
  if (!imagem) {
    return (
      <VStack modifiers={k.base('spot://aba/dashboard')}>
        <Spacer />
        <HStack>
          <Spacer />
          {k.trilha(pequeno ? 84 : 64)}
          <Spacer />
        </HStack>
        <Spacer />
      </VStack>
    );
  }

  // Sem margem (contentMarginsDisabled no app.json): o mapa vai de borda a
  // borda, inteiro ('fit'), sobre o fundo do app. No médio, 4 de respiro.
  return (
    <VStack modifiers={k.base('spot://aba/dashboard').concat(pequeno ? [] : [padding({ all: 4 })])}>
      <Image uiImage={imagem} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' })]} />
    </VStack>
  );
}

// Junta o TEXTO do kit com o TEXTO de um desenho numa função só, que é o que a
// extensão guarda e roda. (No app `kit` e `desenho` já chegam como texto: o
// Babel trocou as funções com 'widget' por ele.)
export function comKit(kitEmTexto, desenhoEmTexto) {
  return '(function(){var k=(' + kitEmTexto + ')();var desenho=(' + desenhoEmTexto + ');' +
    'return function(props,ambiente){return desenho(props,ambiente,k)}})()';
}

// Os nomes têm que ser os mesmos de `widgets[].name` no app.json.
const DESENHOS = { SpotAI, Adicionar, Abas, Mapa };
const widgets = {};
for (const nome of Object.keys(DESENHOS)) widgets[nome] = createWidget(nome, comKit(kit, DESENHOS[nome]));

// Entrega os textos (na língua do app) aos widgets que são portas de entrada:
// eles não têm dado nenhum da conta. O do mapa fica de fora: o que ele mostra
// é a imagem, e escrever textos nele apagaria o mapa que já está lá.
export function atualizarDesenhos(textos) {
  for (const nome of Object.keys(widgets)) {
    if (nome !== 'Mapa') widgets[nome].updateSnapshot(textos || {});
  }
}

// O mapa que está no widget agora (a assinatura dele), ou '' se nenhum.
export async function mapaNoWidget() {
  const linha = await widgets.Mapa.getTimeline();
  const ultimo = Array.isArray(linha) && linha.length ? linha[linha.length - 1] : null;
  return (ultimo && ultimo.props && ultimo.props.assinatura) || '';
}

// Entrega o mapa novo: { mundo, recorte } são endereços de PNG; assinatura
// diz de quais países ele é (GeradorDoMapa.js).
export function mostrarMapaNoWidget(mapa) {
  widgets.Mapa.updateSnapshot(mapa);
}
