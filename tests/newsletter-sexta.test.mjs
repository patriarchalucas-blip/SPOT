import { test } from 'node:test';
import assert from 'node:assert';
import { onRequestPost, sextaDaJanela } from '../functions/api/hotspots.js';
import { dataDaEdicao } from '../functions/api/_newsletter.js';

// Auditoria de 30/12/2026: a sexta dos Hotspots com o agendador atrasado, a IA
// ou o e-mail fora. Relógio, KV e internet falsos.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
const lista = (criada, n) => ({ criada: Date.parse(criada), tirados: [], listas: [{ cidade: 'São Paulo', lugares: [1, 2, 3, 4, 5].map((i) => ({ chave: 'g:' + n + i, nome: n + i, n: 2,
  historia: { gancho: 'g', historia: 'h', peca: '' }, g: { id: n + i + 'xx', nome: n + i, categoria: 'food', endereco: 'Sao Paulo', maps: 'https://maps/' + n + i } })) }] });

async function mundo(corpo) {
  const m = new Map(), RD = Date, fetchDeAntes = globalThis.fetch;
  let t = 0;
  const w = { m, mails: [], resend: 200, ia: 0 };
  const env = { GOOGLE_PLACES_KEY: 'g', ANTHROPIC_API_KEY: 'a', SUPABASE_SERVICE_KEY_SP: 's', RESEND_API_KEY: 'r', NEWSLETTER_TESTE: 'a@x.com,b@x.com',
    SPOT_KV: { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v) }, delete: async (k) => { m.delete(k) } } };
  w.hora = (iso) => { t = RD.parse(iso) };
  w.op = async (op) => (await onRequestPost({ env, waitUntil() {}, request: new Request('https://x/api/hotspots', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op }) }) })).json();
  w.semana = (criada, n) => m.set('hs_semana', JSON.stringify(lista(criada, n)));
  w.noAr = () => JSON.parse(m.get('hs_vitrine')).listas[0].lugares[0].nome;
  globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(t) } static now() { return t } };
  globalThis.fetch = async (u, o = {}) => {
    u = String(u);
    if (u.includes('resend')) { if (w.resend === 200) w.mails.push(JSON.parse(o.body)); return J({}, w.resend) }
    if (u.includes('anthropic')) { w.ia++; return J({}, 529) }
    if (u.includes('videos.xml')) return new Response('<feed>' + [1, 2, 3, 4].map((i) => '<entry><yt:videoId>v' + i + 'aaaaaaaaa</yt:videoId><title>Favoritos ' + i + '</title><published>' + new RD(t - 86400000).toISOString() + '</published><media:description>bar e restaurante</media:description></entry>').join('') + '</feed>');
    if (u.includes('profiles')) return J([{ id: 'c' }]);
    if (u.includes('/trips')) return J([{ id: 't1' }]);
    return J([]);
  };
  try { await corpo(w) } finally { globalThis.Date = RD; globalThis.fetch = fetchDeAntes }
}

test('a edição é a da sexta, também na madrugada de sábado', () => {
  assert.strictEqual(dataDaEdicao(Date.parse('2027-01-01T11:05:00Z')), '2027-01-01');
  assert.strictEqual(dataDaEdicao(Date.parse('2027-01-02T04:06:00Z')), '2027-01-01');
  assert.strictEqual(sextaDaJanela(Date.parse('2027-01-02T01:00:00Z')), '2027-01-01');
});

test('chamada atrasada pra madrugada de sábado não manda de novo', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A');
  for (const h of ['2027-01-01T11:05:00Z', '2027-01-01T14:40:00Z', '2027-01-02T04:06:00Z']) { w.hora(h); assert.strictEqual((await w.op('publicar')).ok, true) }
  assert.strictEqual(w.mails.length, 2);
}));

test('só a chamada de sábado chegou: sai, e com o quiz da sexta', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A'); w.hora('2027-01-02T04:06:00Z');
  assert.strictEqual((await w.op('publicar')).newsletter.quiz, '2027-01-01');
  assert.strictEqual(w.mails.length, 2);
}));

test('sem lista nova, a da semana passada não vira e-mail e o painel diz que falhou', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A'); w.hora('2027-01-01T11:05:00Z'); await w.op('publicar');
  w.hora('2027-01-08T11:05:00Z');
  const r = await w.op('publicar');
  assert.deepStrictEqual([r.ok, r.error, w.mails.length], [false, 'sem_lista_nova', 2]);
  assert.strictEqual(JSON.parse(w.m.get('robo_hotspots-publicacao')).ult.ok, false);
}));

test('"Publicar agora" na quinta: a newsletter sai na sexta', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A'); w.hora('2027-01-01T11:05:00Z');
  w.m.set('hs_publicada', JSON.stringify({ semana: Date.parse('2026-12-31T02:10:00Z'), em: Date.parse('2026-12-31T20:00:00Z') }));
  w.m.set('hs_vitrine', JSON.stringify({ v: 2, listas: [{ cidade: 'São Paulo', lugares: [{ nome: 'A1', n: 2, historia: { gancho: 'g', historia: 'h' } }] }] }));
  assert.strictEqual((await w.op('publicar')).ok, true);
  assert.strictEqual(w.mails.length, 2);
}));

test('"Buscar novidades" depois de publicar não troca a lista sozinho', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A'); w.hora('2027-01-01T11:05:00Z'); await w.op('publicar');
  w.semana('2027-01-01T13:00:00Z', 'B'); w.hora('2027-01-01T14:35:00Z'); await w.op('publicar');
  assert.strictEqual(w.noAr(), 'A1');
}));

test('e-mail que falhou na sexta sai no dia seguinte', () => mundo(async (w) => {
  w.semana('2026-12-31T02:10:00Z', 'A'); w.resend = 429; w.hora('2027-01-01T11:05:00Z'); await w.op('publicar');
  w.resend = 200; w.hora('2027-01-02T12:10:00Z'); await w.op('newsletter_resto');
  assert.strictEqual(w.mails.length, 2);
}));

test('IA fora: a leitura diz que falhou, não trava a semana e não mostra a lista', () => mundo(async (w) => {
  w.m.set('hs_fontes', JSON.stringify([{ id: 'yt:C', tipo: 'youtube', canal: 'C', nome: 'Canal', cidades: ['São Paulo'], variasVozes: true }]));
  w.m.set('hs_fontes_oferecidas', JSON.stringify([]));
  w.hora('2026-12-31T02:10:00Z');
  const r = await w.op('rodar');
  assert.deepStrictEqual(r, { ok: false, error: 'ia_fora' });
  assert.ok(w.ia >= 3);
  assert.ok(!w.m.get('hs_rodada_auto'));
}));

test('duas leituras juntas não pagam duas', () => mundo(async (w) => {
  w.hora('2026-12-31T02:10:00Z'); w.m.set('hs_rodando', '1');
  assert.strictEqual((await w.op('rodar')).pulou, 'rodando');
  assert.strictEqual(w.ia, 0);
}));
