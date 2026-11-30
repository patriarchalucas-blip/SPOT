// 30/11 (preparando a divulgação): conta com menos de 48 h tem teto menor só
// nas buscas caras, e foto nova do Google tem freio por conexão.
import { test } from 'node:test';
import assert from 'node:assert';
import { podeGastar } from '../functions/api/_auth.js';

function kvFalso(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v) }, delete: async (k) => { m.delete(k) }, m };
}

test('conta nova: teto dividido só onde a rota pede', async () => {
  const env = { SPOT_KV: kvFalso({ conta_nova_u1: '1', ['places_user_u1_' + new Date().toISOString().slice(0, 7)]: '200' }) };
  // 600 / 3 = 200: já usou 200, não pode mais
  assert.strictEqual(await podeGastar(env, 'places', 'u1', 1, 600, 3), false);
  // a mesma conta, numa rota sem fator, segue com o teto inteiro
  assert.strictEqual(await podeGastar(env, 'places', 'u1', 1, 600), true);
});

test('conta antiga não muda nada', async () => {
  const env = { SPOT_KV: kvFalso({ ['places_user_u2_' + new Date().toISOString().slice(0, 7)]: '200' }) };
  assert.strictEqual(await podeGastar(env, 'places', 'u2', 1, 600, 3), true);
});

test('place-photo: passou do freio por conexão, não vai ao Google', async () => {
  const { onRequestGet } = await import('../functions/api/place-photo.js');
  const hoje = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('1.2.3.4'));
  const h = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const kv = kvFalso();
  kv.m.set('placephoto_ip_' + h.slice(0, 32) + '_' + hoje, '1000');
  let foiAoGoogle = false;
  const fetchAntes = globalThis.fetch;
  globalThis.fetch = async () => { foiAoGoogle = true; return new Response(null, { status: 500 }) };
  globalThis.caches = globalThis.caches || { default: { match: async () => null, put: async () => {} } };
  try {
    const ref = 'places/ChIJ' + 'a'.repeat(20) + '/photos/' + 'b'.repeat(60);
    const req = new Request('https://meuspot.app/api/place-photo?ref=' + encodeURIComponent(ref), { headers: { 'CF-Connecting-IP': '1.2.3.4' } });
    const r = await onRequestGet({ request: req, env: { SPOT_KV: kv, GOOGLE_PLACES_KEY: 'x' }, waitUntil: () => {} });
    assert.strictEqual(r.status, 429);
    assert.strictEqual(foiAoGoogle, false);
  } finally { globalThis.fetch = fetchAntes }
});
