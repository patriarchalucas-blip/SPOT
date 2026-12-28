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
import { AccessibilityInfo, Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { LARGURA, ALTURA, PAISES } from './mundo';
import { MAP_LAND, GREEN, ON_GREEN, NEGRITO, BASE, PHOTO_EMPTY } from './cores';
import { paisNoPonto, telaParaMapa, mapaParaTela, zoomNoFoco, mioloDaCaixa, folgaDoArrasto } from './acharPais';
import { t } from './idioma';
import { projetar, posicionarRotulos, spotsDaCidade, PILULA } from './rotulos';
import MapaDeRuas, { temMapaDeRuas } from './MapaDeRuas';

// .wm-country e .wm-country.visited do site. As três cores estavam ESCRITAS
// aqui (terra azul-escura, visitado verde-água, contorno mais escuro ainda) e
// por isso escaparam da unificação: o mapa continuou no visual antigo dentro
// de um app claro. O site também não desenha contorno nenhum — o que separa
// país de país é a diferença de preenchimento.
const TERRA = MAP_LAND;
const VISITADO = GREEN;
// 17/12 (o "contorno 50m" da prancha, aprovado): a fronteira é um FIO da cor
// do fundo, em unidades do mapa (~0,2 ponto de tela de longe). Separa país de
// país sem desenhar borda — a regra "sem borda de 1px" segue de pé.
const FIO = 0.45;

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
            stroke={BASE}
            strokeWidth={FIO}
            strokeLinejoin="round"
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
// Folga em volta do nome da cidade, que é a porta das ruas (MapaDeRuas.js).
const FOLGA_DO_NOME = 10;
// 28/12 (o Lucas: "falta um botão pra dar um zoom out no mapa geral"): com o
// mapa aproximado, um botão no canto de baixo devolve o mundo inteiro. Some
// quando o mundo já está inteiro. VOLTA: o círculo e a folga até a borda;
// AREA_DA_VOLTA: o canto que vale como toque nele e onde nome nenhum entra.
const PERTO = 1.05, VOLTA = 34, BORDA_DA_VOLTA = 8, AREA_DA_VOLTA = 50;
// 28/12 (o Lucas: "o mapa está pequeno, eu quase não consigo dar zoom"; das
// saídas, escolheu "Tela cheia"): parada, a Você fica como é; um botão no
// canto de baixo, à ESQUERDA (o único canto que é só mar com o mundo inteiro:
// à direita está a Nova Zelândia), abre o mesmo mapa na tela inteira, com x
// pra fechar. Lá o mundo fica no meio, com mar em cima e embaixo, e o zoom
// tem a tela toda. Os cantos dos botões, em pontos da caixa: é onde o toque
// vale pra eles e onde nome de cidade não entra.
function cantosDosBotoes(c, o) {
  const volta = { x: c.w - AREA_DA_VOLTA, y: c.h - AREA_DA_VOLTA - o.folgaBaixo, w: AREA_DA_VOLTA, h: AREA_DA_VOLTA + o.folgaBaixo };
  if (!o.cheio) return { volta, abrir: o.podeAbrir ? { x: 0, y: c.h - AREA_DA_VOLTA, w: AREA_DA_VOLTA, h: AREA_DA_VOLTA } : null, topo: null };
  // Na tela cheia: a faixa do relógio e o x do canto de cima.
  return { volta, abrir: null, topo: [{ x: 0, y: 0, w: c.w, h: o.folgaCima }, { x: c.w - 76, y: 0, w: 76, h: o.folgaCima + 58 }] };
}
const dentro = (r, x, y) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const VISTA = `${QUADRO.x} ${QUADRO.y} ${QUADRO.w} ${QUADRO.h}`;
const mesmosVisitados = (a, b) => (a.visitados || []).join('|') === (b.visitados || []).join('|');
const PaisesTocaveis = React.memo(function PaisesTocaveis({ visitados }) {
  const marcados = React.useMemo(() => new Set(Array.isArray(visitados) ? visitados : []), [visitados]);
  return (
    <Svg width="100%" height="100%" viewBox={VISTA} preserveAspectRatio="xMidYMid slice">
      {PAISES.map((p) => (
        <Path key={p.n} d={p.d} fill={marcados.has(p.n) ? VISITADO : TERRA} stroke={BASE} strokeWidth={FIO} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}, mesmosVisitados);

// ── O MAPA "VIVO" (17/12, aprovado na prancha de 14/12) ──
// O Lucas achou a prancha "ainda pouco viva". Sem tocar em nada:
// os países onde a pessoa foi RESPIRAM: um halo claro em volta deles acende
// e apaga devagar (SoVisitados com halo, por baixo de uma cópia nítida).
// Driver nativo: depois de começar, nenhum quadro passa pelo JS, e o desenho
// dos 240 países não redesenha. Com "Reduzir movimento" ligado, fica parado.
// 20/12: as cidades piscando com onda SAÍRAM (o Lucas: "não gostei dos
// pontinhos vivos"; já tinha pedido "tira os pontinhos" nos nomes). Ponto em
// cima do mapa não volta.
const SoVisitados = React.memo(function SoVisitados({ visitados, halo }) {
  const lista = React.useMemo(() => {
    const m = new Set(Array.isArray(visitados) ? visitados : []);
    return PAISES.filter((p) => m.has(p.n));
  }, [visitados]);
  return (
    <Svg width="100%" height="100%" viewBox={VISTA} preserveAspectRatio="xMidYMid slice">
      {halo
        ? lista.flatMap((p) => [
          <Path key={p.n + '·l'} d={p.d} fill="none" stroke={VISITADO} strokeOpacity={0.22} strokeWidth={5.5} strokeLinejoin="round" />,
          <Path key={p.n + '·p'} d={p.d} fill="none" stroke={VISITADO} strokeOpacity={0.45} strokeWidth={2.4} strokeLinejoin="round" />,
        ])
        : lista.map((p) => (
          <Path key={p.n} d={p.d} fill={VISITADO} stroke={BASE} strokeWidth={FIO} strokeLinejoin="round" />
        ))}
    </Svg>
  );
}, (a, b) => a.halo === b.halo && mesmosVisitados(a, b));

function useMovimentoReduzido() {
  const [r, setR] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (vivo) setR(!!v) }).catch(() => {});
    const s = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setR(!!v));
    return () => { vivo = false; if (s && s.remove) s.remove() };
  }, []);
  return r;
}

// 20/12 (o Lucas escolheu "Ruas, com build"): a cidade vira o Apple Maps com
// as ruas e os seus spots (MapaDeRuas.js). 28/12 ("dinâmica de zoom ficou
// horrível"): entra SÓ tocando no nome da cidade, e abre em tela cheia a
// partir do toque. A pinça além do máximo saiu: trocava de mapa embaixo dos
// dedos e o gesto morria. Na versão sem a biblioteca (1.0.4) nada disso aparece.
export function MapaNavegavel({ visitados, cidades, spots, aoTocarPais, aoTocarSpot, aoSegurar, ativo = true, cheio = false, inicio = null, folgaBaixo = 0, folgaCima = 0, aoAbrirCheio = null, cheiaAberta = false }) {
  const tam = React.useRef({ w: 0, h: 0 });
  // cheio: esta é a cópia em tela cheia (MapaCheio). A da Você recebe
  // aoAbrirCheio (o botão do canto) e cheiaAberta; quem desenha a tela cheia é
  // a TelaViagens, FORA da rolagem dela (ver MapaCheio).
  const opc = React.useRef({ cheio, folgaBaixo, folgaCima, podeAbrir: !!aoAbrirCheio });
  React.useEffect(() => { opc.current = { cheio, folgaBaixo, folgaCima, podeAbrir: !!aoAbrirCheio } });
  const cheiaRef = React.useRef(false);
  React.useEffect(() => { cheiaRef.current = !!cheiaAberta });
  const comecou = React.useRef(false);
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
    .map((c) => { const [x, y] = projetar(Number(c.lng), Number(c.lat)); return { n: String(c.n), x, y, lat: Number(c.lat), lng: Number(c.lng), p: Number(c.p) || 0, casa: !!c.casa } }), [cidades]);
  const pontosRef = React.useRef(pontos);
  // O vivo: o halo dos países visitados respira.
  const quieto = useMovimentoReduzido();
  const [halo] = React.useState(() => new Animated.Value(0.6));
  const temVisitado = Array.isArray(visitados) && visitados.length > 0;
  React.useEffect(() => {
    if (!ativo || cheiaAberta || quieto || !temVisitado) { halo.setValue(0.6); return undefined }
    const suave = Easing.inOut(Easing.sin);
    const respira = Animated.loop(Animated.sequence([
      Animated.timing(halo, { toValue: 1, duration: 2200, easing: suave, useNativeDriver: true }),
      Animated.timing(halo, { toValue: 0.12, duration: 2200, easing: suave, useNativeDriver: true }),
    ]));
    respira.start();
    return () => respira.stop();
  }, [ativo, cheiaAberta, quieto, temVisitado, halo]);
  const [aberta, setAberta] = React.useState(null);
  const abertaRef = React.useRef(null);
  const nomesRef = React.useRef([]);
  const abrirCidade = React.useCallback((n, origem) => {
    if (!temMapaDeRuas || abertaRef.current) return;
    const c = pontosRef.current.find((x) => x.n === n);
    if (!c) return;
    const a = { ...c, origem };
    abertaRef.current = a; setAberta(a);
  }, []);
  const abrirRef = React.useRef(abrirCidade);
  const spotsDaAberta = React.useMemo(() => spotsDaCidade(spots, aberta), [aberta, spots]);
  React.useEffect(() => { abrirRef.current = abrirCidade });
  const recalcular = React.useCallback(() => {
    const c = tam.current, p = pos.current, m = mioloDaCaixa(c, PROPORCAO_VOCE), b = cantosDosBotoes(c, opc.current);
    const reservado = [b.volta, b.abrir, ...(b.topo || [])].filter(Boolean);
    const naCaixa = (x, y) => { const [px, py] = mapaParaTela(x, y, m, QUADRO, p); return [px, py + m.topo] };
    const l = posicionarRotulos(pontosRef.current, naCaixa, c, p.k, temMapaDeRuas ? PILULA : null, reservado);
    nomesRef.current = l;
    setNomes(l);
    Animated.timing(opNomes, { toValue: l.length ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [opNomes]);
  React.useEffect(() => { pontosRef.current = pontos; recalcular() }, [pontos, recalcular]);
  const recalcRef = React.useRef(recalcular);
  React.useEffect(() => { recalcRef.current = recalcular });
  // Callbacks mais recentes, sem recriar o PanResponder nem redesenhar o mapa.
  const cb = React.useRef({ aoTocarPais, aoSegurar, aoAbrirCheio });
  React.useEffect(() => { cb.current = { aoTocarPais, aoSegurar, aoAbrirCheio } });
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
    // Com a tela cheia aberta, o toque de lá sobe até aqui: não é desta caixa.
    if (!t || t.varios || t.moveu || t.ox == null || abertaRef.current || cheiaRef.current) return;
    const ex = e.nativeEvent.pageX, ey = e.nativeEvent.pageY;
    if (Math.abs(ex - t.x) > 8 || Math.abs(ey - t.y) > 8) return;
    const cantos = cantosDosBotoes(tam.current, opc.current);
    // Tocou no canto do botão (só existe com o mapa aproximado): volta ao mundo.
    if (pertoRef.current && dentro(cantos.volta, ex - t.ox, ey - t.oy)) { voltarAoMundo(); return }
    // Tocou no botão de abrir: o mesmo mapa, na tela inteira, com a vista de agora.
    if (dentro(cantos.abrir, ex - t.ox, ey - t.oy)) { if (cb.current.aoAbrirCheio) cb.current.aoAbrirCheio({ ...pos.current }); return }
    // Tocou no nome de uma cidade: abre as ruas dela, crescendo do dedo. O
    // nome tem 15 pontos de altura: a folga de 10 em volta é o que dá pra
    // acertar com o dedo; se dois nomes disputam o toque, vale o mais perto.
    if (temMapaDeRuas) {
      const bx = ex - t.ox, by = ey - t.oy;
      let nome = null, melhor = Infinity;
      for (const r of nomesRef.current) {
        if (bx < r.lx - FOLGA_DO_NOME || bx > r.lx + r.w + FOLGA_DO_NOME || by < r.ly - FOLGA_DO_NOME || by > r.ly + r.h + FOLGA_DO_NOME) continue;
        const d = Math.hypot(bx - (r.lx + r.w / 2), by - (r.ly + r.h / 2));
        if (d < melhor) { melhor = d; nome = r }
      }
      if (nome) { abrirRef.current(nome.n, { x: ex, y: ey }); return }
    }
    const miolo = mioloDaCaixa(tam.current, PROPORCAO_VOCE);
    const m = telaParaMapa(ex - t.ox, ey - t.oy - miolo.topo, miolo, QUADRO, pos.current);
    const n = paisNoPonto(PAISES, m.x, m.y, FOLGA_TOQUE / m.escala);
    if (n && cb.current.aoTocarPais) cb.current.aoTocarPais(n);
  };

  // O botão de voltar aparece e some conforme o mapa está perto ou não.
  const [perto, setPerto] = React.useState(false);
  const pertoRef = React.useRef(false);
  const [opVolta] = React.useState(() => new Animated.Value(0));
  const marcarPerto = (k) => {
    const p = k > PERTO;
    if (p === pertoRef.current) return;
    pertoRef.current = p; setPerto(p);
    Animated.timing(opVolta, { toValue: p ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  };

  const aplicar = (x, y, k) => {
    // O mapa não descola da borda da caixa (folgaDoArrasto, em acharPais.js).
    const f = folgaDoArrasto(tam.current, mioloDaCaixa(tam.current, PROPORCAO_VOCE), k);
    const nx = limitar(x, -f.x, f.x), ny = limitar(y, -f.y, f.y);
    pos.current = { x: nx, y: ny, k };
    tx.setValue(nx); ty.setValue(ny); ks.setValue(k);
    marcarPerto(k);
  };

  // Volta ao mundo inteiro, afastando (ou de uma vez, com Reduzir movimento).
  // Se o dedo pegar o mapa no meio, o gesto para a volta e segue de onde ela está.
  const voltando = React.useRef(false);
  const voltarAoMundo = () => {
    if (voltando.current || !pertoRef.current) return;
    opNomes.setValue(0);
    if (quieto) { aplicar(0, 0, 1); recalcular(); return }
    voltando.current = true;
    marcarPerto(1);
    const cfg = { duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: false };
    Animated.parallel([
      Animated.timing(tx, { toValue: 0, ...cfg }),
      Animated.timing(ty, { toValue: 0, ...cfg }),
      Animated.timing(ks, { toValue: 1, ...cfg }),
    ]).start(({ finished }) => {
      if (!finished) return;
      voltando.current = false; aplicar(0, 0, 1); recalcRef.current();
    });
  };
  // O meio dos dedos, em pontos a partir do centro da caixa (zoomNoFoco).
  const focoDosDedos = (ts) => {
    const o = toque.current;
    if (!o || o.ox == null || !ts || ts.length < 2) return { x: 0, y: 0 };
    return { x: (ts[0].pageX + ts[1].pageX) / 2 - o.ox - tam.current.w / 2, y: (ts[0].pageY + ts[1].pageY) / 2 - o.oy - tam.current.h / 2 };
  };

  // Criado uma vez; as funções só leem as refs quando o dedo se mexe. A
  // checagem acha que é leitura durante o desenho (falso positivo, como no App.js).
  // eslint-disable-next-line react-hooks/refs
  const [pr] = React.useState(() => PanResponder.create({
    // Na Você, o toque simples passa pro país e só o movimento (ou dois dedos)
    // é do mapa. NA TELA CHEIA O MAPA PEDE O GESTO JÁ NO TOQUE: o Modal do
    // React Native toma o gesto no instante em que o dedo encosta
    // (Modal.js, _shouldSetResponder: "nenhum gesto sai do modal"), e depois
    // disso quem está dentro dele não é mais perguntado quando o dedo anda.
    // Pedindo só no movimento, a pinça nunca chegava (28/12, o Lucas: "não
    // consigo dar zoom na tela cheia").
    onStartShouldSetPanResponder: () => opc.current.cheio && !abertaRef.current,
    onMoveShouldSetPanResponder: (e, g) => !abertaRef.current && !cheiaRef.current && (g.numberActiveTouches > 1 || Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6),
    onPanResponderGrant: (e, g) => {
      // Na Você o gesto só chega aqui com o dedo já andando: já vale. Na tela
      // cheia chega no toque, e só vale quando o dedo andar (ver o Move).
      const valendo = !opc.current.cheio;
      if (valendo) { if (toque.current) toque.current.moveu = true; opNomes.setValue(0) }
      // Pegou o mapa no meio da volta ao mundo: para a volta onde ela está.
      if (voltando.current) {
        voltando.current = false;
        tx.stopAnimation((v) => { pos.current.x = v }); ty.stopAnimation((v) => { pos.current.y = v }); ks.stopAnimation((v) => { pos.current.k = v });
        marcarPerto(pos.current.k);
      }
      const ts = e.nativeEvent.touches;
      ini.current = { x: pos.current.x, y: pos.current.y, k: pos.current.k, d: distancia(ts), f: focoDosDedos(ts), ox: g.dx, oy: g.dy, valendo };
    },
    onPanResponderMove: (e, g) => {
      const i = ini.current; if (!i) return;
      const ts = e.nativeEvent.touches;
      // Tela cheia: enquanto é um dedo só e ele quase não andou, é um toque
      // (num país, numa cidade, num botão) e o mapa fica parado. Passou disso,
      // o gesto começa a contar DAQUI, pra o mapa não dar um pulo.
      if (!i.valendo) {
        if (!(ts && ts.length > 1) && Math.abs(g.dx) <= 6 && Math.abs(g.dy) <= 6) return;
        i.valendo = true;
        i.x = pos.current.x; i.y = pos.current.y; i.k = pos.current.k; i.d = distancia(ts); i.f = focoDosDedos(ts); i.ox = g.dx; i.oy = g.dy;
        if (toque.current) toque.current.moveu = true;
        opNomes.setValue(0);
      }
      let k = i.k;
      if (ts && ts.length >= 2) {
        const d = distancia(ts);
        // Segundo dedo chegou no meio do gesto: a medida começa agora.
        if (!i.d) { i.d = d; i.k = pos.current.k; i.x = pos.current.x; i.y = pos.current.y; i.ox = g.dx; i.oy = g.dy; i.f = focoDosDedos(ts) }
        k = limitar((i.k * d) / i.d, 1, ZOOM_MAX);
      } else if (i.d) {
        // Voltou a um dedo: continua arrastando de onde parou.
        i.d = 0; i.k = pos.current.k; i.x = pos.current.x; i.y = pos.current.y; i.ox = g.dx; i.oy = g.dy;
        k = i.k;
      }
      // O zoom é onde estão os dedos, não no centro do mundo (acharPais.js).
      const p = zoomNoFoco(i, i.f, k, g.dx - i.ox, g.dy - i.oy);
      aplicar(p.x, p.y, k);
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => { ini.current = null; recalcRef.current() },
    onPanResponderTerminate: () => { ini.current = null; recalcRef.current() },
  }));

  return (
    <View
      ref={caixa}
      style={cheio ? est.caixaCheia : est.caixa}
      onLayout={(ev) => {
        tam.current = { w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height };
        // A tela cheia abre com a vista que estava na Você.
        if (inicio && !comecou.current) { comecou.current = true; aplicar(inicio.x, inicio.y, inicio.k) }
        recalcular();
      }}
      onTouchStart={inicioDoToque}
      onTouchEnd={fimDoToque}
      onTouchCancel={() => { toque.current = null; if (cb.current.aoSegurar) cb.current.aoSegurar(false) }}
      {...pr.panHandlers}
    >
      <Animated.View style={{ width: '100%', aspectRatio: PROPORCAO_VOCE, transform: [{ translateX: tx }, { translateY: ty }, { scale: ks }] }}>
        <PaisesTocaveis visitados={visitados} />
        {temVisitado ? (
          <>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: halo }]}>
              <SoVisitados visitados={visitados} halo />
            </Animated.View>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <SoVisitados visitados={visitados} halo={false} />
            </View>
          </>
        ) : null}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: opNomes }]}>
        {nomes.map((r) => (
          temMapaDeRuas ? (
            <View key={r.n} style={[est.pilula, { left: r.lx, top: r.ly, width: r.w, height: r.h }]}>
              <Text numberOfLines={1} allowFontScaling={false} style={est.nomeNaPilula}>{r.n}</Text>
            </View>
          ) : (
            <Text key={r.n} numberOfLines={1} allowFontScaling={false} style={[est.nome, { left: r.lx, top: r.ly, width: r.w + 6 }]}>{r.n}</Text>
          )
        ))}
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessible={perto}
        accessibilityRole="button"
        accessibilityLabel={t("Ver o mundo inteiro")}
        onAccessibilityTap={voltarAoMundo}
        style={[est.volta, { bottom: BORDA_DA_VOLTA + folgaBaixo, opacity: opVolta, transform: [{ scale: opVolta.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}
      >
        {/* Quatro cantos apontando pra dentro: "cabe tudo na tela". */}
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke={GREEN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Animated.View>
      {cheio || !aoAbrirCheio ? null : (
        <View pointerEvents="none" accessible accessibilityRole="button" accessibilityLabel={t("Abrir o mapa em tela cheia")} onAccessibilityTap={() => aoAbrirCheio({ ...pos.current })} style={est.abrir}>
          {/* Quatro cantos apontando pra fora: "abre na tela inteira". */}
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" stroke={GREEN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </View>
      )}
      {aberta ? (
        <MapaDeRuas
          cidade={aberta}
          spots={spotsDaAberta}
          origem={aberta.origem}
          quieto={quieto}
          aoTocarSpot={aoTocarSpot}
          aoSair={() => { abertaRef.current = null; setAberta(null) }}
        />
      ) : null}
    </View>
  );
}

// O MAPA-MÚNDI NA TELA INTEIRA (28/12): a mesma peça, numa caixa do tamanho da
// tela. Tocar num país (ou num spot, pelas ruas) fecha a tela cheia antes de
// abrir o que é do site, que fica embaixo dela.
// QUEM DESENHA É A TelaViagens, AO LADO da rolagem dela, não dentro: o gesto
// sobe pela árvore do React, e a rolagem toma todo toque dos filhos enquanto
// acha que ainda está desacelerando (ScrollView.js, _isAnimating). Fora dela,
// isso não alcança a tela cheia.
export function MapaCheio({ visitados, cidades, spots, aoTocarPais, aoTocarSpot, inicio, aoFechar }) {
  const margem = useSafeAreaInsets();
  const quieto = useMovimentoReduzido();
  const [entrada] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: quieto ? 140 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [entrada, quieto]);
  const saiu = React.useRef(false);
  const sair = (depois) => {
    if (saiu.current) return; saiu.current = true;
    Animated.timing(entrada, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      aoFechar();
      if (typeof depois === 'function') depois();
    });
  };
  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={() => sair()}>
      <Animated.View style={[est.cheio, { opacity: entrada, transform: quieto ? [] : [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
        <MapaNavegavel
          cheio
          visitados={visitados}
          cidades={cidades}
          spots={spots}
          inicio={inicio}
          folgaBaixo={margem.bottom}
          folgaCima={margem.top}
          aoTocarPais={(n) => sair(() => aoTocarPais && aoTocarPais(n))}
          aoTocarSpot={(id) => sair(() => aoTocarSpot && aoTocarSpot(id))}
        />
        <Pressable
          onPress={() => sair()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("Fechar")}
          style={({ pressed }) => [est.xis, { top: margem.top + 10 }, pressed && { opacity: 0.6 }]}
        >
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path d="M6 6l12 12M18 6L6 18" stroke={GREEN} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          </Svg>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

// Sem ponto: o nome é o marcador. Escuro, com um halo do creme: lê em cima do país aceso, do
// apagado e do mar. Mesmo tamanho e largura que rotulos.js usa na conta.
// 28/12: onde o nome abre as ruas (temMapaDeRuas) ele é uma PÍLULA, pra ler
// como botão. Verde médio com a letra clara, não o creme da pílula dos spots
// nas ruas: aqui o chão é o país visitado, que já é creme (creme em cima de
// creme some), e ao lado dele vem o mar, que é o verde-noite (pílula da cor
// do fundo parecia uma mordida no país, visto na prévia). O verde médio
// aparece nos dois. Tamanho e almofada são os de rotulos.js (PILULA).
const est = StyleSheet.create({
  // A caixa da Você tem a proporção do mundo; a da tela cheia é a tela, com o
  // mundo no meio.
  caixa: { width: '100%', aspectRatio: PROPORCAO_VOCE, overflow: 'hidden', justifyContent: 'center' },
  caixaCheia: { flex: 1, overflow: 'hidden', justifyContent: 'center' },
  cheio: { flex: 1, backgroundColor: BASE },
  abrir: { position: 'absolute', left: BORDA_DA_VOLTA, bottom: BORDA_DA_VOLTA, width: VOLTA, height: VOLTA, borderRadius: VOLTA / 2, backgroundColor: PHOTO_EMPTY, alignItems: 'center', justifyContent: 'center' },
  xis: { position: 'absolute', right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: PHOTO_EMPTY, alignItems: 'center', justifyContent: 'center' },
  // O botão de voltar ao mundo: mesmo verde das pílulas (lê no país e no mar).
  volta: { position: 'absolute', right: BORDA_DA_VOLTA, bottom: BORDA_DA_VOLTA, width: VOLTA, height: VOLTA, borderRadius: VOLTA / 2, backgroundColor: PHOTO_EMPTY, alignItems: 'center', justifyContent: 'center' },
  pilula: { position: 'absolute', borderRadius: 10, backgroundColor: PHOTO_EMPTY, alignItems: 'center', justifyContent: 'center' },
  nomeNaPilula: { fontFamily: NEGRITO, fontSize: 11, lineHeight: 15, color: GREEN, textAlign: 'center' },
  nome: { position: 'absolute', fontFamily: NEGRITO, fontSize: 11, lineHeight: 15, color: ON_GREEN, textShadowColor: GREEN, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
});
