// QUAL PAÍS ESTÁ DEBAIXO DO DEDO (14/12).
//
// Antes cada contorno tinha o próprio onPress do react-native-svg. Com o mapa
// enquadrado (viewBox deslocado + "slice") e o zoom por fora, o iPhone errava
// o alvo: o Jezler tocava nos países que visitou e só os EUA abriam o resumo.
// Agora o toque é medido na tela e a conta é nossa: tela → mapa (desfaz o
// arrasto, o zoom e o enquadramento) → ponto dentro do contorno.
//
// Os contornos de mundo.js são só "M x,y L x,y ... Z", já projetados.
// País minúsculo (ilha, Mônaco) quase não tem área: se o dedo não caiu dentro
// de nenhum, vale o mais perto dentro de uma folga (em pontos de tela).

let ANEIS = null;

function prepararAneis(paises) {
  return paises.map((p) => {
    const aneis = [];
    let cx = 1e9, cy = 1e9, CX = -1e9, CY = -1e9;
    p.d.split('M').forEach((parte) => {
      if (!parte) return;
      const pts = parte.replace(/Z/g, '').split('L').map((s) => s.split(',').map(Number))
        .filter((q) => q.length === 2 && isFinite(q[0]) && isFinite(q[1]));
      if (pts.length < 2) return;
      pts.forEach(([x, y]) => { if (x < cx) cx = x; if (x > CX) CX = x; if (y < cy) cy = y; if (y > CY) CY = y });
      aneis.push(pts);
    });
    return { n: p.n, aneis, caixa: [cx, cy, CX, CY] };
  });
}

// Par-ou-ímpar sobre todos os anéis: buraco (Lesoto dentro da África do Sul)
// fica fora do país de fora.
function dentro(x, y, aneis) {
  let d = false;
  for (const a of aneis) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i], [xj, yj] = a[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
    }
  }
  return d;
}

function distanciaAoContorno(x, y, aneis) {
  let m = Infinity;
  for (const a of aneis) {
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [x1, y1] = a[j], [x2, y2] = a[i];
      const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0;
      const ex = x1 + t * dx - x, ey = y1 + t * dy - y;
      const v = ex * ex + ey * ey;
      if (v < m) m = v;
    }
  }
  return Math.sqrt(m);
}

// x, y em unidades do mapa (0..LARGURA, 0..ALTURA); folga também.
export function paisNoPonto(paises, x, y, folga = 0) {
  if (!ANEIS || ANEIS.fonte !== paises) ANEIS = { fonte: paises, lista: prepararAneis(paises) };
  let perto = null, melhor = folga;
  for (const p of ANEIS.lista) {
    const [cx, cy, CX, CY] = p.caixa;
    if (x < cx - folga || x > CX + folga || y < cy - folga || y > CY + folga) continue;
    if (dentro(x, y, p.aneis)) return p.n;
    if (folga > 0) {
      const d = distanciaAoContorno(x, y, p.aneis);
      if (d <= melhor) { melhor = d; perto = p.n }
    }
  }
  return perto;
}

// Ponto na caixa do mapa (px, py, a partir do canto) → unidades do mapa.
// `vista`: o viewBox {x, y, w, h}; `caixa`: {w, h} em pontos; o desenho segue
// o "xMidYMid slice"; `pos`: arrasto e zoom {x, y, k} em volta do centro.
export function telaParaMapa(px, py, caixa, vista, pos) {
  const k = pos.k || 1;
  // Desfaz o translate + scale da camada de fora (o scale é em volta do centro).
  const ux = caixa.w / 2 + (px - caixa.w / 2 - pos.x) / k;
  const uy = caixa.h / 2 + (py - caixa.h / 2 - pos.y) / k;
  const s = Math.max(caixa.w / vista.w, caixa.h / vista.h);
  const ox = (caixa.w - vista.w * s) / 2, oy = (caixa.h - vista.h * s) / 2;
  return { x: vista.x + (ux - ox) / s, y: vista.y + (uy - oy) / s, escala: s * k };
}

// O caminho de volta: unidades do mapa → ponto na caixa (pros nomes).
export function mapaParaTela(x, y, caixa, vista, pos) {
  const k = pos.k || 1;
  const s = Math.max(caixa.w / vista.w, caixa.h / vista.h);
  const ox = (caixa.w - vista.w * s) / 2, oy = (caixa.h - vista.h * s) / 2;
  const ux = ox + (x - vista.x) * s, uy = oy + (y - vista.y) * s;
  return [caixa.w / 2 + k * (ux - caixa.w / 2) + pos.x, caixa.h / 2 + k * (uy - caixa.h / 2) + pos.y];
}

// O ZOOM É ONDE ESTÃO OS DEDOS (28/12; o Lucas: "quase não consigo dar zoom").
// Antes a pinça aproximava em volta do centro do MUNDO: com o mapa arrastado
// pro Brasil, pinçar no Brasil fazia ele fugir da tela. Agora o ponto do mapa
// que está embaixo do meio dos dedos fica embaixo deles.
// ini: {x, y, k} do começo da pinça. foco: o meio dos dedos no começo, em
// pontos a partir do CENTRO da caixa. k: o zoom de agora. dx, dy: quanto o
// meio dos dedos andou desde o começo. Devolve o deslocamento {x, y} de agora.
export function zoomNoFoco(ini, foco, k, dx, dy) {
  const r = k / (ini.k || 1), fx = foco ? foco.x : 0, fy = foco ? foco.y : 0;
  return { x: fx * (1 - r) + ini.x * r + dx, y: fy * (1 - r) + ini.y * r + dy };
}

// O MAPA NUMA CAIXA MAIS ALTA QUE ELE (28/12, a tela cheia). O mundo tem
// sempre a largura da caixa e a altura que a proporção dele dá; numa caixa
// mais alta ele fica no meio, com mar em cima e embaixo. miolo = o retângulo
// do mundo dentro da caixa: {w, h, topo}. Na caixa da Você (que já tem a
// proporção do mundo) o miolo é a própria caixa e topo é zero.
export function mioloDaCaixa(caixa, proporcao) {
  const h = caixa.w / proporcao;
  return { w: caixa.w, h, topo: (caixa.h - h) / 2 };
}
// Até onde o arrasto vai com zoom k: o mundo não descola da borda da caixa.
// Enquanto ele não enche a altura (tela cheia, zoom baixo), não sobe nem desce.
export function folgaDoArrasto(caixa, miolo, k) {
  return { x: Math.max(0, (k * miolo.w - caixa.w) / 2), y: Math.max(0, (k * miolo.h - caixa.h) / 2) };
}
