import { lerKV, gravarKV } from './_kv.js';

// Cloudflare Pages Function — POR ONDE ESTA CONTA ENTRA: /api/como-entra.
//
// POR QUE EXISTE (30/12/2026): a tia do Lucas esqueceu a senha numa viagem,
// tocou em "Esqueci a senha" e o e-mail nunca chegou. A conta dela tinha sido
// criada com o Google e não tinha senha; o e-mail que ela digitou nem era o da
// conta. O app respondia "Link enviado" de qualquer jeito, de propósito, pra
// não revelar quem tem cadastro. Resultado: a pessoa espera um link que nunca
// vai sair e acaba abrindo uma segunda conta, vazia, pela Apple. Já eram três
// pessoas com conta duplicada por isso.
//
// O Lucas decidiu (30/12): o app passa a dizer a verdade. Esta rota responde
// só UMA palavra sobre o e-mail:
//   senha     -> tem conta com e-mail e senha: o link de recuperação resolve
//   google    -> a conta entra com o Google (não há senha pra recuperar)
//   apple     -> a conta entra com a Apple
//   sem_conta -> não há conta com esse e-mail
//   nao_sei   -> não deu pra saber (teto, chave faltando, Supabase fora): o
//                app cai no comportamento antigo, que não revela nada
//
// O CUSTO, aceito: dá pra descobrir se um e-mail tem conta no Spot. O freio é
// o teto por aparelho de rede (IP) e o teto do dia; passou, vira "nao_sei".
// Nada além da palavra sai daqui: nem nome, nem id, nem data.
//
// É pública porque a pergunta acontece ANTES do login. Não gasta cota paga.

const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
export const TETO_POR_IP_HORA = 6;
export const TETO_DIA = 400;
const POR_PAGINA = 200;
const MAX_PAGINAS = 25;

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

async function resumo(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

// Passa do teto? Conta por IP (uma hora) e no total (o dia). O IP nunca vai
// cru pro KV. Sem KV não há como contar: responde "passou", que é o lado seguro.
async function passouDoTeto(request, env) {
  if (!env || !env.SPOT_KV) return true;
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for') || 'sem-ip';
  const hora = Math.floor(Date.now() / 3600000);
  const chaveIp = 'ce_ip_' + (await resumo(ip)) + '_' + hora;
  const chaveDia = 'ce_dia_' + new Date().toISOString().slice(0, 10);
  const [doIp, doDia] = await Promise.all([lerKV(env, chaveIp), lerKV(env, chaveDia)]);
  const nIp = parseInt(doIp, 10) || 0;
  const nDia = parseInt(doDia, 10) || 0;
  if (nIp >= TETO_POR_IP_HORA || nDia >= TETO_DIA) return true;
  await Promise.all([
    gravarKV(env, chaveIp, String(nIp + 1), 3700),
    gravarKV(env, chaveDia, String(nDia + 1), 90000)
  ]);
  return false;
}

// Por onde a conta entra, a partir do que o Supabase guarda dela.
export function comoEntraAConta(u) {
  const meta = (u && u.app_metadata) || {};
  const provedores = new Set([].concat(meta.providers || [], meta.provider || [],
    (u && Array.isArray(u.identities) ? u.identities : []).map((i) => i && i.provider)).filter(Boolean));
  if (provedores.has('email')) return 'senha';
  if (provedores.has('google')) return 'google';
  if (provedores.has('apple')) return 'apple';
  // Provedor que o app não conhece: o link de recuperação ainda funciona.
  return 'senha';
}

// Acha a conta pelo e-mail EXATO. O `filter` do Supabase é um "contém" (e ainda
// olha o nome), então o resultado é conferido aqui; se um dia ele for ignorado,
// a paginação cobre.
async function acharConta(env, email) {
  const h = { apikey: env.SUPABASE_SERVICE_KEY_SP, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY_SP };
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const r = await fetch(SB_URL + '/auth/v1/admin/users?page=' + pagina + '&per_page=' + POR_PAGINA
      + '&filter=' + encodeURIComponent(email), { headers: h });
    if (!r.ok) throw new Error('supabase ' + r.status);
    const j = await r.json();
    const lista = Array.isArray(j) ? j : (j && Array.isArray(j.users) ? j.users : null);
    if (!lista) throw new Error('resposta sem lista');
    const achou = lista.find((u) => String((u && u.email) || '').toLowerCase() === email);
    if (achou) return achou;
    if (lista.length < POR_PAGINA) return null;
  }
  throw new Error('gente demais pra conferir');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let b;
  try { b = await request.json() } catch (e) { return json({ como: 'nao_sei' }, 400) }
  const email = String((b && b.email) || '').trim().toLowerCase();
  // E-mail torto: quem diz isso melhor é o próprio login ("não parece certo").
  if (email.length > 254 || !EMAIL.test(email)) return json({ como: 'nao_sei' });
  if (!env || !env.SUPABASE_SERVICE_KEY_SP) return json({ como: 'nao_sei' });
  if (await passouDoTeto(request, env)) return json({ como: 'nao_sei' });
  try {
    const conta = await acharConta(env, email);
    return json({ como: conta ? comoEntraAConta(conta) : 'sem_conta' });
  } catch (e) {
    return json({ como: 'nao_sei' });
  }
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
