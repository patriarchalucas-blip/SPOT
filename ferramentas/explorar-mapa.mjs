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
let nSpot = 0;
function spot(quem, nome, dLat, dLng, fotoNome, status, nota, frase) {
  const dono = quem === 'eu' ? EU : GENTE[quem][0];
  DB.spots.push({ id: 'sp' + (++nSpot), user_id: dono, trip_id: 't-' + quem, name: nome, category: 'food', city: 'São Paulo', country: 'Brasil',
    address: 'Rua 1 - Pinheiros, São Paulo - SP, Brasil', lat: C.lat + dLat, lng: C.lng + dLng, photo_url: foto(fotoNome), status,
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

// a lista
passo = 'lista';
await pg.evaluate(() => { const b = document.getElementById('exmListaBt'); if (b) b.click(); else { exmIrPara('media'); exmDesenhar() } });
await fotografa('7-lista');
await pg.evaluate(() => { exmIrPara('cheia'); exmDesenhar() }); await fotografa('8-lista-cheia');
await pg.evaluate(() => { exmIrPara('peek'); exmDesenhar() });

// filtros e categoria
passo = 'filtros';
await pg.evaluate(() => exmAbrirFiltros(true)); await fotografa('9-filtros', 'ov-exfiltros');
await pg.evaluate(() => { closeOv('ov-exfiltros'); EXM.filtros.amigos = true; exmDesenhar() }); await fotografa('10-so-amigos');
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
