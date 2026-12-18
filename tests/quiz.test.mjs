import { test } from 'node:test';
import assert from 'node:assert';
import { PERGUNTAS } from '../functions/api/_quiz-perguntas.js';
import { onRequestPost as votar, perguntaAberta, porcentagens } from '../functions/api/quiz.js';
import { onRequestGet as paginaQ } from '../functions/q/[id].js';
import { montarEdicao, nomeCurto, previaDaEdicao, enviarNewsletter, enviarRestoDaNewsletter, TETO_DIA, chaveDoContador, dataBR, destinatarios } from '../functions/api/_newsletter.js';
import { lerHistoria } from '../functions/api/_historia.js';
import { onRequestPost as anotarLink } from '../functions/api/convite-conexao.js';
import { chaveDaConexao, destinoDaNewsletter } from '../functions/api/_convite-conexao.js';

// O quiz e a newsletter dos Hotspots (08/12/2026). Nada sai pra rede.

function kvFalso() {
  const m = new Map();
  return {
    m,
    get: async (k) => (m.has(k) ? m.get(k).v : null),
    put: async (k, v, o) => { m.set(k, { v, meta: o && o.metadata }) },
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ name: k, metadata: m.get(k).meta })), list_complete: true })
  };
}
const post = (env, body) => votar({ env, request: new Request('https://x/api/quiz', { method: 'POST', body: JSON.stringify(body) }) });

test('quiz: as perguntas seguem as regras (sexta, uma certa, fonte https, sem lugar dos Hotspots)', () => {
  const ids = new Set();
  for (const p of PERGUNTAS) {
    assert.match(p.id, /^\d{4}-\d{2}-\d{2}$/);
    assert.strictEqual(new Date(p.id + 'T12:00:00Z').getUTCDay(), 5, p.id + ' cai numa sexta');
    assert.ok(!ids.has(p.id), 'data repetida ' + p.id); ids.add(p.id);
    assert.ok(Number.isInteger(p.certa) && p.certa >= 0 && p.certa < p.opcoes.length, p.id + ' tem uma certa');
    assert.ok(p.opcoes.length >= 2 && p.opcoes.length <= 4);
    assert.ok(p.titulo && p.texto && p.fontes.length);
    for (const [nome, url] of p.fontes) assert.ok(nome && /^https:\/\//.test(url), p.id + ' fonte ' + url);
    assert.ok(!/Clan BBQ|Lasai|Oro\b|Mocot/.test(p.pergunta + p.opcoes.join()), 'nada da lista dos Hotspots');
  }
  assert.strictEqual(PERGUNTAS.length, 12);
});

test('quiz: só abre sexta às 8h de Brasília', () => {
  const id = PERGUNTAS[0].id; // 2026-12-11
  assert.strictEqual(perguntaAberta(id, Date.parse('2026-12-11T10:59:00Z')), null, '7h59 em Brasília');
  assert.ok(perguntaAberta(id, Date.parse('2026-12-11T11:00:00Z')), '8h em Brasília');
  assert.ok(perguntaAberta(id, Date.parse('2027-03-01T12:00:00Z')), 'continua aberta depois');
  assert.strictEqual(perguntaAberta('2099-01-01', Date.now()), null);
});

test('quiz: voto conta, o 1º fica, porcentagem fecha e a resposta só vem depois do voto', async () => {
  const p = PERGUNTAS[0];
  const env = { SPOT_KV: kvFalso() };
  const realNow = Date.now;
  Date.now = () => Date.parse('2026-12-11T12:00:00Z');
  try {
    const a = await (await post(env, { id: p.id, opcao: p.certa, quem: 'aaaaaaaaaaaaaaaa1' })).json();
    assert.strictEqual(a.acertou, true);
    assert.strictEqual(a.total, 1);
    assert.strictEqual(a.por[p.certa], 100);
    const b = await (await post(env, { id: p.id, opcao: 0, quem: 'bbbbbbbbbbbbbbbb2' })).json();
    assert.strictEqual(b.acertou, p.certa === 0);
    assert.strictEqual(b.total, 2);
    // A mesma pessoa votando de novo: vale o 1º voto, o total não muda.
    const c = await (await post(env, { id: p.id, opcao: 0, quem: 'aaaaaaaaaaaaaaaa1' })).json();
    assert.strictEqual(c.minha, p.certa);
    assert.strictEqual(c.total, 2);
    // Entrada torta.
    assert.strictEqual((await post(env, { id: p.id, opcao: 9, quem: 'aaaaaaaaaaaaaaaa1' })).status, 400);
    assert.strictEqual((await post(env, { id: p.id, opcao: 0, quem: 'x' })).status, 400);
    assert.strictEqual((await post(env, { id: PERGUNTAS[1].id, opcao: 0, quem: 'aaaaaaaaaaaaaaaa1' })).status, 404, 'a da semana que vem está fechada');
    // A página não entrega a resposta no HTML.
    const h = await (await paginaQ({ params: { id: p.id }, request: new Request('https://x/q/' + p.id) })).text();
    assert.ok(h.includes('dinossauros'), 'a pergunta está na página');
    assert.ok(!h.includes(p.titulo) && !h.includes('"certa"'), 'a resposta não');
    assert.strictEqual((await paginaQ({ params: { id: PERGUNTAS[1].id }, request: new Request('https://x/q/x') })).status, 404);
  } finally { Date.now = realNow }
  assert.deepStrictEqual(porcentagens({ a: 0, b: 0, c: 1 }, 3), { total: 3, por: [67, 33, 0] });
});

const VITRINE = { listas: [
  { cidade: 'São Paulo', lugares: [
    { id: 'g1', nome: 'Bar <script>', bairro: 'Pinheiros', preco: 2, n: 3, maps: 'https://maps.google.com/?cid=1', site: 'https://bar.com', foto: '/api/place-photo?ref=places%2Fx%2Fphotos%2Fy&w=800', endereco: 'Rua A, 1' },
    { id: 'g2', nome: 'Cantina', bairro: '', n: 1, maps: 'https://maps.google.com/?cid=2', foto: '' }] },
  { cidade: 'Rio de Janeiro', lugares: [] }
] };

test('newsletter: edição por cidade, com o quiz do dia, escapada e sem nome de quem indicou', () => {
  const q = PERGUNTAS[0];
  const e = montarEdicao(VITRINE.listas[0], q.id, q);
  assert.ok(e.assunto.includes('São Paulo') || e.assunto.includes('2'));
  assert.ok(e.html.includes('Hotspots') && e.html.includes('de São Paulo'));
  assert.ok(!e.html.includes('<script>'), 'nome de lugar escapado');
  assert.ok(!e.html.includes('Indicado por'), 'o e-mail não diz quantos perfis indicaram (o Lucas, 09/12)');
  assert.ok(!e.html.includes('grupo') || e.html.includes('o grupo já perguntou'), 'o fim não fala de grupo');
  assert.ok(e.html.includes('https://meuspot.app/api/place-photo?ref='), 'foto com endereço completo');
  assert.ok(e.html.includes('https://meuspot.app/q/' + q.id + '?r=1') && e.html.includes('?r=4'));
  assert.ok(!e.html.includes(q.titulo), 'a resposta do quiz não vai no e-mail');
  assert.ok(e.texto.includes('/q/' + q.id + '?r=2'));
  assert.strictEqual(montarEdicao(VITRINE.listas[1], q.id, q), null, 'cidade sem lugar não manda e-mail');
  const semQuiz = montarEdicao(VITRINE.listas[0], '2026-12-12', null);
  assert.ok(!semQuiz.html.includes('/q/'));
  assert.strictEqual(dataBR(Date.parse('2026-12-11T02:00:00Z')), '2026-12-10', 'quinta 23h em Brasília');
  assert.deepStrictEqual(destinatarios({ NEWSLETTER_TESTE: 'A@x.com, b@y.com.br;lixo' }), ['a@x.com', 'b@y.com.br']);
});

// 18/12, opção A: a prévia leva os nomes e o quiz, e o corpo não vaza nela.
test('newsletter: prévia com os nomes dos lugares e o quiz', () => {
  assert.strictEqual(nomeCurto('「𝟭𝟭𝟭」Music Bar'), '111 Music Bar');
  assert.strictEqual(nomeCurto('Lasai Restaurante'), 'Lasai');
  assert.strictEqual(nomeCurto('Hi Pokee - Restaurante'), 'Hi Pokee');
  assert.strictEqual(nomeCurto('Restaurante Shirley'), 'Shirley');
  assert.strictEqual(nomeCurto('Restaurante'), 'Restaurante');
  const q = { pergunta: 'A palavra “ketchup” vem de um molho de onde?' };
  assert.strictEqual(previaDaEdicao([{ nome: 'Braseiro da Gávea' }, { nome: 'Lasai Restaurante' }, { nome: 'Mitsubá' }], q),
    'Braseiro da Gávea, Lasai e Mitsubá. E o quiz: A palavra ketchup vem de um molho de onde?');
  assert.strictEqual(previaDaEdicao([{ nome: 'Parrillita' }], null), 'Parrillita.');
  const e = montarEdicao(VITRINE.listas[0], PERGUNTAS[0].id, PERGUNTAS[0]);
  assert.ok(e.html.includes('&#847;&zwnj;&nbsp;'), 'recheio que segura o corpo fora da prévia');
});


test('e-mail de teste do dono: quiz abre com a chave, votos à parte, história escrita na hora', async () => {
  const env = { SPOT_KV: kvFalso(), RESEND_API_KEY: 're_teste', NEWSLETTER_TESTE: 'a@x.com', ANTHROPIC_API_KEY: 'sk' };
  const enviados = [];
  const orig = globalThis.fetch, realNow = Date.now;
  globalThis.fetch = async (u, init) => {
    if (String(u).includes('anthropic')) return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"gancho":"Gancho","historia":"Abriu em 2019.","peca":"","fontes":["https://fonte.com"]}' }] }));
    enviados.push(JSON.parse(init.body)); return new Response('{}', { status: 200 });
  };
  const vit = { listas: [{ cidade: 'São Paulo', lugares: [{ id: 'gA', nome: 'Bar A', maps: 'https://maps.google.com/?cid=1' }] }] };
  try {
    Date.now = () => Date.parse('2026-12-08T15:00:00Z'); // terça: nenhuma pergunta aberta
    const r = await enviarNewsletter(env, vit, Date.now(), true);
    assert.strictEqual(r.quiz, '2026-12-11', 'o teste usa o próximo quiz');
    assert.strictEqual(r.historias, 1);
    const teste = (enviados[0].html.match(/teste=([a-f0-9]{24})/) || [])[1];
    assert.ok(teste, 'o link do quiz leva a chave');
    assert.ok(enviados[0].html.includes('Abriu em 2019.'));
    const id = '2026-12-11';
    assert.strictEqual((await post(env, { id, opcao: 3, quem: 'aaaaaaaaaaaaaaaa1' })).status, 404, 'sem chave continua fechada');
    assert.strictEqual((await post(env, { id, opcao: 3, quem: 'aaaaaaaaaaaaaaaa1', teste: 'f'.repeat(24) })).status, 404, 'chave errada também');
    const v = await (await post(env, { id, opcao: 3, quem: 'aaaaaaaaaaaaaaaa1', teste })).json();
    assert.strictEqual(v.acertou, true);
    assert.ok([...env.SPOT_KV.m.keys()].some((k) => k.startsWith('quizteste_v_')) && ![...env.SPOT_KV.m.keys()].some((k) => k.startsWith('quiz_v_')), 'voto de teste fica à parte');
    const pg = await paginaQ({ params: { id }, env, request: new Request('https://x/q/' + id + '?r=4&teste=' + teste) });
    assert.strictEqual(pg.status, 200);
  } finally { globalThis.fetch = orig; Date.now = realNow }
});

test('newsletter de sexta: lugar da vitrine sem história ganha a guardada; sem fato, não paga de novo', async () => {
  // 12/12/2026: a vitrine foi publicada antes das histórias existirem e o
  // e-mail do Rio saiu sem nenhuma, embora o teste do dono já as tivesse escrito.
  const env = { SPOT_KV: kvFalso(), RESEND_API_KEY: 're_teste', NEWSLETTER_TESTE: 'a@x.com', ANTHROPIC_API_KEY: 'sk' };
  await env.SPOT_KV.put('hs_hist_gA', JSON.stringify({ gancho: 'Gancho A', historia: 'Abriu em 1988.', peca: 'Picanha', fontes: ['https://f.com'] }));
  const enviados = [];
  let ia = 0;
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    if (String(u).includes('anthropic')) { ia++; return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Não achei fato concreto.' }] })) }
    enviados.push(JSON.parse(init.body)); return new Response('{}', { status: 200 });
  };
  const vit = () => ({ listas: [{ cidade: 'Rio de Janeiro', lugares: [{ id: 'gA', nome: 'Braseiro', maps: 'https://maps.google.com/?cid=1' }, { id: 'gB', nome: 'Lasai', maps: 'https://maps.google.com/?cid=2' }] }] });
  try {
    const r = await enviarNewsletter(env, vit(), Date.parse('2026-12-11T11:05:00Z'), false);
    assert.strictEqual(r.historias, 1);
    assert.ok(enviados[0].html.includes('Abriu em 1988.') && enviados[0].html.includes('Picanha'), 'a guardada entra no e-mail de verdade');
    assert.strictEqual(ia, 1, 'só o lugar sem história guardada pergunta à IA');
    await enviarNewsletter(env, vit(), Date.parse('2026-12-11T11:05:00Z'), true);
    assert.strictEqual(ia, 1, 'lugar sem fato não paga a busca de novo');
  } finally { globalThis.fetch = orig }
});

test('link da newsletter aberto no navegador fica anotado pela conexão (só os dois formatos, robô não)', async () => {
  const env = { SPOT_KV: kvFalso() };
  const pedir = (corpo, ua) => anotarLink({ env, request: new Request('https://x/api/convite-conexao', { method: 'POST',
    headers: { 'CF-Connecting-IP': '1.2.3.4', 'User-Agent': ua || 'Mozilla/5.0 (iPhone)' }, body: JSON.stringify(corpo) }) });
  assert.strictEqual((await pedir({ destino: '/q/2026-12-11?r=2' })).status, 200);
  const chave = await chaveDaConexao(new Request('https://x', { headers: { 'CF-Connecting-IP': '1.2.3.4' } }), 'news');
  assert.ok(chave.startsWith('news_con_'));
  assert.strictEqual(await env.SPOT_KV.get(chave), '/q/2026-12-11?r=2');
  await pedir({ destino: '/?hs=ChIJabc' });
  assert.strictEqual(await env.SPOT_KV.get(chave), '/?hs=ChIJabc', 'vale o último link aberto');
  assert.strictEqual((await pedir({ destino: 'https://evil.com' })).status, 400);
  assert.strictEqual((await pedir({ destino: '/q/2026-12-11?r=2&x=<script>' })).status, 400);
  await pedir({ destino: '/?hs=robo' }, 'WhatsApp/2.0');
  assert.strictEqual(await env.SPOT_KV.get(chave), '/?hs=ChIJabc', 'robô não anota');
  assert.strictEqual(destinoDaNewsletter('/q/2026-12-11'), '/q/2026-12-11');
  assert.strictEqual(destinoDaNewsletter('/?c=abc'), '');
});

test('história do lugar: só sai com fonte, escapada no e-mail, sem lixo', () => {
  const ok = lerHistoria('Pesquisei e achei. {"gancho": "O neon pede: não apague o fogo", "historia": "Abriu em 2019 em homenagem ao pai do dono.", "peca": "Croquete de rabada", "fontes": ["https://exemplo.com/a", "javascript:alert(1)"]}');
  assert.deepStrictEqual(ok.fontes, ['https://exemplo.com/a']);
  assert.strictEqual(ok.gancho, 'O neon pede: não apague o fogo');
  assert.strictEqual(lerHistoria('{"gancho":"x","historia":"inventei","peca":"","fontes":[]}'), null, 'sem fonte não sai');
  assert.strictEqual(lerHistoria('não achei nada'), null);
  assert.strictEqual(lerHistoria('{"gancho":"","historia":"","peca":"","fontes":[]}'), null);
  const l = { cidade: 'São Paulo', lugares: [{ nome: 'Bar', n: 2, maps: 'https://maps.google.com/?cid=1', historia: { gancho: '<b>oi</b>', historia: 'Abriu em 2019 & segue.', peca: 'Pastel' } }] };
  const e = montarEdicao(l, '2026-12-11', null);
  assert.ok(e.html.includes('&lt;b&gt;oi&lt;/b&gt;') && e.html.includes('Abriu em 2019 &amp; segue.') && e.html.includes('Pastel'));
  assert.ok(e.texto.includes('Abriu em 2019'));
});

test('newsletter: manda uma vez por pessoa e cidade, mesmo com o agendador chamando três vezes', async () => {
  const env = { SPOT_KV: kvFalso(), RESEND_API_KEY: 're_teste', NEWSLETTER_TESTE: 'a@x.com,b@y.com' };
  const enviados = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init) => { enviados.push(JSON.parse(init.body)); return new Response('{"id":"1"}', { status: 200 }) };
  try {
    const agora = Date.parse('2026-12-11T11:05:00Z');
    const r1 = await enviarNewsletter(env, VITRINE, agora, false);
    assert.strictEqual(r1.ok, true);
    assert.strictEqual(r1.quiz, '2026-12-11');
    assert.strictEqual(enviados.length, 2, 'SP pros dois; Rio sem lugar não sai');
    assert.deepStrictEqual(enviados.map((x) => x.to[0]).sort(), ['a@x.com', 'b@y.com']);
    assert.ok(enviados[0].from.includes('@meuspot.app') && enviados[0].html && enviados[0].text);
    await enviarNewsletter(env, VITRINE, agora + 30 * 60000, false);
    await enviarNewsletter(env, VITRINE, agora + 3 * 3600000, false);
    assert.strictEqual(enviados.length, 2, 'não repete');
    // O teste do dono manda de novo, de propósito.
    await enviarNewsletter(env, VITRINE, agora, true);
    assert.strictEqual(enviados.length, 4);
    assert.strictEqual((await enviarNewsletter({ SPOT_KV: kvFalso(), NEWSLETTER_TESTE: 'a@x.com' }, VITRINE, agora)).error, 'sem_chave_resend');
    assert.strictEqual((await enviarNewsletter({ SPOT_KV: kvFalso(), RESEND_API_KEY: 'r' }, VITRINE, agora)).error, 'sem_destinatarios');
  } finally { globalThis.fetch = orig }
});

test('newsletter: para no teto do dia (reserva do login) e o resto sai no dia seguinte, sem repetir', async () => {
  const env = { SPOT_KV: kvFalso(), RESEND_API_KEY: 're_teste', NEWSLETTER_TESTE: 'a@x.com,b@x.com,c@x.com,d@x.com,e@x.com', NEWSLETTER_TETO_DIA: '3' };
  const enviados = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    if (String(u).includes('resend.com')) { enviados.push(JSON.parse(init.body).to[0]); return new Response('{"id":"1"}', { status: 200 }) }
    return new Response('[]', { status: 200 });
  };
  try {
    assert.strictEqual(TETO_DIA, 60);
    const sexta = Date.parse('2026-12-11T11:05:00Z');
    // Já saíram 2 e-mails hoje (o contador é do dia em UTC): sobra 1.
    await env.SPOT_KV.put(chaveDoContador(sexta), '2');
    const r1 = await enviarNewsletter(env, VITRINE, sexta, false);
    assert.strictEqual(enviados.length, 1);
    assert.strictEqual(r1.adiados, 4);
    assert.strictEqual(await env.SPOT_KV.get('news_pendente'), '2026-12-11');
    // Mais tarde, no mesmo dia: nada (o teto vale pra toda chamada do dia).
    const r2 = await enviarRestoDaNewsletter(env, VITRINE, sexta + 60 * 60000);
    assert.strictEqual(enviados.length, 1);
    assert.strictEqual(r2.adiados, 4);
    // Sábado: mais 3, com a mesma edição (mesmo quiz).
    const sab = sexta + 86400000;
    const r3 = await enviarRestoDaNewsletter(env, VITRINE, sab);
    assert.strictEqual(r3.quiz, '2026-12-11');
    assert.strictEqual(enviados.length, 4);
    assert.strictEqual(r3.adiados, 1);
    // Domingo: o último, e a pendência some.
    await enviarRestoDaNewsletter(env, VITRINE, sab + 86400000);
    assert.deepStrictEqual([...enviados].sort(), ['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com'], 'cada um uma vez');
    assert.strictEqual(await env.SPOT_KV.get('news_pendente'), '');
    assert.strictEqual((await enviarRestoDaNewsletter(env, VITRINE, sab + 2 * 86400000)).pulou, 'nada_pendente');
    // Pendência de mais de 6 dias é esquecida (a sexta seguinte já é outra lista).
    await env.SPOT_KV.put('news_pendente', '2026-12-11');
    assert.strictEqual((await enviarRestoDaNewsletter(env, VITRINE, sexta + 7 * 86400000)).pulou, 'vencida');
    assert.strictEqual(enviados.length, 5);
  } finally { globalThis.fetch = orig }
});
