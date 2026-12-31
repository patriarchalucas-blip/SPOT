import { test } from 'node:test';
import assert from 'node:assert';
import { onRequestPost, comoEntraAConta, TETO_POR_IP_HORA } from '../functions/api/como-entra.js';

// 30/12/2026: a tia do Lucas tocou em "Esqueci a senha" e o e-mail nunca
// chegou: a conta era do Google, sem senha, e o app dizia "Link enviado" pra
// qualquer e-mail. A rota diz por onde a conta entra; o app diz a verdade.

const CONTAS = [
  { email: 'tia@empresa.com', app_metadata: { provider: 'google', providers: ['google'] } },
  { email: 'maria@gmail.com', app_metadata: { provider: 'email', providers: ['email'] } },
  { email: 'duas@gmail.com', app_metadata: { provider: 'google', providers: ['google', 'email'] } },
  { email: 'maca@icloud.com', app_metadata: { provider: 'apple', providers: ['apple'] } },
  // O filtro do Supabase é "contém": este casa com a busca por maria@gmail.com.
  { email: 'anamaria@gmail.com', app_metadata: { provider: 'apple', providers: ['apple'] } }
];

function ambiente(opcoes = {}) {
  const kv = new Map();
  const pedidos = [];
  const env = {
    SUPABASE_SERVICE_KEY_SP: 'chave' in opcoes ? opcoes.chave : 'chave-de-teste',
    SPOT_KV: opcoes.semKV ? undefined : { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v) } }
  };
  const fetchDeAntes = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    pedidos.push({ url: String(url), o });
    if (opcoes.supabaseFora) return new Response('{}', { status: 500 });
    const filtro = decodeURIComponent((String(url).match(/filter=([^&]*)/) || [])[1] || '');
    const users = CONTAS.filter((c) => c.email.includes(filtro));
    return new Response(JSON.stringify({ users, aud: 'authenticated' }), { status: 200 });
  };
  const perguntar = async (email, ip) => {
    const r = await onRequestPost({ env, request: new Request('https://meuspot.app/api/como-entra', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip || '1.2.3.4' }, body: JSON.stringify({ email }) }) });
    return { status: r.status, cache: r.headers.get('Cache-Control'), corpo: await r.json() };
  };
  return { perguntar, pedidos, kv, fim: () => { globalThis.fetch = fetchDeAntes } };
}

test('como-entra: cada conta responde por onde entra, e só isso', async () => {
  const a = ambiente();
  try {
    assert.deepStrictEqual((await a.perguntar('tia@empresa.com', 'ip-a')).corpo, { como: 'google' });
    assert.deepStrictEqual((await a.perguntar('maca@icloud.com', 'ip-b')).corpo, { como: 'apple' });
    assert.deepStrictEqual((await a.perguntar('duas@gmail.com', 'ip-c')).corpo, { como: 'senha' }, 'Google + senha: o link resolve');
    assert.deepStrictEqual((await a.perguntar('ninguem@gmail.com', 'ip-d')).corpo, { como: 'sem_conta' });
    const r = await a.perguntar('  Maria@Gmail.com ', 'ip-e');
    assert.deepStrictEqual(r.corpo, { como: 'senha' }, 'maiúscula e espaço não mudam a conta; "contém" não confunde com anamaria@');
    assert.strictEqual(r.cache, 'no-store');
    assert.ok(a.pedidos.every((p) => p.o.headers.apikey === 'chave-de-teste' && /\/auth\/v1\/admin\/users\?/.test(p.url)));
  } finally { a.fim() }
});

test('como-entra: pedaço de e-mail não acha a conta de outra pessoa', async () => {
  const a = ambiente();
  try {
    assert.deepStrictEqual((await a.perguntar('ria@gmail.com')).corpo, { como: 'sem_conta' });
  } finally { a.fim() }
});

test('como-entra: sem saber, responde nao_sei e não afirma nada', async () => {
  let a = ambiente({ chave: '' });
  try { assert.deepStrictEqual((await a.perguntar('tia@empresa.com')).corpo, { como: 'nao_sei' }, 'sem chave') } finally { a.fim() }
  a = ambiente({ supabaseFora: true });
  try { assert.deepStrictEqual((await a.perguntar('tia@empresa.com')).corpo, { como: 'nao_sei' }, 'Supabase fora') } finally { a.fim() }
  a = ambiente({ semKV: true });
  try {
    assert.deepStrictEqual((await a.perguntar('tia@empresa.com')).corpo, { como: 'nao_sei' }, 'sem KV não há teto: não responde');
    assert.strictEqual(a.pedidos.length, 0);
  } finally { a.fim() }
  a = ambiente();
  try {
    for (const torto of ['', 'semarroba', 'a@b', 'a b@c.com', 'x'.repeat(260) + '@a.com']) {
      assert.deepStrictEqual((await a.perguntar(torto)).corpo, { como: 'nao_sei' }, 'e-mail torto: ' + torto.slice(0, 20));
    }
    assert.strictEqual(a.pedidos.length, 0, 'e-mail torto nem chega ao Supabase');
  } finally { a.fim() }
});

test('como-entra: teto por IP: depois dele, nao_sei (e outro IP segue)', async () => {
  const a = ambiente();
  try {
    for (let i = 0; i < TETO_POR_IP_HORA; i++) {
      assert.strictEqual((await a.perguntar('tia@empresa.com', '9.9.9.9')).corpo.como, 'google');
    }
    const antes = a.pedidos.length;
    assert.deepStrictEqual((await a.perguntar('tia@empresa.com', '9.9.9.9')).corpo, { como: 'nao_sei' });
    assert.strictEqual(a.pedidos.length, antes, 'passou do teto: não consulta mais');
    assert.strictEqual((await a.perguntar('tia@empresa.com', '8.8.8.8')).corpo.como, 'google');
    assert.ok(![...a.kv.keys()].some((k) => k.includes('9.9.9.9')), 'o IP não vai cru pro KV');
  } finally { a.fim() }
});

test('como-entra: lê o provedor de onde ele estiver', () => {
  assert.strictEqual(comoEntraAConta({ app_metadata: { provider: 'google' } }), 'google');
  assert.strictEqual(comoEntraAConta({ identities: [{ provider: 'apple' }] }), 'apple');
  assert.strictEqual(comoEntraAConta({ app_metadata: { providers: ['apple', 'google'] } }), 'google');
  assert.strictEqual(comoEntraAConta({ app_metadata: { providers: ['google'] }, identities: [{ provider: 'email' }] }), 'senha');
  assert.strictEqual(comoEntraAConta({}), 'senha', 'provedor desconhecido: o link ainda resolve');
});
