// NOMES DAS CIDADES NO MAPA DA VOCÊ (14/12).
//
// O Lucas: o nome das cidades onde a pessoa foi tem que aparecer ao
// aproximar, "bem bonitinho": nenhuma letra em cima da outra e sem poluir.
// A regra:
//  · só a partir de um zoom (de longe, o mundo inteiro, não cabe nome);
//  · a cidade com mais spots (e a de casa) escolhe lugar primeiro;
//  · sem ponto (o Lucas, 14/12: "tira os pontinhos"): o nome fica centrado
//    em cima da cidade; se o centro está ocupado, sobe, desce ou escorrega
//    pro lado, sempre ainda em cima dela; se nada cabe sem encostar em
//    outro nome ou na borda, a cidade espera a pessoa aproximar mais.
//
// Os contornos de mundo.js saíram da Natural Earth 1 ajustada a 800×420
// (gerar-mundo.mjs: fitExtent [[6,6],[794,414]] no world-atlas). Esta
// projeção é a mesma conta, com a escala e o centro que o d3 calculou lá e
// que o gerador grava junto dos contornos (PROJECAO): trocar a fonte do mapa
// não tira o nome da cidade do lugar.
import { PROJECAO } from './mundo';
const ESCALA = PROJECAO.escala, CX = PROJECAO.cx, CY = PROJECAO.cy;

export function projetar(lng, lat) {
  const l = (lng * Math.PI) / 180, f = (lat * Math.PI) / 180;
  const f2 = f * f, f4 = f2 * f2;
  const x = l * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4)));
  const y = f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)));
  return [CX + ESCALA * x, CY - ESCALA * y];
}

// Zoom a partir do qual os nomes aparecem (1 = o mundo inteiro na caixa).
export const ZOOM_DOS_NOMES = 1.8;
const LETRA = 11, ALTO = 15, RAIO = 3;
// Archivo em 11 pt: ~0,56 da altura por letra; a conta erra pra mais.
export const largura = (n) => Math.ceil(String(n).length * LETRA * 0.58) + 2;

const bate = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// cidades: [{n, x, y, p, casa}] em unidades do mapa (projetar).
// mapaParaTela: (x, y) → [px, py] na caixa. caixa: {w, h} em pontos.
// Devolve [{n, px, py, lx, ly, w}]: a cidade e o canto do nome, em pontos.
export function posicionarRotulos(cidades, mapaParaTela, caixa, k) {
  if (!(k >= ZOOM_DOS_NOMES) || !Array.isArray(cidades) || !caixa.w) return [];
  const vistas = [];
  for (const c of cidades) {
    const [px, py] = mapaParaTela(c.x, c.y);
    if (px < RAIO || py < RAIO || px > caixa.w - RAIO || py > caixa.h - RAIO) continue;
    vistas.push({ ...c, px, py });
  }
  vistas.sort((a, b) => (b.casa ? 1 : 0) - (a.casa ? 1 : 0) || (b.p || 0) - (a.p || 0) || String(a.n).localeCompare(String(b.n)));
  const ocupado = [];
  const saida = [];
  for (const c of vistas) {
    const w = largura(c.n), x0 = c.px - w / 2, y0 = c.py - ALTO / 2;
    const tentativas = [
      { x: x0, y: y0 },
      { x: x0, y: c.py - ALTO + 3 },
      { x: x0, y: c.py - 3 },
      { x: c.px - 6, y: y0 },
      { x: c.px - w + 6, y: y0 },
    ];
    const lugar = tentativas.find((t) => {
      const r = { x: t.x, y: t.y, w, h: ALTO };
      if (r.x < 2 || r.y < 2 || r.x + r.w > caixa.w - 2 || r.y + r.h > caixa.h - 2) return false;
      return !ocupado.some((o) => bate(r, o));
    });
    if (!lugar) continue;
    // respiro: 8 dos lados (nome colado em nome vira uma palavra só), 3 em cima e embaixo
    ocupado.push({ x: lugar.x - 8, y: lugar.y - 3, w: w + 16, h: ALTO + 6 });
    saida.push({ n: c.n, id: c.id, px: c.px, py: c.py, lx: lugar.x, ly: lugar.y, w });
  }
  return saida;
}

// ── AS RUAS DA CIDADE (20/12, MapaDeRuas.js): contas puras, testadas no Node ──
// Área de abertura: a caixa dos spots da cidade com folga; sem spot, um
// bairro em volta do centro. Delta em graus.
const DELTA_MIN = 0.025, DELTA_MAX = 0.6, DELTA_SEM_SPOT = 0.08;
export function regiaoDaCidade(cidade, spots) {
  const meus = (spots || []).filter((s) => s.c === cidade.n && isFinite(s.lat) && isFinite(s.lng));
  if (!meus.length) return { latitude: cidade.lat, longitude: cidade.lng, latitudeDelta: DELTA_SEM_SPOT, longitudeDelta: DELTA_SEM_SPOT };
  const la = meus.map((s) => s.lat), lo = meus.map((s) => s.lng);
  const [a, b, c, d] = [Math.min(...la), Math.max(...la), Math.min(...lo), Math.max(...lo)];
  const lim = (v) => Math.max(DELTA_MIN, Math.min(DELTA_MAX, v));
  return { latitude: (a + b) / 2, longitude: (c + d) / 2, latitudeDelta: lim((b - a) * 1.4), longitudeDelta: lim((d - c) * 1.4) };
}

// Ponto na tela pela região (Mercator; o mapa não gira nem inclina).
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360));
export function noQuadro(lat, lng, r, caixa) {
  const topo = merc(r.latitude + r.latitudeDelta / 2), base = merc(r.latitude - r.latitudeDelta / 2);
  const x = caixa.w / 2 + ((lng - r.longitude) / r.longitudeDelta) * caixa.w;
  const y = caixa.h / 2 - ((merc(lat) - merc(r.latitude)) / (topo - base || 1)) * caixa.h;
  return [x, y];
}

export function nomesDosSpots(spots, r, caixa) {
  if (!r || !caixa || !caixa.w) return [];
  const pts = (spots || []).filter((s) => isFinite(s.lat) && isFinite(s.lng) && s.n).map((s) => {
    const [x, y] = noQuadro(s.lat, s.lng, r, caixa);
    return { id: s.id, n: String(s.n), x, y, p: Number(s.nota) || 0 };
  });
  return posicionarRotulos(pts, (x, y) => [x, y], caixa, ZOOM_DOS_NOMES);
}
