// O MAPA DO EXPLORAR RODANDO AQUI (24/12).
//
//   node ferramentas/explorar-mapa.mjs            → fotos em %TEMP%/explorar-*.png
//   SAIDA=pasta node ferramentas/explorar-mapa.mjs
//
// A chave do mapa só vale em meuspot.app, então o Explorar nunca abriu fora do
// app. Aqui o Chrome do teste recebe um google.maps de mentira
// (mapa-de-mentira.js) e banco, busca e fotos falsos: o código de VERDADE do
// app desenha os pinos, agrupa, enquadra e abre a folha. Serve pra ver o
// desenho a 390 px e pra pegar erro de JavaScript; as ruas do Google e o gesto
// do dedo no mapa só no iPhone.
// Sai com erro se houver erro de JavaScript ou se uma conferência falhar.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { RAIZ, carregarPuppeteer, acharChrome, TEMP } from './_base-de-teste.mjs';

const puppeteer = carregarPuppeteer();
const SAIDA = process.env.SAIDA || TEMP;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  let arq = path.join(RAIZ, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(arq).pipe(res);
});
await new Promise((ok) => srv.listen(0, ok));
const SITE = 'http://localhost:' + srv.address().port;

// ── a cena: Pinheiros, com amigos, os seus e sugestões ──
const C = { lat: -23.5665, lng: -46.69 };
const EU = '00000000-0000-0000-0000-0000000000e1';
const GENTE = { ana: ['00000000-0000-0000-0000-0000000000a1', 'Ana Ribeiro'], rafa: ['00000000-0000-0000-0000-0000000000b1', 'Rafa Mendes'], ju: ['00000000-0000-0000-0000-0000000000c1', 'Ju Prado'], malu: ['00000000-0000-0000-0000-0000000000d1', 'Malu Dias'] };
const foto = (n) => SITE + '/fotos-cozinha/' + n + '.jpg';
const DB = {
  profiles: [{ id: EU, display_name: 'Lucas Patriarcha', username: 'lucas', home_city: 'São Paulo', home_country: 'Brasil' }]
    .concat(Object.entries(GENTE).map(([u, [id, nome]]) => ({ id, display_name: nome, username: u }))),
  follows: Object.values(GENTE).map(([id], i) => ({ id: 'f' + i, follower_id: EU, following_id: id, status: 'accepted' })),
  trips: [{ id: 't-eu', user_id: EU, name: 'São Paulo', destinations: ['Brasil'], dates: '__casa__', status: 'planning', initial_city: 'São Paulo', created_at: '2026-09-02' }]
    .concat(Object.entries(GENTE).map(([u, [id]]) => ({ id: 't-' + u, user_id: id, name: 'São Paulo', destinations: ['Brasil'], dates: '__casa__', status: 'planning', initial_city: 'São Paulo', created_at: '2026-08-01' }))),
  spots: [], spot_comments: [], cidades_visitadas: []
};
// O endereço é o que o Google escreve ("rua, número - bairro, cidade"): é dele que a lista tira o bairro.
const BAIRRO = { 'Carlos Pizza': 'Vila Madalena', 'Jiquitaia': 'Bela Vista', 'A Casa do Porco': 'República', 'Z Deli': 'Jardim Paulista' };
let nSpot = 0;
function spot(quem, nome, dLat, dLng, fotoNome, status, nota, frase) {
  const dono = quem === 'eu' ? EU : GENTE[quem][0];
  DB.spots.push({ id: 'sp' + (++nSpot), user_id: dono, trip_id: 't-' + quem, name: nome, category: 'food', city: 'São Paulo', country: 'Brasil',
    address: 'R. dos Pinheiros, ' + (100 + nSpot) + ' - ' + (BAIRRO[nome] || 'Pinheiros') + ', São Paulo - SP, 05422-000, Brasil', lat: C.lat + dLat, lng: C.lng + dLng, photo_url: foto(fotoNome), status,
    my_rating: nota || null, my_review: frase || null, created_at: '2026-10-0' + (1 + nSpot % 8) });
}
spot('ana', 'Bar Léo', 0.003, -0.002, 'bar', 'been', 4.5, 'O chope mais bem tirado da cidade.'); spot('rafa', 'Bar Léo', 0.003, -0.002, 'bar', 'been', 4);
spot('rafa', 'Shin-Zushi', 0.004, 0.0015, 'japonesa', 'been', 5, 'Senta no balcão e pede o omakase.'); spot('ju', 'Shin-Zushi', 0.004, 0.0015, 'japonesa', 'want');
spot('malu', 'Le Jazz', 0.0034, 0.0024, 'carne', 'been', 4, 'Steak tartare e uma taça.');
spot('ju', 'Tappo Trattoria', 0.0002, 0.0002, 'italiana', 'want');
spot('ana', 'Coffee Lab', -0.0028, -0.0022, 'cafe', 'been', 4.5); spot('ju', 'Coffee Lab', -0.0028, -0.0022, 'cafe', 'been', 4.5, 'O melhor coado de São Paulo.'); spot('malu', 'Coffee Lab', -0.0028, -0.0022, 'cafe', 'been', 4);
spot('malu', 'Veridiana', -0.0045, 0.0018, 'pizza', 'been', 4, 'Pede a de abobrinha.'); spot('ana', 'Veridiana', -0.0045, 0.0018, 'pizza', 'want');
spot('rafa', 'Pirajá', 0.001, -0.0034, 'bar', 'want'); spot('ana', 'Pirajá', 0.001, -0.0034, 'bar', 'want');
spot('rafa', 'Carlos Pizza', 0.009, -0.006, 'pizza', 'been', 4.5); spot('ana', 'Jiquitaia', -0.011, 0.007, 'brasileira', 'been', 4.5); spot('ju', 'A Casa do Porco', -0.004, 0.012, 'carne', 'been', 5);
spot('eu', 'Futuro Refeitório', 0.0006, 0.0006, 'vegetariana', 'been', 4); spot('eu', 'Maní', -0.001, 0.003, 'brasileira', 'been', 4.5); spot('eu', 'Z Deli', -0.008, -0.009, 'hamburguer', 'want');

let semente = 77; const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 };
const NOMES = ['Veloso', 'Bráz', 'Consulado Mineiro', 'Balcão', 'Feed', 'Tan Tan', 'Guilhotina', 'Astor', 'Fitó', 'Corrutela', 'Bona', 'Arturito', 'Chou', 'Nelita', 'Kotori', 'Hira', 'Cais', 'Petí', 'Borgo', 'Lita'];
const SUGESTOES = NOMES.map((n, i) => ({ id: 'g' + i, displayName: { text: n }, formattedAddress: 'Rua 2, ' + (100 + i) + ' - Pinheiros, São Paulo - SP, Brasil', types: ['restaurant', 'food'], primaryType: 'restaurant',
  addressComponents: [{ types: ['sublocality'], longText: 'Pinheiros', shortText: 'Pinheiros' }, { types: ['locality'], longText: 'São Paulo', shortText: 'São Paulo' }, { types: ['country'], longText: 'Brasil', shortText: 'BR' }],
  location: { latitude: C.lat + (acaso() - 0.5) * 0.013, longitude: C.lng + (acaso() - 0.5) * 0.011 }, rating: Math.round((4.3 + acaso() * 0.5) * 10) / 10, userRatingCount: 200 + i * 37,
  photos: [{ name: 'places/g' + i + '/photos/p1', authorAttributions: [{ displayName: 'Autor' }] }] }));

function filtra(tab, qs) {
  let l = (DB[tab] || []).slice();
  for (const [k, v] of new URLSearchParams(qs)) {
    if (['select', 'order', 'limit', 'offset', 'or'].includes(k)) continue;
    const m = String(v).match(/^(eq|in|cs)\.(.*)$/); if (!m) continue;
    if (m[1] === 'eq') l = l.filter((r) => String(r[k]) === m[2]);
    if (m[1] === 'in') { const ids = m[2].replace(/[()"]/g, '').split(','); l = l.filter((r) => ids.includes(String(r[k]))) }
    if (m[1] === 'cs') { const x = m[2].replace(/[{}"]/g, ''); l = l.filter((r) => (r[k] || []).includes(x)) }
  }
  if (tab === 'follows') l = DB.follows;
  return l;
}

const b = await puppeteer.launch({ executablePath: acharChrome() });
const pg = await b.newPage(); await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await pg.evaluateOnNewDocument((lang) => { try { localStorage.setItem('spot_idioma', lang) } catch (e) {} }, process.env.IDIOMA || 'pt');
const erros = []; let passo = 'abrir';
pg.on('pageerror', (e) => erros.push('[' + passo + '] ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push('[' + passo + '] console: ' + m.text().slice(0, 240)) });
await pg.setRequestInterception(true);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const json = (r, o, s) => r.respond({ status: s || 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(o) });
pg.on('request', (r) => {
  const u = r.url();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS });
  if (u.includes('maps.googleapis.com/maps/api/js')) return r.respond({ status: 200, contentType: 'text/javascript', headers: CORS, body: fs.readFileSync(path.join(RAIZ, 'ferramentas', 'mapa-de-mentira.js'), 'utf8') });
  const rest = u.match(/supabase\.co\/rest\/v1\/([a-z_]+)\??(.*)$/);
  if (rest) {
    if (r.method() === 'POST' && rest[1] === 'spots') { const corpo = JSON.parse(r.postData() || '{}'); const linha = Object.assign({ id: 'n' + Math.random().toString(16).slice(2, 8), created_at: new Date().toISOString() }, corpo); DB.spots.push(linha); return json(r, [linha], 201) }
    if (r.method() === 'PATCH') { const l = filtra(rest[1], rest[2]); let corpo = {}; try { corpo = JSON.parse(r.postData() || '{}') } catch (e) {} l.forEach((x) => Object.assign(x, corpo)); return json(r, l) }
    if (r.method() !== 'GET') return json(r, []);
    return json(r, filtra(rest[1], rest[2]));
  }
  if (/supabase\.co\/(auth|storage)/.test(u)) return json(r, {});
  if (u.includes('/api/mapa-chave')) return json(r, { configurado: true, chave: 'de-mentira' });
  if (u.includes('/api/place-photo') || u.includes('/api/foto')) return r.respond({ status: 200, contentType: 'image/jpeg', headers: CORS, body: fs.readFileSync(path.join(RAIZ, 'fotos-cozinha', 'todas.jpg')) });
  if (u.includes('/api/places')) return json(r, { places: SUGESTOES });
  if (u.includes('/api/')) return json(r, {});
  r.continue();
});

const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const falhas = [];
const confere = (nome, ok, detalhe) => { console.log((ok ? '  ok   ' : '  FALHA ') + nome + (detalhe ? '  ' + detalhe : '')); if (!ok) falhas.push(nome) };
// Avisos de primeira vez (localização, dica da aba) sobem sozinhos e cobrem a tela: fecha o que não é o assunto da foto.
const fechaAvisos = (manter) => pg.evaluate((manter) => { document.querySelectorAll('.overlay.show').forEach((o) => { if (o.id !== manter) { try { closeOv(o.id) } catch (e) { o.classList.remove('show') } } }) }, manter || '');
async function fotografa(nome, manter) { passo = nome; await fechaAvisos(manter); await dorme(700); await pg.screenshot({ path: path.join(SAIDA, 'explorar-' + nome + '.png') }); console.log('foto', nome) }

await pg.goto(SITE + '/index.html'); await dorme(2000);
passo = 'entrar';
await pg.evaluate(async (EU) => { window.talvezPedirLocal = async () => {}; window.ensureToken = async () => 'tk'; S.user = { id: EU, email: 'l@x.z', user_metadata: { full_name: 'Lucas Patriarcha' } }; await fetchOwnProfile(true); goTo('dashboard'); await loadDashboard() }, EU);
await dorme(1500);
passo = 'abrir o explorar';
await pg.evaluate((C) => {
  window.__spotAqui = { lat: C.lat - 0.0038, lng: C.lng + 0.0002 };
  try { localStorage.setItem(AQUI_GUARDADO, JSON.stringify({ cidade: 'São Paulo', lat: window.__spotAqui.lat, lng: window.__spotAqui.lng, t: Date.now() })) } catch (e) {}
  goTo('explore'); loadExplore();
}, C);
await dorme(3500);
await fechaAvisos(); await dorme(400);
const pronto = await pg.evaluate(() => ({ mapa: !!EXM.mapa, itens: EXM.todos.length, amigos: EXM.todos.filter((x) => x.tipo === 'amigo').length, google: EXM.todos.filter((x) => x.tipo === 'google').length, parada: EXM.parada, zoom: EXM.mapa && EXM.mapa.getZoom() }));
console.log(JSON.stringify(pronto));
confere('o mapa abriu', pronto.mapa);
confere('tem amigos e sugestões', pronto.amigos >= 5 && pronto.google >= 10, pronto.amigos + ' amigos, ' + pronto.google + ' sugestões');
await fotografa('1-abriu');

// rua: perto o bastante pros nomes aparecerem
const ir = (z, dLat, dLng) => pg.evaluate((C, z, dLat, dLng) => { EXM.pessoaMexeu = false; EXM.renovarVista = true; EXM.mapa.setCenter({ lat: C.lat + dLat, lng: C.lng + dLng }); EXM.mapa.setZoom(z) }, C, z, dLat || 0, dLng || 0);
await ir(16, 0.0002, 0); await fotografa('2-rua');
await ir(15, 0, 0); await fotografa('3-rua-mais-longe');
await ir(13, 0, 0.002); await fotografa('4-bairro');

// tocar num pino abre a prévia; fechar volta pro mapa
await ir(16, 0.0002, 0); await dorme(500);
passo = 'tocar no pino';
const tocou = await pg.evaluate(() => { const it = EXM.todos.find((x) => x.nome === 'Bar Léo'); if (!it) return false; exmSelecionarItem(it); return true });
confere('achou o Bar Léo pra tocar', tocou);
await fotografa('5-previa');
confere('prévia aberta', await pg.evaluate(() => EXM.parada === 'previa' && !!document.querySelector('.exm-previa')));
await pg.evaluate(() => exmFecharPrevia()); await fotografa('6-fechou-a-previa');

// a lista (28/12): o botão vira a tela em lista e volta como Mapa
passo = 'lista';
await ir(16, 0.0002, 0); await dorme(600);
await pg.evaluate(() => document.getElementById('exmListaBt').click());
await fotografa('7-lista');
const lista = await pg.evaluate(() => {
  const t = document.getElementById('exmTela'), q = (s) => [...t.querySelectorAll(s)];
  const primeiro = t.querySelector('.exm-cartao, .exm-linha, .exm-rotb');
  return { aberta: !!EXM.lista && document.getElementById('explore').classList.contains('exm-lista'), botao: document.getElementById('exmListaBt').textContent.trim(),
    cartoes: q('.exm-cartao').length, linhas: q('.exm-linha').length, comCidade: q('.exm-meta').filter((e) => /São Paulo/.test(e.textContent)).length,
    titulo: q('h2').length, rola: t.scrollHeight > t.clientHeight + 40, visivel: getComputedStyle(t).visibility === 'visible',
    folga: primeiro ? Math.round(primeiro.getBoundingClientRect().top - document.getElementById('exmTopo').getBoundingClientRect().bottom) : -99,
    recado: document.getElementById('exmRecado').classList.contains('on') };
});
console.log(JSON.stringify(lista));
confere('o botão Lista abre a lista na tela', lista.aberta && lista.visivel);
confere('o mesmo botão vira Mapa', /^(Mapa|Map)$/.test(lista.botao), lista.botao);
confere('tem foto grande e linhas', lista.cartoes >= 2 && lista.linhas >= 5, lista.cartoes + ' fotos grandes, ' + lista.linhas + ' linhas');
confere('nenhuma linha repete a cidade', lista.comCidade === 0, lista.comCidade + ' linhas com a cidade');
confere('sem título com o nome do lugar', lista.titulo === 0);
confere('a lista rola', lista.rola);
confere('a lista começa embaixo do campo, sem encostar', lista.folga >= 8 && lista.folga <= 40, lista.folga + ' px');
confere('sem recado do mapa por cima da lista', !lista.recado);

passo = 'salvar pelo +';
const antes = await pg.evaluate(() => {
  const t = document.getElementById('exmTela'), todas = [...t.querySelectorAll('.exm-linha')];
  const i = todas.findIndex((e) => e.querySelector('.exm-maisbt') && !e.querySelector('.exm-avs18'));
  if (i < 0) return null;
  const nome = todas[i].querySelector('.exm-nome').textContent;
  todas[i].scrollIntoView({ block: 'center' }); todas[i].querySelector('.exm-maisbt').click();
  return { nome, pos: i };
});
await dorme(1800);
const depois = antes && await pg.evaluate((nome) => {
  const todas = [...document.querySelectorAll('#exmTela .exm-linha')], i = todas.findIndex((e) => e.querySelector('.exm-nome').textContent === nome);
  return { pos: i, marcado: i >= 0 && !!todas[i].querySelector('.exm-ja.agora'), salvo: allSpotsFlat().some((x) => x.name === nome && x.status === 'want') };
}, antes.nome);
console.log(JSON.stringify({ antes, depois }));
confere('o + salva em Quero ir', !!depois && depois.salvo);
confere('a linha salva fica onde estava, com o ✓', !!depois && depois.marcado && depois.pos === antes.pos, depois ? 'era ' + antes.pos + ', ficou ' + depois.pos : '');
await fotografa('8-lista-salvou');

passo = 'prévia por cima da lista';
await pg.evaluate(() => { const t = document.getElementById('exmTela'); t.scrollTop = 0; t.querySelector('.exm-cartao').click() });
await fotografa('9-previa-na-lista');
confere('tocar num lugar sobe a prévia por cima da lista', await pg.evaluate(() => EXM.parada === 'previa' && !!EXM.lista && !!document.querySelector('.exm-previa')));
confere('com a prévia aberta a lista escurece atrás, sem deixar o mapa aparecer', await pg.evaluate(() => { const c = getComputedStyle(document.getElementById('exmTela')); return /brightness/.test(c.filter) && Number(c.opacity) === 1 }));
// tocar na lista apagada fecha a prévia (e não abre outra)
await pg.evaluate(() => document.querySelector('#exmTela .exm-linha, #exmTela .exm-cartao').click()); await dorme(500);
confere('tocar na lista apagada fecha a prévia', await pg.evaluate(() => EXM.sel < 0 && EXM.parada === 'peek' && !!EXM.lista));
await pg.evaluate(() => document.querySelector('#exmTela .exm-cartao').click()); await dorme(700);
await pg.evaluate(() => exmFecharPrevia()); await dorme(500);
confere('fechar a prévia deixa a lista', await pg.evaluate(() => !!EXM.lista && EXM.parada === 'peek' && document.querySelectorAll('#exmTela .exm-linha').length > 0));
await pg.evaluate(() => { const t = document.getElementById('exmTela'); t.scrollTop = t.scrollHeight }); await fotografa('10-lista-fim');

passo = 'voltar pro mapa';
await pg.evaluate(() => document.getElementById('exmListaBt').click()); await dorme(900);
confere('o botão Mapa volta pro mapa', await pg.evaluate(() => !EXM.lista && /^(Lista|List)$/.test(document.getElementById('exmListaBt').textContent.trim()) && getComputedStyle(document.getElementById('exmTela')).visibility === 'hidden'));

// de longe, sem busca: a tela pega vários bairros
passo = 'lista de longe';
await ir(12, 0, 0.002); await dorme(700);
await pg.evaluate(() => document.getElementById('exmListaBt').click());
await fotografa('11-lista-de-longe');
const longe = await pg.evaluate(() => {
  const g = []; [...document.getElementById('exmTela').children].forEach((e) => { if (e.classList.contains('exm-rotb')) g.push({ nome: e.textContent, fotos: 0, linhas: 0 }); else if (g.length && e.classList.contains('exm-cartao')) g[g.length - 1].fotos++; else if (g.length && e.classList.contains('exm-linha')) g[g.length - 1].linhas++ });
  return g;
});
console.log(JSON.stringify(longe));
confere('de longe a lista se separa por bairro', longe.length >= 3, longe.map((g) => g.nome).join(', '));
confere('o bairro com mais spots de amigos vem primeiro', longe.length > 0 && longe[0].nome === 'Pinheiros');
confere('até duas fotos grandes por bairro', longe.every((g) => g.fotos <= 2));
await pg.evaluate(() => { const t = document.getElementById('exmTela'); t.scrollTop = t.scrollHeight }); await fotografa('12-lista-de-longe-fim');
await pg.evaluate(() => exmMostrarLista(false)); await ir(16, 0.0002, 0); await dorme(600);

// país: a lista abre sozinha, por cidade, e a pílula Spots | Mapa manda nela
passo = 'país';
await pg.evaluate(() => { window.__antes = { modo: EXPLORE.modoPais, todas: EXM.paisTodas, lugar: EXPLORE.lugar }; EXPLORE.modoPais = true; EXM.paisTodas = true; EXPLORE.lugar = { nome: 'Brasil', ehPais: true, tipo: 'pais' }; exmDepoisDeBuscar(false); exmDesenhar() });
await fotografa('13-pais');
const pais = await pg.evaluate(() => ({ lista: !!EXM.lista, cidades: [...document.querySelectorAll('#exmTela .exm-rotb')].map((e) => e.textContent), sugestoes: [...document.querySelectorAll('#exmTela .exm-rot')].map((e) => e.textContent),
  pilula: (document.querySelector('#exmChips .exm-sub2 button.on') || {}).textContent, botao: getComputedStyle(document.getElementById('exmBaixo')).display }));
console.log(JSON.stringify(pais));
confere('país abre na lista, por cidade', pais.lista && pais.cidades.length >= 1, pais.cidades.join(', '));
confere('no país a pílula diz Spots e o botão Lista some', pais.pilula === 'Spots' && pais.botao === 'none', pais.pilula + ' / ' + pais.botao);
confere('país não mistura sugestões do Google', !pais.sugestoes.some((x) => /Sugest/.test(x)));
await pg.evaluate(() => exmPaisVista('mapa')); await dorme(700);
confere('Mapa na pílula fecha a lista', await pg.evaluate(() => !EXM.lista && (document.querySelector('#exmChips .exm-sub2 button.on') || {}).textContent !== 'Spots'));
await pg.evaluate(() => exmPaisVista('spots')); await dorme(400);
await pg.evaluate(() => { const a = window.__antes; EXPLORE.modoPais = a.modo; EXM.paisTodas = a.todas; EXPLORE.lugar = a.lugar; exmDepoisDeBuscar(false); exmDesenhar() }); await dorme(700);
confere('sair do país fecha a lista que ele abriu', await pg.evaluate(() => !EXM.lista && getComputedStyle(document.getElementById('exmBaixo')).display !== 'none'));

// filtros e categoria
passo = 'filtros';
await pg.evaluate(() => exmAbrirFiltros(true)); await fotografa('14-filtros', 'ov-exfiltros');
await pg.evaluate(() => { closeOv('ov-exfiltros'); EXM.filtros.amigos = true; exmDesenhar() }); await fotografa('15-so-amigos');
await pg.evaluate(() => { EXM.filtros.amigos = false; exmDesenhar() }); await dorme(600);

// nada em cima do logo nem dos direitos do Google, com a folha fechada
passo = 'google à vista'; await fechaAvisos(); await dorme(500);
const tapado = await pg.evaluate(() => {
  const r = [];
  ['.mapa-de-mentira-logo', '.mapa-de-mentira-direitos'].forEach((s) => {
    const e = document.querySelector(s); if (!e) { r.push(s + ' não existe'); return }
    const q = e.getBoundingClientRect(), em = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
    if (em && !em.closest('#exmMapa')) r.push(s + ' tapado por ' + (em.id || em.className));
  });
  return r;
});
confere('logo e direitos do Google à vista', !tapado.length, tapado.join('; '));

// nenhum nome de lugar em cima de outro nome
const sobre = await pg.evaluate(() => {
  const l = [...document.querySelectorAll('#exmMapa .exm-escrito, #exmMapa .exm-pin-nome')].map((e) => e.getBoundingClientRect()).filter((q) => q.width);
  let n = 0; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], c = l[j]; if (a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1) n++ }
  return { nomes: l.length, sobre: n };
});
confere('nenhum nome em cima de outro', sobre.sobre === 0, sobre.nomes + ' nomes na tela');

console.log('\nERROS (' + erros.length + ')'); erros.forEach((e) => console.log('  ' + e));
console.log('FALHAS (' + falhas.length + ')'); falhas.forEach((f) => console.log('  ' + f));
// Fechar o Chrome às vezes não volta nesta máquina: o resultado já saiu, então não espera por ele.
const chrome = b.process();
await Promise.race([b.close().catch(() => {}), dorme(4000)]);
try { if (chrome) chrome.kill() } catch (e) {}
srv.close();
process.exit(erros.length || falhas.length ? 1 : 0);
