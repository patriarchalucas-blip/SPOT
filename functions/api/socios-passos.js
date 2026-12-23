// Cloudflare Pages Function — PRÓXIMOS PASSOS da Central dos sócios:
// /api/socios-passos (12/12/2026).
//
// Os dois sócios marcam e criam passos direto na página /socios. A lista mora
// no KV CIFRADA pelo navegador (mesma chave AES da central, que sai da senha):
// aqui só passa texto ilegível. O servidor nunca vê a senha nem o conteúdo.
//
// QUEM PODE: o navegador tira da senha (PBKDF2, 600 mil voltas) 64 bytes; os
// 32 primeiros são a chave AES, os 32 seguintes são o "passe" que vem no
// cabeçalho X-Passe. O /socios-dados.json (público) guarda só o SHA-256 do
// passe (`passe`), gerado pelo ferramentas/socios-cifrar.mjs. Trocou a senha,
// rodou o script: o passe velho para de valer sozinho.
//
//   GET                     → { v, iv, dados } (v = 0 quando nunca gravou)
//   PUT { base, iv, dados } → grava como v = base + 1; se alguém gravou antes
//                             (v atual ≠ base), 409 com o que está lá, e o
//                             navegador refaz o toque em cima do novo.

const CHAVE = 'socios_passos';
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function passeConfere(passe, esperado) {
  if (!/^[a-f0-9]{64}$/.test(String(passe || '')) || !/^[a-f0-9]{64}$/.test(String(esperado || ''))) return false;
  const h = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(passe)));
  let dif = 0;
  for (let i = 0; i < 64; i++) dif |= h.charCodeAt(i) ^ esperado.charCodeAt(i);
  return dif === 0;
}

export async function autorizado(request, env) {
  try {
    const r = await env.ASSETS.fetch(new Request(new URL('/socios-dados.json', request.url)));
    if (!r.ok) return false;
    const { passe } = await r.json();
    return passeConfere(request.headers.get('x-passe'), passe);
  } catch (e) { return false; }
}

async function ler(env) {
  try {
    const t = await env.SPOT_KV.get(CHAVE);
    if (t) return JSON.parse(t);
  } catch (e) {}
  return { v: 0 };
}

const b64ok = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max && /^[A-Za-z0-9+/]+=*$/.test(s);

export async function onRequest({ request, env }) {
  if (!env.SPOT_KV) return json({ erro: 'sem armazenamento' }, 503);
  if (!['GET', 'PUT'].includes(request.method)) return json({ erro: 'método' }, 405);
  if (!(await autorizado(request, env))) return json({ erro: 'senha' }, 403);

  const atual = await ler(env);
  if (request.method === 'GET') return json(atual);

  let corpo;
  try { corpo = await request.json(); } catch (e) { return json({ erro: 'corpo' }, 400); }
  const { base, iv, dados } = corpo || {};
  if (!Number.isInteger(base) || base < 0 || !b64ok(iv, 24) || !b64ok(dados, 200000)) return json({ erro: 'corpo' }, 400);
  if (base !== (atual.v || 0)) return json(atual, 409);

  const novo = { v: base + 1, iv, dados, em: new Date().toISOString() };
  try { await env.SPOT_KV.put(CHAVE, JSON.stringify(novo)); }
  catch (e) { return json({ erro: 'gravar' }, 503); }
  return json(novo);
}
