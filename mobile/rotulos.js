// NOMES DAS CIDADES NO MAPA DA VOCÊ (14/12).
//
// O Lucas: o nome das cidades onde a pessoa foi tem que aparecer ao
// aproximar, "bem bonitinho": nenhuma letra em cima da outra e sem poluir.
// A regra:
//  · só a partir de um zoom (de longe, o mundo inteiro, não cabe nome);
//  · a cidade com mais spots (e a de casa) escolhe lugar primeiro;
//  · cada nome tenta oito lugares em volta do ponto (direita, esquerda, em
//    cima, embaixo e as diagonais); se nenhum está livre (de outro nome, de
//    outro ponto, da borda), a cidade fica sem nome E sem ponto até a pessoa
//    aproximar mais. Ponto sem nome era poluição, e roubava o lugar da
//    cidade principal (São Paulo sumia entre Rio, BH e Florianópolis).
//
// Os contornos de mundo.js saíram da Natural Earth 1 ajustada a 800×420
// (gerar-mundo.mjs: fitExtent [[6,6],[794,414]] no world-atlas 110m). Esta
// projeção é a mesma conta, com a escala e o centro que o d3 calculou lá.
const ESCALA = 145.65556366666883, CX = 400, CY = 206.8209089880363;

export function projetar(lng, lat) {
  const l = (lng * Math.PI) / 180, f = (lat * Math.PI) / 180;
  const f2 = f * f, f4 = f2 * f2;
  const x = l * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4)));
  const y = f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)));
  return [CX + ESCALA * x, CY - ESCALA * y];
}

// Zoom a partir do qual os nomes aparecem (1 = o mundo inteiro na caixa).
export const ZOOM_DOS_NOMES = 1.8;
const LETRA = 11, ALTO = 15, RAIO = 3, FOLGA = 3;
// Archivo em 11 pt: ~0,56 da altura por letra; a conta erra pra mais.
export const largura = (n) => Math.ceil(String(n).length * LETRA * 0.58) + 2;

const bate = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// cidades: [{n, x, y, p, casa}] em unidades do mapa (projetar).
// mapaParaTela: (x, y) → [px, py] na caixa. caixa: {w, h} em pontos.
// Devolve [{n, px, py, lx, ly, w}]: o ponto e o canto do nome, em pontos.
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
    const ponto = { x: c.px - RAIO - 1, y: c.py - RAIO - 1, w: 2 * RAIO + 2, h: 2 * RAIO + 2 };
    if (ocupado.some((o) => bate(ponto, o))) continue;
    const w = largura(c.n), d = RAIO + FOLGA;
    const tentativas = [
      { x: c.px + d, y: c.py - ALTO / 2 },
      { x: c.px - d - w, y: c.py - ALTO / 2 },
      { x: c.px - w / 2, y: c.py - d - ALTO },
      { x: c.px - w / 2, y: c.py + d },
      { x: c.px + d - 2, y: c.py - d - ALTO + 2 },
      { x: c.px + d - 2, y: c.py + d - 2 },
      { x: c.px - d - w + 2, y: c.py - d - ALTO + 2 },
      { x: c.px - d - w + 2, y: c.py + d - 2 },
    ];
    const lugar = tentativas.find((t) => {
      const r = { x: t.x, y: t.y, w, h: ALTO };
      if (r.x < 2 || r.y < 2 || r.x + r.w > caixa.w - 2 || r.y + r.h > caixa.h - 2) return false;
      return !bate(r, ponto) && !ocupado.some((o) => bate(r, o));
    });
    if (!lugar) continue;
    ocupado.push(ponto, { x: lugar.x - 2, y: lugar.y, w: w + 4, h: ALTO });
    saida.push({ n: c.n, px: c.px, py: c.py, lx: lugar.x, ly: lugar.y, w });
  }
  return saida;
}
