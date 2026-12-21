import { test } from 'node:test';
import assert from 'node:assert';
import { onRequestPost, onRequestGet, lerConversa, lerPlano, lerTexto, ordenarPelaIndicacao, indicacoesQueCabem, cidadeDe, bairroDe, semRepetirRede, linhaDoCandidato, textoDaConversa } from '../functions/api/spotai.js';

// SpotAI que conversa (15/12). As regras que não podem falhar ficam no código,
// não na IA: pergunta no máximo uma vez, nunca repete lugar,
// amplia por último, indicado vem antes. Aqui a IA, o Google e o banco são falsos.

const SOCIO = '11111111-1111-1111-1111-111111111111';
const OUTRO = '22222222-2222-2222-2222-222222222222';

function kvFalso() {
  const m = new Map();
  return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)) } };
}
const env = () => ({ SPOT_KV: kvFalso(), GOOGLE_PLACES_KEY: 'g', ANTHROPIC_API_KEY: 'a', SUPABASE_SERVICE_KEY_SP: 's' });
const pedido = (corpo, uid, metodo = 'POST') => new Request('https://x/api/spotai', {
  method: metodo, headers: { Authorization: 'Bearer ' + (uid === SOCIO ? 'aaa.bbb.ccc' : 'ddd.eee.fff'), 'Content-Type': 'application/json' },
  body: metodo === 'POST' ? JSON.stringify(corpo) : undefined
});

const lugar = (id, nome, lat, lng, tipo = 'restaurant', end = 'R. X, 1 - Pinheiros, São Paulo - SP, 05422-001, Brasil') =>
  ({ id, displayName: { text: nome }, formattedAddress: end, location: { latitude: lat, longitude: lng }, rating: 4.5, primaryType: tipo });

// plano: o que a IA de plano devolve; google: (textQuery) → places; indic: linhas da tabela.
function instalar({ plano, google, indic = [], texto }) {
  const conta = { ia: [], google: [] };
  globalThis.fetch = async (url, op = {}) => {
    url = String(url);
    if (url.includes('/auth/v1/user')) return Response.json({ id: op.headers.Authorization.includes('aaa') ? SOCIO : OUTRO });
    if (url.includes('/rest/v1/moderadores')) return Response.json(url.includes(SOCIO) ? [{ user_id: SOCIO }] : []);
    if (url.includes('/rest/v1/indicacoes')) {
      if (url.includes('place_id=in.')) return Response.json(indic.filter((r) => url.includes('"' + r.place_id + '"')).map((r) => ({ place_id: r.place_id, vozes: r.vozes })));
      return Response.json(indic);
    }
    if (url.includes('places:searchText')) {
      const b = JSON.parse(op.body);
      conta.google.push(b.textQuery);
      return Response.json({ places: google(b.textQuery) });
    }
    if (url.includes('api.anthropic.com')) {
      const b = JSON.parse(op.body);
      const ehPlano = b.system.includes('decide o próximo passo');
      conta.ia.push({ plano: ehPlano, leu: b.messages[0].content });
      const r = ehPlano ? plano : (texto || { texto: 'Eu iria no **' + 'A' + '**.', escolhidos: [1, 2] });
      return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(r) }] });
    }
    throw new Error('fetch inesperado: ' + url);
  };
  return conta;
}
const planoBusca = (extra) => Object.assign({ acao: 'buscar', pergunta: '', opcoes: [], consulta: 'restaurante', lugar: 'Pinheiros, São Paulo', lugar_amplo: 'São Paulo', perto: false, categoria: 'food', preco_max: 0, etiquetas: ['Pinheiros'] }, extra);
const chamar = async (corpo, uid = SOCIO, e = env()) => (await onRequestPost({ request: pedido(corpo, uid), env: e })).json();

test('SpotAI novo: liga pra quem está logado', async () => {
  instalar({ plano: planoBusca(), google: () => [] });
  const e = env();
  assert.deepStrictEqual(await (await onRequestGet({ request: pedido(null, OUTRO, 'GET'), env: e })).json(), { novo: true });
  assert.deepStrictEqual(await (await onRequestGet({ request: new Request('https://x/api/spotai'), env: e })).json(), { novo: false });
});

test('SpotAI novo: pergunta quando é vago, mas só uma vez por conversa', async () => {
  const conta = instalar({
    plano: planoBusca({ acao: 'perguntar', pergunta: 'Almoçar, passear ou os dois?', opcoes: ['Almoçar', 'Passear', 'Os dois'] }),
    google: () => [lugar('a', 'A', -23.56, -46.69), lugar('b', 'B', -23.57, -46.68)]
  });
  const r1 = await chamar({ q: 'onde levo meus pais no domingo?', cidade: 'São Paulo' });
  assert.strictEqual(r1.tipo, 'pergunta');
  assert.deepStrictEqual(r1.opcoes, ['Almoçar', 'Passear', 'Os dois']);
  assert.strictEqual(conta.google.length, 0);
  // A IA quer perguntar de novo: o código não deixa e indica.
  const r2 = await chamar({ q: 'almoçar, saindo de Pinheiros', cidade: 'São Paulo',
    conversa: [{ q: 'onde levo meus pais no domingo?', texto: r1.texto, pergunta: true, ids: [], nomes: [] }] });
  assert.strictEqual(r2.tipo, 'indicacao');
  assert.deepStrictEqual(r2.lugares.map((x) => x.id), ['a', 'b']);
  assert.match(conta.ia.at(-2).leu, /Pessoa: onde levo meus pais[\s\S]*Pessoa \(agora\): almoçar, saindo de Pinheiros/);
});

test('SpotAI novo: nunca repete o que mostrou e amplia por último, avisando', async () => {
  const conta = instalar({
    plano: planoBusca(),
    google: (t) => t.includes('Pinheiros')
      ? [lugar('a', 'A', -23.56, -46.69), lugar('b', 'B', -23.57, -46.68), lugar('c', 'C', -23.565, -46.685)]
      : [lugar('a', 'A', -23.56, -46.69), lugar('d', 'D', -23.6, -46.6), lugar('e', 'E', -23.5, -46.7)]
  });
  const r = await chamar({ q: 'só tem esses?', conversa: [{ q: 'restaurante em Pinheiros', texto: 'x', ids: ['a', 'b'], nomes: ['A', 'B'] }] });
  const ids = r.lugares.map((x) => x.id);
  assert.ok(!ids.includes('a') && !ids.includes('b'), 'repetiu: ' + ids);
  assert.deepStrictEqual(ids.sort(), ['c', 'd', 'e']);
  assert.strictEqual(r.ampliou, 'São Paulo');
  assert.deepStrictEqual(conta.google, ['restaurante em Pinheiros, São Paulo', 'restaurante em São Paulo']);
  assert.match(conta.ia.at(-1).leu, /ampliou: sim, até São Paulo/);
});

test('SpotAI novo: o indicado pelos curadores vem antes, e o que o Google não trouxe entra se cabe', async () => {
  instalar({
    plano: planoBusca(),
    google: () => [lugar('a', 'A', -23.56, -46.69), lugar('b', 'B', -23.57, -46.68), lugar('c', 'C', -23.565, -46.685)],
    indic: [
      { place_id: 'c', nome: 'C', vozes: 3, cidade: 'São Paulo', tipo: 'restaurant', categoria: 'food', lat: -23.565, lng: -46.685 },
      { place_id: 'z', nome: 'Z', vozes: 2, cidade: 'São Paulo', tipo: 'restaurant', categoria: 'food', lat: -23.566, lng: -46.686, endereco: '', foto_ref: 'places/z/photos/1' },
      { place_id: 'longe', nome: 'Longe', vozes: 5, cidade: 'São Paulo', tipo: 'restaurant', categoria: 'food', lat: -23.9, lng: -46.3 },
      { place_id: 'bar', nome: 'Bar', vozes: 5, cidade: 'São Paulo', tipo: 'bar', categoria: 'food', lat: -23.565, lng: -46.685 }
    ],
    texto: { texto: 'ok', escolhidos: [1, 2, 3, 4, 9, 1] }
  });
  const r = await chamar({ q: 'restaurante em Pinheiros' });
  assert.deepStrictEqual(r.lugares.map((x) => x.id), ['c', 'z', 'a', 'b']);
  assert.match(r.lugares[1].foto, /^\/api\/place-photo\?ref=places%2Fz%2Fphotos%2F1/);
});

test('SpotAI novo: puras', () => {
  assert.strictEqual(cidadeDe('R. X, 1 - Pinheiros, São Paulo - SP, 05422-001, Brasil'), 'São Paulo');
  assert.strictEqual(bairroDe('R. X, 1 - Pinheiros, São Paulo - SP, 05422-001, Brasil'), 'Pinheiros');
  // id estranho não passa (vai pra URL do banco).
  assert.deepStrictEqual(lerConversa([{ q: 'oi', ids: ['ok_1', 'x"),or(1'] }])[0].ids, ['ok_1']);
  assert.strictEqual(lerPlano({ acao: 'perguntar', pergunta: '' }, 'bar').acao, 'buscar');
  assert.strictEqual(lerPlano({ acao: 'buscar', consulta: '' }, 'bar bom').consulta, 'bar bom');
  // IA falhou: ainda mostra os três primeiros.
  assert.deepStrictEqual(lerTexto(null, [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]).lugares.map((x) => x.id), [1, 2, 3]);
  assert.deepStrictEqual(ordenarPelaIndicacao([{ id: 'a' }, { id: 'b' }, { id: 'a' }], new Map([['b', 1]])).map((x) => x.id), ['b', 'a']);
  assert.deepStrictEqual(indicacoesQueCabem([{ place_id: 'x', tipo: 't', lat: 0, lng: 0 }], [{ id: 'a', tipo: 't', lat: 0, lng: 0 }], 'food', new Set()), []);
});

// 17/12, o Lucas: "estou pensando em ir pra Jamaica, o que acha?" trouxe hotel
// e não falou da Jamaica. Pergunta sobre o lugar = resposta sobre o lugar.
test('SpotAI novo: pergunta sobre o destino responde do destino, com o que ver junto', async () => {
  const conta = instalar({
    plano: planoBusca({ acao: 'responder', consulta: 'pontos turísticos', lugar: 'Jamaica', lugar_amplo: '', categoria: 'experience' }),
    google: () => [lugar('dunn', "Dunn's River Falls", 18.41, -77.13, 'tourist_attraction', 'Ocho Rios, Jamaica')],
    texto: { texto: 'Vale muito: praia, reggae e comida. Não deixa de ver **Dunn\'s River Falls**.', escolhidos: [1] }
  });
  const r = await chamar({ q: 'estou pensando em ir pra jamaica. o que acha?' });
  assert.strictEqual(r.tipo, 'resposta');
  assert.match(r.texto, /^Vale muito/);
  assert.deepStrictEqual(r.lugares.map((x) => x.id), ['dunn']);
  assert.ok(conta.ia.at(-1).leu.includes('LUGARES ACHADOS'));
  assert.deepStrictEqual(conta.google, ['pontos turísticos em Jamaica']);
});

test('SpotAI novo: assunto que não é lugar não busca nada', async () => {
  const conta = instalar({
    plano: planoBusca({ acao: 'responder', consulta: '', lugar: '' }),
    google: () => { throw new Error('não devia buscar') },
    texto: { texto: 'Sou do Spot, ajudo com lugares pra ir.', escolhidos: [3] }
  });
  const r = await chamar({ q: 'quem ganhou a copa de 2002?' });
  assert.strictEqual(r.tipo, 'resposta');
  assert.deepStrictEqual(r.lugares, []);
  assert.strictEqual(conta.google.length, 0);
});

test('SpotAI novo: o ensaio roda a lista fixa, guarda e tem teto por dia', async () => {
  instalar({ plano: planoBusca({ acao: 'responder', consulta: '' }), google: () => [], texto: { texto: 'ok', escolhidos: [] } });
  const e = env();
  const r = await (await onRequestPost({ request: new Request('https://x/api/spotai', { method: 'POST', body: JSON.stringify({ op: 'ensaio', parte: 0, q: 'texto que não vale' }) }), env: e })).json();
  assert.ok(r.conversas.length > 0 && r.partes > 1);
  assert.strictEqual(r.conversas[0][0].q, 'estou pensando em ir pra jamaica. o que acha?');
  const guardado = await (await onRequestGet({ request: new Request('https://x/api/spotai?ensaio=0'), env: e })).json();
  assert.strictEqual(guardado.quando, r.quando);
  for (let i = 1; i < 15; i++) await onRequestPost({ request: new Request('https://x/api/spotai', { method: 'POST', body: JSON.stringify({ op: 'ensaio', parte: 1 }) }), env: e });
  const teto = await (await onRequestPost({ request: new Request('https://x/api/spotai', { method: 'POST', body: JSON.stringify({ op: 'ensaio', parte: 0 }) }), env: e })).json();
  assert.strictEqual(teto.capped, 'dia');
});

// Ensaio de 21/12: rede repetida, preço em dólar como real, data e língua.
test('SpotAI: uma casa por rede, moeda do lugar, data e língua vão pra IA', async () => {
  const L = [
    { nome: 'La Braciera Pizzaria - Jardins', endereco: 'Alameda Lorena - Cerqueira César, São Paulo' },
    { nome: 'Margherita Pizzeria', endereco: 'Alameda Tietê - Jardins, São Paulo' },
    { nome: 'La Braciera Pizzaria - Higienópolis', endereco: 'R. Brotero - Santa Cecilia, São Paulo' },
    { nome: 'Nusa Copacabana', endereco: 'Av. Atlântica - Copacabana, Rio' },
    { nome: 'Nusa Leblon', endereco: 'R. Rita Ludolf - Leblon, Rio' }
  ];
  assert.deepStrictEqual(semRepetirRede(L).map((x) => x.nome), ['La Braciera Pizzaria - Jardins', 'Margherita Pizzeria', 'Nusa Copacabana']);
  assert.match(linhaDoCandidato({ nome: 'Refinery', precoDe: 30, precoAte: 90, moeda: 'USD' }, 0), /US\$ 30–90/);
  assert.match(linhaDoCandidato({ nome: 'Bar', precoDe: 30, moeda: 'BRL' }, 0), /R\$ 30\+/);
  const t = textoDaConversa([], 'best rooftop in NY', '21 de dezembro de 2026', 'en');
  assert.match(t, /Hoje é 21 de dezembro de 2026/);
  assert.match(t, /Write in English/);
  assert.match(textoDaConversa([], 'e no Rio?', '', 'pt'), /Escreva em português/);
  assert.strictEqual(lerPlano({ acao: 'buscar', consulta: 'x', lingua: 'fr' }, 'x').lingua, 'pt');
});

test('SpotAI: IA ocupada (529) espera e tenta de novo', async () => {
  const conta = instalar({ plano: planoBusca(), google: () => [lugar('a', 'A', -23.56, -46.69), lugar('b', 'B', -23.57, -46.68)] });
  const real = globalThis.fetch;
  let ocupadas = 2;
  globalThis.fetch = async (url, op) => (String(url).includes('anthropic') && ocupadas-- > 0)
    ? new Response('{}', { status: 529, headers: { 'retry-after': '0' } }) : real(url, op);
  const r = await chamar({ q: 'restaurante em Pinheiros', cidade: 'São Paulo' });
  assert.strictEqual(r.tipo, 'indicacao');
  assert.strictEqual(conta.ia.length, 2);
});
