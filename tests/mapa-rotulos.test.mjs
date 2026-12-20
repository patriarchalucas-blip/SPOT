// Nomes das cidades no mapa da Você (14/12): mesma projeção dos contornos e
// nenhum nome em cima de outro (nem de um ponto), em qualquer zoom.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rot-'));
// rotulos.js lê a projeção de mundo.js ('./mundo', sem extensão, como o Metro quer).
for (const f of ['acharPais', 'rotulos', 'mundo']) fs.writeFileSync(path.join(dir, f + '.mjs'), fs.readFileSync(`mobile/${f}.js`, 'utf8').replace("from './mundo'", "from './mundo.mjs'"));
const { projetar, posicionarRotulos, ZOOM_DOS_NOMES, regiaoDaCidade, noQuadro, nomesDosSpots } = await import(pathToFileURL(path.join(dir, 'rotulos.mjs')));
const { mapaParaTela, telaParaMapa } = await import(pathToFileURL(path.join(dir, 'acharPais.mjs')));

test('projeção igual à do d3 que gerou o mapa', () => {
  // valores do d3 geoNaturalEarth1 ajustado em gerar-mundo.mjs (50m, 17/12)
  for (const [lng, lat, x, y] of [[-9.14, 38.72, 381.236, 107.252], [-46.63, -23.55, 299.464, 267.238], [139.7, 35.7, 690.35, 115.009]]) {
    const [a, b] = projetar(lng, lat);
    assert.ok(Math.abs(a - x) < 0.01 && Math.abs(b - y) < 0.01, `${lng},${lat} → ${a},${b}`);
  }
});

test('mapa → tela é o inverso de tela → mapa', () => {
  const c = { w: 335, h: 158.4 }, v = { x: 40, y: 4, w: 736, h: 348 }, p = { x: 37, y: -12, k: 3.2 };
  const [px, py] = mapaParaTela(381.2, 107.3, c, v, p);
  const m = telaParaMapa(px, py, c, v, p);
  assert.ok(Math.abs(m.x - 381.2) < 1e-9 && Math.abs(m.y - 107.3) < 1e-9);
});

const EUROPA = [['Lisboa', -9.14, 38.72, 8], ['Porto', -8.61, 41.15, 4], ['Sintra', -9.39, 38.8, 1], ['Lagos', -8.67, 37.1, 2], ['Madrid', -3.7, 40.42, 4],
  ['Barcelona', 2.17, 41.39, 5], ['Sevilha', -5.98, 37.39, 2], ['Paris', 2.35, 48.86, 6], ['Nice', 7.26, 43.7, 2], ['Roma', 12.5, 41.9, 5], ['Florença', 11.25, 43.77, 3],
  ['Veneza', 12.33, 45.44, 2], ['Milão', 9.19, 45.46, 2], ['Dubrovnik', 18.09, 42.65, 3], ['Split', 16.44, 43.51, 2], ['Kotor', 18.77, 42.42, 2], ['Sarajevo', 18.41, 43.86, 2],
  ['Mostar', 17.81, 43.34, 1], ['São Paulo', -46.63, -23.55, 9], ['Rio de Janeiro', -43.2, -22.9, 5], ['Paraty', -44.71, -23.22, 2], ['Nova York', -74, 40.71, 6]]
  .map(([n, lng, lat, p]) => { const [x, y] = projetar(lng, lat); return { n, x, y, p, casa: n === 'São Paulo' } });
const caixa = { w: 335, h: 335 * 348 / 736 }, vista = { x: 40, y: 4, w: 736, h: 348 };
const bate = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('de longe, nenhum nome', () => {
  assert.deepEqual(posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, { x: 0, y: 0, k: 1 }), caixa, 1), []);
  assert.ok(ZOOM_DOS_NOMES > 1);
});

test('em todo zoom e posição: nome não encosta em nome, cabe na caixa e fica em cima da cidade', () => {
  let algum = 0;
  for (const k of [1.8, 2.5, 3.5, 4.5, 6]) for (const alvo of [[381, 100], [410, 85], [300, 265], [200, 110]]) {
    // centraliza o alvo (como o arrasto faria) dentro do limite do arrasto
    const [px, py] = mapaParaTela(alvo[0], alvo[1], caixa, vista, { x: 0, y: 0, k });
    const mx = ((k - 1) * caixa.w) / 2, my = ((k - 1) * caixa.h) / 2;
    const pos = { x: Math.max(-mx, Math.min(mx, caixa.w / 2 - px)), y: Math.max(-my, Math.min(my, caixa.h / 2 - py)), k };
    const l = posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, pos), caixa, k);
    algum += l.length;
    const caixas = l.map((r) => ({ x: r.lx, y: r.ly, w: r.w, h: 15 }));
    caixas.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= caixa.w && a.y + a.h <= caixa.h, l[i].n + ' fora da caixa');
      caixas.forEach((b, j) => { if (i < j) assert.ok(!bate(a, b), `${l[i].n} × ${l[j].n} em k=${k}`) });
      assert.ok(l[i].px >= a.x && l[i].px <= a.x + a.w && l[i].py >= a.y && l[i].py <= a.y + a.h, l[i].n + ' longe da cidade');
    });
  }
  assert.ok(algum > 20, 'quase nenhum nome apareceu: ' + algum);
});

test('casa e cidade com mais spots escolhem primeiro', () => {
  const [px, py] = mapaParaTela(300, 265, caixa, vista, { x: 0, y: 0, k: 2 });
  const pos = { x: Math.max(-caixa.w / 2, caixa.w / 2 - px), y: Math.max(-caixa.h / 2, caixa.h / 2 - py), k: 2 };
  const l = posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, pos), caixa, 2);
  assert.equal(l[0].n, 'São Paulo');
});

test('o site manda as cidades pro mapa nativo', () => {
  const h = fs.readFileSync('index.html', 'utf8');
  assert.ok(h.includes('cidadesNoMapa:cidadesNoMapa()'));
  assert.ok(fs.readFileSync('mobile/TelaViagens.js', 'utf8').includes('cidades={d.cidadesNoMapa}'));
});

test('ruas da cidade: abre na caixa dos spots, nome no lugar certo e sem encostar', () => {
  const lis = { n: 'Lisboa', lat: 38.72, lng: -9.14 };
  const spots = [
    { id: 'a', n: 'Cervejaria Ramiro', c: 'Lisboa', lat: 38.7206, lng: -9.1356, nota: 5 },
    { id: 'b', n: 'Taberna da Rua das Flores', c: 'Lisboa', lat: 38.7105, lng: -9.1433, nota: 4.5 },
    { id: 'c', n: 'A Cevicheria', c: 'Lisboa', lat: 38.7153, lng: -9.1487, nota: 4 },
    { id: 'd', n: 'Colado no Ramiro', c: 'Lisboa', lat: 38.72061, lng: -9.13561, nota: 1 },
    { id: 'e', n: 'Porto não entra', c: 'Porto', lat: 41.15, lng: -8.61, nota: 5 },
  ];
  const r = regiaoDaCidade(lis, spots);
  assert.ok(Math.abs(r.latitude - 38.7155) < 0.001 && r.latitudeDelta >= 0.025 && r.latitudeDelta < 0.1);
  assert.deepEqual(regiaoDaCidade(lis, []), { latitude: 38.72, longitude: -9.14, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  const caixa = { w: 335, h: 158 };
  const [x, y] = noQuadro(r.latitude, r.longitude, r, caixa);
  assert.ok(Math.abs(x - caixa.w / 2) < 1e-6 && Math.abs(y - caixa.h / 2) < 1e-6);
  const [, yN] = noQuadro(r.latitude + r.latitudeDelta / 2, r.longitude, r, caixa);
  assert.ok(Math.abs(yN) < 0.5, 'topo da região é o topo da caixa');
  const nomes = nomesDosSpots(spots.filter((s) => s.c === 'Lisboa'), r, caixa);
  assert.equal(nomes[0].id, 'a', 'nota maior escolhe primeiro');
  assert.ok(!nomes.some((n) => n.id === 'd'), 'nome colado noutro espera o zoom');
  for (const a of nomes) for (const b of nomes) if (a !== b) {
    assert.ok(!(a.lx < b.lx + b.w && b.lx < a.lx + a.w && a.ly < b.ly + 15 && b.ly < a.ly + 15), a.n + ' × ' + b.n);
  }
});

test('o site manda os spots e abre a ficha pelo nome', () => {
  const h = fs.readFileSync('index.html', 'utf8');
  assert.ok(h.includes('spotsNoMapa:spotsNoMapa()'));
  assert.ok(h.includes("if(acao==='spot'){openPlace("));
  const tv = fs.readFileSync('mobile/TelaViagens.js', 'utf8');
  assert.ok(tv.includes('spots={d.spotsNoMapa}') && tv.includes("acao('spot', id)"));
});

test('a 1.0.4 (sem a biblioteca) nunca carrega o mapa de ruas', () => {
  const m = fs.readFileSync('mobile/MapaDeRuas.js', 'utf8');
  assert.ok(!/^import .*react-native-maps/m.test(m), 'import no topo quebraria a 1.0.4 pelo EAS Update');
  assert.ok(m.includes("if (!temMapaDeRuas) return null;") && m.includes('VERSAO_COM_RUAS = [1, 0, 5]'));
});
