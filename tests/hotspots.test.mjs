import { test } from 'node:test';
import assert from 'node:assert';
import { onRequestPost, onRequestGet, semanaDe, pontuar, citacoesValidas, cidadeDaLista, ehPubliPeloTexto,
  ehHoraDePublicar, lugarDoGoogle, spotDoHotspot, categoriaPelosTipos, jsonDepoisDe, FONTES_DEPOIS, comVozes , jeitoDaFonte, montarLista, FONTES_FORA, pesoDaData, primeiraVezNaPagina, videosDoEmbedTiktok, lugarEscolhido, comEscolhidos } from '../functions/api/hotspots.js';

// O robô dos Hotspots (26/10/2026). Nada sai pra rede: YouTube, IA, Google,
// Supabase e KV são falsos.

const DONO = '00000000-0000-0000-0000-0000000000d0';
const FONTE = '00000000-0000-0000-0000-0000000000f0';
const TK = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.assinatura';
const HOJE = new Date().toISOString().slice(0, 10);
const AGORA = Date.now();

function kvFalso(inicial) {
  const m = new Map(inicial || []);
  return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v) }, delete: async (k) => { m.delete(k) } };
}
const resp = (o, s) => new Response(JSON.stringify(o), { status: s || 200 });
const feed = (videos) => '<feed>' + videos.map((v) => '<entry><yt:videoId>' + v.id + '</yt:videoId><title>' + v.titulo
  + '</title><published>' + HOJE + 'T10:00:00+00:00</published><media:description>' + v.desc + '</media:description></entry>').join('') + '</feed>';

// O que a "IA" devolve pra cada vídeo, pelo título.
const LEITURA = {
  'Favoritos do chef Ana': { publi: false, lugares: [
    { nome: 'Galeto Sats', endereco: '', bairro: 'Botafogo', cidade: 'Rio de Janeiro', voz: 'Ana', proprio: false, negativo: false },
    { nome: 'Bar da Frente', endereco: '', bairro: '', cidade: 'Rio de Janeiro', voz: 'Ana', proprio: false, negativo: false },
    { nome: 'Restaurante da Ana', endereco: '', bairro: '', cidade: 'Rio de Janeiro', voz: 'Ana', proprio: true, negativo: false }] },
  'Favoritos do chef Bia': { publi: false, lugares: [
    { nome: "Galeto Sat's", endereco: 'R. Real Grandeza, 212', bairro: '', cidade: 'Rio de Janeiro', voz: 'Bia', proprio: false, negativo: false },
    { nome: 'Restaurante da Ana', endereco: '', bairro: '', cidade: 'Rio de Janeiro', voz: 'Bia', proprio: false, negativo: false }] },
  'Rolê pago': { publi: true, lugares: [
    { nome: 'Bar da Frente', endereco: '', bairro: '', cidade: 'Rio de Janeiro', voz: 'Caio', proprio: false, negativo: false }] },
  'Bar em SP': { publi: false, lugares: [
    { nome: 'Bar da Frente', endereco: '', bairro: '', cidade: 'São Paulo', voz: 'Caio', proprio: false, negativo: false }] }
};
const GOOGLE = {
  'galeto sats': { id: 'gSats', displayName: { text: "Galeto Sat's" }, formattedAddress: 'R. Real Grandeza, 212 - Botafogo, Rio de Janeiro - RJ', location: { latitude: -22.95, longitude: -43.18 }, types: ['restaurant'], primaryType: 'brazilian_restaurant', photos: [{ name: 'places/gSats/photos/abc', widthPx: 800, heightPx: 600 }], googleMapsUri: 'https://maps.google.com/?cid=1' },
  'restaurante da ana': { id: 'gAna', displayName: { text: 'Restaurante da Ana' }, formattedAddress: 'Leblon, Rio de Janeiro - RJ', types: ['restaurant'], googleMapsUri: 'https://maps.google.com/?cid=2' },
  'bar da frente': { id: 'gFrente', displayName: { text: 'Bar da Frente' }, formattedAddress: 'Praça da Bandeira, Rio de Janeiro - RJ', types: ['bar'], googleMapsUri: 'https://maps.google.com/?cid=3' }
};

const ESCOLHIDOS = {
  gEscolhidoRio1: { id: 'gEscolhidoRio1', displayName: { text: 'Casa Escolhida' }, formattedAddress: 'R. Escolhida, 1 - Leblon, Rio de Janeiro - RJ', types: ['restaurant'], googleMapsUri: 'https://maps.google.com/?cid=77' },
  gEscolhidoSP01: { id: 'gEscolhidoSP01', displayName: { text: 'Bar Paulista' }, formattedAddress: 'R. Augusta, 10 - Consolação, São Paulo - SP', types: ['bar'], googleMapsUri: 'https://maps.google.com/?cid=78' }
};
function mundo(opts) {
  const o = opts || {};
  const chamadas = { ia: 0, google: 0, escritas: [] };
  const fetchFalso = async (u, init) => {
    u = String(u);
    const corpo = init && init.body ? init.body : '';
    if (u.includes('/auth/v1/user')) return o.logado ? resp({ id: o.logado }) : resp({}, 401);
    if (u.includes('/rest/v1/moderadores')) {
      // 18/12: dois moderadores; só o dono recebe aviso (migração 044).
      const mods = [{ user_id: DONO, recebe_avisos: true }].concat(o.socio ? [{ user_id: o.socio, recebe_avisos: false }] : []);
      const uid = (u.match(/user_id=eq\.([0-9a-f-]+)/) || [])[1];
      return resp(mods.filter((m) => (!uid || m.user_id === uid) && (!u.includes('recebe_avisos=eq.true') || m.recebe_avisos)).map((m) => ({ user_id: m.user_id })));
    }
    if (u.includes('/rest/v1/profiles') && u.includes('username=eq.oqms_previa')) return resp([{ id: FONTE }]);
    if (u.includes('/rest/v1/trips') && (!init || !init.method || init.method === 'GET')) return resp(o.trip ? [{ id: 'tH' }] : []);
    if (u.includes('/rest/v1/spots') && (!init || !init.method || init.method === 'GET')) return resp(o.spotsAtuais || []);
    if (u.includes('/rest/v1/indicacoes') && o.indicacoesFora) return resp({ code: 'PGRST205' }, 404);
    if (u.includes('/rest/v1/')) { chamadas.escritas.push({ metodo: init.method, u, corpo: corpo ? JSON.parse(corpo) : null }); return resp(init.method === 'POST' && u.includes('trips') ? [{ id: 'tNova' }] : [{}], 201) }
    if (u.includes('feeds/videos.xml')) {
      if (u.includes('CANAL_RIO')) return new Response(feed([
        { id: 'v1aaaaaaaaa', titulo: 'Favoritos do chef Ana', desc: 'lista' },
        { id: 'v2aaaaaaaaa', titulo: 'Favoritos do chef Bia', desc: 'lista' },
        { id: 'v3aaaaaaaaa', titulo: 'Rolê pago', desc: 'obrigado à marca #publi' }]));
      return new Response(feed([{ id: 'v4aaaaaaaaa', titulo: 'Bar em SP', desc: 'sp' }]));
    }
    if (u.includes('api.anthropic.com')) {
      // A história do lugar (_historia.js) pesquisa na web: conta à parte e
      // não acha nada, então o lugar sai sem história.
      if (JSON.parse(corpo).tools) { chamadas.historia = (chamadas.historia || 0) + 1; return resp({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Não achei fato concreto.' }] }) }
      chamadas.ia++;
      const titulo = (JSON.parse(corpo).messages[0].content.match(/Título: (.*)/) || [])[1];
      return resp({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(LEITURA[titulo] || { publi: false, lugares: [] }) }] });
    }
    // Lugar posto à mão pelo dono (op lugar_por): o Google pelo id.
    const porId = (u.match(/places\.googleapis\.com\/v1\/places\/([A-Za-z0-9_-]+)\?/) || [])[1];
    if (porId && ESCOLHIDOS[porId]) return resp(ESCOLHIDOS[porId]);
    if (u.includes('places.googleapis.com/v1/places/')) return resp({});
    if (u.includes('places:searchText')) {
      chamadas.google++;
      const q = JSON.parse(corpo).textQuery.toLowerCase().replace(/'/g, '');
      const k = Object.keys(GOOGLE).find((n) => q.startsWith(n));
      return resp({ places: k ? [GOOGLE[k]] : [] });
    }
    throw new Error('fetch inesperado ' + u);
  };
  const env = {
    SPOT_KV: kvFalso(o.kv), ANTHROPIC_API_KEY: 'a', GOOGLE_PLACES_KEY: 'g', SUPABASE_SERVICE_KEY_SP: 's'
  };
  env.SPOT_KV.m.set('hs_fontes', JSON.stringify([
    { id: 'yt:CANAL_RIO', tipo: 'youtube', canal: 'CANAL_RIO', nome: 'Canal Rio', cidades: [], variasVozes: true },
    { id: 'yt:CANAL_SP', tipo: 'youtube', canal: 'CANAL_SP', nome: 'Canal SP', cidades: ['São Paulo'] }]));
  // As fontes que o código ganhou depois (11/11) contam como já oferecidas, pra
  // cada teste rodar só com as duas falsas; o teste delas desliga isto.
  if (!o.semOferecer) env.SPOT_KV.m.set('hs_fontes_oferecidas', JSON.stringify(FONTES_DEPOIS.map((f) => f.id)));
  return { env, chamadas, fetchFalso };
}
async function comFetch(f, corpo) {
  const orig = globalThis.fetch;
  globalThis.fetch = f;
  try { return await corpo() } finally { globalThis.fetch = orig }
}
const post = (env, body, comLogin) => onRequestPost({ env, request: new Request('https://x/api/hotspots', {
  method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, comLogin ? { Authorization: 'Bearer ' + TK } : {}), body: JSON.stringify(body) }) });

test('hotspots: a rodada cruza as vozes, tira o próprio e o publi, e não mostra a lista a quem não é dono', async () => {
  const w = mundo();
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' })).json());
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.listas, undefined, 'pra quem não é dono, só números');
  assert.deepStrictEqual(r.porCidade, [['São Paulo', 0], ['Rio de Janeiro', 3], ['Salvador', 0]]);
  const semana = JSON.parse(w.env.SPOT_KV.m.get('hs_semana'));
  const rio = semana.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares;
  // Galeto (Ana + Bia, grafias diferentes, mesmo lugar no Google) entra.
  // Bar da Frente: Ana + Caio só no vídeo publi -> 1 voz, fica de fora.
  // Restaurante da Ana: Ana é a dona -> só Bia conta -> fora.
  // Mira de 5: depois do único de 2 vozes, completa com os de 1 voz, marcados.
  assert.deepStrictEqual(rio.map((x) => [x.nome, x.n, !!x.umaVoz]), [["Galeto Sat's", 2, false], ["Bar da Frente", 1, true], ["Restaurante da Ana", 1, true]]);
  assert.ok(rio[0].novo);
  assert.strictEqual(w.chamadas.ia, 4);

  // Segunda rodada automática na mesma semana: não faz nada.
  const r2 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' })).json());
  assert.strictEqual(r2.pulou, 'cedo');
  assert.strictEqual(w.chamadas.ia, 4);
});

// A base de indicações (migração 043), pro SpotAI: todo lugar citado, achado no
// Google, com quantas vozes, e nunca quem indicou.
const indicacoesGravadas = (w) => w.chamadas.escritas.filter((e) => e.u.includes('/rest/v1/indicacoes')).flatMap((e) => e.corpo);

test('hotspots: a rodada grava a base de indicações com a contagem de vozes, sem o nome de quem indicou', async () => {
  const w = mundo({ logado: DONO });
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  const linhas = indicacoesGravadas(w);
  assert.strictEqual(r.indicacoes, linhas.length);
  // Galeto: Ana + Bia. Bar da Frente: só a Ana (o Caio estava no publi).
  // Restaurante da Ana: só a Bia (a Ana é a dona). O "Bar da Frente" de SP o
  // Google acha no Rio: não é o mesmo lugar, não entra.
  assert.deepStrictEqual(linhas.map((l) => [l.place_id, l.cidade, l.vozes]).sort(),
    [['gAna', 'Rio de Janeiro', 1], ['gFrente', 'Rio de Janeiro', 1], ['gSats', 'Rio de Janeiro', 2]]);
  const galeto = linhas.find((l) => l.place_id === 'gSats');
  assert.strictEqual(galeto.categoria, 'food');
  assert.strictEqual(galeto.foto_ref, 'places/gSats/photos/abc');
  assert.strictEqual(galeto.ultima, HOJE);
  assert.ok(!/Ana|Bia|Caio|Canal/.test(JSON.stringify(linhas.map((l) => Object.assign({}, l, { nome: '', endereco: '', place_id: '' })))), 'quem indicou não vai pro banco');
  assert.ok(w.chamadas.escritas.some((e) => e.u.includes('on_conflict=place_id')), 'o mesmo lugar atualiza a linha, não duplica');
});

test('hotspots: sem a tabela de indicações, a rodada sai do mesmo jeito', async () => {
  const w = mundo({ logado: DONO, indicacoesFora: true });
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.indicacoes, null);
  assert.strictEqual(r.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares.length, 3);
});

test('hotspots: o dono enche a base com o que já foi lido, sem gastar IA nem Google; quem não é dono não pode', async () => {
  const w = mundo({ logado: DONO });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  const ia = w.chamadas.ia, google = w.chamadas.google;
  w.chamadas.escritas.length = 0;
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'indicacoes' }, true)).json());
  assert.deepStrictEqual([r.ok, r.lugares], [true, 3]);
  assert.strictEqual(indicacoesGravadas(w).length, 3);
  assert.deepStrictEqual([w.chamadas.ia, w.chamadas.google], [ia, google]);

  const anon = mundo({});
  anon.env.SPOT_KV = w.env.SPOT_KV;
  const n = await comFetch(anon.fetchFalso, () => post(anon.env, { op: 'indicacoes' }));
  assert.strictEqual(n.status, 403);
});

test('hotspots: rodada do dono no meio da semana não barra a automática de sexta', async () => {
  const w = mundo({ logado: DONO });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  // O dono rodou; a automática ainda não rodou nesta semana.
  w.env.SPOT_KV.m.delete('hs_rodada_auto');
  const anon = mundo({});
  anon.env.SPOT_KV = w.env.SPOT_KV;
  const r = await comFetch(anon.fetchFalso, async () => (await post(anon.env, { op: 'rodar' })).json());
  assert.notStrictEqual(r.pulou, 'cedo');
  assert.strictEqual(r.ok, true);
});

test('hotspots: a semana do robô é a da sexta que a rodada prepara', () => {
  // rodada de quarta 23h (quinta 02h UTC), no horário e atrasada
  assert.strictEqual(semanaDe(Date.parse('2026-12-10T02:00:00Z')), '2026-12-11');
  assert.strictEqual(semanaDe(Date.parse('2026-12-10T16:19:00Z')), '2026-12-11');
  assert.strictEqual(semanaDe(Date.parse('2026-12-11T11:00:00Z')), '2026-12-11');
  // sábado já é a semana seguinte
  assert.strictEqual(semanaDe(Date.parse('2026-12-12T04:00:00Z')), '2026-12-18');
  // a de 04/12 (sexta) e a de 10/12 (quinta) são semanas diferentes
  assert.notStrictEqual(semanaDe(Date.parse('2026-12-04T13:40:00Z')), semanaDe(Date.parse('2026-12-10T16:19:00Z')));
});

test('hotspots: o dono roda de novo sem gastar a IA nem o Google com o que já leu', async () => {
  const w = mundo({ logado: DONO });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  const ia = w.chamadas.ia, g = w.chamadas.google;
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.ok(r.listas, 'o dono vê a lista');
  assert.strictEqual(w.chamadas.ia, ia);
  assert.strictEqual(w.chamadas.google, g);
});

// 18/12: a lista de 04/12 saiu três sextas seguidas. A rodada lia do KV um
// item por vídeo indexado (centenas, crescendo toda semana), passava das 1.000
// operações que o Cloudflare aceita por chamada, e daí em diante toda leitura e
// gravação falhava calada — inclusive a da lista nova.
test('hotspots: rodada cabe nas 1.000 operações do KV mesmo com índice grande e antigo', async () => {
  const w = mundo({ logado: DONO });
  let ops = 0;
  const kv = w.env.SPOT_KV;
  const get = kv.get, put = kv.put;
  kv.get = async (k) => { if (++ops > 1000) throw new Error('Too many API requests by single worker invocation'); return get(k) };
  kv.put = async (k, v) => { if (++ops > 1000) throw new Error('Too many API requests by single worker invocation'); return put(k, v) };
  // Formato antigo: o índice só com a chave, a leitura em hs_item_ separado;
  // e o Google numa chave por lugar. 1.200 vídeos antigos espalhados nas fontes.
  const dia = new Date(AGORA - 20 * 86400000).toISOString().slice(0, 10);
  for (const f of ['yt:CANAL_RIO', 'yt:CANAL_SP']) {
    const idx = [];
    for (let i = 0; i < 600; i++) {
      const chave = 'velho_' + f + '_' + i;
      idx.push({ chave, data: dia });
      kv.m.set('hs_item_' + chave, JSON.stringify({ data: dia, publi: false, lugares: [] }));
    }
    kv.m.set('hs_idx_' + f, JSON.stringify(idx));
  }
  ops = 0;
  const r1 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.strictEqual(r1.ok, true, 'a rodada não pode morrer: ' + JSON.stringify(r1.error));
  assert.ok(r1.kv < 1000, 'ficou dentro do limite: ' + r1.kv);
  const semana = JSON.parse(kv.m.get('hs_semana'));
  assert.ok(semana.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares.length, 'a lista nova foi gravada');
  // A segunda rodada (índice já no formato novo) quase não lê o KV.
  ops = 0;
  const r2 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.strictEqual(r2.ok, true);
  ops = 0;
  const r3 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.ok(r3.kv < 100, 'com o índice completo, poucas operações: ' + r3.kv);
  assert.deepStrictEqual(r3.listas.map((l) => l.lugares.length), r1.listas.map((l) => l.lugares.length));
});

test('hotspots: gravação da lista recusada aparece como erro, não como sucesso', async () => {
  const w = mundo({ logado: DONO });
  const put = w.env.SPOT_KV.put;
  w.env.SPOT_KV.put = async (k, v) => { if (k === 'hs_semana') throw new Error('KV recusou'); return put(k, v) };
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error, 'nao_gravou');
});

test('hotspots: vídeo lido semanas atrás continua contando quando sai do feed', async () => {
  const w = mundo({ logado: DONO });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  // Agora o feed do Rio só mostra o vídeo da Bia (o da Ana "saiu").
  const f2 = async (u, init) => String(u).includes('CANAL_RIO') && String(u).includes('feeds')
    ? new Response(feed([{ id: 'v2aaaaaaaaa', titulo: 'Favoritos do chef Bia', desc: 'lista' }])) : w.fetchFalso(u, init);
  const r = await comFetch(f2, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  const rio = r.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares;
  assert.deepStrictEqual([rio[0].nome, rio[0].n], ["Galeto Sat's", 2]);
});

test('hotspots: a prévia da newsletter abre sem login, traz foto/preço/site e nunca quem indicou', async () => {
  const w = mundo({ logado: DONO });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  let detalhes = 0;
  const f2 = async (u, init) => {
    if (String(u).includes('places.googleapis.com/v1/places/gSats')) { detalhes++; return resp({ priceLevel: 'PRICE_LEVEL_MODERATE', priceRange: { startPrice: { units: '60' }, endPrice: { units: '100' } }, websiteUri: 'https://galetosats.com.br' }) }
    return w.fetchFalso(u, init);
  };
  const r = await comFetch(f2, async () => (await post(w.env, { op: 'previa' })).json());
  const rio = r.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares;
  assert.strictEqual(rio[0].nome, "Galeto Sat's");
  assert.strictEqual(rio[0].preco, 2);
  assert.deepStrictEqual([rio[0].precoDe, rio[0].precoAte], [60, 100]);
  assert.strictEqual(rio[0].site, 'https://galetosats.com.br');
  assert.ok(rio[0].foto.startsWith('/api/place-photo?ref='));
  assert.ok(!JSON.stringify(r).includes('"vozes"') && !JSON.stringify(r).includes('Bia'), 'quem indicou não sai');
  await comFetch(f2, () => post(w.env, { op: 'previa' }));
  assert.strictEqual(detalhes, 1, 'o detalhe do Google é buscado uma vez só');
});

test('hotspots: outro moderador (o Jezler) também mexe; quem não é moderador, não', async () => {
  const SOCIO = '00000000-0000-0000-0000-0000000000a5';
  const w = mundo({ logado: SOCIO, socio: SOCIO });
  const r = await comFetch(w.fetchFalso, () => onRequestGet({ env: w.env, request: new Request('https://x/api/hotspots', { headers: { Authorization: 'Bearer ' + TK } }) }));
  assert.strictEqual(r.status, 200);
  const fora = mundo({ logado: '00000000-0000-0000-0000-0000000000b6' });
  const r2 = await comFetch(fora.fetchFalso, () => onRequestGet({ env: fora.env, request: new Request('https://x/api/hotspots', { headers: { Authorization: 'Bearer ' + TK } }) }));
  assert.strictEqual(r2.status, 403);
  const { acharDono } = await import('../functions/api/_aviso-dono.js');
  const dono = await comFetch(w.fetchFalso, () => acharDono((c) => fetch('https://x' + c).then((x) => x.json()), {}));
  assert.strictEqual(dono.id, DONO, 'o aviso no celular continua indo pro dono');
});

test('hotspots: GET e tirar são só do dono', async () => {
  const w = mundo({ logado: '00000000-0000-0000-0000-000000000099' });
  const g = await comFetch(w.fetchFalso, () => onRequestGet({ env: w.env, request: new Request('https://x/api/hotspots', { headers: { Authorization: 'Bearer ' + TK } }) }));
  assert.strictEqual(g.status, 403);
  const t = await comFetch(w.fetchFalso, () => post(w.env, { op: 'tirar', chave: 'x' }, true));
  assert.strictEqual(t.status, 403);
});

// 18/12, o Lucas: "se eu quiser adicionar um restaurante que conheço e esteja
// em alta?". O dono põe; entra no topo da cidade, sem "Indicado por".
test('hotspots: o dono põe um lugar que conhece; entra no topo e fica nas rodadas', async () => {
  const w = mundo({ logado: DONO, trip: true });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  const anon = await comFetch(w.fetchFalso, () => post(w.env, { op: 'lugar_por', id: 'gEscolhidoRio1', cidade: 'Rio de Janeiro' }));
  assert.strictEqual(anon.status, 403, 'só o dono');
  const outra = await comFetch(w.fetchFalso, () => post(w.env, { op: 'lugar_por', id: 'gEscolhidoSP01', cidade: 'Rio de Janeiro' }, true));
  assert.strictEqual(outra.status, 400);
  assert.strictEqual((await outra.json()).error, 'outra_cidade');
  const e = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'lugar_por', id: 'gEscolhidoRio1', cidade: 'Rio de Janeiro' }, true)).json());
  const rio = () => JSON.parse(w.env.SPOT_KV.m.get('hs_semana')).listas.find((l) => l.cidade === 'Rio de Janeiro').lugares;
  const pos = () => rio().findIndex((x) => x.chave === 'g:gEscolhidoRio1');
  assert.ok(e.semana.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares.some((x) => x.nome === 'Casa Escolhida'), 'o estado devolvido já mostra');
  // Entra depois dos que têm 2+ vozes (21/12: o 1º não é regra).
  const cruzados = rio().filter((x) => !x.manual && !x.umaVoz).length;
  assert.strictEqual(pos(), cruzados);
  assert.strictEqual(rio()[pos()].manual, true);
  assert.ok(rio().length <= 5);
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  assert.ok(pos() >= 0, 'continua na rodada seguinte');
  // Publica com texto próprio e sem contagem de vozes.
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'publicar' }, true)).json());
  assert.strictEqual(r.ok, true);
  const ins = w.chamadas.escritas.filter((x) => x.metodo === 'POST' && x.u.includes('/spots')).flatMap((x) => x.corpo);
  const s = ins.find((x) => x.name === 'Casa Escolhida');
  assert.ok(s, 'publicado');
  assert.strictEqual(s.my_note, 'Em alta na cidade nas últimas semanas.');
  // Tirar um escolhido é de vez: sai da lista e não volta na rodada.
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'tirar', chave: 'g:gEscolhidoRio1' }, true));
  assert.ok(!rio().some((x) => x.chave === 'g:gEscolhidoRio1'));
  assert.deepStrictEqual(JSON.parse(w.env.SPOT_KV.m.get('hs_manuais')), []);
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  assert.ok(!rio().some((x) => x.chave === 'g:gEscolhidoRio1'), 'não volta');
});

test('hotspots: lista que ficou com 4 completa com o próximo da fila ao publicar e ao tirar', async () => {
  const w = mundo({ logado: DONO, trip: true });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  const sem = () => JSON.parse(w.env.SPOT_KV.m.get('hs_semana'));
  const rio = () => sem().listas.find((l) => l.cidade === 'Rio de Janeiro');
  const cheia = rio().lugares.map((x) => x.chave);
  assert.ok(cheia.length >= 2);
  // Simula o estrago de 21/12: a lista perdeu um lugar.
  const s = sem();
  s.listas.find((l) => l.cidade === 'Rio de Janeiro').lugares.pop();
  w.env.SPOT_KV.m.set('hs_semana', JSON.stringify(s));
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'publicar' }, true));
  assert.deepStrictEqual(rio().lugares.map((x) => x.chave).sort(), cheia.slice().sort(), 'publicar completou');
  // Tirar um puxa quem estiver na fila (aqui não tem mais ninguém: fica o que há).
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'tirar', chave: cheia[0] }, true));
  assert.ok(sem().tirados.includes(cheia[0]));
  assert.ok(rio().lugares.some((x) => x.chave === cheia[0]), 'o tirado fica pra Voltar');
});

test('hotspots: escolhidos ocupam o topo e a lista fica em 5', () => {
  const robo = [1, 2, 3, 4, 5].map((i) => ({ chave: 'g:r' + i, nome: 'R' + i, n: 2 }));
  const m = [{ cidade: 'São Paulo', item: lugarEscolhido({ id: 'gA', nome: 'A', endereco: 'x' }), em: AGORA },
    { cidade: 'São Paulo', item: lugarEscolhido({ id: 'r3', nome: 'R3 à mão', endereco: 'x' }), em: AGORA }];
  assert.deepStrictEqual(comEscolhidos(robo, m).map((x) => x.chave), ['g:r1', 'g:r2', 'g:r4', 'g:gA', 'g:r3'], 'depois dos cruzados, sem repetir e sem passar de 5');
  assert.deepStrictEqual(comEscolhidos(robo, []).map((x) => x.chave), robo.map((x) => x.chave));
  // Antes dos que só completam com 1 voz.
  const comUma = robo.slice(0, 3).concat([{ chave: 'g:u1', nome: 'U1', n: 1, umaVoz: true }]);
  assert.deepStrictEqual(comEscolhidos(comUma, m.slice(0, 1)).map((x) => x.chave), ['g:r1', 'g:r2', 'g:r3', 'g:gA', 'g:u1']);
  // 21/12: pôs um e tirou outro, a lista ficou com 4. Quem foi tirado não ocupa vaga.
  const v = comEscolhidos(robo, m.slice(0, 1), ['g:r2']);
  assert.strictEqual(v.filter((x) => x.chave !== 'g:r2').length, 5, 'cinco que saem');
  assert.ok(v.some((x) => x.chave === 'g:r2'), 'o tirado fica na lista pra Voltar');
});

test('hotspots: publicar fora de sexta 8h não faz nada; o dono publica e o tirado não entra', async () => {
  const w = mundo({ logado: DONO, trip: true, spotsAtuais: [{ id: '11111111-1111-1111-1111-111111111111', name: 'Velho', maps_url: 'https://maps.google.com/?cid=9' }] });
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'rodar' }, true));
  const semana = JSON.parse(w.env.SPOT_KV.m.get('hs_semana'));
  // Põe um segundo lugar na lista e tira ele.
  semana.listas[1].lugares.push({ chave: 'g:gFrente', nome: 'Bar da Frente', n: 2, g: lugarDoGoogle(GOOGLE['bar da frente'], 'Rio de Janeiro') });
  await w.env.SPOT_KV.put('hs_semana', JSON.stringify(semana));
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'tirar', chave: 'g:gFrente' }, true));

  if (!ehHoraDePublicar(new Date())) {
    const anon = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'publicar' })).json());
    assert.strictEqual(anon.pulou, 'fora_da_hora');
    // A rodada já gravou a base de indicações; publicar não escreveu nada.
    assert.strictEqual(w.chamadas.escritas.filter((e) => !e.u.includes('/rest/v1/indicacoes')).length, 0);
  }
  const r = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'publicar' }, true)).json());
  assert.strictEqual(r.ok, true);
  const ins = w.chamadas.escritas.find((e) => e.metodo === 'POST' && e.u.includes('/spots'));
  assert.deepStrictEqual(ins.corpo.map((s) => s.name), ["Galeto Sat's", "Restaurante da Ana"], 'o tirado (Bar da Frente) não entra');
  assert.strictEqual(ins.corpo[0].user_id, FONTE);
  assert.strictEqual(ins.corpo[0].status, 'want');
  assert.ok(!/Ana|Bia|Canal/.test(ins.corpo[0].my_note), 'nenhum nome de quem indicou');
  assert.ok(ins.corpo[0].photo_url.startsWith('/api/place-photo?ref=places%2FgSats'));
  const del = w.chamadas.escritas.find((e) => e.metodo === 'DELETE');
  assert.ok(del.u.includes('11111111-1111-1111-1111-111111111111'), 'o que saiu da lista sai da conta');
});

test('hotspots: peças', () => {
  assert.deepStrictEqual(jsonDepoisDe('x var ytInitialPlayerResponse = {"a":{"b":"}{"}};window.y=1', 'ytInitialPlayerResponse = '), { a: { b: '}{' } });
  assert.strictEqual(cidadeDaLista('rio'), 'Rio de Janeiro');
  assert.strictEqual(cidadeDaLista('SAO PAULO'), 'São Paulo');
  assert.strictEqual(cidadeDaLista('Lisboa'), '');
  assert.ok(ehPubliPeloTexto('valeu @marca #publidomoha'));
  assert.ok(!ehPubliPeloTexto('publicamos toda semana'));
  assert.strictEqual(ehHoraDePublicar(new Date('2026-10-30T11:05:00Z')), true);
  assert.strictEqual(ehHoraDePublicar(new Date('2026-10-30T10:59:00Z')), false);
  assert.strictEqual(ehHoraDePublicar(new Date('2026-10-29T21:00:00Z')), false);
  // 06/11: o GitHub chamou com 4h de atraso (sábado 00h UTC) e a lista não saiu.
  assert.strictEqual(ehHoraDePublicar(new Date('2026-11-07T00:01:50Z')), true);
  assert.strictEqual(ehHoraDePublicar(new Date('2026-11-07T12:00:00Z')), false);
  assert.strictEqual(ehHoraDePublicar(new Date('2026-11-06T08:53:00Z')), false, 'sexta de manhã é a hora da busca');
  assert.strictEqual(lugarDoGoogle({ id: 'x', formattedAddress: 'Curitiba - PR' }, 'Rio de Janeiro'), null, 'homônimo em outra cidade');
  assert.strictEqual(categoriaPelosTipos(['point_of_interest'], 'japanese_restaurant'), 'food');
  assert.strictEqual(categoriaPelosTipos(['hotel']), 'hotel');
  // Fonte que só cobre SP não conta no Rio; citação velha demais não conta.
  const v = citacoesValidas([
    { nome: 'A', cidade: 'Rio', voz: 'x', cidadesDaFonte: ['São Paulo'], data: HOJE },
    { nome: 'B', cidade: 'Rio', voz: 'x', cidadesDaFonte: [], data: '2020-01-01' },
    { nome: 'C', cidade: 'Rio', voz: 'x', cidadesDaFonte: [], data: HOJE }], AGORA);
  assert.deepStrictEqual(v.map((c) => c.nome), ['C']);
  // Recente pesa mais: dois lugares com 2 vozes, o mais novo vem antes.
  const velho = new Date(AGORA - 150 * 86400000).toISOString().slice(0, 10);
  const p = pontuar([
    { nome: 'Velho', cidade: 'Rio de Janeiro', voz: 'a', data: velho }, { nome: 'Velho', cidade: 'Rio de Janeiro', voz: 'b', data: velho },
    { nome: 'Novo', cidade: 'Rio de Janeiro', voz: 'a', data: HOJE }, { nome: 'Novo', cidade: 'Rio de Janeiro', voz: 'b', data: HOJE },
    { nome: 'Novo', cidade: 'Rio de Janeiro', voz: 'A', data: HOJE }], 'Rio de Janeiro', AGORA);
  assert.deepStrictEqual(p.map((x) => [x.nome, x.n]), [['Novo', 2], ['Velho', 2]], 'a mesma voz com outra caixa conta uma vez');
  const s = spotDoHotspot({ n: 3, nome: 'X', g: { nome: 'X', categoria: 'food', endereco: 'Rua', maps: 'm' } }, 'u', 't', 'Rio de Janeiro');
  assert.strictEqual(s.category, 'food');
  assert.strictEqual(s.my_note, 'Citado por 3 vozes da cena nas últimas semanas.');
});

test('hotspots: fonte que o código ganhou depois entra uma vez; a que o dono tira não volta', async () => {
  const w = mundo({ logado: DONO, semOferecer: true });
  const ver = () => comFetch(w.fetchFalso, async () => (await onRequestGet({ env: w.env, request: new Request('https://x/api/hotspots', { headers: { Authorization: 'Bearer ' + TK } }) })).json());
  const e1 = await ver();
  assert.strictEqual(e1.fontes.length, 2 + FONTES_DEPOIS.length);
  assert.ok(e1.fontes.some((f) => f.id === 'yt:CANAL_SP'), 'as que já estavam ficam');
  const tirada = FONTES_DEPOIS[0].id;
  const e2 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'fonte_tirar', id: tirada }, true)).json());
  assert.ok(!e2.fontes.some((f) => f.id === tirada));
  const e3 = await ver();
  assert.strictEqual(e3.fontes.length, 1 + FONTES_DEPOIS.length, 'não volta nem duplica');
  assert.strictEqual(new Set(FONTES_DEPOIS.map((f) => f.id)).size, FONTES_DEPOIS.length);
});

// Salvador (14/12): os curadores de lá estão no TikTok. O perfil barra robô;
// a página de incorporar perfil traz os vídeos recentes com a legenda.
test('hotspots: TikTok lido pela página de incorporar; Salvador é cidade', async () => {
  const id1 = ((BigInt(Date.parse('2026-12-09T12:00:00Z') / 1000) << 32n) + 7n).toString();
  const id2 = ((BigInt(Date.parse('2026-11-30T12:00:00Z') / 1000) << 32n) + 9n).toString();
  const h = '<html><script id="__FRONTITY_CONNECT_STATE__" type="application/json">'
    + JSON.stringify({ source: { data: { '/embed/@x': { userInfo: { nickname: 'X' }, videoList: [
      { id: id1, desc: 'Onde comer moqueca em Salvador? @kitandapituba | Rua X, 10' },
      { id: id2, desc: 'COXINHA POR R$10\ntrailer em Pituaçu' }, { id: id1, desc: 'repetido' }] } } } })
    + '</script></html>';
  const v = videosDoEmbedTiktok(h);
  assert.deepStrictEqual(v.map((x) => [x.chave, x.data, x.titulo]), [
    ['tt_' + id1, '2026-12-09', 'Onde comer moqueca em Salvador? @kitandapituba'],
    ['tt_' + id2, '2026-11-30', 'COXINHA POR R$10']]);
  assert.match(v[0].texto, /Rua X, 10/);
  assert.deepStrictEqual(videosDoEmbedTiktok('<html>Please wait...</html>'), [], 'desafio anti-robô: nada, sem quebrar');
  assert.strictEqual(cidadeDaLista('Salvador, BA'), 'Salvador');
  assert.strictEqual(cidadeDaLista('SSA'), 'Salvador');
  assert.strictEqual(cidadeDaLista('El Salvador'), '', 'o país não é a cidade');
  // Link do TikTok colado na página de aprovar vira fonte do perfil.
  const w = mundo({ logado: DONO });
  const e = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'fonte_por', endereco: 'https://www.tiktok.com/@ComerEmSSA/video/7717413253864787207', cidades: ['Salvador'] }, true)).json());
  const f = e.fontes.find((x) => x.id === 'tt:comeremssa');
  assert.ok(f && f.tipo === 'tiktok' && f.perfil === 'comeremssa');
  assert.deepStrictEqual(f.cidades, ['Salvador']);
  assert.ok(e.cidades.includes('Salvador'), 'a página de aprovar oferece a cidade nova');
});

test('hotspots: fonte reprovada sai da lista guardada uma vez; colada de novo pelo dono, fica', async () => {
  const w = mundo({ logado: DONO });
  const fora = FONTES_FORA[0];
  const por = () => w.env.SPOT_KV.m.set('hs_fontes', JSON.stringify(JSON.parse(w.env.SPOT_KV.m.get('hs_fontes')).concat([{ id: fora, tipo: 'youtube', canal: 'X', nome: 'Fora', cidades: [] }])));
  const ver = () => comFetch(w.fetchFalso, async () => (await onRequestGet({ env: w.env, request: new Request('https://x/api/hotspots', { headers: { Authorization: 'Bearer ' + TK } }) })).json());
  por();
  const e1 = await ver();
  assert.ok(!e1.fontes.some((f) => f.id === fora), 'saiu');
  assert.strictEqual(e1.fontes.length, 2);
  assert.ok(!FONTES_DEPOIS.some((f) => f.id === fora), 'e não é oferecida de novo');
  por();
  assert.ok((await ver()).fontes.some((f) => f.id === fora), 'o dono pôs de volta: fica');
});

test('vitrine antiga ganha a conta de perfis sem nome de ninguém', () => {
  const vit = { listas: [{ cidade: 'São Paulo', lugares: [{ id: 'g1', nome: 'A' }, { id: 'g2', nome: 'B' }, { id: 'g3', nome: 'C', n: 4 }] }] };
  const semana = { listas: [{ cidade: 'São Paulo', lugares: [{ g: { id: 'g1' }, n: 6, vozes: ['Fulano'] }, { g: { id: 'g3' }, n: 9 }] }] };
  const v = comVozes(vit, semana);
  assert.deepEqual(v.listas[0].lugares.map((x) => x.n), [6, 0, 4]);
  assert.ok(!JSON.stringify(v).includes('Fulano'));
  assert.deepEqual(comVozes({ listas: [{ lugares: [{ id: 'g1' }] }] }, null).listas[0].lugares[0].n, 0);
});

test('hotspots: uma fonte é uma voz; hotel não entra; capa de notícia não faz Hotspot sozinha', () => {
  const c = (nome, voz, fonte, mais) => Object.assign({ nome, voz, fonte, cidade: 'São Paulo', data: HOJE, g: { id: 'g' + nome, nome, categoria: 'food' } }, mais || {});
  // 18/11: o mesmo canal saiu com dois nomes de voz (canal e apresentador) e o lugar foi a 1º com "2 vozes".
  const mesmoCanal = [c('Do Jorge', 'Diários Gastronômicos', 'yt:D'), c('Do Jorge', 'Marcelo', 'yt:D')];
  assert.deepStrictEqual(pontuar(mesmoCanal, 'São Paulo', AGORA), []);
  assert.strictEqual(pontuar(mesmoCanal, 'São Paulo', AGORA, 1)[0].n, 1);
  // A série de chefs: a mesma fonte, vozes diferentes.
  const serie = [c('Mocotó', 'Chef A', 'yt:pl:F', { variasVozes: true }), c('Mocotó', 'Chef B', 'yt:pl:F', { variasVozes: true })];
  assert.strictEqual(pontuar(serie, 'São Paulo', AGORA)[0].n, 2);
  // Hotel fica fora mesmo com duas fontes.
  const hotel = [c('Rosewood', 'X', 'yt:A', { g: { id: 'gR', nome: 'Rosewood', categoria: 'hotel' } }), c('Rosewood', 'Y', 'yt:B', { g: { id: 'gR', nome: 'Rosewood', categoria: 'hotel' } })];
  assert.deepStrictEqual(pontuar(hotel, 'São Paulo', AGORA, 1), []);
  // Duas capas de notícia: não. Um curador + uma capa: sim, 2 vozes.
  assert.deepStrictEqual(pontuar([c('Donuts', 'Veja', 'pg:V', { noticia: true }), c('Donuts', 'Folha', 'pg:F', { noticia: true })], 'São Paulo', AGORA), []);
  assert.deepStrictEqual(pontuar([c('Donuts', 'Veja', 'pg:V', { noticia: true })], 'São Paulo', AGORA, 1), []);
  assert.strictEqual(pontuar([c('Metzi', 'Neto', 'yt:N'), c('Metzi', 'Veja', 'pg:V', { noticia: true })], 'São Paulo', AGORA)[0].n, 2);
  // Quem completa a lista com uma voz é o mais recente, não o primeiro do alfabeto.
  const velho = new Date(AGORA - 10 * 86400000).toISOString().slice(0, 10);
  const l = montarLista([c('Ajissai', 'A', 'yt:A', { data: velho }), c('Zeca', 'B', 'yt:B')], 'São Paulo', AGORA);
  assert.deepStrictEqual(l.map((x) => x.nome), ['Zeca', 'Ajissai']);
  // As marcas saem do código quando a lista guardada não tem.
  assert.deepStrictEqual(jeitoDaFonte({ id: 'pg:vejasp-comer-e-beber' }), { variasVozes: false, noticia: true, vozDe: '' });
  assert.deepStrictEqual(jeitoDaFonte({ id: 'yt:pl:QUALQUER', playlist: 'QUALQUER' }), { variasVozes: true, noticia: false, vozDe: '' });
  assert.deepStrictEqual(jeitoDaFonte({ id: 'yt:UCKPsOdkRBBg9AxWNA0wd6sA', canal: 'x' }), { variasVozes: false, noticia: false, vozDe: '' });
  // O crítico e a capa da mesma casa são UMA voz — e, por ele, não é só notícia.
  const casa = jeitoDaFonte({ id: 'pg:vejasp-lorencato' });
  assert.strictEqual(casa.vozDe, 'pg:vejasp-comer-e-beber');
  const veja = [c('Fisga', 'Veja', 'pg:vejasp-comer-e-beber', { noticia: true }), c('Fisga', 'Lorençato', 'pg:vejasp-lorencato', casa)];
  assert.deepStrictEqual(pontuar(veja, 'São Paulo', AGORA), []);
  assert.strictEqual(pontuar(veja, 'São Paulo', AGORA, 1)[0].n, 1);
  assert.strictEqual(pontuar(veja.slice().reverse(), 'São Paulo', AGORA, 1)[0].n, 1);
  assert.ok(!FONTES_DEPOIS.some((x) => FONTES_FORA.includes(x.id)));
});

// 08/12, o Lucas: "o 1º de São Paulo é sempre o mesmo". Três regras seguravam o topo.
test('hotspots: o topo esfria — voz perde força toda semana, a ordem é só dos pontos, página não renova a data', () => {
  const dia = (n) => new Date(AGORA - n * 86400000).toISOString().slice(0, 10);
  const c = (nome, voz, fonte, dias, mais) => Object.assign({ nome, voz, fonte, cidade: 'São Paulo', data: dia(dias), g: { id: 'g' + nome, nome, categoria: 'food' } }, mais || {});
  // O peso cai de uma sexta pra outra (antes: cheio por 45 dias).
  assert.ok(pesoDaData(dia(7), AGORA) < pesoDaData(dia(0), AGORA));
  assert.ok(Math.abs(pesoDaData(dia(21), AGORA) - 0.5) < 0.03);
  assert.ok(pesoDaData(dia(-2), AGORA) <= 1, 'data no futuro não passa de 1');
  // Rio de 04/12: 4 vozes de dois meses atrás não seguram o 1º contra 2 vozes da semana.
  const p = pontuar([c('Consagrado', 'a', 'yt:A', 60), c('Consagrado', 'b', 'yt:B', 60), c('Consagrado', 'd', 'yt:D', 60), c('Consagrado', 'e', 'yt:E', 60),
    c('Novidade', 'a', 'yt:A', 2), c('Novidade', 'b', 'yt:B', 3)], 'São Paulo', AGORA);
  assert.deepStrictEqual(p.map((x) => x.nome), ['Novidade', 'Consagrado']);
  // São Paulo de 04/12: um único lugar com 2 vozes. Fresco, é o 1º; cinco semanas
  // depois, sem citação nova, o lugar citado nesta semana passa na frente.
  const unico = (idade) => montarLista([c('Unico', 'a', 'yt:A', idade), c('Unico', 'b', 'yt:B', idade), c('Fresco', 'd', 'yt:D', 1)], 'São Paulo', AGORA).map((x) => x.nome);
  assert.deepStrictEqual(unico(3), ['Unico', 'Fresco']);
  assert.deepStrictEqual(unico(35), ['Fresco', 'Unico']);
  // Quem completa com uma voz continua marcado pra página de aprovar.
  assert.strictEqual(montarLista([c('Unico', 'a', 'yt:A', 35), c('Unico', 'b', 'yt:B', 35), c('Fresco', 'd', 'yt:D', 1)], 'São Paulo', AGORA)[0].umaVoz, true);
  // A página relida hoje não rejuvenesce o lugar que já estava nela há 40 dias;
  // o que entrou hoje é de hoje; vídeo citando de novo continua valendo o novo.
  const cit = primeiraVezNaPagina([
    c('Antigo', 'Guia', 'pg:G', 40, { pagina: true }), c('Antigo', 'Guia', 'pg:G', 0, { pagina: true }), c('Chegou', 'Guia', 'pg:G', 0, { pagina: true }),
    c('Antigo', 'Outro guia', 'pg:O', 0, { pagina: true }), c('Antigo', 'Canal', 'yt:C', 40), c('Antigo', 'Canal', 'yt:C', 0)]);
  assert.deepStrictEqual(cit.map((x) => x.data), [dia(40), dia(40), dia(0), dia(0), dia(40), dia(0)]);
});

// 08/12, o Lucas: "todos lugares devem ser trocados semanalmente".
test('hotspots: a lista troca inteira — quem estava na última publicada não volta; quem saiu antes só completa', () => {
  const c = (nome, voz, fonte) => ({ nome, voz, fonte, cidade: 'São Paulo', data: HOJE, g: { id: nome, nome, categoria: 'food' } });
  const sem = 7 * 86400000;
  const cit = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((n) => c(n, 'v' + n, 'yt:' + n)).concat([c('A', 'outra', 'yt:Z')]);
  // A (2 vozes, o mais forte) e B estavam na lista da semana passada: fora os dois.
  const l = montarLista(cit, 'São Paulo', AGORA, { 'g:A': AGORA - sem, 'g:B': AGORA - sem }).map((x) => x.nome);
  assert.deepStrictEqual(l.slice().sort(), ['C', 'D', 'E', 'F', 'G']);
  // C saiu há 3 semanas: fica de fora enquanto houver lugar novo pra fechar os 5...
  const saiu = { 'g:A': AGORA - sem, 'g:B': AGORA - sem, 'g:C': AGORA - 3 * sem };
  assert.deepStrictEqual(montarLista(cit, 'São Paulo', AGORA, saiu).map((x) => x.nome).sort(), ['C', 'D', 'E', 'F', 'G']);
  // ...e, havendo, nem ele entra.
  const mais = cit.concat([c('H', 'vH', 'yt:H')]);
  assert.deepStrictEqual(montarLista(mais, 'São Paulo', AGORA, saiu).map((x) => x.nome).sort(), ['D', 'E', 'F', 'G', 'H']);
  // Só tem repetido da última lista: a lista sai vazia de repetido (menor), nunca com ele.
  assert.deepStrictEqual(montarLista(cit.slice(0, 2), 'São Paulo', AGORA, { 'g:A': AGORA - sem, 'g:B': AGORA - sem }), []);
});

test('hotspots: publicar anota o que saiu e a rodada seguinte não repete nenhum', async () => {
  const w = mundo({ logado: DONO, trip: true });
  const r1 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  const antes = r1.listas.flatMap((l) => l.lugares.map((x) => x.chave));
  assert.ok(antes.length >= 3);
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'tirar', chave: 'g:gAna' }, true));
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'publicar' }, true));
  const saiu = JSON.parse(w.env.SPOT_KV.m.get('hs_ja_saiu'));
  assert.deepStrictEqual(Object.keys(saiu).sort(), antes.filter((k) => k !== 'g:gAna').sort(), 'o tirado pelo dono não foi publicado: não conta como já saiu');
  // Publicar de novo a mesma semana não cria uma "lista anterior" a mais.
  await comFetch(w.fetchFalso, () => post(w.env, { op: 'publicar' }, true));
  assert.strictEqual(new Set(Object.values(JSON.parse(w.env.SPOT_KV.m.get('hs_ja_saiu')))).size, 1);
  const r2 = await comFetch(w.fetchFalso, async () => (await post(w.env, { op: 'rodar' }, true)).json());
  const depois = r2.listas.flatMap((l) => l.lugares.map((x) => x.chave));
  assert.deepStrictEqual(depois.filter((k) => saiu[k]), [], 'nenhum lugar da lista publicada volta na seguinte');
  // Antes de a anotação existir (até 08/12), vale a lista que está no ar: a vitrine.
  const v = mundo({ logado: DONO, kv: [['hs_vitrine', JSON.stringify({ v: 2, criada: 5, listas: [{ cidade: 'Rio de Janeiro', lugares: [{ id: 'gSats', nome: "Galeto Sat's" }] }] })]] });
  const r3 = await comFetch(v.fetchFalso, async () => (await post(v.env, { op: 'rodar' }, true)).json());
  assert.ok(!r3.listas.flatMap((l) => l.lugares.map((x) => x.chave)).includes('g:gSats'));
});

import { resumirWikidata } from '../functions/api/pais.js';
test('resumo do país junta as linhas do Wikidata', () => {
  const L = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  const r = resumirWikidata([
    L({ capL: 'Lisboa', coord: 'Point(-9.15 38.72)', pop: '10300000', lingL: 'português', cod: 'EUR' }),
    L({ capL: 'Lisboa', pop: '10347892', lingL: 'mirandês' }),
  ]);
  assert.deepEqual(r, { capital: 'Lisboa', lat: 38.72, lng: -9.15, habitantes: 10347892, linguas: ['português', 'mirandês'], moeda: 'EUR' });
  assert.equal(resumirWikidata([]), null);
});

import { lerEntendimento, lugaresDoGoogle, niveisDoPreco } from '../functions/api/busca-ia.js';
test('busca com IA: entendimento conferido, preço vira faixa do Google, caro demais sai', () => {
  assert.equal(lerEntendimento({ consulta: '' }), null);
  const e = lerEntendimento({ etiquetas: ['Japonês', 'Itaim', 'Até R$ 100', 'x', 'y'], consulta: 'restaurante japonês', lugar: 'Itaim Bibi', perto: false, categoria: 'zzz', preco_max: 100 });
  assert.equal(e.etiquetas.length, 4); assert.equal(e.categoria, 'food'); assert.equal(e.preco_max, 100);
  assert.deepEqual(niveisDoPreco(100), ['PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE']);
  assert.equal(niveisDoPreco(0), null);
  const l = lugaresDoGoogle([
    { id: 'a', displayName: { text: 'Barato' }, priceRange: { startPrice: { units: '50' }, endPrice: { units: '90' } } },
    { id: 'b', displayName: { text: 'Caro' }, priceRange: { startPrice: { units: '200' } } },
    { id: 'c', displayName: { text: 'Sem preço' } }
  ], e);
  assert.deepEqual(l.map((x) => x.nome), ['Barato', 'Sem preço']);
});
