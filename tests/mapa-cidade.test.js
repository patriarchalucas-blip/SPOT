const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar } = require('./_ajuda.js');

// 30/11: o Google cobra cada mapa interativo criado, e a tela de cidade
// criava um novo a cada visita. Agora é um só, que muda de lugar e de pinos.
test('mapa da cidade: um mapa só pra várias visitas, e os pinos da visita anterior saem', async () => {
  const A = app();
  let mapasCriados = 0; const pinos = [];
  A.google = { maps: {
    Map: function () { mapasCriados++; this.fitBounds = () => {}; this.setZoom = () => {}; this.addListener = () => {} },
    Marker: function (o) { this.mapa = o.map; this.setMap = (m) => { this.mapa = m }; this.setIcon = () => {}; this.addListener = () => {}; pinos.push(this) },
    LatLngBounds: function () { this.extend = () => {} },
    SymbolPath: { CIRCLE: 0 },
    event: { addListenerOnce: () => {} }
  } };
  const desfaz = [trocar(A, 'chaveDoMapa', async () => 'k'), trocar(A, 'carregarMapaJS', async () => true)];
  const caixa = () => {
    const filhos = [];
    const wrap = { firstChild: null, insertBefore: (el) => { filhos.unshift(el) } };
    return { innerHTML: '', querySelector: () => wrap, filhos };
  };
  try {
    const spot = (n) => ({ id: 's' + n, name: 'Spot ' + n, lat: -23.5, lng: -46.6, status: 'been' });
    const b1 = caixa(), b2 = caixa();
    assert.strictEqual(await A.mapaInterativoDaCidade(b1, [spot(1), spot(2)]), true);
    assert.strictEqual(await A.mapaInterativoDaCidade(b2, [spot(3)]), true);
    assert.strictEqual(mapasCriados, 1, 'criou um mapa novo na segunda visita');
    assert.strictEqual(b1.filhos[0], b2.filhos[0], 'o mesmo mapa vai pra tela nova');
    assert.strictEqual(pinos.filter((p) => p.mapa).length, 1, 'pinos da cidade anterior ficaram no mapa');
  } finally { desfaz.forEach((f) => f()); delete A.google }
});
