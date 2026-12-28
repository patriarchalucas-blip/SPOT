// AS RUAS DA CIDADE, EM TELA CHEIA (20/12; refeito em 28/12).
//
// O Lucas, 20/12: aproximar o mapa-múndi "não traz o nível de detalhe que eu
// havia imaginado" → escolheu "Ruas, com build". O mapa-múndi é desenho nosso
// e para no país; daqui pra baixo é o Apple Maps (react-native-maps, sem chave
// e sem custo por vista), escuro, sem ponto de interesse, só rua e água.
//
// O Lucas, 28/12, com a 1.0.5 na mão: "a ideia é boa, mas ficou ruim na
// execução": "nem consegui ver nenhum spot", "dinâmica de zoom ficou
// horrível", janela pequena, entrar e sair. A primeira versão abria as ruas
// DENTRO da caixa do mapa-múndi (uma faixa de ~177 pontos), trocava de mapa no
// meio da pinça (o Apple Maps não recebe um gesto que começou antes dele
// existir) e escrevia o nome dos spots por cima, com conta nossa, escondendo
// tudo enquanto o mapa mexia: se o aviso de "parou" não chegava, não voltava.
//
// Agora:
//  · entra só tocando no nome da cidade (MapaMundi.js); a pinça do mapa-múndi
//    é só do mapa-múndi;
//  · abre em TELA CHEIA (Modal), crescendo a partir do toque;
//  · cada spot de Fui é um marcador DO MAPA (uma pílula creme com o nome):
//    quem põe no lugar, move junto com o dedo e esconde o que encosta em outro
//    é o próprio Apple Maps (displayPriority: a nota maior fica). Nenhuma
//    conta de posição aqui, nenhum aviso de "parou" pra esperar;
//  · sai pelo x no canto. Tocar num spot fecha e abre a ficha no site.
//
// POR QUE PÍLULA E NÃO O BALÃO PADRÃO: na react-native-maps 1.27.2 o balão do
// Apple Maps nunca mostra o título com a arquitetura nova (o padrão "visible"
// não chega no nativo, e lá o valor que sobra vira "escondido"). Desenho
// nosso dentro do <Marker> não depende disso.
//
// BIBLIOTECA NATIVA: só existe a partir da build que a trouxe (versão 1.0.5).
// O mesmo JS vai por EAS Update pra quem está na 1.0.4, então o módulo só é
// carregado (require no meio do código, não import no topo) quando o
// aparelho tem a versão certa — `temMapaDeRuas`.

import React from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Updates from 'expo-updates';
import { BASE, GREEN, INK, ON_GREEN, DISPLAY, NEGRITO } from './cores';
import { regiaoDaCidade, prioridadeDoSpot } from './rotulos';
import { t } from './idioma';

const VERSAO_COM_RUAS = [1, 0, 5];
function versaoMinima(v, min) {
  const p = String(v || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < min.length; i++) {
    if ((p[i] || 0) !== min[i]) return (p[i] || 0) > min[i];
  }
  return true;
}
// runtimeVersion é a do APARELHO (a build instalada), não a do update.
// Só no iPhone: lá é o Apple Maps, sem chave. No Android a mesma biblioteca
// desenha o Google Maps e, sem a chave dele no app, cai ao abrir o mapa.
export const temMapaDeRuas = Platform.OS === 'ios' && (Updates.runtimeVersion
  ? versaoMinima(Updates.runtimeVersion, VERSAO_COM_RUAS)
  : __DEV__);

// Carregado uma vez, e só no aparelho que tem a biblioteca.
function carregarMapa() {
  if (!temMapaDeRuas) return null;
  try { const m = require('react-native-maps'); return m && m.default && m.Marker ? m : null } catch { return null }
}
const BIB = carregarMapa();
const Mapa = BIB ? BIB.default : null;
const Marcador = BIB ? BIB.Marker : null;

// De onde a tela cresce: o toque, em pontos da janela. ENCOLHIDA = o tamanho
// de partida (a tela inteira encolhida em volta do dedo).
const ENCOLHIDA = 0.12;

export default function MapaDeRuas({ cidade, spots, origem, quieto, aoSair, aoTocarSpot }) {
  const margem = useSafeAreaInsets();
  const janela = useWindowDimensions();
  const abertura = React.useMemo(() => regiaoDaCidade(cidade, spots), [cidade, spots]);
  const [entrada] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: quieto ? 160 : 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [entrada, quieto]);
  // Sai uma vez só (x, voltar do sistema ou toque num spot) e avisa depois de apagar.
  const saiu = React.useRef(false);
  const sair = React.useCallback((depois) => {
    if (saiu.current) return; saiu.current = true;
    Animated.timing(entrada, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      if (aoSair) aoSair();
      if (typeof depois === 'function') depois();
    });
  }, [entrada, aoSair]);

  if (!Mapa || !Marcador) return null;

  // Cresce a partir do toque: a escala é em volta do centro da tela, então o
  // deslocamento leva o centro até o dedo no começo e volta a zero no fim.
  const ox = origem && isFinite(origem.x) ? origem.x : janela.width / 2;
  const oy = origem && isFinite(origem.y) ? origem.y : janela.height / 2;
  const cresce = quieto ? [] : [
    { translateX: entrada.interpolate({ inputRange: [0, 1], outputRange: [(ox - janela.width / 2) * (1 - ENCOLHIDA), 0] }) },
    { translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [(oy - janela.height / 2) * (1 - ENCOLHIDA), 0] }) },
    { scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [ENCOLHIDA, 1] }) },
  ];

  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={() => sair()}>
      <Animated.View style={[est.tela, { opacity: entrada.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] }), transform: cresce }]}>
        <Mapa
          style={StyleSheet.absoluteFill}
          initialRegion={abertura}
          userInterfaceStyle="dark"
          showsPointsOfInterests={false}
          showsBuildings={false}
          showsCompass={false}
          showsScale={false}
          showsTraffic={false}
          showsIndoors={false}
          pitchEnabled={false}
          rotateEnabled={false}
          toolbarEnabled={false}
        >
          {(spots || []).map((s) => (
            <Marcador
              key={s.id}
              identifier={String(s.id)}
              coordinate={{ latitude: s.lat, longitude: s.lng }}
              displayPriority={prioridadeDoSpot(s)}
              onPress={() => sair(() => aoTocarSpot && aoTocarSpot(s.id))}
            >
              <View style={est.pilula} accessibilityRole="button" accessibilityLabel={s.n}>
                <Text numberOfLines={1} allowFontScaling={false} style={est.nome}>{s.n}</Text>
              </View>
            </Marcador>
          ))}
        </Mapa>
        {/* O topo: a cidade à esquerda, o x à direita. box-none: o resto do
            toque é do mapa. */}
        <View pointerEvents="box-none" style={[est.topo, { paddingTop: margem.top + 10 }]}>
          <View style={est.placa}>
            <Text numberOfLines={1} allowFontScaling={false} style={est.cidade}>{cidade.n}</Text>
          </View>
          <Pressable
            onPress={() => sair()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("Fechar")}
            style={({ pressed }) => [est.x, pressed && { opacity: 0.6 }]}
          >
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={INK} strokeWidth={2.2} strokeLinecap="round" fill="none" />
            </Svg>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

// A pílula é o único destaque do app (o branco quente) com o texto escuro:
// lê em cima de rua, de água e de parque, e não se confunde com nome de rua.
const est = StyleSheet.create({
  tela: { flex: 1, backgroundColor: BASE, overflow: 'hidden' },
  pilula: { maxWidth: 190, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 13, backgroundColor: GREEN },
  nome: { fontFamily: NEGRITO, fontSize: 13, lineHeight: 16, color: ON_GREEN },
  topo: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  placa: { flexShrink: 1, marginRight: 12, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: BASE, justifyContent: 'center' },
  cidade: { fontFamily: DISPLAY, fontSize: 22, lineHeight: 26, color: INK },
  x: { width: 40, height: 40, borderRadius: 20, backgroundColor: BASE, alignItems: 'center', justifyContent: 'center' },
});
