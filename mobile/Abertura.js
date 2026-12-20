// A ABERTURA DO APP (09/12/2026). O Lucas: "o pierre quando eu abro, fico uns 3
// segundos numa tela de carregamento com o logo dele. sugiro uma tela de
// carregamento do app tb" — e, vendo a 1ª versão, "colocaria menos brilho e
// algo mais apagado mesmo".
//
// O logo Trilha se monta: as pedras desenham o S uma a uma, a pilha cai pedra
// por pedra, um brilho discreto acende e o SPOT aparece. Fica na tela enquanto
// a página carrega, no mínimo o tempo da animação (~2,2 s), e some suave.
// Só na abertura do app: recarregar a página depois usa o girador de sempre.
//
// A SAÍDA (20/12/2026, variante A da prancha claude.ai/artifact/CuRaCMFgh7PYGMkrgVuXNt,
// do vídeo do app Duet): em vez de apagar, a tela sobe como cortina em três
// camadas de verde com a borda em onda, uma depois da outra, e revela o app.
// Com "Reduzir movimento" ligado, volta a só apagar.
// Mesmo desenho da prévia do site (_local/design-pais/abertura.html).

import React from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

// As pedras do logo (ferramentas/marca-trilha-original.webp, num quadro de 1024):
// [cx, cy, rx, ry]. A trilha vai do pé do S até a pilha.
const TRILHA = [[283, 797, 60, 55], [430, 822, 55, 50], [571, 792, 54, 47], [674, 720, 51, 44], [624, 620, 49, 43],
  [500, 569, 51, 45], [375, 513, 51, 44], [368, 410, 49, 41], [474, 341, 46, 40], [585, 302, 40, 33]];
const PILHA = [[745, 302, 95, 34], [742, 230, 66, 28], [743, 170, 38, 24]];
const VB = { x: 200, y: 130, w: 660, h: 760 };
const TAM = 170;
const ESC = Math.min(TAM / VB.w, TAM / VB.h);
const OX = (TAM - VB.w * ESC) / 2, OY = (TAM - VB.h * ESC) / 2;
const PEDRA = '#DCDDD6';
const DURACAO = 2300; // a animação inteira, antes de poder sair

function Pedra({ p, valor, cai }) {
  const [cx, cy, rx, ry] = p;
  const w = rx * 2 * ESC, h = ry * 2 * ESC;
  const estilo = { position: 'absolute', left: OX + (cx - rx - VB.x) * ESC, top: OY + (cy - ry - VB.y) * ESC, width: w, height: h, opacity: valor };
  const transform = cai
    ? [{ translateY: valor.interpolate({ inputRange: [0, 1], outputRange: [-26 * ESC * 4, 0] }) }]
    : [{ scale: valor.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }];
  return (
    <Animated.View style={[estilo, { transform }]}>
      <Svg width={w} height={h}><Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={PEDRA} /></Svg>
    </Animated.View>
  );
}

// Uma camada da cortina: a tela inteira na cor e, embaixo dela, a borda em
// onda. Sobe até sair toda pelo topo.
const ONDA = 90;
function Camada({ cor, onda, sobe, alto, children }) {
  const y = sobe.interpolate({ inputRange: [0, 1], outputRange: [0, -(alto + ONDA + 20)] });
  return (
    <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: alto + ONDA, transform: [{ translateY: y }] }}>
      <View style={{ height: alto, backgroundColor: cor, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <Svg width="100%" height={ONDA} viewBox="0 0 390 90" preserveAspectRatio="none">
        <Path d={onda} fill={cor} />
      </Svg>
    </Animated.View>
  );
}

export default function Abertura({ pronto, aoTerminar }) {
  const [v] = React.useState(() => ({
    trilha: TRILHA.map(() => new Animated.Value(0)),
    pilha: PILHA.map(() => new Animated.Value(0)),
    brilho: new Animated.Value(0),
    marca: new Animated.Value(0),
    fundo: new Animated.Value(0),
    sai: new Animated.Value(1),
    sobe: [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)],
  }));
  const { height: alto } = useWindowDimensions();
  const parado = React.useRef(false);
  React.useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((x) => { parado.current = !!x; }).catch(() => {});
  }, []);
  const [acabou, setAcabou] = React.useState(false);
  React.useEffect(() => {
    const t = (val, atraso, dur, ease, para) => Animated.timing(val, { toValue: para == null ? 1 : para, duration: dur, delay: atraso, easing: ease, useNativeDriver: true });
    const pulo = Easing.out(Easing.back(2));
    Animated.parallel([
      t(v.fundo, 200, 1200, Easing.out(Easing.quad)),
      ...v.trilha.map((x, i) => t(x, 250 + i * 80, 420, pulo)),
      ...v.pilha.map((x, i) => t(x, 1100 + i * 150, 450, Easing.out(Easing.back(1.6)))),
      t(v.brilho, 1550, 900, Easing.out(Easing.quad)),
      t(v.marca, 1700, 700, Easing.out(Easing.quad)),
    ]).start();
    const id = setTimeout(() => setAcabou(true), DURACAO);
    return () => clearTimeout(id);
  }, [v]);
  // Sai quando a animação acabou E a página está pronta.
  React.useEffect(() => {
    if (!acabou || !pronto) return;
    const fim = () => aoTerminar && aoTerminar();
    if (parado.current) {
      Animated.timing(v.sai, { toValue: 0, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(fim);
      return;
    }
    // A da frente (com o logo) sobe primeiro; as de trás vão atrás dela.
    const cortina = Easing.bezier(0.75, 0, 0.2, 1);
    Animated.stagger(130, [2, 1, 0].map((i) => Animated.timing(v.sobe[i], { toValue: 1, duration: 1000, easing: cortina, useNativeDriver: true })))
      .start(fim);
  }, [acabou, pronto, v, aoTerminar]);

  const marcaY = v.marca.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const brilhoS = v.brilho.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0.8] });
  const brilhoO = v.brilho.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] });
  return (
    <Animated.View style={[est.tela, { opacity: v.sai }]} pointerEvents="none">
      <Camada cor="#1E4434" onda="M0 0H390V40C320 90 250 10 170 50S40 80 0 60Z" sobe={v.sobe[0]} alto={alto} />
      <Camada cor="#123527" onda="M0 0H390V20C330 60 260 80 190 40S60 30 0 70Z" sobe={v.sobe[1]} alto={alto} />
      <Camada cor="#072019" onda="M0 0H390V30C310 80 240 10 160 50S50 90 0 50Z" sobe={v.sobe[2]} alto={alto}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.fundo }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="abFundo" cx="50%" cy="44%" rx="50%" ry="36%">
                <Stop offset="0" stopColor="#409C6E" stopOpacity={0.13} />
                <Stop offset="1" stopColor="#409C6E" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#abFundo)" />
          </Svg>
        </Animated.View>
        <View style={{ width: TAM, height: TAM }}>
          {TRILHA.map((p, i) => <Pedra key={'t' + i} p={p} valor={v.trilha[i]} />)}
          {PILHA.map((p, i) => <Pedra key={'p' + i} p={p} valor={v.pilha[i]} cai />)}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: brilhoO, transform: [{ scale: brilhoS }] }]}>
            <Svg width={TAM} height={TAM} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}>
              <Path transform="translate(812 64) scale(2.4)" fill="#F2EDE3"
                d="M13 0c1.6 8.4 4.6 11.4 13 13-8.4 1.6-11.4 4.6-13 13-1.6-8.4-4.6-11.4-13-13 8.4-1.6 11.4-4.6 13-13Z" />
            </Svg>
          </Animated.View>
        </View>
        <Animated.Text style={[est.marca, { opacity: v.marca, transform: [{ translateY: marcaY }] }]}>SPOT</Animated.Text>
      </Camada>
    </Animated.View>
  );
}

const est = StyleSheet.create({
  tela: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  marca: { marginTop: 26, fontFamily: 'Cinzel', fontSize: 30, letterSpacing: 8, color: '#C9CCC4' },
});

// (Text é usado via Animated.Text; o import fica pro eslint não reclamar de tipo.)
void Text;
