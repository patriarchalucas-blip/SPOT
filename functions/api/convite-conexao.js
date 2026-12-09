// "Tem convite aberto por esta conexão?" — ver _convite-conexao.js.
//
// Só com login: quem pergunta é a conta nova, logo depois de entrar. Devolve o
// código (que o app resgata com redeem_invite, só depois que a pessoa
// confirmar) ou nada.
import { quemEsta, SB_ANON } from './_auth.js';
const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
import { lerKV, gravarKV } from './_kv.js';
import { chaveDaConexao, destinoDaNewsletter, ehRobo, TTL_CONVITE_CONEXAO } from './_convite-conexao.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const quem = await quemEsta(request, env);
  if (!quem.permitir || !quem.uid) return json({ codigo: '' }, 401);
  const chave = await chaveDaConexao(request);
  if (!chave || !env.SPOT_KV) return json({ codigo: '', lista: '' });
  // Só conta NOVA (até 48 h), conferido AQUI (09/10, auditoria): a regra
  // existia só no app, e qualquer conta antiga na mesma conexão (rede da
  // operadora, Wi-Fi do escritório) pegava o código do convite de alguém.
  if (!(await contaNova(request))) return json({ codigo: '', lista: '' });
  const codigo = await lerKV(env, chave);
  // A lista pública aberta por esta conexão (26/10), se houver.
  const chaveLista = await chaveDaConexao(request, 'lista');
  const lista = chaveLista ? await lerKV(env, chaveLista) : '';
  // O link da newsletter (09/12), entregue UMA vez: abriu, apaga.
  const chaveNews = await chaveDaConexao(request, 'news');
  const news = chaveNews ? destinoDaNewsletter(await lerKV(env, chaveNews)) : '';
  if (news) { try { await env.SPOT_KV.delete(chaveNews) } catch (e) {} }
  return json({ codigo: /^[A-Za-z0-9_-]{4,64}$/.test(codigo || '') ? codigo : '',
    lista: /^[A-Za-z0-9]{8,24}$/.test(lista || '') ? lista : '', news });
}

// A página do quiz e o aviso de "o Spot é um app" anotam o link da newsletter
// aberto no navegador (09/12, o Lucas: "faz o app lembrar depois de
// instalar"). Sem login: quem chama é o navegador de quem ainda não tem o app.
// Só os dois formatos de destinoDaNewsletter, por 2 horas, e robô não anota.
export async function onRequestPost(context) {
  const { request, env } = context;
  if (ehRobo(request)) return json({ ok: true });
  let b;
  try { b = await request.json() } catch (e) { return json({ error: 'bad_request' }, 400) }
  const destino = destinoDaNewsletter(b && b.destino);
  if (!destino) return json({ error: 'destino' }, 400);
  const chave = await chaveDaConexao(request, 'news');
  if (chave) await gravarKV(env, chave, destino, TTL_CONVITE_CONEXAO);
  return json({ ok: true });
}

// A data de criação da conta, pelo próprio Supabase com o token de quem chama.
async function contaNova(request) {
  try {
    const r = await fetch(SB_URL + '/auth/v1/user', {
      headers: { apikey: SB_ANON, Authorization: request.headers.get('Authorization') || '' }
    });
    if (!r.ok) return false;
    const u = await r.json();
    const criada = Date.parse(u && u.created_at || '');
    return !!criada && Date.now() - criada < 48 * 3600 * 1000;
  } catch (e) { return false; }
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
