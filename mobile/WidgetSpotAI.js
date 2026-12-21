// WIDGET "SpotAI" DA TELA DE INÍCIO (21/12/2026, o Lucas escolheu na prancha
// claude.ai/artifact/VaGWBEeq8sPkhYDHMrNKjX: "único que ficou bom").
//
// Pequeno: a marca do SpotAI (a pilha com o brilho) e "Pergunte ao SpotAI";
// o toque abre o SpotAI. Médio: a Trilha com SPOT em cima e, embaixo, a mesma
// dupla da barra curta do app: a pílula "Pergunte ao SpotAI" e o "+".
//
// COMO ISTO RODA: a função com 'widget' NÃO roda no app. O Babel a transforma
// em texto, o app guarda esse texto e quem desenha é a extensão do iPhone, num
// JavaScript à parte. Por isso ela não enxerga NADA de fora: nem import, nem
// constante deste arquivo, nem hook. Cores, medidas e endereços ficam todos
// dentro dela. Os componentes (VStack, Text...) e os modificadores (frame,
// font...) existem lá como globais; os imports abaixo são só pro lint.
//
// SÓ CARREGAR POR widgets.js: este arquivo puxa `expo-widgets` e `@expo/ui`,
// bibliotecas nativas que só existem a partir da build 1.0.6.
//
// FONTES: a extensão é outro pacote e não tem as fontes que o app carrega. Quem
// embute Archivo e Cinzel nela é o plugin `plugins/fontes-do-widget.cjs`, e
// aqui a fonte é chamada pelo nome INTERNO do arquivo (`Archivo-Regular`,
// `ArchivoExtraCondensed-Bold`, `Cinzel-Medium`: os mesmos nomes do app.json).
// Nome que o iPhone não achar cai na fonte do sistema, sem quebrar.
// O que ainda não é igual à prancha: o brilho da pilha é o símbolo "sparkle"
// do sistema (o widget não desenha caminho livre).

import { createWidget } from 'expo-widgets';
import { Circle, Ellipse, HStack, Image, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  offset,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';

function SpotAI(props, ambiente) {
  'widget';
  const FUNDO = '#072019';
  const SUPERFICIE = '#1A312A';
  const CLARO = '#F2EDE3';
  const TINTA = '#F5F5F3';
  const SOBRE_CLARO = '#0C1714';
  const pergunte = (props && props.pergunte) || 'Pergunte ao SpotAI';
  const adicionar = (props && props.adicionar) || 'Adicionar spot';

  // O logo no quadro de 1024 (o mesmo de Abertura.js e do primeiro acesso):
  // cada pedra é [cx, cy, rx, ry].
  const TRILHA = [[283, 797, 60, 55], [430, 822, 55, 50], [571, 792, 54, 47], [674, 720, 51, 44], [624, 620, 49, 43],
    [500, 569, 51, 45], [375, 513, 51, 44], [368, 410, 49, 41], [474, 341, 46, 40], [585, 302, 40, 33]];
  const PILHA = [[745, 302, 95, 34], [742, 230, 66, 28], [743, 170, 38, 24]];

  // Desenha pedras dentro de uma caixa [x, y, largura, altura] do quadro de
  // 1024, com `lado` pontos de largura na tela.
  const pedras = (lista, caixa, lado) => {
    const k = lado / caixa[2];
    return lista.map((p, i) => (
      <Ellipse
        key={i}
        modifiers={[
          foregroundStyle(CLARO),
          frame({ width: p[2] * 2 * k, height: p[3] * 2 * k }),
          offset({ x: (p[0] - p[2] - caixa[0]) * k, y: (p[1] - p[3] - caixa[1]) * k }),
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
      <Image
        systemName="sparkle"
        size={lado * 0.3}
        color={CLARO}
        modifiers={[offset({ x: lado * 0.66, y: 0 })]}
      />
    </ZStack>
  );

  if (ambiente && ambiente.widgetFamily === 'systemSmall') {
    return (
      <HStack modifiers={[containerBackground(FUNDO, 'widget'), widgetURL('spot://spotai')]}>
        <VStack alignment="leading" spacing={0}>
          {marcaDoSpotAI(40)}
          <Spacer />
          <Text modifiers={[font({ family: 'ArchivoExtraCondensed-Bold', size: 26 }), foregroundStyle(TINTA)]}>{pergunte}</Text>
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={0} modifiers={[containerBackground(FUNDO, 'widget'), widgetURL('spot://spotai')]}>
      <HStack spacing={8} alignment="center">
        {trilha(30)}
        <Text modifiers={[font({ family: 'Cinzel-Medium', size: 19 }), foregroundStyle(CLARO)]}>SPOT</Text>
        <Spacer />
      </HStack>
      <Spacer />
      <HStack spacing={10} alignment="center">
        <Link destination="spot://spotai">
          <HStack
            spacing={10}
            alignment="center"
            modifiers={[padding({ horizontal: 18 }), frame({ height: 52 }), background(SUPERFICIE), clipShape('capsule')]}>
            {marcaDoSpotAI(20)}
            <Text modifiers={[font({ family: 'Archivo-Regular', size: 15 }), foregroundStyle(TINTA)]}>{pergunte}</Text>
            <Spacer />
          </HStack>
        </Link>
        <Link destination="spot://mais">
          <ZStack modifiers={[frame({ width: 52, height: 52 }), accessibilityLabel(adicionar)]}>
            <Circle modifiers={[foregroundStyle(CLARO)]} />
            <Image systemName="plus" size={20} color={SOBRE_CLARO} />
          </ZStack>
        </Link>
      </HStack>
    </VStack>
  );
}

// O nome tem que ser o mesmo do `widgets[].name` no app.json.
const widget = createWidget('SpotAI', SpotAI);

// Entrega o desenho e os textos (na língua do app) pra extensão. O widget não
// tem dado nenhum da conta: é só a porta de entrada.
export function atualizarWidgetSpotAI(textos) {
  widget.updateSnapshot(textos || {});
}
