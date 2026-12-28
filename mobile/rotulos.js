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

// 28/12 (o Lucas: "não está tão intuitivo que é pra clicar na cidade"; entre
// seta, dica e pílula, escolheu "Nome em pílula"): onde o nome abre as ruas
// (MapaDeRuas.js) ele é desenhado dentro de uma pílula, com esta almofada em
// volta da letra. A conta abaixo recebe a almofada e trata a pílula inteira
// como o nome: nenhuma encosta em outra, nenhuma sai da caixa.
export const PILULA = { x: 5, y: 2 };

// cidades: [{n, x, y, p, casa}] em unidades do mapa (projetar).
// mapaParaTela: (x, y) → [px, py] na caixa. caixa: {w, h} em pontos.
// almofada: {x, y} em volta da letra (a pílula); sem ela, só a letra.
// reservado: [{x, y, w, h}] já ocupados na caixa (o botão de voltar ao mundo).
// Devolve [{n, px, py, lx, ly, w, h}]: a cidade e a caixa do nome, em pontos.
export function posicionarRotulos(cidades, mapaParaTela, caixa, k, almofada, reservado) {
  if (!(k >= ZOOM_DOS_NOMES) || !Array.isArray(cidades) || !caixa.w) return [];
  const ax = (almofada && almofada.x) || 0, ay = (almofada && almofada.y) || 0;
  // Entre letras soltas, 8 de respiro (nome colado em nome vira uma palavra
  // só); entre pílulas a borda já separa, 4 bastam.
  const respiro = ax ? 4 : 8;
  const vistas = [];
  for (const c of cidades) {
    const [px, py] = mapaParaTela(c.x, c.y);
    if (px < RAIO || py < RAIO || px > caixa.w - RAIO || py > caixa.h - RAIO) continue;
    vistas.push({ ...c, px, py });
  }
  vistas.sort((a, b) => (b.casa ? 1 : 0) - (a.casa ? 1 : 0) || (b.p || 0) - (a.p || 0) || String(a.n).localeCompare(String(b.n)));
  const ocupado = Array.isArray(reservado) ? reservado.slice() : [];
  const saida = [];
  for (const c of vistas) {
    const w = largura(c.n) + 2 * ax, h = ALTO + 2 * ay, x0 = c.px - w / 2, y0 = c.py - h / 2;
    const tentativas = [
      { x: x0, y: y0 },
      { x: x0, y: c.py - h + 3 },
      { x: x0, y: c.py - 3 },
      { x: c.px - 6, y: y0 },
      { x: c.px - w + 6, y: y0 },
    ];
    const lugar = tentativas.find((t) => {
      const r = { x: t.x, y: t.y, w, h };
      if (r.x < 2 || r.y < 2 || r.x + r.w > caixa.w - 2 || r.y + r.h > caixa.h - 2) return false;
      return !ocupado.some((o) => bate(r, o));
    });
    if (!lugar) continue;
    // respiro dos lados (ver acima) e 3 em cima e embaixo
    ocupado.push({ x: lugar.x - respiro, y: lugar.y - 3, w: w + 2 * respiro, h: h + 6 });
    saida.push({ n: c.n, id: c.id, px: c.px, py: c.py, lx: lugar.x, ly: lugar.y, w, h });
  }
  return saida;
}

// ── AS RUAS DA CIDADE (MapaDeRuas.js; refeito em 28/12): contas puras, testadas no Node ──
// Área de abertura, em tela cheia: o miolo dos spots da cidade com folga. O
// miolo são os 80% do meio (do 10º ao 90º de cada eixo): um spot no aeroporto
// ou numa praia a 40 km não afasta o mapa até ninguém caber. Com menos de 5
// spots vale a caixa inteira; sem spot, um bairro em volta do centro. Delta em
// graus (o Apple Maps ainda ajusta à proporção da tela, sempre pra mais).
const DELTA_MIN = 0.02, DELTA_MAX = 0.35, DELTA_SEM_SPOT = 0.08, FOLGA = 1.5;
const noMeio = (v) => {
  const o = v.slice().sort((a, b) => a - b);
  if (o.length < 5) return [o[0], o[o.length - 1]];
  const q = (p) => { const i = (o.length - 1) * p, a = Math.floor(i), b = Math.ceil(i); return o[a] + (o[b] - o[a]) * (i - a) };
  return [q(0.1), q(0.9)];
};
export function regiaoDaCidade(cidade, spots) {
  const meus = (spots || []).filter((s) => s.c === cidade.n && isFinite(s.lat) && isFinite(s.lng));
  if (!meus.length) return { latitude: cidade.lat, longitude: cidade.lng, latitudeDelta: DELTA_SEM_SPOT, longitudeDelta: DELTA_SEM_SPOT };
  const [a, b] = noMeio(meus.map((s) => s.lat)), [c, d] = noMeio(meus.map((s) => s.lng));
  const lim = (v) => Math.max(DELTA_MIN, Math.min(DELTA_MAX, v));
  return { latitude: (a + b) / 2, longitude: (c + d) / 2, latitudeDelta: lim((b - a) * FOLGA), longitudeDelta: lim((d - c) * FOLGA) };
}

// Quem fica quando dois nomes encostam: o Apple Maps esconde o de prioridade
// menor (e mostra de novo ao aproximar). Nota 4,5 ou 5 fica; o resto cede.
// Nunca 'required': com todo mundo obrigatório, nada se esconde e os nomes
// empilham.
export const prioridadeDoSpot = (s) => ((Number(s && s.nota) || 0) >= 4.5 ? 'high' : 'low');

// Quantos marcadores a cidade leva: cada um é um desenho nosso dentro do
// mapa, e centenas pesam no dedo. A lista já vem da nota maior pra menor.
export const MAX_NO_MAPA = 200;
export const spotsDaCidade = (spots, cidade) => (Array.isArray(spots) && cidade
  ? spots.filter((s) => s && s.c === cidade.n && s.n && isFinite(s.lat) && isFinite(s.lng)).slice(0, MAX_NO_MAPA)
  : []);
