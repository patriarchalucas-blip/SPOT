const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar } = require('./_ajuda.js');

const A = app();

// 20/12, o Lucas: "ainda não to conseguindo buscar um lugar novo". O campo
// "Pôr um lugar" lia `sugestoes` (ruas e bairros) em vez de `spots` (os
// estabelecimentos) da resposta do /api/lugar: restaurante nenhum aparecia.
test('Pôr um lugar: mostra os estabelecimentos, não as ruas', async () => {
  const box = { innerHTML: '' };
  const getAntes = A.document.getElementById;
  A.document.getElementById = (id) => (id === 'hsLugarSug' ? box : getAntes.call(A.document, id));
  A.avaliar("HS.cidade='São Paulo'");
  let pedido = null;
  const volta = trocar(A, 'pedirLugar', async (c) => {
    pedido = c;
    return { sugestoes: [{ id: 'ChIJruaruarua1', titulo: 'Rua Augusta', sub: 'São Paulo' }],
      spots: [{ id: 'ChIJrestaurante1', titulo: 'Bar Paulista', sub: 'Consolação, São Paulo' }] };
  });
  try {
    A.hsSugerirLugar('bar paul');
    await new Promise((r) => setTimeout(r, 400));
    assert.match(pedido.texto, /bar paul, São Paulo/);
    assert.match(box.innerHTML, /Bar Paulista/);
    assert.match(box.innerHTML, /data-id="ChIJrestaurante1"/);
    assert.doesNotMatch(box.innerHTML, /Rua Augusta/);
  } finally { volta(); A.document.getElementById = getAntes }
});
