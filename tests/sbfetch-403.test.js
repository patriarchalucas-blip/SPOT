const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar } = require('./_ajuda.js');

// 30/11: 403 do RLS ("isto não é seu") não renova o token nem repete o pedido;
// só 401, ou 403 que fala de token, renova.
test('sbFetch: 403 do RLS nao renova o token; 403 de jwt renova uma vez', async () => {
  const A = app();
  let renovou = 0, pedidos = 0, corpo = '';
  const desfaz = trocar(A, 'ensureToken', async (force) => { if (force) renovou++; return 'tk' });
  const fetchAntes = A.fetch;
  A.fetch = async (u) => { if (String(u).includes('/rest/v1/spots')) { pedidos++; return new Response(corpo, { status: 403 }) } return new Response('[]', { status: 200 }) };
  try {
    corpo = '{"code":"42501","message":"new row violates row-level security policy"}';
    await A.sbFetch('/rest/v1/spots', { method: 'POST' });
    assert.strictEqual(renovou, 0); assert.strictEqual(pedidos, 1);
    corpo = '{"code":"PGRST301","message":"JWT expired"}'; renovou = 0; pedidos = 0;
    await A.sbFetch('/rest/v1/spots', { method: 'GET' });
    assert.strictEqual(renovou, 1); assert.strictEqual(pedidos, 2);
  } finally { desfaz(); A.fetch = fetchAntes }
});
