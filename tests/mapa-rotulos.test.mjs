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
const { projetar, posicionarRotulos, ZOOM_DOS_NOMES, regiaoDaCidade, prioridadeDoSpot, spotsDaCidade, MAX_NO_MAPA, PILULA } = await import(pathToFileURL(path.join(dir, 'rotulos.mjs')));
const { mapaParaTela, telaParaMapa, zoomNoFoco, mioloDaCaixa, folgaDoArrasto } = await import(pathToFileURL(path.join(dir, 'acharPais.mjs')));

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

test('nome em pílula (a porta das ruas): a pílula inteira não encosta em outra, cabe na caixa e cobre a cidade', () => {
  let algum = 0;
  for (const k of [1.8, 2.5, 3.5, 4.5, 6]) for (const alvo of [[381, 100], [410, 85], [300, 265], [200, 110]]) {
    const [px, py] = mapaParaTela(alvo[0], alvo[1], caixa, vista, { x: 0, y: 0, k });
    const mx = ((k - 1) * caixa.w) / 2, my = ((k - 1) * caixa.h) / 2;
    const pos = { x: Math.max(-mx, Math.min(mx, caixa.w / 2 - px)), y: Math.max(-my, Math.min(my, caixa.h / 2 - py)), k };
    const l = posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, pos), caixa, k, PILULA);
    algum += l.length;
    const caixas = l.map((r) => ({ x: r.lx, y: r.ly, w: r.w, h: r.h }));
    caixas.forEach((a, i) => {
      assert.equal(a.h, 15 + 2 * PILULA.y);
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= caixa.w && a.y + a.h <= caixa.h, l[i].n + ' fora da caixa');
      caixas.forEach((b, j) => { if (i < j) assert.ok(!bate(a, b), `${l[i].n} × ${l[j].n} em k=${k}`) });
      assert.ok(l[i].px >= a.x && l[i].px <= a.x + a.w && l[i].py >= a.y && l[i].py <= a.y + a.h, l[i].n + ' longe da cidade');
    });
  }
  assert.ok(algum > 20, 'quase nenhuma pílula apareceu: ' + algum);
  // Sem almofada a conta é a de antes: a 1.0.4 (sem ruas) segue com a letra solta.
  const solto = posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, { x: 0, y: 0, k: 2 }), caixa, 2);
  assert.ok(solto.length && solto.every((r) => r.h === 15));
  const mm = fs.readFileSync('mobile/MapaMundi.js', 'utf8');
  assert.ok(mm.includes('temMapaDeRuas ? PILULA : null') && mm.includes('est.pilula'));
});

test('a pinça aproxima onde estão os dedos: o ponto do mapa embaixo deles não sai do lugar', () => {
  const c = { w: 335, h: 158.4 }, v = { x: 40, y: 4, w: 736, h: 348 };
  for (const ini of [{ x: 0, y: 0, k: 1 }, { x: 120, y: -30, k: 2.4 }, { x: -260, y: 60, k: 4 }]) {
    for (const dedos of [[60, 40], [300, 120], [167.5, 79.2]]) {
      const foco = { x: dedos[0] - c.w / 2, y: dedos[1] - c.h / 2 };
      const antes = telaParaMapa(dedos[0], dedos[1], c, v, ini);
      for (const k of [1, 1.7, 3, 6]) {
        const p = zoomNoFoco(ini, foco, k, 0, 0);
        const depois = telaParaMapa(dedos[0], dedos[1], c, v, { ...p, k });
        assert.ok(Math.abs(antes.x - depois.x) < 1e-6 && Math.abs(antes.y - depois.y) < 1e-6, `fugiu em k=${k}`);
        // Os dedos andando levam o mapa junto.
        const q = zoomNoFoco(ini, foco, k, 15, -9);
        assert.ok(Math.abs(q.x - p.x - 15) < 1e-9 && Math.abs(q.y - p.y + 9) < 1e-9);
      }
    }
  }
  // Sem zoom (um dedo só) é o arrasto de sempre.
  assert.deepEqual(zoomNoFoco({ x: 10, y: 20, k: 3 }, { x: 50, y: 50 }, 3, 4, 5), { x: 14, y: 25 });
  const mm = fs.readFileSync('mobile/MapaMundi.js', 'utf8');
  assert.ok(mm.includes('zoomNoFoco(i, i.f, k, g.dx - i.ox, g.dy - i.oy)'));
});

test('botão de voltar ao mundo: nome nenhum entra no canto dele', () => {
  const canto = [{ x: caixa.w - 50, y: caixa.h - 50, w: 50, h: 50 }];
  let comparados = 0, semReserva = 0;
  for (const k of [1.8, 2.5, 3.5, 4.5, 6]) for (const alvo of [[381, 100], [410, 85], [300, 265], [200, 110]]) {
    const [px, py] = mapaParaTela(alvo[0], alvo[1], caixa, vista, { x: 0, y: 0, k });
    // põe o alvo perto do canto de baixo, à direita
    const mx = ((k - 1) * caixa.w) / 2, my = ((k - 1) * caixa.h) / 2;
    const pos = { x: Math.max(-mx, Math.min(mx, caixa.w - 30 - px)), y: Math.max(-my, Math.min(my, caixa.h - 25 - py)), k };
    const l = posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, pos), caixa, k, PILULA, canto);
    for (const r of l) { comparados++; assert.ok(!bate({ x: r.lx, y: r.ly, w: r.w, h: r.h }, canto[0]), r.n + ' em cima do botão, k=' + k) }
    // Sem a reserva, o mesmo quadro poria nome em cima do botão: o teste morde.
    semReserva += posicionarRotulos(EUROPA, (x, y) => mapaParaTela(x, y, caixa, vista, pos), caixa, k, PILULA)
      .filter((r) => bate({ x: r.lx, y: r.ly, w: r.w, h: r.h }, canto[0])).length;
  }
  assert.ok(comparados > 0 && semReserva > 0, `comparados ${comparados}, sem reserva ${semReserva}`);
  const mm = fs.readFileSync('mobile/MapaMundi.js', 'utf8');
  assert.ok(mm.includes('voltarAoMundo') && mm.includes('est.volta') && mm.includes('AREA_DA_VOLTA'));
  assert.ok(fs.readFileSync('mobile/idioma.js', 'utf8').includes("'Ver o mundo inteiro': 'See the whole world'"));
});

test('tela cheia: o mundo fica no meio da tela, do tamanho da largura, e só arrasta o que sobra', () => {
  const prop = 736 / 348;
  // Na Você a caixa já tem a proporção do mundo: o miolo é a caixa.
  const voce = { w: 375, h: 375 / prop }, mv = mioloDaCaixa(voce, prop);
  assert.ok(Math.abs(mv.h - voce.h) < 1e-9 && Math.abs(mv.topo) < 1e-9);
  assert.deepEqual(folgaDoArrasto(voce, mv, 1), { x: 0, y: 0 });
  const f3 = folgaDoArrasto(voce, mv, 3);
  assert.ok(Math.abs(f3.x - 375) < 1e-9 && Math.abs(f3.y - voce.h) < 1e-9, 'na Você a conta é a de sempre: (k-1)/2 de cada lado');
  // Na tela cheia o mundo tem a mesma altura e sobra mar em cima e embaixo.
  const tela = { w: 375, h: 812 }, mt = mioloDaCaixa(tela, prop);
  assert.ok(Math.abs(mt.h - voce.h) < 1e-9 && Math.abs(mt.topo - (812 - voce.h) / 2) < 1e-9);
  // Com pouco zoom não sobe nem desce (o mundo inteiro já cabe na altura); pros lados, sim.
  assert.equal(folgaDoArrasto(tela, mt, 3).y, 0);
  assert.ok(folgaDoArrasto(tela, mt, 3).x > 0 && folgaDoArrasto(tela, mt, 6).y > 0);
  // Um ponto do mapa cai no mesmo lugar do miolo nas duas caixas, só que mais embaixo na tela cheia.
  const p = { x: 40, y: -10, k: 2 };
  const [ax, ay] = mapaParaTela(300, 265, mv, vista, p), [bx, by] = mapaParaTela(300, 265, mt, vista, p);
  assert.ok(Math.abs(ax - bx) < 1e-9 && Math.abs(ay - by) < 1e-9);
  const mm = fs.readFileSync('mobile/MapaMundi.js', 'utf8');
  assert.ok(mm.includes('export function MapaCheio') && mm.includes('<Modal ') && mm.includes('est.abrir'));
  assert.ok(mm.includes('cheiaRef.current) return'), 'o toque da tela cheia não pode valer na caixa da Você');
  // O Modal do React Native toma o gesto no toque; quem está dentro só recebe se pedir no toque também.
  // (Só onde as bibliotecas da casca estão instaladas; no CI do site não estão.)
  const modalJs = 'mobile/node_modules/react-native/Libraries/Modal/Modal.js';
  if (fs.existsSync(modalJs)) assert.ok(/onStartShouldSetResponder=\{this\._shouldSetResponder\}/.test(fs.readFileSync(modalJs, 'utf8')), 'se o Modal mudar, rever o pedido do gesto na tela cheia');
  assert.ok(mm.includes('onStartShouldSetPanResponder: () => opc.current.cheio && !abertaRef.current'), 'na tela cheia o mapa pede o gesto já no toque');
  assert.ok(mm.includes('if (!i.valendo) {'), 'um toque parado na tela cheia não pode mexer o mapa');
  // A tela cheia é desenhada ao lado da rolagem da Você, não dentro.
  const tv = fs.readFileSync('mobile/TelaViagens.js', 'utf8').replace(/\r\n/g, '\n');
  assert.ok(tv.indexOf('<MapaCheio') > tv.lastIndexOf('</ScrollView>'), 'a tela cheia tem que ficar fora do ScrollView');
  assert.ok(tv.includes('aoAbrirCheio={setMapaCheio}') && !mm.includes('<MapaCheio'));
  assert.ok(mm.includes('aoTocarPais={(n) => sair(() => aoTocarPais && aoTocarPais(n))}'), 'tocar num país fecha a tela cheia antes de abrir o resumo');
  assert.ok(fs.readFileSync('mobile/idioma.js', 'utf8').includes("'Abrir o mapa em tela cheia': 'Open the map full screen'"));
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

test('ruas da cidade: abre no miolo dos spots, e um spot longe não afasta o mapa', () => {
  const lis = { n: 'Lisboa', lat: 38.72, lng: -9.14 };
  const spots = [
    { id: 'a', n: 'Cervejaria Ramiro', c: 'Lisboa', lat: 38.7206, lng: -9.1356, nota: 5 },
    { id: 'b', n: 'Taberna da Rua das Flores', c: 'Lisboa', lat: 38.7105, lng: -9.1433, nota: 4.5 },
    { id: 'c', n: 'A Cevicheria', c: 'Lisboa', lat: 38.7153, lng: -9.1487, nota: 4 },
    { id: 'd', n: 'Colado no Ramiro', c: 'Lisboa', lat: 38.72061, lng: -9.13561, nota: 1 },
    { id: 'e', n: 'Porto não entra', c: 'Porto', lat: 41.15, lng: -8.61, nota: 5 },
  ];
  const r = regiaoDaCidade(lis, spots);
  assert.ok(Math.abs(r.latitude - 38.7155) < 0.001 && r.latitudeDelta >= 0.02 && r.latitudeDelta < 0.1);
  assert.deepEqual(regiaoDaCidade(lis, []), { latitude: 38.72, longitude: -9.14, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  // Dez spots no centro e um na praia a ~40 km: a abertura fica no centro.
  const centro = Array.from({ length: 10 }, (_, i) => ({ id: 'k' + i, n: 'Casa ' + i, c: 'Lisboa', lat: 38.71 + i * 0.001, lng: -9.14 + i * 0.001, nota: 3 }));
  const comPraia = regiaoDaCidade(lis, [...centro, { id: 'p', n: 'Praia longe', c: 'Lisboa', lat: 38.4, lng: -9.5, nota: 5 }]);
  assert.ok(comPraia.latitudeDelta < 0.05 && comPraia.longitudeDelta < 0.05, 'a praia afastou o mapa: ' + JSON.stringify(comPraia));
  assert.ok(Math.abs(comPraia.latitude - 38.714) < 0.01 && Math.abs(comPraia.longitude + 9.136) < 0.01);
  // Uma cidade espalhada não abre do tamanho de um estado.
  const espalhada = regiaoDaCidade(lis, Array.from({ length: 12 }, (_, i) => ({ id: 'z' + i, n: 'Z' + i, c: 'Lisboa', lat: 38 + i * 0.2, lng: -9 + i * 0.2 })));
  assert.ok(espalhada.latitudeDelta <= 0.35 && espalhada.longitudeDelta <= 0.35);
});

test('ruas da cidade: só os spots da cidade, com nome e coordenada, e a nota decide quem fica', () => {
  const spots = [
    { id: 'a', n: 'Ramiro', c: 'Lisboa', lat: 38.72, lng: -9.13, nota: 5 },
    { id: 'b', n: '', c: 'Lisboa', lat: 38.72, lng: -9.13, nota: 5 },
    { id: 'c', n: 'Sem lugar', c: 'Lisboa', lat: NaN, lng: -9.13, nota: 5 },
    { id: 'd', n: 'No Porto', c: 'Porto', lat: 41.15, lng: -8.61, nota: 5 },
    { id: 'e', n: 'Flores', c: 'Lisboa', lat: 38.71, lng: -9.14, nota: 4 },
  ];
  assert.deepEqual(spotsDaCidade(spots, { n: 'Lisboa' }).map((s) => s.id), ['a', 'e']);
  assert.deepEqual(spotsDaCidade(spots, null), []);
  assert.deepEqual(spotsDaCidade(null, { n: 'Lisboa' }), []);
  const muitos = Array.from({ length: MAX_NO_MAPA + 50 }, (_, i) => ({ id: i, n: 'S' + i, c: 'SP', lat: -23.5, lng: -46.6 }));
  assert.equal(spotsDaCidade(muitos, { n: 'SP' }).length, MAX_NO_MAPA);
  assert.equal(prioridadeDoSpot({ nota: 5 }), 'high');
  assert.equal(prioridadeDoSpot({ nota: 4.5 }), 'high');
  assert.equal(prioridadeDoSpot({ nota: 4 }), 'low');
  assert.equal(prioridadeDoSpot({}), 'low');
});

test('ruas da cidade: tela cheia, marcador do próprio mapa, e a pinça não troca de mapa', () => {
  const m = fs.readFileSync('mobile/MapaDeRuas.js', 'utf8'), mm = fs.readFileSync('mobile/MapaMundi.js', 'utf8');
  assert.ok(m.includes('<Modal ') && m.includes('<Marcador'), 'as ruas abrem em tela cheia com marcadores do mapa');
  // O nome não pode voltar a depender de conta nossa nem do aviso de "parou" do mapa.
  assert.ok(!/onRegionChange/.test(m), 'nada de esconder nome enquanto o mapa mexe');
  // Na 1.27.2 o balão padrão nunca mostra o título: o nome é desenho nosso dentro do marcador.
  assert.ok(!/titleVisibility|\btitle=/.test(m));
  assert.ok(!/'required'/.test(fs.readFileSync('mobile/rotulos.js', 'utf8').split('export const prioridadeDoSpot')[1].split('\n')[0]));
  assert.ok(!/PINCA_ALEM/.test(mm), 'a pinça além do máximo abria o outro mapa embaixo dos dedos');
  assert.ok(mm.includes('abrirRef.current(nome.n, { x: ex, y: ey })'), 'a tela cresce do toque');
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

test('no Android o mapa de ruas não abre (lá a biblioteca pede a chave do Google Maps e cai sem ela)', () => {
  const m = fs.readFileSync('mobile/MapaDeRuas.js', 'utf8');
  assert.ok(m.includes("export const temMapaDeRuas = Platform.OS === 'ios' && ("));
  const app = JSON.parse(fs.readFileSync('mobile/app.json', 'utf8')).expo;
  const chave = app.android && app.android.config && app.android.config.googleMaps;
  assert.ok(!chave, 'entrou chave do Google Maps: aí a trava do iPhone pode ser revista, com o mapa visto num Android');
});
