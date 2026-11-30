// Verificação de "quem está chamando" para as functions que gastam cota paga.
// O `_` no nome impede o Cloudflare Pages de expor isso como rota.
//
// O PROBLEMA: /api/climate e /api/find-instagram eram endereços públicos sem
// nenhuma checagem. Um curl num laço queimava a cota do mês em segundos e a
// feature morria pra todo mundo até o mês virar.
//
// A REGRA, e a razão de ela ser assim:
//   - LER CACHE: liberado pra qualquer um. Temperatura média não é dado
//     sensível e cache não custa nada. Quem chama fica sem gastar nada.
//   - GASTAR COTA: só quem está logado no app. Sem conta não há token, e sem
//     token válido a function nem chega a chamar a API paga.
//
// A parte que mais importa para não punir usuário legítimo: só RECUSA quando
// o Supabase diz explicitamente que o token não vale (401/403). Se o Supabase
// estiver lento, fora do ar ou devolver 5xx, DEIXA PASSAR — o teto mensal
// continua protegendo o custo, e ninguém perde a feature por um problema de
// infra que não é dele. Fecha para token inválido, abre para falha de infra.

// URL e anon key ficam aqui em vez de virarem env var nova: as duas já são
// públicas (estão no index.html, é o que o navegador manda em toda request).
// Guardar como env só criaria mais uma coisa pra configurar no Cloudflare sem
// esconder nada de ninguém.
const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
// Exportada (06/10): posicao.js lê spots COM o token de quem chama, pro RLS
// decidir o que essa pessoa vê.
export const SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrYnluaWxtcHNmYW1zcW9jaG5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzOTk5MzMsImV4cCI6MjEwOTk3NTkzM30.63EpS9BjqpzocGbdD8uJ_BXiQd5kFawgdzI4KbCW_Lg';

// 10 min: uma sessão ativa valida uma vez e as chamadas seguintes saem do KV.
// Sem isso, abrir uma viagem com 5 cidades novas viraria 5 idas ao Supabase.
const AUTH_TTL = 600;
const NOVA_MS = 48 * 3600 * 1000;

async function hashToken(t) {
  // O token nunca vai cru pro KV — só o hash serve de chave de cache.
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

// Devolve { permitir, uid, motivo }.
//   permitir=false  -> só o Supabase dizendo que o token é inválido
//   uid=null com permitir=true -> passou por fail-open (não dá pra contar por
//                                 usuário nesse caso, só o teto global vale)
export async function quemEsta(request, env) {
  const h = request.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) return { permitir: false, uid: null, motivo: 'sem_token' };
  // Token do Supabase é um JWT: três pedaços base64url, alguns KB no máximo.
  // Lixo nem chega a ser consultado — um cabeçalho gigante fazia o Supabase
  // responder 400/431, e isso caía no "deixa passar" lá embaixo.
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    return { permitir: false, uid: null, motivo: 'token_malformado' };
  }

  const kv = env.SPOT_KV;
  let chave = null;
  if (kv) {
    try {
      chave = 'auth_' + (await hashToken(token));
      const uidCache = await kv.get(chave);
      if (uidCache) return { permitir: true, uid: uidCache, motivo: 'cache' };
    } catch (e) { /* KV indisponível: segue e valida direto */ }
  }

  let r;
  try {
    r = await fetch(SB_URL + '/auth/v1/user', {
      headers: { apikey: SB_ANON, Authorization: 'Bearer ' + token }
    });
  } catch (e) {
    // rede falhou — não é culpa de quem está chamando
    return { permitir: true, uid: null, motivo: 'supabase_inacessivel' };
  }

  // Qualquer 4xx é o Supabase recusando ESTE pedido (token ruim, pedido
  // malformado, excesso de chamadas) — recusa aqui também. Antes só 401/403
  // recusavam, e um 400/429 deixava passar sem usuário, ou seja, sem o teto
  // por pessoa. Deixar passar sobra só pra falha do Supabase (5xx) e de rede.
  if (r.status >= 400 && r.status < 500) {
    return { permitir: false, uid: null, motivo: 'token_invalido_' + r.status };
  }
  if (!r.ok) return { permitir: true, uid: null, motivo: 'supabase_erro_' + r.status };

  let u;
  try { u = await r.json() } catch (e) { return { permitir: true, uid: null, motivo: 'resposta_ilegivel' } }
  if (!u || !u.id) return { permitir: true, uid: null, motivo: 'sem_id' };

  if (kv && chave) {
    try { await kv.put(chave, u.id, { expirationTtl: AUTH_TTL }) } catch (e) {}
  }
  // Conta nova (30/11, divulgação): marca no KV até completar 48 h. Quem cria
  // conta descartável pra gastar a cota paga cai no teto reduzido de
  // podeGastar; gente de verdade nas primeiras 48 h não chega perto dele.
  if (kv && u.created_at) {
    const resta = Math.floor((Date.parse(u.created_at) + NOVA_MS - Date.now()) / 1000);
    if (resta > 60) { try { await kv.put('conta_nova_' + u.id, '1', { expirationTtl: resta }) } catch (e) {} }
  }
  return { permitir: true, uid: u.id, motivo: 'validado' };
}

// Contador por usuário, para uma conta criada de propósito não queimar a cota
// de todos. Devolve true se ainda pode gastar.
// fatorNova (30/11): nas rotas caras, conta com menos de 48 h tem o teto
// dividido por este número. As outras não passam nada e ficam como eram.
export async function podeGastar(env, prefixo, uid, custo, teto, fatorNova = 1) {
  if (!uid || !env.SPOT_KV) return true; // sem id (fail-open) só o teto global vale
  const mes = new Date().toISOString().slice(0, 7);
  const k = prefixo + '_user_' + uid + '_' + mes;
  try {
    // Conta com menos de 48 h, nas rotas caras: teto dividido (mínimo o custo
    // deste pedido, pra ninguém ficar travado no primeiro uso).
    if (fatorNova > 1 && await env.SPOT_KV.get('conta_nova_' + uid)) teto = Math.max(custo, Math.ceil(teto / fatorNova));
    const usado = parseInt((await env.SPOT_KV.get(k)) || '0', 10);
    if (usado + custo > teto) return false;
    // Gravar é o recurso escasso (mil por dia no plano grátis), e este contador
    // gravava uma vez por chamada de API. Agora grava uma a cada quatro,
    // somando quatro de uma vez: a média é a mesma e as gravações caem pra um
    // quarto. O teto passa a ter folga pros dois lados — ele existe pra
    // impedir abuso, não pra cobrar pedagio exato, e uma sobra de alguns
    // acessos não muda nada. Se um dia virar teto apertado de verdade, é
    // contador durable, não amostragem.
    if (Math.random() < 0.25) {
      await env.SPOT_KV.put(k, String(usado + custo * 4), { expirationTtl: 60 * 60 * 24 * 40 });
    }
    return true;
  } catch (e) { return true } // KV com problema não bloqueia usuário
}
