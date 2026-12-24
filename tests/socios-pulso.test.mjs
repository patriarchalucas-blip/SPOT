// O pulso da Central dos sócios (24/12/2026): a rota só devolve contagens, só
// pros sócios, e o mapa da página acompanha a tabela de países do app.
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { contar, pulso, onRequestGet } from '../functions/api/socios-pulso.js';
import { montar, tabelaDoApp } from '../ferramentas/socios-mundo.mjs';
import { lerIndex } from './_ajuda.js';

const raiz = new URL('../', import.meta.url);
const D = 24 * 3600 * 1000;
const AGORA = Date.UTC(2026, 11, 24, 15);
const ha = (dias) => new Date(AGORA - dias * D).toISOString();

// Seis pessoas de verdade, uma conta escondida e a conta dos Hotspots.
const BANCO = {
  profiles: [
    { id: 'a', created_at: ha(80), home_country: 'Brasil', oculta: false, username: 'usr_ana' },
    { id: 'b', created_at: ha(60), home_country: 'Brasil', oculta: null, username: 'usr_bia' },
    { id: 'c', created_at: ha(40), home_country: null, oculta: false, username: 'usr_caio' },
    { id: 'd', created_at: ha(20), home_country: 'Itália', oculta: false, username: 'usr_duda' },
    { id: 'e', created_at: ha(3), home_country: null, oculta: false, username: null },
    { id: 'f', created_at: ha(90), home_country: 'Brasil', oculta: false, username: 'usr_fe' },
    { id: 'x', created_at: ha(90), home_country: 'Brasil', oculta: true, username: 'usr_teste' },
    { id: 'h', created_at: ha(90), home_country: 'Brasil', oculta: false, username: 'oqms_previa' },
  ],
  spots: [
    // ana: 6 spots em duas semanas, o último há 2 dias
    ...[70, 70, 69, 69, 68, 2].map((d) => ({ user_id: 'a', created_at: ha(d), city: 'São Paulo' })),
    // bia: 2 spots na mesma semana, faz tempo
    { user_id: 'b', created_at: ha(50), city: 'Paris' }, { user_id: 'b', created_at: ha(50.2), city: ' paris ' },
    // caio (sem "onde mora"): 1 spot ontem, sem cidade
    { user_id: 'c', created_at: ha(1), city: '' },
    // a conta escondida e a dos Hotspots não contam
    { user_id: 'x', created_at: ha(1), city: 'Roma' }, { user_id: 'h', created_at: ha(1), city: 'Rio de Janeiro' },
  ],
  trips: [
    { user_id: 'a', destinations: ['Brasil', 'França'], proxima: false },
    { user_id: 'b', destinations: ['França'], proxima: null },
    { user_id: 'b', destinations: ['Japão'], proxima: true },      // planejada: ainda não foi
    { user_id: 'c', destinations: ['Dubrovnik'], proxima: false }, // cidade no lugar do país (a página ignora)
    { user_id: 'h', destinations: ['Chile'], proxima: false },
    { user_id: 'd', destinations: null, proxima: false },
  ],
};

test('pulso: cada número é o que o rótulo diz, sem a conta dos Hotspots nem a escondida', () => {
  const r = contar({ perfis: BANCO.profiles, spots: BANCO.spots, viagens: BANCO.trips }, AGORA);
  assert.strictEqual(r.contas, 6);
  assert.deepStrictEqual(r.trilha, [
    { id: 'conta', n: 6 }, { id: 'mora', n: 4 }, { id: 'spot', n: 3 },
    { id: 'cinco', n: 1 }, { id: 'voltou', n: 1 }, { id: 'mes', n: 2 },
  ]);
  assert.deepStrictEqual(r.semana, { spots: 2, pessoas: 2, contas_novas: 1 });
  assert.strictEqual(r.contas_novas_mes, 2);
  assert.deepStrictEqual(r.placar, { pessoas: 6, spots: 9, cidades: 2 });
  assert.deepStrictEqual(r.paises, [['França', 2], ['Brasil', 1], ['Dubrovnik', 1]]);
});

function ambiente(extra = {}) {
  const mem = new Map();
  return { mem, SUPABASE_SERVICE_KEY_SP: 'chave-de-teste', SPOT_KV: { get: async (k) => (mem.has(k) ? mem.get(k) : null), put: async (k, v) => { mem.set(k, String(v)) } }, ...extra };
}
// Troca o fetch pelo banco de mentira; devolve os pedidos feitos e como desfazer.
function bancoFalso({ falhar = false, loja = { results: [{ version: '1.0.5', currentVersionReleaseDate: '2026-12-22T16:09:04Z', userRatingCount: 2 }] } } = {}) {
  const pedidos = [], antes = globalThis.fetch;
  globalThis.fetch = async (alvo, init) => {
    const u = new URL(String(alvo));
    pedidos.push(u.hostname + u.pathname);
    if (u.hostname === 'itunes.apple.com') return loja ? new Response(JSON.stringify(loja)) : new Response('', { status: 503 });
    if (falhar) return new Response('{}', { status: 500 });
    assert.strictEqual(init.headers.apikey, 'chave-de-teste');
    const [de, ate] = init.headers.Range.split('-').map(Number);
    return new Response(JSON.stringify((BANCO[u.pathname.split('/').pop()] || []).slice(de, ate + 1)));
  };
  return { pedidos, desfazer: () => { globalThis.fetch = antes } };
}

test('pulso: guarda por 10 minutos e, com o banco fora, serve o último número', async () => {
  const env = ambiente();
  let b = bancoFalso();
  try {
    const p1 = await pulso(env, AGORA);
    assert.strictEqual(p1.contas, 6);
    assert.deepStrictEqual(p1.loja, { versao: '1.0.5', desde: '2026-12-22T16:09:04Z', avaliacoes: 2 });
    assert.strictEqual(b.pedidos.length, 4);
    await pulso(env, AGORA + 5 * 60 * 1000);
    assert.strictEqual(b.pedidos.length, 4, 'dentro de 10 min não pergunta de novo');
  } finally { b.desfazer() }
  b = bancoFalso({ falhar: true, loja: null });
  try {
    const p3 = await pulso(env, AGORA + 20 * 60 * 1000);
    assert.strictEqual(p3.contas, 6);
    await assert.rejects(pulso(ambiente(), AGORA), /banco 500/);
  } finally { b.desfazer() }
});

test('pulso: a loja fora do ar não derruba os números', async () => {
  const b = bancoFalso({ loja: null });
  try { assert.strictEqual((await pulso(ambiente(), AGORA)).loja, null) } finally { b.desfazer() }
});

test('pulso: só abre com o passe dos sócios, e não sai nome, e-mail nem id', async () => {
  const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const PASSE = 'c'.repeat(64);
  const passe = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(PASSE)));
  const env = ambiente({ ASSETS: { fetch: async () => new Response(JSON.stringify({ passe })) } });
  const pedir = (cab) => onRequestGet({ env, request: new Request('https://meuspot.app/api/socios-pulso', { headers: cab }) });
  const b = bancoFalso();
  try {
    assert.strictEqual((await pedir({})).status, 403);
    assert.strictEqual(b.pedidos.length, 0, 'sem passe, nem chega no banco');
    const r = await pedir({ 'x-passe': PASSE });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('cache-control'), 'no-store');
    const texto = await r.text(), j = JSON.parse(texto);
    assert.strictEqual(j.trilha.length, 6);
    assert.deepStrictEqual(j.robos.ruins, []);
    assert.ok(j.robos.total > 0);
    for (const proibido of ['usr_', 'oqms_previa', 'user_id', 'username', 'email', '@', 'chave-de-teste']) assert.ok(!texto.includes(proibido), 'não devia sair: ' + proibido);
  } finally { b.desfazer() }
  assert.strictEqual((await onRequestGet({ env: ambiente({ SUPABASE_SERVICE_KEY_SP: undefined, ASSETS: env.ASSETS }), request: new Request('https://meuspot.app/api/socios-pulso', { headers: { 'x-passe': PASSE } }) })).status, 503);
});

test('mapa da Central: o arquivo acompanha a tabela de países do app e os contornos do mapa nativo', () => {
  const html = lerIndex();
  const gerado = JSON.parse(readFileSync(new URL('socios-mundo.json', raiz), 'utf8'));
  const agora = montar(html, readFileSync(new URL('mobile/mundo.js', raiz), 'utf8'));
  assert.deepStrictEqual(gerado, agora, 'socios-mundo.json velho: rode  node ferramentas/socios-mundo.mjs');
  const nomes = tabelaDoApp(html);
  assert.ok(Object.keys(nomes).length > 200);
  assert.strictEqual(nomes['Brasil'], 'Brazil');
  assert.ok(gerado.contornos.Brazil.startsWith('M'));
  assert.ok(!gerado.contornos.Antarctica);
  // quase todo país do app tem contorno (os poucos sem, contam mas não acendem)
  assert.ok(Object.values(nomes).filter((geo) => !gerado.contornos[geo]).length < 10);
});

test('Central: não é indexada, segue a noite verde e abre os gastos com a mesma senha', () => {
  const html = readFileSync(new URL('socios.html', raiz), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.ok(!/text-transform\s*:\s*uppercase/i.test(html), 'sem caixa-alta');
  assert.ok(!/border(-\w+)?\s*:\s*1px/i.test(html), 'sem borda de 1px');
  assert.ok(!/innerHTML/.test(html), 'número e texto entram por textContent');
  assert.match(html, /fetch\('\/api\/socios-pulso', \{ cache: 'no-store', headers: \{ 'x-passe': PASSE \} \}\)/);
  assert.match(html, /fetch\('\/gastos-dados\.json'/);
  // os próximos passos continuam na página
  assert.match(html, /id="ps-lista"/);
  assert.match(html, /\/api\/socios-passos/);
});
