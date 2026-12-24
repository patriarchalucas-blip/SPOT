// A Central dos sócios (/socios) e o painel dos robôs (/robos) rodando NESTE
// computador, pra ver e testar antes de subir: serve as páginas e as rotas de
// verdade (functions/api/socios-pulso.js, socios-passos.js, robos.js), com um
// KV de mentira na memória e um banco de mentira lido de arquivo.
//
//   node ferramentas/socios-local.mjs [--banco=banco.json] [--loja=loja.json]
//        [--rodadas=rodadas.json] [--cenario=problema] [--porta=8936]
//
// --banco:   { profiles:[...], spots:[...], trips:[...] } com as colunas que a
//            rota pede. Sem ele, o pulso responde vazio (zero contas).
// --loja:    a resposta da consulta pública da Apple (itunes.apple.com/lookup).
// --rodadas: [{ id, em, ok, ms, resumo }] dos robôs; entram pelo mesmo
//            `registrarRodada` que eles usam.
// --cenario=problema: a ronda das fotos para e a leitura dos Hotspots falha.
//
// A senha aqui é "local". Os arquivos cifrados de verdade não são usados (a
// senha dos sócios não entra em teste): se existirem _local/socios/dados.json
// e _local/gastos/dados.json, são cifrados na hora com a senha de teste e
// servidos só aqui; senão, vão vazios.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { onRequestGet as robosGet, onRequestPost as robosPost } from '../functions/api/robos.js';
import { onRequestGet as pulsoGet } from '../functions/api/socios-pulso.js';
import { onRequest as passos } from '../functions/api/socios-passos.js';
import { registrarRodada } from '../functions/api/_robos.js';

const raiz = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const opc = (nome, padrao) => (args.find((a) => a.startsWith('--' + nome + '=')) || '').split('=').slice(1).join('=') || padrao;
const PORTA = Number(opc('porta', '8936'));
const lerJson = (caminho, padrao) => (caminho && existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : padrao);

// KV na memória
const mem = new Map();
const SPOT_KV = { get: async (k) => (mem.has(k) ? mem.get(k) : null), put: async (k, v) => { mem.set(k, String(v)) } };

// Os dois arquivos cifrados, com a senha "local" (cada um com o seu sal).
const hex = (u8) => [...new Uint8Array(u8)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (u8) => Buffer.from(u8).toString('base64');
async function cifrarDeTeste(dados, comPasse) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 1000;
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('local'), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, 512));
  const chave = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt']);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(dados)));
  const out = { v: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), dados: b64(new Uint8Array(c)) };
  if (comPasse) out.passe = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hex(bits.slice(32)))));
  return JSON.stringify(out);
}
const SOCIOS = await cifrarDeTeste(lerJson(new URL('_local/socios/dados.json', raiz), { grupos: [] }), true);
const GASTOS = await cifrarDeTeste(lerJson(new URL('_local/gastos/dados.json', raiz), { gastos: [] }), false);

// O banco e a loja de mentira: a rota chama `fetch`, e aqui ele responde do arquivo.
const BANCO = lerJson(opc('banco', ''), { profiles: [], spots: [], trips: [] });
const LOJA = lerJson(opc('loja', ''), null);
const deVerdade = globalThis.fetch;
globalThis.fetch = async (alvo, init) => {
  const u = new URL(typeof alvo === 'string' ? alvo : alvo.url);
  if (u.hostname.endsWith('.supabase.co')) {
    const tabela = u.pathname.split('/').pop();
    const [de, ate] = String((init && init.headers && init.headers.Range) || '0-999').split('-').map(Number);
    return new Response(JSON.stringify((BANCO[tabela] || []).slice(de, ate + 1)), { headers: { 'content-type': 'application/json' } });
  }
  if (u.hostname === 'itunes.apple.com') return LOJA ? new Response(JSON.stringify(LOJA)) : new Response('{}', { status: 503 });
  return deVerdade(alvo, init);
};

const env = { SPOT_KV, SUPABASE_SERVICE_KEY_SP: 'chave-de-teste', ASSETS: { fetch: async () => new Response(SOCIOS, { headers: { 'content-type': 'application/json' } }) } };

// As rodadas dos robôs
const rodadas = lerJson(opc('rodadas', ''), []).sort((a, b) => a.em - b.em);
for (const r of rodadas) await registrarRodada(env, r.id, r);
if (opc('cenario', '') === 'problema') {
  const ronda = JSON.parse(mem.get('robo_ronda-fotos') || '{"hist":[]}');
  ronda.hist = ronda.hist.filter((x) => x[0] < Date.now() - 3 * 86400000);
  const u = ronda.hist[ronda.hist.length - 1];
  ronda.ult = u ? { em: u[0], ok: true, ms: u[2], resumo: '' } : undefined;
  mem.set('robo_ronda-fotos', JSON.stringify(ronda));
  await registrarRodada(env, 'hotspots-leitura', { ok: false, ms: 131000, resumo: 'Leu tudo, mas a lista não gravou', em: Date.now() - 5 * 3600000 });
}
if (!mem.has('robos_vigia')) mem.set('robos_vigia', JSON.stringify({ nasceu: Date.now() - 30 * 86400000, avisados: {} }));
// O aviso no celular não sai daqui: a chave de teste só existe pro pulso.
const envDosRobos = { ...env, SUPABASE_SERVICE_KEY_SP: undefined };

const TIPOS = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const ROTAS = {
  '/api/robos': (ctx, metodo) => (metodo === 'POST' ? robosPost : robosGet)({ ...ctx, env: envDosRobos }),
  '/api/socios-pulso': (ctx) => pulsoGet(ctx),
  '/api/socios-passos': (ctx) => passos(ctx),
};
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost:' + PORTA);
  try {
    if (ROTAS[u.pathname]) {
      const corpo = await new Promise((ok) => { const p = []; req.on('data', (c) => p.push(c)); req.on('end', () => ok(Buffer.concat(p))) });
      const request = new Request(u, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : corpo });
      const r = await ROTAS[u.pathname]({ request, env }, req.method);
      res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
    }
    if (u.pathname === '/socios-dados.json') { res.writeHead(200, { 'content-type': TIPOS['.json'] }); return res.end(SOCIOS); }
    if (u.pathname === '/gastos-dados.json') { res.writeHead(200, { 'content-type': TIPOS['.json'] }); return res.end(GASTOS); }
    let caminho = u.pathname === '/' ? 'socios.html' : decodeURIComponent(u.pathname.slice(1));
    if (!caminho.includes('.') && existsSync(new URL(caminho + '.html', raiz))) caminho += '.html';
    const alvo = new URL(caminho, raiz);
    if (!alvo.href.startsWith(raiz.href) || !existsSync(alvo) || !statSync(alvo).isFile()) { res.writeHead(404); return res.end('nada aqui'); }
    res.writeHead(200, { 'content-type': TIPOS[caminho.slice(caminho.lastIndexOf('.'))] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(alvo));
  } catch (e) { res.writeHead(500); res.end(String(e && e.message)); }
}).listen(PORTA, '127.0.0.1', () => console.log('Central em http://localhost:' + PORTA + '/socios · robôs em /robos (senha: local)'));
