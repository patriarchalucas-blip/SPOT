// Toque no mapa nativo da Você (14/12): o dedo vira país pela conta de
// mobile/acharPais.js, não pelo onPress do react-native-svg (que errava o alvo
// com o mapa enquadrado: só os EUA abriam o resumo).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mapa-'));
for (const f of ['acharPais', 'mundo']) fs.copyFileSync(`mobile/${f}.js`, path.join(dir, f + '.mjs'));
const { paisNoPonto, telaParaMapa } = await import(pathToFileURL(path.join(dir, 'acharPais.mjs')));
const { PAISES } = await import(pathToFileURL(path.join(dir, 'mundo.mjs')));

const caixa = (n) => { const p = PAISES.find((x) => x.n === n); const v = [...p.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  return [Math.min(...v.map((q) => q[0])), Math.min(...v.map((q) => q[1])), Math.max(...v.map((q) => q[0])), Math.max(...v.map((q) => q[1]))] };
// Centro do MAIOR pedaço do país (a França tem a Guiana; o meio da caixa cai no mar).
const meio = (n) => {
  const p = PAISES.find((x) => x.n === n);
  let melhor = null, area = 0;
  for (const parte of p.d.split('M').filter(Boolean)) {
    const v = parte.replace(/Z/g, '').split('L').map((q) => q.split(',').map(Number));
    let A = 0, cx = 0, cy = 0;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const f = v[j][0] * v[i][1] - v[i][0] * v[j][1]; A += f; cx += (v[j][0] + v[i][0]) * f; cy += (v[j][1] + v[i][1]) * f }
    if (Math.abs(A) > area) { area = Math.abs(A); melhor = [cx / (3 * A), cy / (3 * A)] }
  }
  return melhor;
};

test('acha o país pelo ponto, não só os EUA', () => {
  assert.equal(paisNoPonto(PAISES, 280, 243), 'Brazil');
  assert.equal(paisNoPonto(PAISES, 684, 276), 'Australia');
  assert.equal(paisNoPonto(PAISES, 200, 120), 'United States of America');
  for (const n of ['France', 'Italy', 'Spain', 'Portugal', 'Japan', 'Argentina', 'Germany', 'Austria', 'Greece', 'Turkey']) {
    assert.equal(paisNoPonto(PAISES, ...meio(n), 0.5), n, n);
  }
});

test('país dentro de país (Lesoto) e mar', () => {
  assert.equal(paisNoPonto(PAISES, ...meio('Lesotho')), 'Lesotho');
  assert.equal(paisNoPonto(PAISES, 330, 330), null); // Atlântico Sul
});

test('ilha pequena pega com folga', () => {
  const [a, b] = meio('Jamaica');
  assert.equal(paisNoPonto(PAISES, a, b - 2.5, 4), 'Jamaica');
});

test('todo país do mapa tem par no app (senão o toque não abre nada)', () => {
  const h = fs.readFileSync('index.html', 'utf8');
  const geos = new Set([...h.matchAll(/geo:'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")));
  // Sem país no app: Antártida, territórios sem gente e regiões disputadas.
  const fora = ['Antarctica', 'Fr. S. Antarctic Lands', 'N. Cyprus', 'Somaliland', 'S. Geo. and the Is.', 'Br. Indian Ocean Ter.',
    'Indian Ocean Ter.', 'Heard I. and McDonald Is.', 'Ashmore and Cartier Is.', 'Siachen Glacier'];
  assert.deepEqual(PAISES.map((p) => p.n).filter((n) => !geos.has(n) && !fora.includes(n)), []);
});

test('tela → mapa desfaz enquadramento, arrasto e zoom', () => {
  const vista = { x: 40, y: 4, w: 736, h: 348 }, c = { w: 335, h: 335 * 348 / 736 };
  let m = telaParaMapa(0, 0, c, vista, { x: 0, y: 0, k: 1 });
  assert.ok(Math.abs(m.x - 40) < 1e-6 && Math.abs(m.y - 4) < 1e-6);
  m = telaParaMapa(c.w, c.h, c, vista, { x: 0, y: 0, k: 1 });
  assert.ok(Math.abs(m.x - 776) < 1e-6 && Math.abs(m.y - 352) < 1e-6);
  // Zoom 2 em volta do centro: o centro continua o centro; a borda vira 1/4.
  m = telaParaMapa(c.w / 2, c.h / 2, c, vista, { x: 0, y: 0, k: 2 });
  assert.ok(Math.abs(m.x - 408) < 1e-6);
  m = telaParaMapa(0, c.h / 2, c, vista, { x: 0, y: 0, k: 2 });
  assert.ok(Math.abs(m.x - (40 + 736 / 4)) < 1e-6);
  // Arrastou 50 pra direita com zoom 2: o ponto embaixo do dedo andou 25 de tela-base.
  const a = telaParaMapa(100, 50, c, vista, { x: 0, y: 0, k: 2 }), b = telaParaMapa(150, 50, c, vista, { x: 50, y: 0, k: 2 });
  assert.ok(Math.abs(a.x - b.x) < 1e-6);
});
