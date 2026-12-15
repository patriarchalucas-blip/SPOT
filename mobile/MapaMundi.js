// Mapa-múndi — NATIVO.
//
// Era a última peça do porte que não era tradução direta: no site ele é
// desenhado por uma biblioteca que baixa ~700 KB de geometria e não existe em
// React Native. Aqui os contornos já vêm PROJETADOS (ver mundo.js, gerado por
// gerar-mundo.mjs), então o app não carrega biblioteca de mapa, não baixa
// nada, e o mapa funciona sem internet — que era metade do motivo de portar.
//
// Mesmas cores do CSS (.wm-country e .wm-country.visited).
//
// O QUE É CARO AQUI: são 177 contornos. Desenhar todos a cada frame é o que
// trava um mapa em celular. Por isso a lista de países visitados vira um
// conjunto uma vez só, e o componente inteiro é memoizado — redesenha quando
// os países mudam, não quando o pai redesenha.

import React from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { LARGURA, ALTURA, PAISES } from './mundo';
import { MAP_LAND, GREEN, ON_GREEN, NEGRITO } from './cores';
import { paisNoPonto, telaParaMapa, mapaParaTela } from './acharPais';
import { projetar, posicionarRotulos } from './rotulos';

// .wm-country e .wm-country.visited do site. As três cores estavam ESCRITAS
// aqui (terra azul-escura, visitado verde-água, contorno mais escuro ainda) e
// por isso escaparam da unificação: o mapa continuou no visual antigo dentro
// de um app claro. O site também não desenha contorno nenhum — o que separa
// país de país é a diferença de preenchimento.
const TERRA = MAP_LAND;
const VISITADO = GREEN;

function MapaMundiBase({ opacidade = 1, fundo = 'transparent', visitados }) {
  // Recebe nomes no padrão do world-atlas (em inglês) — é o mesmo campo que o
  // site usa pra casar país com contorno.
  const marcados = React.useMemo(
    () => new Set(Array.isArray(visitados) ? visitados : []),
    [visitados]
  );

  // MESMO enquadramento do site: corta SÓ embaixo, a faixa da Antártida, e
  // deixa o topo inteiro. A versão anterior cortava 8% em cima também (o site
  // nunca corta o topo) e, pior, usava 'slice', que enche o espaço cortando
  // as LATERAIS: num iPhone sumiam a Nova Zelândia de um lado e o extremo
  // oeste do outro. Com 'meet' o mundo inteiro cabe; o que sobra de espaço
  // fica transparente, e por cima de fundo escuro ninguém vê.
  const alturaVis = Math.round(ALTURA * 0.845);

  return (
    // A ALTURA sai da largura, na proporção do mapa — igual ao site, que usa
    // aspect-ratio. Com altura fixa, num aparelho mais largo sobrava tarja
    // vazia dos dois lados e o mapa deixava de sangrar de ponta a ponta.
    <View style={{ width: '100%', aspectRatio: LARGURA / alturaVis, opacity: opacidade, overflow: 'hidden' }}>
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${LARGURA} ${alturaVis}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {fundo !== 'transparent' ? (
          <Rect x={0} y={0} width={LARGURA} height={ALTURA} fill={fundo} />
        ) : null}
        {PAISES.map((p) => (
          <Path
            key={p.n}
            d={p.d}
            fill={marcados.has(p.n) ? VISITADO : TERRA}
          />
        ))}
      </Svg>
    </View>
  );
}

// Comparação explícita: sem ela, qualquer redesenho do pai remonta 177
// caminhos. A lista chega pronta do site e muda pouquíssimo.
export default React.memo(MapaMundiBase, (a, b) =>
  a.opacidade === b.opacidade &&
  a.fundo === b.fundo &&
  (a.visitados || []).join('|') === (b.visitados || []).join('|')
);

// ── O MAPA DA VOCÊ, NAVEGÁVEL (18/11, V3 "Você · país") ──
// Antes era uma imagem parada: pra mover, a pessoa tinha que tocar e ir pra
// outra tela. Agora: um dedo arrasta, dois dão zoom, um toque num país chama
// `aoTocarPais` com o nome no padrão do mapa (o site abre o resumo dele).
// O toque é medido aqui e o país sai de acharPais.js (14/12).
//
// Sem biblioteca nativa nova (vai por atualização pelo ar): PanResponder do
// próprio React Native + Animated. O desenho dos 177 países não redesenha
// durante o gesto: quem se mexe é a camada de fora (translate/scale).
// `aoSegurar(true/false)` avisa a tela pra travar a rolagem enquanto o dedo
// está no mapa — senão o arrasto vertical virava rolagem da página.

const ZOOM_MAX = 6;
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
function distancia(ts) {
  if (!ts || ts.length < 2) return 0;
  const dx = ts[0].pageX - ts[1].pageX, dy = ts[0].pageY - ts[1].pageY;
  return Math.sqrt(dx * dx + dy * dy);
}

// 09/12 (o Lucas: "quero mais presença do mapa", "vejo o mapa muito esmagado"):
// o mapa da Você é enquadrado — corta 3% de cada lado e um pouco do Ártico — e
// preenche uma área mais alta (PROPORCAO_VOCE) em "slice": os continentes ficam
// maiores; somem só as pontas do Pacífico. Arrastar e dar zoom seguem iguais.
// 14/12 (o Jezler: "mapa apertado, Austrália na ponta"): o "slice" em 1,9
// cortava as laterais — a Austrália ficava na beirada e a Nova Zelândia e o
// Alasca sumiam. Agora o quadro é a terra inteira (Alasca à Nova Zelândia,
// Groenlândia à Terra do Fogo) e a caixa tem a proporção dele: nada sobra,
// nada é cortado. Fica uns 12% menor que antes; o zoom continua.
const QUADRO = { x: 40, y: 4, w: 736, h: 348 };
const PROPORCAO_VOCE = QUADRO.w / QUADRO.h;
// Folga do toque, em pontos de tela: ilha e país pequeno quase não têm área.
const FOLGA_TOQUE = 10;
const PaisesTocaveis = React.memo(function PaisesTocaveis({ visitados }) {
  const marcados = React.useMemo(() => new Set(Array.isArray(visitados) ? visitados : []), [visitados]);
  return (
    <Svg width="100%" height="100%" viewBox={`${QUADRO.x} ${QUADRO.y} ${QUADRO.w} ${QUADRO.h}`} preserveAspectRatio="xMidYMid slice">
      {PAISES.map((p) => (
        <Path key={p.n} d={p.d} fill={marcados.has(p.n) ? VISITADO : TERRA} />
      ))}
    </Svg>
  );
}, (a, b) => (a.visitados || []).join('|') === (b.visitados || []).join('|'));

export function MapaNavegavel({ visitados, cidades, aoTocarPais, aoSegurar }) {
  const tam = React.useRef({ w: 0, h: 0 });
  const pos = React.useRef({ x: 0, y: 0, k: 1 });
  const ini = React.useRef(null);
  const [tx] = React.useState(() => new Animated.Value(0));
  const [ty] = React.useState(() => new Animated.Value(0));
  const [ks] = React.useState(() => new Animated.Value(1));
  // 14/12: nomes das cidades onde a pessoa foi (rotulos.js). Somem enquanto o
  // dedo mexe e voltam no lugar certo quando ele solta.
  const [nomes, setNomes] = React.useState([]);
  const [opNomes] = React.useState(() => new Animated.Value(0));
  const pontos = React.useMemo(() => (Array.isArray(cidades) ? cidades : [])
    .filter((c) => c && isFinite(c.lat) && isFinite(c.lng) && c.n)
    .map((c) => { const [x, y] = projetar(Number(c.lng), Number(c.lat)); return { n: String(c.n), x, y, p: Number(c.p) || 0, casa: !!c.casa } }), [cidades]);
  const pontosRef = React.useRef(pontos);
  const recalcular = React.useCallback(() => {
    const c = tam.current, p = pos.current;
    const l = posicionarRotulos(pontosRef.current, (x, y) => mapaParaTela(x, y, c, QUADRO, p), c, p.k);
    setNomes(l);
    Animated.timing(opNomes, { toValue: l.length ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [opNomes]);
  React.useEffect(() => { pontosRef.current = pontos; recalcular() }, [pontos, recalcular]);
  const recalcRef = React.useRef(recalcular);
  React.useEffect(() => { recalcRef.current = recalcular });
  // Callbacks mais recentes, sem recriar o PanResponder nem redesenhar o mapa.
  const cb = React.useRef({ aoTocarPais, aoSegurar });
  React.useEffect(() => { cb.current = { aoTocarPais, aoSegurar } });
  // O toque: onde o dedo desceu e se virou arrasto. Quem acha o país é a
  // conta de acharPais.js, não o onPress de cada contorno (ver lá o porquê).
  const caixa = React.useRef(null);
  const toque = React.useRef(null);
  const inicioDoToque = (e) => {
    const ts = e.nativeEvent.touches || [];
    toque.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, varios: ts.length > 1, moveu: false, ox: null, oy: null };
    if (caixa.current) caixa.current.measureInWindow((ox, oy) => { if (toque.current) { toque.current.ox = ox; toque.current.oy = oy } });
    if (cb.current.aoSegurar) cb.current.aoSegurar(true);
  };
  const fimDoToque = (e) => {
    if (cb.current.aoSegurar) cb.current.aoSegurar(false);
    const t = toque.current; toque.current = null;
    if (!t || t.varios || t.moveu || t.ox == null) return;
    const ex = e.nativeEvent.pageX, ey = e.nativeEvent.pageY;
    if (Math.abs(ex - t.x) > 8 || Math.abs(ey - t.y) > 8) return;
    const m = telaParaMapa(ex - t.ox, ey - t.oy, tam.current, QUADRO, pos.current);
    const n = paisNoPonto(PAISES, m.x, m.y, FOLGA_TOQUE / m.escala);
    if (n && cb.current.aoTocarPais) cb.current.aoTocarPais(n);
  };

  const aplicar = (x, y, k) => {
    // O zoom é em volta do centro: com k, sobra (k-1)/2 da largura pra cada lado.
    const mx = ((k - 1) * tam.current.w) / 2, my = ((k - 1) * tam.current.h) / 2;
    const nx = limitar(x, -mx, mx), ny = limitar(y, -my, my);
    pos.current = { x: nx, y: ny, k };
    tx.setValue(nx); ty.setValue(ny); ks.setValue(k);
  };

  // Criado uma vez; as funções só leem as refs quando o dedo se mexe. A
  // checagem acha que é leitura durante o desenho (falso positivo, como no App.js).
  // eslint-disable-next-line react-hooks/refs
  const [pr] = React.useState(() => PanResponder.create({
    // O toque simples passa pro país; só o movimento (ou dois dedos) é do mapa.
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (e, g) => g.numberActiveTouches > 1 || Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    onPanResponderGrant: (e, g) => {
      if (toque.current) toque.current.moveu = true;
      opNomes.setValue(0);
      ini.current = { x: pos.current.x, y: pos.current.y, k: pos.current.k, d: distancia(e.nativeEvent.touches), ox: g.dx, oy: g.dy };
    },
    onPanResponderMove: (e, g) => {
      const i = ini.current; if (!i) return;
      const ts = e.nativeEvent.touches;
      let k = i.k;
      if (ts && ts.length >= 2) {
        const d = distancia(ts);
        // Segundo dedo chegou no meio do gesto: a medida começa agora.
        if (!i.d) { i.d = d; i.k = pos.current.k; i.x = pos.current.x; i.y = pos.current.y; i.ox = g.dx; i.oy = g.dy }
        k = limitar((i.k * d) / i.d, 1, ZOOM_MAX);
      } else if (i.d) {
        // Voltou a um dedo: continua arrastando de onde parou.
        i.d = 0; i.k = pos.current.k; i.x = pos.current.x; i.y = pos.current.y; i.ox = g.dx; i.oy = g.dy;
        k = i.k;
      }
      aplicar(i.x + (g.dx - i.ox), i.y + (g.dy - i.oy), k);
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => { ini.current = null; recalcRef.current() },
    onPanResponderTerminate: () => { ini.current = null; recalcRef.current() },
  }));

  return (
    <View
      ref={caixa}
      style={{ width: '100%', aspectRatio: PROPORCAO_VOCE, overflow: 'hidden' }}
      onLayout={(ev) => { tam.current = { w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height }; recalcular() }}
      onTouchStart={inicioDoToque}
      onTouchEnd={fimDoToque}
      onTouchCancel={() => { toque.current = null; if (cb.current.aoSegurar) cb.current.aoSegurar(false) }}
      {...pr.panHandlers}
    >
      <Animated.View style={{ width: '100%', height: '100%', transform: [{ translateX: tx }, { translateY: ty }, { scale: ks }] }}>
        <PaisesTocaveis visitados={visitados} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opNomes }]}>
        {nomes.map((r) => (
          <React.Fragment key={r.n}>
            <View style={[est.ponto, { left: r.px - 3, top: r.py - 3 }]} />
            <Text numberOfLines={1} allowFontScaling={false} style={[est.nome, { left: r.lx, top: r.ly, width: r.w + 6 }]}>{r.n}</Text>
          </React.Fragment>
        ))}
      </Animated.View>
    </View>
  );
}

// O nome é escuro, com um halo do creme: lê em cima do país aceso, do
// apagado e do mar. Mesmo tamanho e largura que rotulos.js usa na conta.
const est = StyleSheet.create({
  ponto: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: ON_GREEN, borderWidth: 1, borderColor: GREEN },
  nome: { position: 'absolute', fontFamily: NEGRITO, fontSize: 11, lineHeight: 15, color: ON_GREEN, textShadowColor: GREEN, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
});
