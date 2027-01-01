import { test } from 'node:test';
import assert from 'node:assert';
import { podeBuscar, buscasAcabaram, CAP_BUSCAS } from '../functions/api/_busca-google.js';
import { buscarNoGoogle } from '../functions/api/busca-ia.js';
import { responderPergunta } from '../functions/api/spotai.js';
import { onRequestPost as placesPost } from '../functions/api/places.js';

// 31/12: Explorar e SpotAI gastam do mesmo teto de buscas do Google.
const MES = 'places_count_' + new Date().toISOString().slice(0, 7);
function kvFalso(ini) {
  const m = new Map(Object.entries(ini || {}));
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)) } };
}
async function com(f, sorte, fn) {
  const o = globalThis.fetch, r = Math.random;
  globalThis.fetch = f; Math.random = () => sorte;
  try { await fn() } finally { globalThis.fetch = o; Math.random = r }
}
const PLANO = { acao: 'buscar', pergunta: '', opcoes: [], consulta: 'bar', lugar: 'Pinheiros', lugar_amplo: '', perto: false, categoria: 'food', preco_max: 0, etiquetas: [], lingua: 'pt' };

test('a busca do SpotAI conta no teto do Explorar, e no teto nem chega ao Google', async () => {
  let google = 0;
  await com(async () => { google++; return Response.json({ places: [] }) }, 0, async () => {
    const env = { SPOT_KV: kvFalso(), GOOGLE_PLACES_KEY: 'g' };
    await buscarNoGoogle(env, { consulta: 'bar', categoria: 'food' }, 'Pinheiros', null);
    assert.strictEqual(google, 1);
    assert.strictEqual(env.SPOT_KV.m.get(MES), '4', 'amostra: 1 em 4, somando 4');
    env.SPOT_KV.m.set(MES, String(CAP_BUSCAS));
    assert.strictEqual(await buscarNoGoogle(env, { consulta: 'bar', categoria: 'food' }, 'Pinheiros', null), null);
    assert.strictEqual(google, 1, 'no teto não gasta');
    assert.strictEqual(await buscasAcabaram(env), true);
  });
});

test('SpotAI no teto diz que é o limite do mês, e o Google fora segue sendo erro', async () => {
  const f = async (u) => String(u).includes('anthropic')
    ? Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(PLANO) }] })
    : new Response('x', { status: 500 });
  const pergunta = (env) => responderPergunta(env, { q: 'bar em Pinheiros', conversa: [], cidade: '', pos: null });
  await com(f, 0.9, async () => {
    const base = { GOOGLE_PLACES_KEY: 'g', ANTHROPIC_API_KEY: 'a', SUPABASE_SERVICE_KEY_SP: 's' };
    assert.deepStrictEqual((await pergunta({ ...base, SPOT_KV: kvFalso({ [MES]: CAP_BUSCAS }) })).r, { capped: 'mes' });
    assert.deepStrictEqual((await pergunta({ ...base, SPOT_KV: kvFalso() })).r, { error: 'google' });
  });
});

test('Explorar no mesmo teto responde capped global sem chamar o Google', async () => {
  let google = 0;
  await com(async (u) => {
    if (String(u).includes('/auth/v1/user')) return Response.json({ id: '11111111-1111-1111-1111-111111111111' });
    google++; return Response.json({ places: [] });
  }, 0.9, async () => {
    const r = await placesPost({ env: { SPOT_KV: kvFalso({ [MES]: CAP_BUSCAS }), GOOGLE_PLACES_KEY: 'g' },
      request: new Request('https://x/api/places', { method: 'POST', headers: { Authorization: 'Bearer aaa.bbb.ccc' }, body: JSON.stringify({ op: 'searchText', textQuery: 'bar', fields: 'places.id' }) }) });
    const d = await r.json();
    assert.strictEqual(d.capped, true); assert.strictEqual(d.scope, 'global'); assert.strictEqual(google, 0);
  });
});

test('aviso de 50% é marcado uma vez só', async () => {
  await com(async () => Response.json([]), 0.9, async () => {
    const kv = kvFalso({ [MES]: CAP_BUSCAS / 2 });
    const env = { SPOT_KV: kv };
    let avisos = 0;
    await podeBuscar(env, () => avisos++); await podeBuscar(env, () => avisos++);
    assert.strictEqual(avisos, 1);
  });
});
