// O painel dos robôs rodando NESTE computador (23/12/2026), pra ver e testar
// antes de subir: serve a página /robos e a rota /api/robos de verdade
// (functions/api/robos.js), com um KV de mentira na memória.
//
//   node ferramentas/robos-local.mjs [rodadas.json] [--cenario=problema] [--porta=8936]
//
// rodadas.json = [{ id, em, ok, ms, resumo }]: entram pelo mesmo
// `registrarRodada` que os robôs usam. Sem arquivo, o painel abre vazio (todo
// robô "esperando a vez"), que é como ele nasce no ar.
// --cenario=problema: a ronda das fotos para e a leitura dos Hotspots falha.
//
// A senha aqui é "local": o /socios-dados.json de verdade não é usado (a senha
// dos sócios não entra em teste).
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { onRequestGet, onRequestPost } from '../functions/api/robos.js';
import { registrarRodada } from '../functions/api/_robos.js';

const raiz = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const opc = (nome, padrao) => (args.find((a) => a.startsWith('--' + nome + '=')) || '').split('=')[1] || padrao;
const PORTA = Number(opc('porta', '8936'));
const arquivo = args.find((a) => !a.startsWith('--'));

// KV na memória
const mem = new Map();
const SPOT_KV = { get: async (k) => (mem.has(k) ? mem.get(k) : null), put: async (k, v) => { mem.set(k, String(v)) } };

// O /socios-dados.json de teste, cifrado com a senha "local".
const hex = (u8) => [...new Uint8Array(u8)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (u8) => Buffer.from(u8).toString('base64');
async function dadosDeTeste() {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 1000;
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('local'), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, 512));
  const chave = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt']);
  const dados = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode('{"grupos":[]}'));
  const passe = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hex(bits.slice(32)))));
  return JSON.stringify({ salt: b64(salt), iter, iv: b64(iv), dados: b64(new Uint8Array(dados)), passe });
}
const SOCIOS = await dadosDeTeste();
const env = { SPOT_KV, ASSETS: { fetch: async () => new Response(SOCIOS, { headers: { 'content-type': 'application/json' } }) } };

// As rodadas
if (arquivo) {
  const rodadas = JSON.parse(readFileSync(arquivo, 'utf8')).sort((a, b) => a.em - b.em);
  for (const r of rodadas) await registrarRodada(env, r.id, r);
  console.log(rodadas.length + ' rodadas carregadas');
}
if (opc('cenario', '') === 'problema') {
  const ronda = JSON.parse(mem.get('robo_ronda-fotos') || '{"hist":[]}');
  ronda.hist = ronda.hist.filter((x) => x[0] < Date.now() - 3 * 86400000);
  const u = ronda.hist[ronda.hist.length - 1];
  ronda.ult = u ? { em: u[0], ok: true, ms: u[2], resumo: '' } : undefined;
  mem.set('robo_ronda-fotos', JSON.stringify(ronda));
  await registrarRodada(env, 'hotspots-leitura', { ok: false, ms: 131000, resumo: 'Leu tudo, mas a lista não gravou', em: Date.now() - 5 * 3600000 });
}
if (!mem.has('robos_vigia')) mem.set('robos_vigia', JSON.stringify({ nasceu: Date.now() - 30 * 86400000, avisados: {} }));

const TIPOS = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost:' + PORTA);
  try {
    if (u.pathname === '/api/robos') {
      const corpo = await new Promise((ok) => { const p = []; req.on('data', (c) => p.push(c)); req.on('end', () => ok(Buffer.concat(p))) });
      const request = new Request(u, { method: req.method, headers: req.headers, body: req.method === 'POST' ? corpo : undefined });
      const r = await (req.method === 'POST' ? onRequestPost : onRequestGet)({ request, env });
      res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
    }
    if (u.pathname === '/socios-dados.json') { res.writeHead(200, { 'content-type': TIPOS['.json'] }); return res.end(SOCIOS); }
    const caminho = u.pathname === '/' || u.pathname === '/robos' ? 'robos.html' : decodeURIComponent(u.pathname.slice(1));
    const alvo = new URL(caminho, raiz);
    if (!alvo.href.startsWith(raiz.href) || !existsSync(alvo) || !statSync(alvo).isFile()) { res.writeHead(404); return res.end('nada aqui'); }
    res.writeHead(200, { 'content-type': TIPOS[caminho.slice(caminho.lastIndexOf('.'))] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(alvo));
  } catch (e) { res.writeHead(500); res.end(String(e && e.message)); }
}).listen(PORTA, '127.0.0.1', () => console.log('painel dos robôs em http://localhost:' + PORTA + '/robos (senha: local)'));
