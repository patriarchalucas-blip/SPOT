// Jornadas entre DUAS contas (A e B) no mesmo banco falso.
//
// Duas páginas do Chrome, cada uma logada numa conta, falando com UM banco em
// memória neste processo. O banco imita o PostgREST (filtros eq/neq/in/is/cs/
// or/and/not, order, limit, select) e as regras do RLS das migrações 001–032
// que o app depende: dono vê o seu; amigo aceito vê trips/spots menos o Quero
// ir de viagem privada (028); follows só os próprios vínculos; comentário em
// spot visível (012); cidades_visitadas dono + amigo (032); bloqueio desfaz a
// amizade (027) e impede pedido novo (032).
//
// O login é o de verdade do SDK (/auth/v1/token e /auth/v1/signup falsos): o
// app recebe a sessão pelo onAuthStateChange, como no celular.
//
// Rodar:  1) servidor estático na porta 8935 servindo a pasta do repo;
//         2) node jornadas.mjs   → termina com "FALHAS (n)" (saída 1 se n > 0).
//         SO_ATE=3 node jornadas.mjs  → para depois da jornada 3 (mais rápido).
//         LENTO=4 node jornadas.mjs   → o processador do aparelho 4x mais devagar
//                                       (máquina ocupada, celular velho): é como
//                                       se acha teste que depende de tempo fixo.
//         VERBOSO=1 → mostra cada asserção ok e as respostas 4xx do banco falso.
// Leva ~2 min. Oito jornadas (7 Apple sem nome, 8 pedidos de borda): 1 cadastro+amizade · 2 spots/privacidade/
// comentário · 3 salvar do amigo/Planejar/Montar/Mandar · 4 cidades visitadas ·
// 5 bloqueio/desbloqueio/desfazer · 6 troca de conta no mesmo aparelho (casca).
// Duas asserções dependem do relógio (memória de 2 min do Planejar): antes do
// conserto falham quase sempre; numa máquina muito lenta podem passar.
// Nada sai pra internet além do que o próprio Chrome pede (fontes, mapa).
import crypto from 'crypto';
import { carregarPuppeteer, acharChrome } from './_base-de-teste.mjs';
const puppeteer = carregarPuppeteer();
const SITE = process.env.SPOT_SITE || 'http://localhost:8935';
const VERBOSO = !!process.env.VERBOSO;

// ═══ asserções ═══
const FALHAS = [], OKS = [];
let JORNADA = '';
function confere(cond, nome, detalhe) {
  const rot = '[' + JORNADA + '] ' + nome;
  if (cond) { OKS.push(rot); if (VERBOSO) console.log('  ok  ', nome) }
  else { FALHAS.push(rot + (detalhe !== undefined ? '  → ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)) : '')); console.log('  FALHOU', nome, detalhe !== undefined ? '→ ' + (typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe)).slice(0, 300) : '') }
}
const espera = ms => new Promise(r => setTimeout(r, ms));
async function ate(fn, ms = 4000, passo = 100) { const fim = Date.now() + ms; let v; while (Date.now() < fim) { try { v = await fn(); if (v) return v } catch (e) {} await espera(passo) } return v }

// ═══ contas ═══
const uuid = () => crypto.randomUUID();
const CONTAS = {};   // email → {id,email,senha,meta}
function novaConta(email, senha, meta) { const c = { id: uuid(), email, senha, meta: meta || {}, criada: new Date().toISOString() }; CONTAS[email] = c; return c }
const A = novaConta('ana.teste@exemplo.test', 'senhaA-teste-1', { full_name: 'Ana Teste', onboarding_done: true });
const B_EMAIL = 'bruno.teste@exemplo.test', B_SENHA = 'senhaB-teste-2';
let B = null;   // nasce no cadastro (jornada 1)

// ═══ banco ═══
const agora = () => new Date().toISOString();
const DB = { profiles: [], trips: [], spots: [], follows: [], spot_comments: [], spot_fotos: [], cidades_visitadas: [], bloqueios: [], invites: [], push_tokens: [], denuncias: [], listas: [], lista_membros: [], lista_spots: [], spot_curtidas: [], comentario_curtidas: [], spotai_conversas: [] };
DB.profiles.push({ id: A.id, display_name: 'Ana Teste', username: 'anateste', home_city: 'São Paulo', home_country: 'Brasil', avatar_url: null, bio: '', created_at: '2026-09-01T10:00:00Z' });
DB.trips.push({ id: uuid(), user_id: A.id, name: 'São Paulo', destinations: ['Brasil'], dates: '__casa__', status: 'planning', initial_city: 'São Paulo', privada: false, proxima: false, created_at: '2026-09-01T10:00:00Z' });

// handle_new_user (032): nome do full_name, senão o começo do e-mail; username sem acento
function criarPerfil(c) {
  const nome = (c.meta.full_name || c.meta.name || '').trim() || c.email.split('@')[0];
  let base = (c.meta.full_name || c.email.split('@')[0]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (base.length < 3) base = 'spot' + base; base = base.slice(0, 15);
  let cand = base; while (DB.profiles.some(p => p.username === cand)) cand = base + (1000 + Math.floor(Math.random() * 9000));
  DB.profiles.push({ id: c.id, display_name: nome, username: cand, home_city: null, home_country: null, avatar_url: null, bio: '', created_at: agora() });
}

const amigos = (x, y) => DB.follows.some(f => f.status === 'accepted' && ((f.follower_id === x && f.following_id === y) || (f.following_id === x && f.follower_id === y)));
const viagemPrivada = tid => !!(DB.trips.find(t => t.id === tid) || {}).privada;
const viagemSemFui = tid => !DB.spots.some(s => s.trip_id === tid && s.status !== 'want');
const haBloqueio = (x, y) => DB.bloqueios.some(b => (b.bloqueador_id === x && b.bloqueado_id === y) || (b.bloqueador_id === y && b.bloqueado_id === x));
const spotVisivel = (uid, s) => !!s && (s.user_id === uid || (amigos(uid, s.user_id) && !(s.status === 'want' && s.trip_id && viagemPrivada(s.trip_id))));

const RLS = {
  profiles: { ver: (u, r) => r.id === u || amigos(u, r.id), por: (u, r) => r.id === u, mudar: (u, r) => r.id === u },
  follows: { ver: (u, r) => r.follower_id === u || r.following_id === u,
    por: (u, r) => r.follower_id === u && r.status === 'pending' && r.follower_id !== r.following_id && !haBloqueio(r.follower_id, r.following_id),
    mudar: (u, r) => r.following_id === u && r.status === 'pending', depois: (u, r) => r.following_id === u && r.status === 'accepted',
    tirar: (u, r) => r.follower_id === u || r.following_id === u },
  trips: { ver: (u, r) => r.user_id === u || (amigos(u, r.user_id) && !(r.privada && viagemSemFui(r.id))), por: (u, r) => r.user_id === u, mudar: (u, r) => r.user_id === u, tirar: (u, r) => r.user_id === u },
  spots: { ver: spotVisivel,
    por: (u, r) => r.user_id === u && (!r.trip_id || DB.trips.some(t => t.id === r.trip_id && t.user_id === u)),
    mudar: (u, r) => r.user_id === u, depois: (u, r) => r.user_id === u && (!r.trip_id || DB.trips.some(t => t.id === r.trip_id && t.user_id === u)), tirar: (u, r) => r.user_id === u },
  spot_comments: { ver: (u, r) => spotVisivel(u, DB.spots.find(s => s.id === r.spot_id)), por: (u, r) => r.user_id === u && spotVisivel(u, DB.spots.find(s => s.id === r.spot_id)),
    tirar: (u, r) => r.user_id === u || (DB.spots.find(s => s.id === r.spot_id) || {}).user_id === u },
  spot_fotos: { ver: (u, r) => spotVisivel(u, DB.spots.find(s => s.id === r.spot_id)), por: (u, r) => r.user_id === u && (DB.spots.find(s => s.id === r.spot_id) || {}).user_id === u, tirar: (u, r) => r.user_id === u },
  cidades_visitadas: { ver: (u, r) => r.user_id === u || amigos(u, r.user_id), por: (u, r) => r.user_id === u, tirar: (u, r) => r.user_id === u },
  bloqueios: { ver: (u, r) => r.bloqueador_id === u, por: (u, r) => r.bloqueador_id === u, tirar: (u, r) => r.bloqueador_id === u },
  // 042 (conversas do SpotAI): só o dono lê e escreve.
  spotai_conversas: { ver: (u, r) => r.user_id === u, por: (u, r) => r.user_id === u, mudar: (u, r) => r.user_id === u, depois: (u, r) => r.user_id === u, tirar: (u, r) => r.user_id === u },
  invites: { ver: (u, r) => r.user_id === u, por: (u, r) => r.user_id === u, mudar: (u, r) => r.user_id === u, tirar: (u, r) => r.user_id === u },
  push_tokens: { ver: (u, r) => r.user_id === u, por: (u, r) => r.user_id === u, mudar: (u, r) => r.user_id === u, tirar: (u, r) => r.user_id === u },
  denuncias: { ver: (u, r) => r.autor_id === u, por: (u, r) => r.autor_id === u },
  // 038 (listas e curtidas): as mesmas regras do SQL.
  listas: { ver: (u, r) => r.dono_id === u || souDaLista(u, r.id), por: (u, r) => r.dono_id === u, mudar: (u, r) => r.dono_id === u, depois: (u, r) => r.dono_id === u, tirar: (u, r) => r.dono_id === u },
  lista_membros: { ver: (u, r) => souDaLista(u, r.lista_id),
    por: (u, r) => (r.papel === 'dono' && r.user_id === u && donoDaLista(u, r.lista_id)) || ((r.papel || 'membro') === 'membro' && donoDaLista(u, r.lista_id) && amigos(u, r.user_id) && !haBloqueio(u, r.user_id)),
    tirar: (u, r) => r.papel === 'membro' && (r.user_id === u || donoDaLista(u, r.lista_id)) },
  lista_spots: { ver: (u, r) => souDaLista(u, r.lista_id), por: (u, r) => r.posto_por === u && souDaLista(u, r.lista_id) && (!r.spot_id || (DB.spots.find(x => x.id === r.spot_id) || {}).user_id === u),
    mudar: (u, r) => souDaLista(u, r.lista_id), tirar: (u, r) => r.posto_por === u || donoDaLista(u, r.lista_id) },
  spot_curtidas: { ver: (u, r) => spotVisivel(u, DB.spots.find(x => x.id === r.spot_id)), por: (u, r) => r.user_id === u && spotVisivel(u, DB.spots.find(x => x.id === r.spot_id)), tirar: (u, r) => r.user_id === u },
  comentario_curtidas: { ver: (u, r) => { const c = DB.spot_comments.find(x => x.id === r.comentario_id); return !!c && spotVisivel(u, DB.spots.find(x => x.id === c.spot_id)) },
    por: (u, r) => { const c = DB.spot_comments.find(x => x.id === r.comentario_id); return r.user_id === u && !!c && spotVisivel(u, DB.spots.find(x => x.id === c.spot_id)) }, tirar: (u, r) => r.user_id === u },
};
function souDaLista(u, l) { return DB.lista_membros.some(m => m.lista_id === l && m.user_id === u) }
function donoDaLista(u, l) { return DB.listas.some(x => x.id === l && x.dono_id === u) }
const UNICOS = { spot_curtidas: ['spot_id', 'user_id'], comentario_curtidas: ['comentario_id', 'user_id'], lista_membros: ['lista_id', 'user_id'], follows: ['follower_id', 'following_id'], bloqueios: ['bloqueador_id', 'bloqueado_id'], cidades_visitadas: ['user_id', 'chave'], profiles: ['id'] };
const PADRAO = {
  spot_fotos: u => ({ user_id: u }),   // default auth.uid() (030)
  spotai_conversas: u => ({ user_id: u, titulo: '', turnos: [], updated_at: new Date().toISOString() }),   // 042
  trips: () => ({ privada: false, proxima: false, status: 'planning', dates: '', destinations: [] }),
  spots: () => ({ status: 'want', my_rating: null, my_review: null, my_note: null, photo_url: null, from_user_id: null, fui_em: null }),
};

// ── PostgREST: filtros ──
function partesNoTopo(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = '' } else cur += ch } if (cur) out.push(cur); return out }
const tiraAspas = v => v.replace(/^"(.*)"$/, '$1');
function cond(col, expr, row) {
  let neg = false; if (expr.startsWith('not.')) { neg = true; expr = expr.slice(4) }
  const i = expr.indexOf('.'); const op = expr.slice(0, i), val = expr.slice(i + 1);
  const v = row[col]; let r;
  switch (op) {
    case 'eq': r = v != null && String(v) === val; break;
    case 'neq': r = v != null && String(v) !== val; break;
    case 'in': { const l = partesNoTopo(val.replace(/^\(|\)$/g, '')).map(tiraAspas); r = v != null && l.includes(String(v)); break }
    case 'is': r = val === 'null' ? v == null : val === 'true' ? v === true : val === 'false' ? v === false : false; if (neg) return !r; return r;
    case 'cs': { const l = val.replace(/^\{|\}$/g, '').split(',').map(tiraAspas).filter(Boolean); r = Array.isArray(v) && l.every(x => v.includes(x)); break }
    case 'gt': r = v != null && Number(v) > Number(val); break; case 'gte': r = v != null && Number(v) >= Number(val); break;
    case 'lt': r = v != null && Number(v) < Number(val); break; case 'lte': r = v != null && Number(v) <= Number(val); break;
    case 'like': case 'ilike': { const re = new RegExp('^' + val.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', op === 'ilike' ? 'i' : ''); r = v != null && re.test(String(v)); break }
    default: throw new Error('operador não imitado: ' + op);
  }
  if (v == null) return false;      // SQL: null em comparação não passa, nem negado
  return neg ? !r : r;
}
function logica(tipo, corpo, row) {   // corpo sem os parênteses externos
  const itens = partesNoTopo(corpo);
  const av = it => { const m = it.match(/^(not\.)?(and|or)\((.*)\)$/); if (m) { const x = logica(m[2], m[3], row); return m[1] ? !x : x }
    const k = it.indexOf('.'); return cond(it.slice(0, k), it.slice(k + 1), row) };
  return tipo === 'and' ? itens.every(av) : itens.some(av);
}
function consulta(qs) {
  const ps = new URLSearchParams(qs); const filtros = []; let order = null, limit = null, offset = 0, select = null;
  for (const [k, v] of ps) {
    if (k === 'select') select = v; else if (k === 'order') order = v; else if (k === 'limit') limit = Number(v); else if (k === 'offset') offset = Number(v);
    else if (k === 'on_conflict' || k === 'columns') {}
    else if (k === 'or' || k === 'and') filtros.push(row => logica(k, v.replace(/^\(|\)$/g, ''), row));
    // Filtro na tabela embutida (select=*,spots!inner(user_id)&spots.user_id=eq.X):
    // a linha relacionada sai da coluna <tabela no singular>_id.
    else if (k.includes('.')) { const [tab, col] = k.split('.'); filtros.push(row => { const rel = (DB[tab] || []).find(x => x.id === row[tab.replace(/s$/, '') + '_id']); return !!rel && cond(col, v, rel) }) }
    else filtros.push(row => cond(k, v, row));
  }
  return { filtra: row => filtros.every(f => f(row)), order, limit, offset, select };
}
function ordena(l, order) {
  if (!order) return l;
  const regras = order.split(',').map(o => { const p = o.split('.'); return { col: p[0], desc: p.includes('desc'), nullsLast: p.includes('nullslast') ? true : p.includes('nullsfirst') ? false : !p.includes('desc') } });
  return l.slice().sort((a, b) => { for (const r of regras) { const x = a[r.col], y = b[r.col]; if (x == y) continue; if (x == null) return r.nullsLast ? 1 : -1; if (y == null) return r.nullsLast ? -1 : 1; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); if (c) return r.desc ? -c : c } return 0 });
}
function projeta(l, select) {
  if (!select || select === '*' || select.includes('(')) return l;
  const cols = select.split(',').map(s => s.trim()); return l.map(r => Object.fromEntries(cols.map(c => [c, r[c] === undefined ? null : r[c]])));
}

// ── RPCs ──
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const spotsPublicos = id => DB.spots.filter(s => s.user_id === id && s.status === 'been' && !viagemPrivada(s.trip_id)).length;
const RPC = {
  // 039: qualquer pessoa da lista marca a viagem como feita, uma vez só.
  lista_feita: (u, { l }) => { const x = DB.listas.find(y => y.id === l); if (!x || !souDaLista(u, l) || x.tipo !== 'viagem' || x.feita_em) return false; x.feita_em = agora(); return true },
  search_profiles: (u, { termo }) => { const t = semAcento(String(termo || '').trim()); if (t.length < 3) return [];
    return DB.profiles.filter(p => p.id !== u && (semAcento(p.username).startsWith(t) || semAcento(p.display_name).includes(t)) && !haBloqueio(u, p.id))
      .map(p => ({ id: p.id, display_name: p.display_name, username: p.username, avatar_url: p.avatar_url, home_city: p.home_city, spots: spotsPublicos(p.id), exato: semAcento(p.username) === t }))
      .sort((a, b) => (b.exato - a.exato) || (b.spots > 0) - (a.spots > 0) || b.spots - a.spots).slice(0, 10).map(({ exato, ...p }) => p) },
  amigo_em_comum: (u, { ids }) => { const meus = DB.profiles.filter(p => amigos(u, p.id)).map(p => p.id); return (ids || []).map(id => { const c = meus.find(m => amigos(m, id)); return c ? { pessoa: id, amigo: (DB.profiles.find(p => p.id === c) || {}).display_name } : null }).filter(Boolean) },
  pending_request_profiles: u => DB.profiles.filter(p => DB.follows.some(f => f.status === 'pending' && ((f.follower_id === u && f.following_id === p.id) || (f.following_id === u && f.follower_id === p.id))))
    .map(p => ({ id: p.id, display_name: p.display_name, username: p.username, avatar_url: p.avatar_url, home_city: p.home_city, spots: spotsPublicos(p.id) })),
  perfis_da_conversa: (u, { p_spot }) => { const s = DB.spots.find(x => x.id === p_spot); if (!spotVisivel(u, s)) return [];
    const ids = new Set(DB.spot_comments.filter(c => c.spot_id === p_spot).map(c => c.user_id)); return DB.profiles.filter(p => ids.has(p.id)).map(p => ({ id: p.id, display_name: p.display_name, username: p.username, avatar_url: p.avatar_url })) },
  find_profile_by_username: (u, { uname }) => DB.profiles.filter(p => semAcento(p.username) === semAcento(uname)).map(p => ({ id: p.id, display_name: p.display_name, username: p.username })),
  registrar_aparelho: () => null,
  // Convite (011/022/027): dono pelo código; resgatar cria a amizade aceita.
  invite_owner: (u, { invite_code }) => { const i = DB.invites.find(x => x.code === invite_code && !x.revoked); const p = i && DB.profiles.find(x => x.id === i.user_id); return p ? [{ display_name: p.display_name, username: p.username }] : [] },
  invite_preview: () => [],
  redeem_invite: (u, { invite_code }) => { if (!u) return 'sem_sessao'; const i = DB.invites.find(x => x.code === invite_code && !x.revoked); if (!i) return 'invalido'; const dono = i.user_id;
    if (dono === u) return 'proprio_convite'; if (haBloqueio(u, dono)) return 'invalido'; if (amigos(u, dono)) return 'ja_amigos';
    const ex = DB.follows.find(f => (f.follower_id === u && f.following_id === dono) || (f.following_id === u && f.follower_id === dono));
    if (ex) { ex.status = 'accepted'; ex.accepted_at = agora() } else DB.follows.push({ id: uuid(), follower_id: u, following_id: dono, status: 'accepted', created_at: agora(), accepted_at: agora() }); return 'ok' },
};

// ── o que cada conta pediu (pra conferir avisos e erros) ──
const AVISOS = [];        // /api/notificar
const ERROS_APP = [];     // /api/erro (o app reporta os próprios erros)
const RECUSAS = [];       // escrita que o RLS falso recusou
const ESCRITAS = [];      // PATCH em spots (pra depurar)
let CONVITE_CONEXAO = '', CONSULTAS_CONEXAO = 0, LISTA_CONEXAO = null;
let FALHA_STORAGE = false;   // true = a foto do armazenamento falha ao abrir
// A rede que cai NO CAMINHO DE VOLTA (30/12/2026): o banco grava e a resposta
// não chega ao aparelho. 'perde' = só a resposta do próximo POST em spots se
// perde; 'fora' = ela se perde e, daí em diante, nenhum pedido ao banco passa
// (até voltar a 'ok'). Foi assim que um spot entrou duas vezes no banco de
// verdade: o app disse "Não salvou" e o 2º toque gravou de novo.
let REDE = 'ok';
let SEGURA = null;   // promessa: o PATCH de spots só segue quando ela resolver (rede lenta)

function quemE(headers) {
  const h = headers.authorization || headers.Authorization || ''; const tk = h.replace(/^Bearer\s+/i, '');
  try { const p = JSON.parse(Buffer.from(tk.split('.')[1], 'base64url').toString()); return p.role === 'authenticated' ? p.sub : null } catch (e) { return null }
}
function jwt(c) {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  return b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: c.id, email: c.email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 36000 }) + '.assinatura-falsa';
}
const usuario = c => ({ id: c.id, aud: 'authenticated', role: 'authenticated', email: c.email, email_confirmed_at: c.criada, created_at: c.criada, app_metadata: { provider: 'email' }, user_metadata: c.meta, identities: [{ id: c.id, provider: 'email' }] });
const sessao = c => ({ access_token: jwt(c), token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, refresh_token: 'rt-' + c.id, user: usuario(c) });

function restResponde(metodo, tabela, qs, corpoTxt, headers) {
  const u = quemE(headers);
  const prefer = headers.prefer || headers.Prefer || '';
  const j = (status, body) => ({ status, body: body === undefined ? '' : JSON.stringify(body) });
  if (tabela === 'rpc') {
    const fn = qs.split('?')[0];
    if (!RPC[fn]) return j(404, { code: 'PGRST202', message: 'função não imitada: ' + fn });
    if (!u) return j(401, { code: '42501', message: 'permission denied for function' });
    let corpo = {}; try { corpo = JSON.parse(corpoTxt || '{}') } catch (e) {}
    return j(200, RPC[fn](u, corpo));
  }
  if (!DB[tabela]) return j(404, { code: 'PGRST205', message: 'tabela não existe: ' + tabela });
  const pol = RLS[tabela] || {};
  if (!u) return j(401, { code: '42501', message: 'permission denied' });
  const q = consulta(qs);
  if (metodo === 'GET') {
    let l = DB[tabela].filter(r => pol.ver && pol.ver(u, r) && q.filtra(r));
    l = ordena(l, q.order).slice(q.offset, q.limit != null ? q.offset + q.limit : undefined);
    return j(200, projeta(l, q.select));
  }
  if (metodo === 'POST') {
    let corpo; try { corpo = JSON.parse(corpoTxt || '{}') } catch (e) { return j(400, { message: 'json' }) }
    const linhas = (Array.isArray(corpo) ? corpo : [corpo]).map(b => Object.assign({ id: uuid(), created_at: agora() }, (PADRAO[tabela] || (() => ({})))(u), b));
    const ignora = /resolution=ignore-duplicates/.test(prefer);
    const novas = [];
    for (const r of linhas) {
      if (!pol.por || !pol.por(u, r)) { RECUSAS.push({ u, tabela, r }); return j(403, { code: '42501', message: 'new row violates row-level security policy for table "' + tabela + '"' }) }
      if (DB[tabela].concat(novas).some(x => x.id && x.id === r.id)) { if (ignora) continue; return j(409, { code: '23505', details: 'Key (id)=(' + r.id + ') already exists.', message: 'duplicate key value violates unique constraint "' + tabela + '_pkey"' }) }
      const un = UNICOS[tabela];
      if (un && DB[tabela].concat(novas).some(x => un.every(k => x[k] === r[k]))) { if (ignora) continue; return j(409, { code: '23505', message: 'duplicate key value violates unique constraint' }) }
      if (tabela === 'spots' && r.status === 'been') r.fui_em = agora();
      novas.push(r);
    }
    DB[tabela].push(...novas);
    // gatilho lista_poe_dono (038)
    if (tabela === 'listas') novas.forEach(l => DB.lista_membros.push({ lista_id: l.id, user_id: l.dono_id, papel: 'dono', created_at: agora() }));
    if (tabela === 'bloqueios') novas.forEach(b => { DB.follows = DB.follows.filter(f => !((f.follower_id === b.bloqueador_id && f.following_id === b.bloqueado_id) || (f.follower_id === b.bloqueado_id && f.following_id === b.bloqueador_id))) });
    return /return=representation/.test(prefer) ? j(201, novas) : j(201);
  }
  if (metodo === 'PATCH') {
    let patch; try { patch = JSON.parse(corpoTxt || '{}') } catch (e) { return j(400, {}) }
    const alvo = DB[tabela].filter(r => pol.ver && pol.ver(u, r) && pol.mudar && pol.mudar(u, r) && q.filtra(r));
    for (const r of alvo) { const novo = Object.assign({}, r, patch); if (pol.depois && !pol.depois(u, novo)) { RECUSAS.push({ u, tabela, patch }); return j(403, { code: '42501', message: 'new row violates row-level security policy (USING expression)' }) } }
    if (tabela === 'spots') ESCRITAS.push({ u, qs, patch });
    alvo.forEach(r => { const antes = r.status; Object.assign(r, patch); if (tabela === 'spots' && 'status' in patch) { if (r.status === 'been' && antes !== 'been') r.fui_em = agora(); else if (r.status !== 'been') r.fui_em = null } });
    return /return=representation/.test(prefer) ? j(200, alvo) : j(204);
  }
  if (metodo === 'DELETE') {
    const alvo = DB[tabela].filter(r => pol.ver && pol.ver(u, r) && pol.tirar && pol.tirar(u, r) && q.filtra(r));
    DB[tabela] = DB[tabela].filter(r => !alvo.includes(r));
    if (tabela === 'trips') DB.spots = DB.spots.filter(s => !alvo.some(t => t.id === s.trip_id));
    if (tabela === 'listas') { DB.lista_membros = DB.lista_membros.filter(m => !alvo.some(l => l.id === m.lista_id)); DB.lista_spots = DB.lista_spots.filter(m => !alvo.some(l => l.id === m.lista_id)) }
    if (tabela === 'spots') { DB.spot_comments = DB.spot_comments.filter(c => !alvo.some(s => s.id === c.spot_id)); DB.spot_fotos = DB.spot_fotos.filter(c => !alvo.some(s => s.id === c.spot_id)) }
    return /return=representation/.test(prefer) ? j(200, alvo) : j(204);
  }
  return j(405, {});
}

function authResponde(caminho, metodo, corpoTxt, headers) {
  let corpo = {}; try { corpo = JSON.parse(corpoTxt || '{}') } catch (e) {}
  const j = (status, body) => ({ status, body: body === undefined ? '' : JSON.stringify(body) });
  // Login da Apple (id_token falso 'apple:<email>'): cria a conta no 1º acesso.
  if (caminho.startsWith('token') && /grant_type=id_token/.test(caminho)) {
    const email = String(corpo.id_token || '').replace(/^apple:/, '').toLowerCase();
    let c = CONTAS[email];
    if (!c) { c = novaConta(email, uuid(), {}); criarPerfil(c) }
    return j(200, sessao(c));
  }
  if (caminho.startsWith('token') && /grant_type=password/.test(caminho)) {
    const c = CONTAS[String(corpo.email || '').toLowerCase()];
    if (!c || c.senha !== corpo.password) return j(400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' });
    return j(200, sessao(c));
  }
  if (caminho.startsWith('token') && /grant_type=refresh_token/.test(caminho)) {
    const c = Object.values(CONTAS).find(x => 'rt-' + x.id === corpo.refresh_token); return c ? j(200, sessao(c)) : j(400, { error: 'invalid_grant' });
  }
  if (caminho.startsWith('signup')) {
    const email = String(corpo.email || '').toLowerCase();
    if (CONTAS[email]) return j(200, { user: Object.assign(usuario(CONTAS[email]), { identities: [] }), session: null });
    const c = novaConta(email, corpo.password, Object.assign({}, corpo.data || {}));
    criarPerfil(c);
    if (email === B_EMAIL) B = c;
    return j(200, sessao(c));   // confirmação de e-mail desligada: entra direto
  }
  if (caminho.startsWith('user')) {
    const id = quemE(headers); const c = Object.values(CONTAS).find(x => x.id === id);
    if (!c) return j(401, { msg: 'sem sessão' });
    if (metodo === 'PUT') Object.assign(c.meta, corpo.data || {});
    return j(200, usuario(c));
  }
  if (caminho.startsWith('logout')) return j(204);
  return j(200, {});
}

// ═══ Google, lugares, IA: falsos ═══
const CIDADES = [['São Paulo', 'Brasil', -23.55, -46.63], ['Rio de Janeiro', 'Brasil', -22.9, -43.2], ['Lisboa', 'Portugal', 38.72, -9.14], ['Porto', 'Portugal', 41.15, -8.61], ['Sintra', 'Portugal', 38.8, -9.38],
  ['Madri', 'Espanha', 40.42, -3.7], ['Barcelona', 'Espanha', 41.39, 2.17], ['Sevilha', 'Espanha', 37.39, -5.98], ['Roma', 'Itália', 41.9, 12.5]];
const LUGARES = [['Taberna da Rua das Flores', 'Lisboa'], ['Cervejaria Ramiro', 'Lisboa'], ['Café Santiago', 'Porto'], ['Casa Lucio', 'Madri'], ['Bar Brahma', 'São Paulo'], ['Mocotó', 'São Paulo'], ['Pastéis de Belém', 'Lisboa']];
const slug = s => semAcento(s).replace(/[^a-z0-9]+/g, '_');
function placeCidade([n, p, la, lo]) { return { id: 'ChIJcid_' + slug(n), displayName: { text: n }, formattedAddress: n + ', ' + p, types: ['locality', 'political'], primaryType: 'locality',
  addressComponents: [{ types: ['locality'], longText: n, shortText: n }, { types: ['country'], longText: p, shortText: p.slice(0, 2).toUpperCase() }], location: { latitude: la, longitude: lo } } }
function placeLugar([n, c]) { const cid = CIDADES.find(x => x[0] === c); const p = cid[1];
  return { id: 'ChIJlug_' + slug(n), displayName: { text: n }, formattedAddress: 'Rua Teste 10, ' + c + ', ' + p, types: ['restaurant', 'food', 'establishment'], primaryType: 'restaurant', rating: 4.6, userRatingCount: 900, priceLevel: 'PRICE_LEVEL_MODERATE',
    addressComponents: [{ types: ['locality'], longText: c, shortText: c }, { types: ['country'], longText: p, shortText: p.slice(0, 2).toUpperCase() }], location: { latitude: cid[2] + 0.01, longitude: cid[3] + 0.01 },
    photos: [1, 2].map(k => ({ name: 'places/ChIJlug_' + slug(n) + '/photos/AUc7tXfotoTeste' + 'x'.repeat(380) + k, authorAttributions: [{ displayName: 'Autor ' + k }] })) } }
function placesResponde(corpoTxt) {
  let b = {}; try { b = JSON.parse(corpoTxt || '{}') } catch (e) {}
  const t = semAcento(b.textQuery || '');
  if (b.op === 'searchNearby') return { places: [] };
  if (b.includedType === 'locality' || b.includedType === 'administrative_area_level_2') return { places: CIDADES.filter(c => t.includes(semAcento(c[0]))).map(placeCidade) };
  // Explorar ("restaurantes em Lisboa"): os lugares da cidade.
  const cidQ = /restaurante/.test(t) && CIDADES.find(c => t.includes(semAcento(c[0])));
  if (cidQ) return { places: LUGARES.filter(x => x[1] === cidQ[0]).map(placeLugar) };
  const l = LUGARES.filter(x => t.includes(semAcento(x[0]).slice(0, 8)));
  if (l.length) return { places: l.map(placeLugar) };
  return { places: CIDADES.filter(c => t.startsWith(semAcento(c[0]))).map(placeCidade) };
}
function lugarResponde(corpoTxt) {
  let b = {}; try { b = JSON.parse(corpoTxt || '{}') } catch (e) {}
  const t = semAcento(b.texto || '');
  if (b.op === 'sugerir') return { sugestoes: CIDADES.filter(c => semAcento(c[0]).startsWith(t)).map(c => ({ id: 'ChIJcid_' + slug(c[0]), titulo: c[0], sub: c[1], tipos: ['locality', 'political'] })),
    spots: LUGARES.filter(x => semAcento(x[0]).startsWith(t)).map(x => ({ id: 'ChIJlug_' + slug(x[0]), titulo: x[0], sub: x[1], tipos: ['restaurant'] })) };
  if (b.op === 'detalhe') { const c = CIDADES.find(x => 'ChIJcid_' + slug(x[0]) === b.id); if (c) return { lugar: placeCidade(c) }; const l = LUGARES.find(x => 'ChIJlug_' + slug(x[0]) === b.id); return l ? { lugar: placeLugar(l) } : {} }
  return {};
}
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

// ═══ o navegador ═══
const br = await puppeteer.launch({ executablePath: acharChrome(), args: ['--no-first-run'] });
const PAGINAS = {};
const I18N_FALTA = new Set();
async function abrirAparelho(nome, { casca }) {
  // Contexto separado = aparelho separado (localStorage próprio).
  const ctx = await br.createBrowserContext();
  const pg = await ctx.newPage();
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  pg.__nome = nome; pg.__erros = [];
  if (Number(process.env.LENTO) > 1) { const cdp = await pg.createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.LENTO) }) }
  pg.on('pageerror', e => pg.__erros.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) pg.__erros.push('console: ' + m.text().slice(0, 300)) });
  pg.on('dialog', d => d.dismiss().catch(() => {}));
  // Recarga que o teste não pediu (o app sai da conta, por exemplo) derruba a
  // próxima chamada com "detached Frame" — aqui ela aparece com nome e hora.
  pg.on('framenavigated', f => { if (f === pg.mainFrame() && !pg.__indo) console.log(`  [recarregou sozinho] aparelho ${nome} · jornada ${JORNADA} · ${f.url()}`) });
  // Língua (13/10): o Chrome do teste é em inglês; sem isto o app abriria em
  // inglês. IDIOMA=en roda as jornadas no app em inglês.
  await pg.evaluateOnNewDocument((lang) => { try { localStorage.setItem('spot_idioma', lang) } catch (e) {} }, process.env.IDIOMA || 'pt');
  if (process.env.IDIOMA === 'en') await pg.exposeFunction('__i18nFalta', (s) => I18N_FALTA.add(s));
  await pg.evaluateOnNewDocument((casca) => {
    // O seletor de confirmação do app (perguntar) é testado à parte; aqui
    // "Sim" sempre, pra a jornada andar.
    window.__CONFIRMA_SEMPRE = true;
    window.__casca = [];
    if (casca) {
      window.ReactNativeWebView = { postMessage: m => { try { window.__casca.push(JSON.parse(m)) } catch (e) { window.__casca.push({ cru: String(m) }) } } };
      window.enderecoDeVoltaDoLogin = 'spot://x';
    }
    // Compartilhar (convite, mandar pro grupo) não abre folha nenhuma aqui.
    try { navigator.share = async d => { window.__compartilhado = (window.__compartilhado || []).concat([d]) } } catch (e) {}
  }, !!casca);
  await pg.setRequestInterception(true);
  // Quantos pedidos este aparelho tem no ar e quando foi o último movimento:
  // é por aí que `ir` sabe se o app ainda está trabalhando (ver sossego).
  pg.__voando = 0; pg.__ultimo = 0;
  pg.on('request', r => {
    pg.__voando++; pg.__ultimo = Date.now();
    trataPedido(pg, r).catch(e => { console.log('mock quebrou', e.message); try { r.abort() } catch (x) {} })
      .finally(() => { pg.__voando = Math.max(0, pg.__voando - 1); pg.__ultimo = Date.now() });
  });
  PAGINAS[nome] = pg;
  return pg;
}
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': '*' };
async function trataPedido(pg, r) {
  const u = r.url(), metodo = r.method();
  const responde = (status, body, tipo) => r.respond({ status, headers: CORS, contentType: tipo || 'application/json', body: body === undefined ? '' : body });
  if (metodo === 'OPTIONS') return r.respond({ status: 204, headers: CORS });
  const h = r.headers();
  let m = u.match(/supabase\.co\/rest\/v1\/([a-z_]+)(?:\/([^?]*))?\??(.*)$/);
  if (m) {
    const tabela = m[1], qs = m[1] === 'rpc' ? m[2] : m[3];
    if (REDE === 'fora' && !(metodo === 'POST' && tabela === 'spots')) return r.abort('internetdisconnected');
    if (SEGURA && metodo === 'PATCH' && tabela === 'spots') await SEGURA;
    const res = restResponde(metodo, tabela, qs, r.postData(), h);
    if (REDE !== 'ok' && metodo === 'POST' && tabela === 'spots') { if (REDE === 'perde') REDE = 'ok'; return r.abort('connectionreset') }
    if (res.status >= 400 && VERBOSO) console.log('   [' + pg.__nome + '] ' + metodo + ' ' + tabela + ' → ' + res.status + ' ' + res.body.slice(0, 120));
    return responde(res.status, res.body);
  }
  m = u.match(/supabase\.co\/auth\/v1\/(.*)$/);
  if (m) { const res = authResponde(m[1], metodo, r.postData(), h); return responde(res.status, res.body) }
  if (/supabase\.co\/storage\/v1\/object\/uploads\//.test(u)) { if (metodo === 'POST') return responde(200, JSON.stringify({ Key: 'uploads/x' })); return responde(200, PNG1, 'image/png') }
  // Bucket público (003): a URL pública abre sem RLS. FALHA_STORAGE simula um soluço.
  if (/supabase\.co\/storage\/v1\/object\/public\/uploads\//.test(u)) return FALHA_STORAGE ? responde(503, 'indisponivel', 'text/plain') : responde(200, PNG1, 'image/png');
  if (/supabase\.co\/storage/.test(u)) return responde(200, '[]');
  if (u.startsWith(SITE + '/api/')) {
    const api = u.slice(SITE.length + 5).split('?')[0];
    if (api === 'notificar') { let b = {}; try { b = JSON.parse(r.postData() || '{}') } catch (e) {} AVISOS.push(Object.assign({ de: quemE(h), aparelho: pg.__nome }, b)); return responde(200, '{"ok":true}') }
    if (api === 'erro') { let b = {}; try { b = JSON.parse(r.postData() || '{}') } catch (e) {} ERROS_APP.push(Object.assign({ aparelho: pg.__nome }, b)); return responde(200, '{}') }
    if (api === 'places') return responde(200, JSON.stringify(placesResponde(r.postData())));
    if (api === 'lugar') return responde(200, JSON.stringify(lugarResponde(r.postData())));
    if (api === 'place-photo' || api === 'foto' || api === 'city-photo' && metodo === 'GET' && /img=1/.test(u)) return responde(200, PNG1, 'image/png');
    // Hotspots da semana (vitrine pública): duas cidades, 3 lugares em SP.
    if (api === 'hotspots') return responde(200, JSON.stringify({ listas: [{ cidade: 'São Paulo', lugares: [{ id: 'g1', categoria: 'food', nome: 'Bar do Teste', bairro: 'Pinheiros', tipo: 'bar', foto: '', n: 6 }, { id: 'g2', categoria: 'food', nome: 'Cantina Dois', bairro: 'Bixiga', tipo: '', foto: '' }, { id: 'g3', categoria: 'experience', nome: 'Museu Três', bairro: 'Centro', tipo: '', foto: '' }] }, { cidade: 'Rio de Janeiro', lugares: [{ id: 'g4', categoria: 'food', nome: 'Boteco Rio', bairro: 'Botafogo', tipo: '', foto: '' }] }] }));
    if (api === 'busca-ia' && metodo !== 'GET') { try { PEDIDOS_IA.push(JSON.parse(r.postData() || '{}')) } catch (e) {} }
    if (api === 'busca-ia') return responde(200, JSON.stringify(metodo === 'GET' ? { ligado: true } : { etiquetas: ['Japonês', 'Lisboa', 'Até R$ 100'], categoria: 'food', lugares: [{ id: 'gT', nome: 'Taberna da Rua das Flores', endereco: 'R. da Rua das Flores, 103 - Chiado, Lisboa, Portugal', lat: 38.71, lng: -9.14, nota: 4.6, preco: 2, precoDe: 60, precoAte: 90, tipo: 'restaurant', maps: '', site: '', foto: '', categoria: 'food' }] }));
    if (api === 'pais') return responde(200, JSON.stringify({ capital: 'Lisboa', habitantes: 10347892, linguas: ['português'], moeda: 'EUR', fuso: 'Europe/Lisbon', dolar: 0.86, dolarEmReal: 5.4 }));
    if (api === 'importar') return responde(200, JSON.stringify(metodo === 'GET' ? { ligado: true } : { lugares: [] }));
    // Lista pública aberta antes de instalar (26/10): LISTA_CONEXAO = { codigo, dono, spots }.
    if (api === 'lista') {
      let b = {}; try { b = JSON.parse(r.postData() || '{}') } catch (e) {}
      const L = LISTA_CONEXAO;
      if (b.op === 'resumo') return responde(200, JSON.stringify(L && b.codigo === L.codigo ? { titulo: 'Lisboa', pais: 'Portugal', dono: L.dono, spots: L.spots.map((s) => ({ id: s.id, name: s.name, category: s.category, city: s.city, status: 'been' })) } : { sumiu: true }));
      if (b.op === 'spot') { const s = L && L.spots.find((x) => x.id === b.id); return responde(200, JSON.stringify(s ? { spot: s, pais: 'Portugal' } : { sumiu: true })) }
      return responde(200, JSON.stringify({ codigo: 'abcdefgh1234' }));
    }
    // Convite aberto no Safari antes de instalar (08/10): CONVITE_CONEXAO é o
    // que /c/<código> anotou pra conexão de quem chama.
    if (api === 'convite-conexao') { CONSULTAS_CONEXAO++; return responde(200, JSON.stringify({ codigo: CONVITE_CONEXAO, lista: (LISTA_CONEXAO && LISTA_CONEXAO.codigo) || '' })) }
    return responde(200, '{}');
  }
  if (/fonts\.(googleapis|gstatic)\.com|unsplash|googleusercontent|maps\.googleapis/.test(u)) return responde(200, '', 'text/plain');
  return r.continue();
}

// ═══ ajudas por aparelho ═══
const ev = (pg, fn, ...a) => pg.evaluate(fn, ...a);
// ESPERA FIXA NÃO É GARANTIA (28/12/2026). `ir` rodava o comando e esperava um
// tempo fixo; o que vinha depois conferia o resultado. Com a máquina ocupada o
// app ainda estava no meio das idas ao servidor, a conferência vinha vazia e a
// trava barrava uma subida boa (jornada 9, "salva os spots da lista"). São 200
// chamadas iguais, então o conserto é na regra: depois do tempo pedido, `ir`
// só devolve quando o app sossegou — nenhum pedido no ar e nada novo há 300 ms.
// Em máquina folgada isso não custa nada (o último pedido já foi há mais tempo).
async function sossego(pg, quieto = 300, teto = 8000) {
  const fim = Date.now() + teto;
  while (Date.now() < fim) { if (!pg.__voando && Date.now() - pg.__ultimo >= quieto) return true; await espera(40) }
  return false;
}
async function ir(pg, codigo, ms = 600) { try { await pg.evaluate(codigo) } catch (e) { pg.__erros.push('[script do teste] ' + e.message.split('\n')[0]) } await espera(ms); await sossego(pg) }
async function carregar(pg) {
  pg.__indo = true;
  const folga = Math.max(1, Number(process.env.LENTO) || 1);
  try { await pg.goto(SITE + '/index.html', { waitUntil: 'domcontentloaded', timeout: 20000 * folga }) } finally { pg.__indo = false }
  await ate(() => ev(pg, () => typeof S !== 'undefined' && !!document.querySelector('.screen.active') && document.querySelector('.screen.active').id !== 'loading'), 8000 * folga);
  await ev(pg, () => { window.confirmar = async () => true });
}
async function entrar(pg, email, senha, cadastro) {
  await ev(pg, ([email, senha, cadastro]) => {
    if (cadastro && authMode !== 'signup') toggleAuthMode();
    if (!cadastro && authMode !== 'signin') toggleAuthMode();
    document.getElementById('authEmail').value = email; document.getElementById('authPassword').value = senha;
    return handleAuth();
  }, [email, senha, cadastro]);
  await ate(() => ev(pg, () => !!(S.user && S.user.id)), 6000);
  await ate(() => ev(pg, () => typeof DADOS_DA_CONTA !== 'undefined' && DADOS_DA_CONTA), 6000);
  await espera(800);
}
const tela = pg => ev(pg, () => { const s = document.querySelector('.screen.active'); return s && s.id });
const janelas = pg => ev(pg, () => [...document.querySelectorAll('.overlay.show')].map(o => o.id));
const texto = (pg, sel) => ev(pg, s => { const e = document.querySelector(s); return e ? e.innerText : null }, sel);
const casca = (pg, tipo) => ev(pg, t => (window.__casca || []).filter(m => !t || m.tipo === t), tipo);
const ultimoPacote = async (pg, tipo) => { const l = await casca(pg, tipo); return l[l.length - 1] || null };
const limpaCasca = pg => ev(pg, () => { window.__casca = [] });
const errosDe = pg => { const e = pg.__erros.slice(); pg.__erros.length = 0; return e };
const nomeDe = id => (DB.profiles.find(p => p.id === id) || {}).display_name;

// Adicionar spot pela busca, como a pessoa faz: + → busca → resultado → nota.
async function adicionarSpot(pg, { busca, status, nota, texto: frase, foto, trip }) {
  await ir(pg, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');${trip ? `S.addTrip=S.trips.find(t=>t.id==='${trip}');` : 'S.addTrip=null;'}abrirBuscaDeSpot();${trip ? `S.addTrip=S.trips.find(t=>t.id==='${trip}');` : ''}const i=document.getElementById('placeSearch');i.value=${JSON.stringify(busca)};searchPlaces(i.value)})()`, 300);
  const achou = await ate(() => ev(pg, () => document.querySelectorAll('#searchResults .search-result').length), 4000);
  if (!achou) return { erro: 'busca sem resultado: ' + busca };
  await ir(pg, `document.querySelector('#searchResults .search-result').click()`, 300);
  const abriu = await ate(() => ev(pg, () => document.getElementById('ov-note').classList.contains('show')), 4000);
  if (!abriu) return { erro: 'folha da nota não abriu (janelas: ' + (await janelas(pg)).join(',') + ')' };
  await ev(pg, ([status, nota, frase, foto]) => {
    setSpotStatus(status);
    if (status === 'been') setAddRating(Math.ceil(nota), { clientX: 0, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 10 }) } });
    if (status === 'been' && nota % 1) { addRating = nota; pintarEstrelas('#addStars', addRating); atualizarBotaoSalvar() }
    document.getElementById('noteField').value = frase || '';
    if (foto) { const c = document.createElement('canvas'); c.width = c.height = 4; return new Promise(ok => c.toBlob(b => { NOTA_FOTO = new File([b], 'prato.jpg', { type: 'image/jpeg' }); ok() }, 'image/jpeg')) }
  }, [status, nota || 0, frase, !!foto]);
  const antes = DB.spots.length;
  await ir(pg, `saveSpot(false)`, 300);
  await ate(() => DB.spots.length > antes || DB.spots.some(s => s.name === busca && s.status === status), 5000);
  await espera(600);
  return { spot: DB.spots.filter(s => s.name === busca).pop() };
}

// ════════════════════════════════════════════════════════════════════════
const PEDIDOS_IA = [];
const pa = await abrirAparelho('A', { casca: false });
const pb = await abrirAparelho('B', { casca: true });

// ═══ JORNADA 1 · cadastro de B, pedido de amizade, aceite, feed ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 1) await fim();
JORNADA = '1 cadastro+amizade';
console.log('\n── ' + JORNADA);
await carregar(pa);
await entrar(pa, A.email, A.senha, false);
confere(await tela(pa) === 'dashboard', 'A entra e cai em Viagens', await tela(pa));

await carregar(pb);
confere(await tela(pb) === 'login', 'B abre o app sem conta e vê o login', await tela(pb));
await entrar(pb, B_EMAIL, B_SENHA, true);
confere(!!B && (await ev(pb, () => S.user && S.user.id)) === B.id, 'B se cadastra e a sessão entra');
const onbAbriu = await ate(() => ev(pb, () => document.getElementById('ov-onb').classList.contains('show')), 5000);
confere(onbAbriu, 'primeiro acesso abre pra B');
// casca: com o primeiro acesso aberto, a tela nativa não pode ir pra frente
const telaMsg = await ultimoPacote(pb, 'tela');
confere(telaMsg && telaMsg.comAbas === false, 'casca: abas nativas escondidas durante o primeiro acesso', telaMsg);
// passo 1: cidade
await ir(pb, `onbIr(1)`, 300);
await ir(pb, `(()=>{const i=document.getElementById('onbCidade');i.value='Rio';onbBuscarCidade('Rio')})()`, 900);
const cidadesOnb = await ev(pb, () => (ONB.cidades || []).map(c => c.nome + '/' + c.pais));
confere(cidadesOnb.includes('Rio de Janeiro/Brasil'), 'onb: busca acha Rio de Janeiro', cidadesOnb);
await ir(pb, `onbEscolherCidade(ONB.cidades.findIndex(c=>c.nome==='Rio de Janeiro'))`, 200);
await ir(pb, `onbSalvarCidade()`, 900);
const perfB = DB.profiles.find(p => p.id === B.id);
confere(perfB.home_city === 'Rio de Janeiro' && perfB.home_country === 'Brasil', 'onb: cidade de B gravada no perfil', perfB);
confere(await ev(pb, () => ONB.passo) === 2, 'onb: segue pros países', await ev(pb, () => ONB.passo));
// passo 2: países (Brasil já vem marcado) + Portugal
await ir(pb, `onbMarcarPais(COUNTRIES.findIndex(c=>c.name==='Portugal'))`, 200);
await ir(pb, `onbSalvarPaises()`, 1000);
const quickB = DB.trips.filter(t => t.user_id === B.id && t.dates === '__quickvisit__').map(t => t.name).sort();
confere(JSON.stringify(quickB) === '["Brasil","Portugal"]', 'onb: países de B marcados (Brasil + Portugal)', quickB);
confere(await ev(pb, () => ONB.passo) === 6, 'onb: passo das cidades (9f) aparece', await ev(pb, () => ONB.passo));
// passo 6: cidades — busca Porto e marca
await ir(pb, `(()=>{const i=document.getElementById('cvBusca');i.value='Porto';cvBuscar('Porto')})()`, 1200);
await ir(pb, `(()=>{const l=[...document.querySelectorAll('#cvLista .cv-linha:not(.on)')].find(x=>/Porto/.test(x.innerText));if(l)l.click()})()`, 300);
await ir(pb, `cvSalvar()`, 1200);
const cvB = DB.cidades_visitadas.filter(c => c.user_id === B.id).map(c => c.nome);
confere(cvB.includes('Porto'), 'onb: cidade Porto marcada por B', cvB);
confere(await ev(pb, () => ONB.passo) === 3, 'onb: segue pro Colar', await ev(pb, () => ONB.passo));
// passo 3: colar (vazio) → amigos
await ir(pb, `onbIr(4)`, 300);
// passo 4: B procura A pelo nome no primeiro acesso — só olha
await ir(pb, `(()=>{const i=document.getElementById('onbPessoa');i.value='ana te';buscarPessoas('ana te','onbPessoas','onbPessoa')})()`, 1300);
const achouNoOnb = await texto(pb, '#onbPessoas');
confere(/Ana Teste/.test(achouNoOnb || ''), 'onb: busca de pessoas acha a Ana', achouNoOnb);
await ir(pb, `onbIr(5)`, 600);
await ir(pb, `onbTerminar()`, 1500);
confere(!(await janelas(pb)).includes('ov-onb'), 'onb: termina e fecha');
confere(B.meta.onboarding_done === true, 'onb: marca cadastro feito na conta de login', B.meta);
// 09/10: depois do primeiro acesso vem o "Como o Spot funciona"; o pedido de
// notificação espera ele fechar.
confere((await janelas(pb)).includes('ov-aba'), 'onb: explica a aba Você no fim', await janelas(pb));
await ir(pb, `fecharExplicaAba()`, 500);
const pushPedido = (await casca(pb, 'pedir-push')).length;
confere(pushPedido >= 1, 'casca: pede permissão de push no fim do primeiro acesso (depois do tutorial)');
const placarB = await ev(pb, () => ({ paises: PLACAR.paises, cidades: PLACAR.cidades }));
confere(placarB.paises === 2, 'placar de B: 2 países depois do primeiro acesso', placarB);
const pacViagensOnb = (await casca(pb, 'viagens')).filter(m => m.pronto).pop();
confere(pacViagensOnb && pacViagensOnb.dados.paises === placarB.paises && pacViagensOnb.dados.cidades === placarB.cidades, 'casca: aba Viagens nativa recebe o placar do primeiro acesso', pacViagensOnb && { paises: pacViagensOnb.dados.paises, cidades: pacViagensOnb.dados.cidades, placarB });
confere(pacViagensOnb && pacViagensOnb.dados.mapa.length === 2, 'casca: mapa nativo com os 2 países marcados', pacViagensOnb && pacViagensOnb.dados.mapa);

// A procura B pelo nome (search_profiles) e manda pedido
const buscarEPedir = async () => {
  await ir(pa, `(async()=>{goTo('friends');await loadFriends(true)})()`, 1000);
  await ir(pa, `(()=>{abrirAddFriend();const i=document.getElementById('friendUsernameInput');i.value='bruno';buscarPessoas('bruno')})()`, 1300);
  const linha = await texto(pa, '#buscaPessoasRes');
  await ir(pa, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${B.id}'))`, 1200);
  return linha;
};
const linhaB = await buscarEPedir();
confere(/bruno/i.test(linhaB || ''), 'A acha B pela busca', linhaB);
confere(/Mora em Rio de Janeiro/.test(linhaB || ''), 'busca mostra "Mora em Rio de Janeiro" de B', linhaB);
const pedido0 = DB.follows.find(f => f.follower_id === A.id && f.following_id === B.id);
await ir(pa, `closeOv('ov-addfriend')`, 200);
// 1ª vez B RECUSA (pela casca); A pode pedir de novo
await ir(pb, `(async()=>{window.irParaAba('friends')})()`, 1500);
await ir(pb, `window.acaoDeAmigos('recusar','${pedido0 && pedido0.id}')`, 1500);
confere(pedido0 && !DB.follows.some(f => f.id === pedido0.id), 'B recusa pela tela nativa → pedido apagado');
const pacRecusa = await ultimoPacote(pb, 'amigos');
confere(pacRecusa && !(pacRecusa.dados.recebidos || []).length, 'casca de B sem o pedido recusado', pacRecusa && pacRecusa.dados.recebidos);
await buscarEPedir();
const pedido = DB.follows.find(f => f.follower_id === A.id && f.following_id === B.id);
confere(pedido && pedido.status === 'pending', 'pedido A→B gravado como pendente', pedido);
confere(AVISOS.some(a => a.tipo === 'pedido' && a.alvo === B.id && a.de === A.id), 'aviso "pedido" chega pra B', AVISOS);
confere(/pedido enviado/i.test(await texto(pa, '#buscaPessoasRes') || ''), 'busca de A troca o botão por "pedido enviado"');
await ir(pa, `closeOv('ov-addfriend')`, 200);

// B vê o pedido: na web e no pacote da casca. B toca no aviso do pedido —
// a casca faz irParaAba('friends') + switchFriendsTab('pedidos') (App.js aplicarToque).
await limpaCasca(pb);
await ir(pb, `(()=>{irParaAba('friends');switchFriendsTab('pedidos')})()`, 1800);
const recebidosWeb = await ev(pb, () => (FRIENDS_DATA && FRIENDS_DATA.incoming || []).map(r => r.follower_id));
confere(recebidosWeb.includes(A.id), 'B vê o pedido de A (web)', recebidosWeb);
const pacoteAm = await ultimoPacote(pb, 'amigos');
const rec = pacoteAm && pacoteAm.dados && pacoteAm.dados.recebidos || [];
confere(rec.some(x => x.id === A.id && x.nome === 'Ana Teste' && x.pedido === pedido.id), 'B vê o pedido de A no pacote da casca (nome + id do pedido)', rec);
confere(pacoteAm && pacoteAm.dados && pacoteAm.dados.atividadeNova === true, 'casca: ponto de Atividade aceso com pedido recebido', pacoteAm && pacoteAm.dados && pacoteAm.dados.atividadeNova);
confere(rec[0] && /São Paulo/.test(rec[0].detalhe || ''), 'pacote: detalhe do pedido traz a cidade de A', rec[0]);
// a Atividade web lista o pedido
await ir(pb, `abrirAtividade()`, 1200);
confere(/Ana Teste/.test(await texto(pb, '#atCorpo') || ''), 'Atividade de B mostra o pedido da Ana', await texto(pb, '#atCorpo'));
// A, com a tela parada mostrando o pedido enviado (antes de B aceitar)
await ir(pa, `(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1200);
confere((await ev(pa, () => FRIENDS_DATA.outgoing.map(r => r.id))).includes(pedido && pedido.id), 'A vê o pedido enviado (pra poder cancelar)');
// B aceita PELA CASCA (como o toque na aba nativa)
await ir(pb,`window.acaoDeAmigos('aceitar','${pedido.id}')`, 1800);
confere(pedido.status === 'accepted', 'B aceita pela tela nativa → amizade aceita no banco', pedido.status);
confere(AVISOS.some(a => a.tipo === 'aceite' && a.alvo === A.id && a.de === B.id), 'aviso de aceite chega pra A', AVISOS.map(a => a.tipo + '→' + nomeDe(a.alvo)));
const pacAceito = await ultimoPacote(pb, 'amigos');
confere(pacAceito && (pacAceito.dados.amigos || []).some(x => x.id === A.id), 'pacote da casca de B já lista A como amiga', pacAceito && pacAceito.dados && pacAceito.dados.amigos);
confere(pacAceito && !(pacAceito.dados.recebidos || []).length, 'pacote da casca de B sem pedido pendente depois de aceitar', pacAceito && pacAceito.dados.recebidos);
// Logo depois de aceitar: a lista de amigos do Planejar/ficha ("Ana foi")
// tem que já contar com A.
const amigosDoPln = await ev(pb, async () => await plnCarregarAmigos());
confere(amigosDoPln.includes(A.id), 'B logo depois de aceitar: Planejar/ficha já contam A como amiga', { amigosDoPln, cacheDe: 'PLN_AMIGOS (2 min)' });
// A toca "Cancelar" na tela velha, DEPOIS de B aceitar: a amizade fica.
await ir(pa, `cancelRequest('${pedido && pedido.id}')`, 1200);
confere(amigos(A.id, B.id), '"Cancelar" na tela velha não desfaz a amizade recém-aceita');
// A recarrega amigos e vê B
await ir(pa,`(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1500);
confere((await ev(pa, () => FRIENDS_DATA.friendIds)).includes(B.id), 'A vê B como amigo');
confere(!(await ev(pa, () => FRIENDS_DATA.outgoing.length)), 'A sem pedido enviado pendente');
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 2 · spots de A, privacidade, comentário e resposta ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 2) await fim();
JORNADA = '2 spots+comentario';
console.log('\n── ' + JORNADA);
let r = await adicionarSpot(pa, { busca: 'Taberna da Rua das Flores', status: 'been', nota: 4.5, texto: 'Petiscos no balcão', foto: true });
confere(!r.erro && r.spot && r.spot.status === 'been' && Number(r.spot.my_rating) === 4.5, 'A salva Taberna como Fui 4,5', r.erro || r.spot);
confere(r.spot && r.spot.my_review === 'Petiscos no balcão', 'frase do Fui vai pra my_review', r.spot && { note: r.spot.my_note, review: r.spot.my_review });
confere(r.spot && /storage\/v1\/object\/public\/uploads\//.test(r.spot.photo_url || ''), 'foto própria vira a foto do spot', { foto: r.spot && String(r.spot.photo_url).slice(0, 80), patches: ESCRITAS.filter(e => 'photo_url' in e.patch).map(e => String(e.patch.photo_url).slice(0, 60)), fotos: DB.spot_fotos.map(f => f.url.slice(-30)), erros: pa.__erros.slice(0, 3) });
confere(r.spot && DB.spot_fotos.some(f => f.spot_id === r.spot.id), 'foto própria entra em spot_fotos');
const spTaberna = r.spot;
const tripPortugal = DB.trips.find(t => t.id === (spTaberna || {}).trip_id);
confere(tripPortugal && tripPortugal.name === 'Portugal' && !tripPortugal.privada, 'spot cria a viagem Portugal (não privada)', tripPortugal);
r = await adicionarSpot(pa, { busca: 'Cervejaria Ramiro', status: 'want', texto: 'ir no almoço' });
const spRamiro = r.spot;
confere(spRamiro && spRamiro.status === 'want' && spRamiro.trip_id === (tripPortugal || {}).id, 'A salva Ramiro como Quero ir na viagem Portugal', r.erro || spRamiro);
// O texto da ficha não se perde com a rede ruim (01/01/2027).
{
  const escreve = t => ev(pa, t => { const c = document.getElementById('fiCampo'); c.value = t; c.dispatchEvent(new Event('input', { bubbles: true })) }, t);
  const ficha = () => ev(pa, () => ({ campo: document.getElementById('fiCampo').value, fui: document.getElementById('t-been').classList.contains('on'), dica: document.getElementById('fiDica').style.display !== 'none' }));
  const abre = id => ir(pa, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));openPlace('${id}','profile')})()`, 300);
  const noBanco = () => DB.spots.find(s => s.id === spRamiro.id);
  await abre(spRamiro.id);
  REDE = 'fora';
  await escreve('sem sinal no metrô');
  await ir(pa, `setStatus('been')`, 400);
  let f = await ficha();
  confere(f.campo === 'sem sinal no metrô' && !f.fui && f.dica, 'Fui sem rede: volta pra Quero ir com o texto digitado e avisa', f);
  await abre(spTaberna.id);
  f = await ficha();
  confere(f.campo === 'Petiscos no balcão' && !f.dica, 'o texto que não gravou não aparece em outro spot', f);
  await abre(spRamiro.id);
  f = await ficha();
  confere(f.campo === 'sem sinal no metrô', 'abrir a ficha de novo ainda mostra o texto', f);
  REDE = 'ok';
  await ev(pa, () => window.dispatchEvent(new Event('online')));
  await ate(() => noBanco().my_note === 'sem sinal no metrô', 5000);
  f = await ficha();
  confere(noBanco().my_note === 'sem sinal no metrô' && !f.dica, 'a rede voltou: grava sozinho e o aviso some', { n: noBanco().my_note, f });
  // Rede lenta: escreve já em "Fui" antes de o banco confirmar o Fui.
  let solta; SEGURA = new Promise(ok => { solta = ok });
  await ev(pa, () => { setStatus('been') });
  await ate(() => ev(pa, () => document.getElementById('t-been').classList.contains('on')), 3000);
  await escreve('valeu a fila');
  await espera(1000);
  solta(); SEGURA = null;
  await ate(() => noBanco().my_review === 'valeu a fila' && noBanco().status === 'been', 5000);
  confere(noBanco().my_review === 'valeu a fila' && noBanco().my_note === 'sem sinal no metrô' && noBanco().status === 'been', 'rede lenta: o texto do Fui vai pra my_review, não por cima do Quero ir', { r: noBanco().my_review, n: noBanco().my_note, s: noBanco().status });
  // Digitou e abriu outro spot na mesma hora.
  await escreve('valeu muito a fila');
  await abre(spTaberna.id);
  await ate(() => noBanco().my_review === 'valeu muito a fila', 5000);
  confere(noBanco().my_review === 'valeu muito a fila' && DB.spots.find(s => s.id === spTaberna.id).my_review === 'Petiscos no balcão', 'trocar de spot logo depois de digitar não perde nem mistura o texto', noBanco().my_review);
  // Como estava, pras jornadas seguintes.
  await abre(spRamiro.id);
  await escreve(''); await ir(pa, `setStatus('want')`, 400);
  await escreve('ir no almoço'); await ate(() => noBanco().my_note === 'ir no almoço' && noBanco().status === 'want', 5000);
  await ir(pa, `backFromPlace()`, 300);
  errosDe(pa);
}
// A foto SUA não pode ser trocada pela do Google porque falhou ao carregar uma vez.
FALHA_STORAGE = true;
await ir(pa, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));openPlace('${(spTaberna || {}).id}','profile')})()`, 2500);
FALHA_STORAGE = false;
confere(/\/storage\//.test((spTaberna || {}).photo_url || ''), 'foto sua continua no spot depois de uma falha ao carregar', String((spTaberna || {}).photo_url).slice(0, 90));
await ir(pa, `backFromPlace()`, 300);
// próxima viagem privada: Espanha
await ir(pa, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('profile');abrirNovaViagem();newTripCityResults=[{city:'',country:'Espanha'}];document.getElementById('countryList').innerHTML=newTripCityResults.map(linhaDeDestino).join('');selectNewTripCity(0)})()`, 500);
await ir(pa, `createTrip()`, 1500);
const tripEsp = DB.trips.find(t => t.user_id === A.id && t.name === 'Espanha');
confere(tripEsp && tripEsp.privada === true && tripEsp.proxima === true, 'próxima viagem Espanha criada privada', tripEsp);
r = await adicionarSpot(pa, { busca: 'Casa Lucio', status: 'want', trip: tripEsp && tripEsp.id });
const spLucio = r.spot;
confere(spLucio && spLucio.trip_id === (tripEsp || {}).id && spLucio.status === 'want', 'Casa Lucio (Quero ir) entra na próxima viagem privada', r.erro || spLucio);
// mais dois Fui que B NÃO vai salvar sozinho (pro Montar da jornada 3)
r = await adicionarSpot(pa, { busca: 'Pastéis de Belém', status: 'been', nota: 5 });
confere(r.spot && r.spot.status === 'been' && r.spot.trip_id === (tripPortugal || {}).id, 'A salva Pastéis de Belém (Fui 5) em Portugal', r.erro || r.spot);
r = await adicionarSpot(pa, { busca: 'Bar Brahma', status: 'been', nota: 4 });
const casaA = DB.trips.find(t => t.user_id === A.id && t.dates === '__casa__');
confere(r.spot && r.spot.trip_id === (casaA || {}).id, 'Bar Brahma (São Paulo) vai pra "Onde você mora" de A', r.erro || r.spot);
errosDe(pa);

// B olha o perfil de A
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await openFriend('${A.id}')})()`, 1800);
const vistosPorB = await ev(pb, () => (FRIEND.todos || []).map(s => s.name + ':' + s.status));
confere(vistosPorB.includes('Taberna da Rua das Flores:been'), 'B vê o Fui de A', vistosPorB);
confere(vistosPorB.includes('Cervejaria Ramiro:want'), 'B vê o Quero ir de viagem NÃO privada', vistosPorB);
confere(!vistosPorB.some(x => /Casa Lucio/.test(x)), 'B NÃO vê o Quero ir da próxima viagem privada', vistosPorB);
const viagensVistas = await ev(pb, () => (FRIEND.trips || []).map(t => t.name));
confere(!viagensVistas.includes('Espanha'), 'B NÃO vê a viagem privada sem Fui', viagensVistas);
const paginaAmigo = await texto(pb, '#friend');
confere(!/Casa Lucio|Espanha/.test(paginaAmigo || ''), 'tela do perfil de A no aparelho de B sem Casa Lucio/Espanha');
// "Quem vê": A abre a Espanha pros amigos → B passa a ver; fecha de novo → some
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));openTrip('${tripEsp && tripEsp.id}');await new Promise(r=>setTimeout(r,800));await trocarQuemVe(false)})()`, 1000);
confere(tripEsp && tripEsp.privada === false, 'A troca a Espanha pra "amigos veem"', tripEsp && tripEsp.privada);
await ir(pb, `openFriend('${A.id}')`, 1800);
const comAberta = await ev(pb, () => (FRIEND.todos || []).map(s => s.name));
confere(comAberta.includes('Casa Lucio'), 'com "amigos veem", B vê o Quero ir da Espanha', comAberta);
await ir(pa, `trocarQuemVe(true)`, 1000);
await ir(pb, `openFriend('${A.id}')`, 1800);
confere(!(await ev(pb, () => (FRIEND.todos || []).map(s => s.name))).includes('Casa Lucio'), 'de volta a "só eu", B deixa de ver');
await ir(pa, `goTo('profile')`, 300);
// feed de B: só o Fui
await ir(pb, `(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1800);
const feedB = await ev(pb, () => FRIENDS_DATA.feedItems.map(i => i.tipo + ':' + (i.spot ? i.spot.name : i.html)));
confere(feedB.some(x => /visita:Taberna/.test(x)), 'feed de B mostra a visita da Taberna', feedB);
confere(!feedB.some(x => /Espanha|Casa Lucio/.test(x)), 'feed de B não mostra a próxima viagem privada', feedB);
const pacFeed = await ultimoPacote(pb, 'amigos');
const cardTab = pacFeed && (pacFeed.dados.feed || []).find(f => f.lugar === 'Taberna da Rua das Flores');
confere(cardTab && cardTab.estrelas === 4.5 && cardTab.nota === 'Petiscos no balcão', 'pacote da casca: card da Taberna com 4,5 e a frase', cardTab);
confere(cardTab && /^https?:\/\//.test(cardTab.foto || ''), 'pacote da casca: foto do card com endereço completo', cardTab && cardTab.foto);
// B comenta no spot de A (pela ficha aberta a partir do feed)
const iFeed = await ev(pb, () => FRIENDS_DATA.feedItems.findIndex(i => i.spot && i.spot.name === 'Taberna da Rua das Flores'));
await ir(pb, `window.acaoDeAmigos('abrirVisita',${iFeed})`, 1800);
confere(await tela(pb) === 'place', 'B abre a ficha da Taberna pelo feed (casca)', await tela(pb));
const temCampo = await ate(() => ev(pb, () => !!document.getElementById('campo-placeComentarios')), 4000);
confere(temCampo, 'ficha do spot de A tem campo de comentário pra B');
await ir(pb, `(()=>{const c=document.getElementById('campo-placeComentarios');c.value='Precisa reservar?';const b=document.querySelector('#placeComentarios button[onclick^="enviarComentario"]');if(b)b.click();else throw new Error('sem botão enviar')})()`, 1200);
const coment = DB.spot_comments.find(c => c.spot_id === (spTaberna || {}).id && c.user_id === (B || {}).id);
confere(coment && coment.body === 'Precisa reservar?', 'comentário de B gravado no spot de A', DB.spot_comments);
confere(AVISOS.some(a => a.tipo === 'comentario' && a.alvo === A.id && a.de === B.id && a.spot === (spTaberna || {}).id), 'aviso "comentario" chega pra A com o id do spot', AVISOS.map(a => a.tipo + '→' + nomeDe(a.alvo)));
// A recebe: feed e Atividade
await ir(pa, `(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1800);
const feedA = await ev(pa, () => FRIENDS_DATA.feedItems.map(i => i.tipo + ':' + (i.html || (i.spot && i.spot.name))));
// 13/10 (o Lucas): "Recente" é só spot. O comentário mora na Atividade.
confere(feedA.every(x => x.startsWith('visita:')), 'Recente de A só tem spots (sem o comentário)', feedA);
await ir(pa, `abrirAtividade()`, 1500);
const ativA = await texto(pa, '#atCorpo');
confere(/Precisa reservar/.test(ativA || ''), 'Atividade de A mostra o comentário de B', ativA);
// A abre o comentário pela Atividade e responde
const iCom = await ev(pa, () => ATIV_TELA.findIndex(i => i.tipo === 'coment' && i.spot && i.spot.name === 'Taberna da Rua das Flores'));
await ir(pa, `(async()=>{await abrirDaAtividade(${iCom})})()`, 1800);
confere(await tela(pa) === 'place' && await ev(pa, () => S.curPlace && S.curPlace.name) === 'Taberna da Rua das Flores', 'A abre a própria ficha pelo comentário da Atividade', await tela(pa));
await ate(() => ev(pa, () => !!document.getElementById('campo-placeComentarios')), 4000);
await ate(() => ev(pa, () => /Precisa reservar/.test((document.getElementById('placeComentarios') || {}).innerText || '')), 3000);
const fioA0 = await texto(pa, '#placeComentarios');
confere(/bruno/i.test(fioA0 || ''), 'na ficha de A, o comentário aparece com o nome de B', fioA0);
const avisosAntes = AVISOS.length;
await ir(pa, `(()=>{const c=document.getElementById('campo-placeComentarios');c.value='Balcão sem reserva';document.querySelector('#placeComentarios button[onclick^="enviarComentario"]').click()})()`, 1200);
confere(DB.spot_comments.some(c => c.user_id === A.id && c.body === 'Balcão sem reserva'), 'resposta de A gravada');
const avResp = AVISOS.slice(avisosAntes);
confere(avResp.some(a => a.tipo === 'comentario' && a.alvo === (B || {}).id && a.de === A.id), 'resposta de A avisa B (autor do fio)', avResp);
confere(!avResp.some(a => a.alvo === A.id), 'A não avisa a si mesma', avResp);
// B vê a resposta
await ir(pb, `(async()=>{goTo('friends');FRIENDS_DATA=null;await loadFriends();const i=FRIENDS_DATA.feedItems.findIndex(x=>x.spot&&x.spot.name==='Taberna da Rua das Flores');abrirVisitaDoFeed(i)})()`, 2000);
await ate(() => ev(pb, () => /Balcão sem reserva/.test((document.getElementById('placeComentarios') || {}).innerText || '')), 4000);
const fioB = await texto(pb, '#placeComentarios');
confere(/Balcão sem reserva/.test(fioB || '') && /Ana/.test(fioB || ''), 'B vê a resposta de A com o nome dela', fioB);
// feed de B: a resposta de A no spot de A também aparece como comentário?
const feedB2 = await ev(pb, () => FRIENDS_DATA.feedItems.map(i => i.html || (i.spot && i.spot.name)));
confere(!feedB2.some(x => /comentou/.test(x || '')), 'Recente de B não mostra comentário (só spots)', feedB2);
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 3 · B salva spot de A, Planejar com A, montar, mandar ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 3) await fim();
JORNADA = '3 salvar+planejar';
console.log('\n── ' + JORNADA);
// "+ minha lista" no feed (pela casca)
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('friends');FRIENDS_DATA=null;await loadFriends()})()`, 1800);
const iTab = await ev(pb, () => FRIENDS_DATA.feedItems.findIndex(i => i.spot && i.spot.name === 'Taberna da Rua das Flores'));
await limpaCasca(pb);
await ir(pb, `window.acaoDeAmigos('salvar',${iTab})`, 1500);
const notaAbriu = await ate(() => ev(pb, () => document.getElementById('ov-note').classList.contains('show')), 4000);
confere(notaAbriu, '+ minha lista (casca) abre a folha da nota com o spot de A', await janelas(pb));
const telaNaCasca = await ultimoPacote(pb, 'tela');
confere(telaNaCasca && telaNaCasca.comAbas === false, 'casca: tela nativa sai da frente pra folha da nota aparecer', telaNaCasca);
await ir(pb, `saveSpot(false)`, 2000);
confere(await tela(pb) === 'place', 'depois de salvar do feed abre a ficha do spot salvo', await tela(pb));
await ir(pb, `backFromPlace()`, 800);
confere(await tela(pb) === 'friends', 'voltar da ficha (salva pelo feed) volta pro feed de Amigos', await tela(pb));
const salvoB = DB.spots.find(s => s.user_id === (B || {}).id && s.name === 'Taberna da Rua das Flores');
confere(salvoB && salvoB.status === 'want', 'B salva a Taberna do feed como Quero ir', salvoB);
confere(salvoB && salvoB.from_user_id === A.id, 'spot salvo do feed guarda de quem veio (from_user_id = A)', salvoB && salvoB.from_user_id);
const tripDoSalvo = salvoB && DB.trips.find(t => t.id === salvoB.trip_id);
confere(tripDoSalvo && tripDoSalvo.user_id === B.id && /Portugal/.test(tripDoSalvo.name), 'vai pra viagem Portugal de B', tripDoSalvo);
await ir(pb, `window.irParaAba('friends')`, 1500);   // a pessoa volta pra aba Amigos
const pacSalvo = await ultimoPacote(pb, 'amigos');
const cardSalvo = pacSalvo && (pacSalvo.dados.feed || []).find(f => f.lugar === 'Taberna da Rua das Flores');
confere(cardSalvo && cardSalvo.salvo === true && pacSalvo.dados.salvando === -1, 'pacote: card marcado como salvo e botão destravado', cardSalvo && { salvo: cardSalvo.salvo, salvando: pacSalvo.dados.salvando });
// pela ficha: Ramiro (Quero ir de A) → abrir ficha do amigo e salvar
await ir(pb, `(async()=>{await openFriend('${A.id}');const l=FRIEND.todos.filter(s=>s.name==='Cervejaria Ramiro');FRIEND_CITY_SPOTS=l;abrirSpotDoAmigo(0)})()`, 2000);
confere(await tela(pb) === 'place', 'B abre a ficha do Ramiro de A', await tela(pb));
await ir(pb, `(async()=>{setStatus('want');await salvarPreviaEscolhida()})()`, 2000);
const ramiroB = DB.spots.find(s => s.user_id === (B || {}).id && s.name === 'Cervejaria Ramiro');
confere(ramiroB && ramiroB.status === 'want', 'B salva o Ramiro pela ficha', ramiroB);
confere(ramiroB && ramiroB.from_user_id === A.id, 'Ramiro salvo pela ficha guarda from_user_id = A', ramiroB && ramiroB.from_user_id);
// A vê na Atividade que B quer ir no que ela indicou
await ir(pa, `(async()=>{goTo('friends');FRIENDS_DATA=null;await loadFriends();abrirAtividade()})()`, 2200);
const ativA2 = await texto(pa, '#atCorpo');
confere(/Bruno|bruno/.test(ativA2 || '') && /Taberna|Ramiro/.test(ativA2 || ''), 'Atividade de A: B quer ir no que ela indicou', ativA2);
// Redesenho 06/11: a amizade mora na pílula Amigos da Atividade.
await ir(pa, `(()=>{ATIV_ABA='amigos';pintarAtividade()})()`, 400);
const ativA2b = await texto(pa, '#atCorpo');
confere(/agora são amigos/.test(ativA2b || ''), 'Atividade de A mostra a amizade nova com B (pílula Amigos)', ativA2b);
await ir(pa, `(()=>{ATIV_ABA='spots'})()`, 100);
// Planejar com A, multi-país (Portugal + Espanha)
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await openFriend('${A.id}');plnDoAmigo()})()`, 1500);
await ir(pb, `(()=>{PLN.destinos=[{tipo:'pais',nome:'Portugal'},{tipo:'pais',nome:'Espanha'},{tipo:'pais',nome:'Brasil'}];plnPintarEscolha();plnVerLista()})()`, 2000);
let grupos = await ev(pb, () => (PLN.grupos || []).map(g => g.base.name + (g.meu ? '(meu)' : '')));
const donos = await ev(pb, () => [...new Set((PLN.grupos || []).flatMap(g => g.spots.map(s => s.user_id)))]);
const cacheVelho = !donos.includes(A.id);
confere(!cacheVelho, 'Planejar com A (amiga aceita há pouco) traz os spots DELA', { grupos, donos: donos.map(nomeDe) });
if (cacheVelho) {   // contorno pra seguir testando o resto do fluxo: zera a memória de 2 min
  await ir(pb, `(()=>{PLN_AMIGOS.t=0;PLN_DELES.t=0;plnVerLista()})()`, 2000);
  grupos = await ev(pb, () => (PLN.grupos || []).map(g => g.base.name + (g.meu ? '(meu)' : '')));
}
confere(grupos.some(g => /Taberna/.test(g)) && grupos.some(g => /Ramiro/.test(g)), 'Planejar junta os spots de A em Portugal', grupos);
confere(!grupos.some(g => /Casa Lucio/.test(g)), 'Planejar NÃO traz o Quero ir privado de A na Espanha', grupos);
// marca tudo que não é meu e monta
await ir(pb, `(()=>{plnComecarMontagem();PLN.grupos.filter(g=>!g.meu).forEach(g=>PLN.marcados.add(g.chave));plnPintarLista()})()`, 400);
const marcados = await ev(pb, () => PLN.grupos.filter(g => !g.meu && PLN.marcados.has(g.chave)).map(g => g.base.name));
confere(marcados.includes('Pastéis de Belém') && marcados.includes('Bar Brahma'), 'Montar: marca os spots de A que B ainda não tem (Portugal + Brasil)', marcados);
await ir(pb, `plnSalvarMontagem(null)`, 3500);
const montado = await ev(pb, () => PLN.montado ? PLN.montado.salvos.map(x => x.g.base.name) : null);
confere(montado && montado.length === marcados.length, 'Montar minha viagem salva todos os marcados', { montado, marcados });
const dupB = DB.spots.filter(s => s.user_id === (B || {}).id).map(s => s.name);
confere(new Set(dupB).size === dupB.length, 'Montar minha viagem não duplica o que B já salvou', dupB);
const pasB = DB.spots.find(s => s.user_id === (B || {}).id && s.name === 'Pastéis de Belém');
const brB = DB.spots.find(s => s.user_id === (B || {}).id && s.name === 'Bar Brahma');
confere(pasB && pasB.status === 'want' && pasB.from_user_id === A.id, 'Montar: Pastéis vira Quero ir de B com a dica de A', pasB);
const tripPas = pasB && DB.trips.find(t => t.id === pasB.trip_id);
// 23/12 (o Lucas escolheu): Montar vai pra uma PRÓXIMA viagem "Só eu vejo", não
// pra viagem de Portugal que B já tinha (que os amigos veem).
confere(pasB && salvoB && pasB.trip_id !== salvoB.trip_id && tripPas && tripPas.proxima === true && tripPas.privada === true, 'Montar: Pastéis cai numa próxima viagem nova, "Só eu vejo" (não na viagem que os amigos veem)', { pas: pasB && pasB.trip_id, taberna: salvoB && salvoB.trip_id, viagensB: DB.trips.filter(t => t.user_id === B.id).map(t => t.name + '/' + t.dates) });
const tripBr = brB && DB.trips.find(t => t.id === brB.trip_id);
confere(tripBr && (tripBr.destinations || []).includes('Brasil'), 'Montar: Bar Brahma cai numa viagem do Brasil de B', tripBr);
const viagensB = DB.trips.filter(t => t.user_id === B.id);
const umaSo = (pais, prox) => viagensB.filter(t => t.dates !== '__quickvisit__' && !!t.proxima === prox && (t.destinations || [t.name]).includes(pais)).length <= 1;
confere(umaSo('Portugal', false) && umaSo('Portugal', true) && umaSo('Brasil', false) && umaSo('Brasil', true), 'B não fica com viagem duplicada de Portugal/Brasil', viagensB.map(t => t.name + '/' + (t.dates || '-') + '/prox=' + t.proxima));
const naAba = await ev(pb, id => { const t = S.trips.find(x => x.id === id); return t ? { nonTrip: isNonTrip(t), planejada: typeof viagemPlanejada === 'function' ? viagemPlanejada(t) : null, abaViagens: typeof naAbaViagens === 'function' ? naAbaViagens(t) : null } : null }, tripBr && tripBr.id);
confere(naAba && (!naAba.nonTrip), 'Bar Brahma montado aparece em alguma lista de viagens de B (não some no "país marcado")', naAba);
// Mandar pro grupo: primeiro o que foi montado, depois a lista inteira
await ir(pb, `(()=>{window.__texto='';window.mandarTextoPraFora=async(t)=>{window.__texto=t};plnMandarProGrupo(true);document.getElementById('plnPreviaMandar').click()})()`, 600);
const txtMont = await ev(pb, () => window.__texto);
confere(/Pastéis de Belém: Ana foi, 5★/.test(txtMont || '') && /Bar Brahma: Ana foi, 4★/.test(txtMont || ''), 'Mandar pro grupo (montados): "Ana foi, 5★" e "Ana foi, 4★"', txtMont);
await ir(pb, `(()=>{window.__texto='';PLN.montado=null;plnMandarProGrupo(false);document.getElementById('plnPreviaMandar').click()})()`, 600);
const txt = await ev(pb, () => window.__texto);
confere(/Planejando Portugal, Espanha e Brasil com Ana/.test(txt || ''), 'Mandar pro grupo: cabeçalho com os 3 destinos e a Ana', txt);
confere(/Taberna da Rua das Flores: Ana foi, 4,5★/.test(txt || ''), 'Mandar pro grupo: "Ana foi, 4,5★"', { txt, grupos: await ev(pb, () => PLN.grupos.map(g => g.base.name + ' foram:' + g.foram.map(s => s.user_id.slice(0, 4)) + ' querem:' + g.querem.map(s => s.user_id.slice(0, 4)))), A: A.id.slice(0, 4) });
confere(!/Casa Lucio/.test(txt || ''), 'Mandar pro grupo sem o spot privado', txt);
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 4 · cidades visitadas de A, contagem vista por B ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 4) await fim();
JORNADA = '4 cidades visitadas';
console.log('\n── ' + JORNADA);
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');await loadDashboard();abrirMarcarCidades('Portugal')})()`, 1200);
const cidadeNaLista = (nome) => ate(() => ev(pa, (n) => [...document.querySelectorAll('#cvLista .cv-linha:not(.on)')].some(x => x.innerText.includes(n)), nome), 10000);
await ir(pa, `(()=>{const i=document.getElementById('cvBusca');i.value='Sintra';cvBuscar('Sintra')})()`, 400);
await cidadeNaLista('Sintra');
await ir(pa, `(()=>{const l=[...document.querySelectorAll('#cvLista .cv-linha:not(.on)')].find(x=>/Sintra/.test(x.innerText));if(l)l.click()})()`, 300);
await ir(pa, `(()=>{const i=document.getElementById('cvBusca');i.value='Roma';cvBuscar('Roma')})()`, 400);
await cidadeNaLista('Roma');
await ir(pa, `(()=>{const l=[...document.querySelectorAll('#cvLista .cv-linha:not(.on)')].find(x=>/Roma/.test(x.innerText));if(l)l.click()})()`, 300);
await ir(pa, `cvSalvar()`, 1500);
const cvA = DB.cidades_visitadas.filter(c => c.user_id === A.id).map(c => c.nome + '/' + c.pais);
confere(cvA.includes('Sintra/Portugal') && cvA.includes('Roma/Itália'), 'A marca Sintra e Roma', cvA);
// Um Quero ir numa cidade nova (Porto) não conta como cidade onde A FOI.
r = await adicionarSpot(pa, { busca: 'Café Santiago', status: 'want' });
confere(r.spot && r.spot.city === 'Porto' && r.spot.status === 'want', 'A salva Café Santiago (Porto) como Quero ir', r.erro || r.spot);
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');await loadDashboard()})()`, 1500);
const placarA =await ev(pa, () => ({ paises: PLACAR.paises, cidades: PLACAR.cidades, spots: PLACAR.spots, mapa: visitedCountryNames() }));
console.log('  placar de A no aparelho dela:', JSON.stringify(placarA));
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await openFriend('${A.id}')})()`, 2000);
const topoAmigo = await texto(pb, '#friendUser');
console.log('  topo do perfil de A no aparelho de B:', topoAmigo);
const nCid = Number(((topoAmigo || '').match(/(\d+) cidades?/) || [])[1] || 0), nPai = Number(((topoAmigo || '').match(/(\d+) países?|(\d+) país/) || [])[1] || ((topoAmigo || '').match(/(\d+) país/) || [])[1] || 0);
confere(/Sintra/.test(JSON.stringify(await ev(pb, () => FRIEND.cidadesMarcadas.map(c => c.nome)))), 'B carrega as cidades marcadas de A');
confere(nCid === placarA.cidades, 'B vê o MESMO nº de cidades que A vê no próprio placar', { b: nCid, a: placarA.cidades, topo: topoAmigo });
confere(nPai === placarA.paises, 'B vê o MESMO nº de países que A vê no próprio placar', { b: nPai, a: placarA.paises, topo: topoAmigo });
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 5 · bloqueio, desbloqueio, desfazer amizade ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 5) await fim();
JORNADA = '5 bloqueio';
console.log('\n── ' + JORNADA);
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await openFriend('${B.id}');await bloquearUsuario('${B.id}','Bruno')})()`, 2000);
confere(DB.bloqueios.some(b => b.bloqueador_id === A.id && b.bloqueado_id === B.id), 'bloqueio gravado');
confere(!amigos(A.id, B.id), 'bloqueio desfaz a amizade no banco');
await ir(pa, `(async()=>{goTo('friends');FRIENDS_DATA=null;await loadFriends()})()`, 1800);
const telaAmA = await texto(pa, '#friendsContainer');
confere(!/bruno/i.test(telaAmA || ''), 'nada de B na aba Amigos de A', telaAmA && telaAmA.slice(0, 300));
const feedAposBloq = await ev(pa, () => FRIENDS_DATA.feedItems.map(i => i.user_id));
confere(!feedAposBloq.includes(B.id), 'feed de A sem itens de B');
const delesA = await ev(pa, async b => { const l = await plnSpotsDeles(); const ids = await plnCarregarAmigos(); return { spots: l.filter(s => s.user_id === b).map(s => s.name), amigo: ids.includes(b) } }, B.id);
confere(!delesA.spots.length && !delesA.amigo, 'Planejar/ficha de A esquecem B na hora do bloqueio', delesA);
// o comentário de B na ficha de A some
await ir(pa, `openPlace('${(spTaberna || {}).id}','profile')`, 1800);
const fioA = await texto(pa, '#placeComentarios');
confere(!/Precisa reservar/.test(fioA || ''), 'comentário de B some da ficha de A', fioA);
await ir(pa, `abrirAtividade()`, 1500);
const ativBloq = await texto(pa, '#atCorpo');
confere(!/bruno|Precisa reservar/i.test(ativBloq || ''), 'Atividade de A sem nada de B', ativBloq);
// B não acha mais A e não consegue pedir
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('friends');FRIENDS_DATA=null;await loadFriends();abrirAddFriend();const i=document.getElementById('friendUsernameInput');i.value='ana te';buscarPessoas('ana te')})()`, 1800);
const buscaB = await texto(pb, '#buscaPessoasRes');
confere(!/Ana Teste/.test(buscaB || ''), 'B não acha A na busca depois do bloqueio', buscaB);
const pedidoBloq = await ev(pb, async (a) => { const r = await dbInsert('follows', { follower_id: S.user.id, following_id: a, status: 'pending' }); return !!r.error }, A.id);
errosDe(pb); // o console.error do insert recusado é esperado
confere(pedidoBloq && !DB.follows.some(f => f.follower_id === B.id && f.following_id === A.id), 'pedido direto de B pra A é recusado pelo banco');
const pacBloq = await ultimoPacote(pb, 'amigos');
confere(pacBloq && !(pacBloq.dados.amigos || []).some(x => x.id === A.id), 'casca de B sem A nos amigos depois do bloqueio', pacBloq && pacBloq.dados.amigos);
confere(pacBloq && !(pacBloq.dados.feed || []).some(f => f.quem && f.quem.nome === 'Ana Teste'), 'casca de B sem itens de A no feed', pacBloq && (pacBloq.dados.feed || []).map(f => f.quem && f.quem.nome));
await ir(pb, `closeOv('ov-addfriend')`, 200);
// spot de A some pra B (sem amizade)
const spotsDeAparaB = restResponde('GET', 'spots', 'user_id=eq.' + A.id, '', { authorization: 'Bearer ' + jwt(B) });
confere(JSON.parse(spotsDeAparaB.body).length === 0, 'RLS: B não lê mais spots de A');
// desbloquear: A desbloqueia; amizade NÃO volta sozinha; pedido de novo funciona
await ir(pa, `(async()=>{await desbloquearUsuario('${B.id}')})()`, 1000);
confere(!DB.bloqueios.length, 'desbloquear apaga o bloqueio');
confere(!(await ev(pa, b => estaBloqueado(b), B.id)), 'app de A esquece o bloqueio');
await ir(pb, `(()=>{abrirAddFriend();const i=document.getElementById('friendUsernameInput');i.value='ana te';buscarPessoas('ana te')})()`, 1500);
confere(/Ana Teste/.test(await texto(pb, '#buscaPessoasRes') || ''), 'depois de desbloquear, B volta a achar A');
await ir(pb, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${A.id}'))`, 1200);
const ped2 = DB.follows.find(f => f.follower_id === B.id && f.following_id === A.id);
confere(ped2 && ped2.status === 'pending', 'B pede amizade de novo', ped2);
await ir(pb, `closeOv('ov-addfriend')`, 200);
// A aceita pela Atividade/aba Pedidos
await ir(pa, `(async()=>{goTo('friends');FRIENDS_DATA=null;await loadFriends();await respondRequest('${ped2 && ped2.id}',true)})()`, 1500);
confere(amigos(A.id, B.id), 'A aceita de novo');
// desfazer amizade (por B)
await ir(pb, `(async()=>{await openFriend('${A.id}');await desfazerAmizade('${A.id}','Ana')})()`, 2000);
confere(!amigos(A.id, B.id) && !DB.follows.some(f => (f.follower_id === A.id && f.following_id === B.id) || (f.follower_id === B.id && f.following_id === A.id)), 'desfazer amizade apaga os vínculos');
confere(await tela(pb) === 'amigos', 'B volta pra Amigos (a tela nova) depois de desfazer', await tela(pb));
const delesB = await ev(pb, async a => { const l = await plnSpotsDeles(); const ids = await plnCarregarAmigos(); return { spots: l.filter(s => s.user_id === a).map(s => s.name), amigo: ids.includes(a) } }, A.id);
confere(!delesB.spots.length && !delesB.amigo, 'depois de desfazer, Planejar/ficha de B não mostram mais os spots de A', delesB);
const pacDesf = await ate(async () => { const p = await ultimoPacote(pb, 'amigos'); return p && p.pronto && !(p.dados.amigos || []).length ? p : null }, 3000);
confere(!!pacDesf, 'casca de B sem amigos depois de desfazer');
// spot de A salvo por B continua de B (a dica não some da lista dele)
confere(DB.spots.some(s => s.user_id === B.id && s.name === 'Taberna da Rua das Flores'), 'o spot que B salvou de A continua na lista de B');
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 6 · troca de conta no mesmo aparelho (casca) ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 6) await fim();
JORNADA = '6 troca de conta';
console.log('\n── ' + JORNADA);
// A e B amigos de novo, pra ter o que vazar
DB.follows.push({ id: uuid(), follower_id: A.id, following_id: B.id, status: 'accepted', created_at: agora() });
const pc = await abrirAparelho('C', { casca: true });
await carregar(pc);
await entrar(pc, A.email, A.senha, false);
await ir(pc, `window.irParaAba('friends')`, 1800);
await ir(pc, `window.irParaAba('profile')`, 1500);
await ir(pc, `(()=>{goTo('explore');loadExplore();const c=document.getElementById('exploreCitySearch');if(c){c.value='Lisboa';sugerirLugar('Lisboa')}})()`, 1500);
await ir(pc, `(async()=>{try{await escolherSugestao&&escolherSugestao(0)}catch(e){}})()`, 1500);
await ir(pc, `window.irParaAba('dashboard')`, 1500);
const lsA = await ev(pc, () => Object.keys(localStorage));
console.log('  chaves no aparelho com A logada:', lsA.join(', '));
// sair de A (Ajustes → Sair), como a pessoa faz
await limpaCasca(pc);
const navegou = pc.waitForNavigation({ timeout: 8000 }).catch(() => null);
await ev(pc, () => { signOut() });
await navegou;
await ate(() => ev(pc, () => typeof S !== 'undefined' && document.querySelector('.screen.active') && document.querySelector('.screen.active').id === 'login'), 8000);
await ev(pc, () => { window.confirmar = async () => true });
confere(await tela(pc) === 'login', 'sair de A volta pro login', await tela(pc));
const lsDepois = await ev(pc, () => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
const rastrosA = [A.id, 'Ana Teste', 'anateste', 'Taberna da Rua das Flores', 'Cervejaria Ramiro', 'Casa Lucio', 'Sintra', 'ana.teste@'];
const sobras = Object.entries(lsDepois).filter(([k, v]) => rastrosA.some(x => (k + v).includes(x))).map(([k, v]) => k + ' = ' + v.slice(0, 120));
confere(!sobras.length, 'localStorage sem nada de A depois de sair', sobras);
const pacotesPosSaida = await casca(pc);
confere(pacotesPosSaida.some(m => m.tipo === 'viagens' && m.pronto === false) && pacotesPosSaida.some(m => m.tipo === 'explorar' && m.pronto === false), 'casca recebe "sem dados" de Viagens e Explorar ao reabrir', pacotesPosSaida.map(m => m.tipo + ':' + m.pronto));
confere(pacotesPosSaida.some(m => m.tipo === 'amigos' && m.pronto === false) || !pacotesPosSaida.some(m => m.tipo === 'amigos'), 'casca recebe "sem dados" de Amigos ao reabrir (PROVÁVEL)', pacotesPosSaida.filter(m => m.tipo === 'amigos').map(m => m.pronto));
confere(pacotesPosSaida.some(m => m.tipo === 'perfil' && m.pronto === false) || !pacotesPosSaida.some(m => m.tipo === 'perfil'), 'casca recebe "sem dados" do Perfil ao reabrir (PROVÁVEL)', pacotesPosSaida.filter(m => m.tipo === 'perfil'));
// entra B no mesmo aparelho
await entrar(pc, B_EMAIL, B_SENHA, false);
confere(await ev(pc, () => S.user && S.user.id) === B.id, 'B entra no aparelho onde A estava');
await ir(pc, `window.irParaAba('friends')`, 1800);
await ir(pc, `window.irParaAba('profile')`, 1500);
await ir(pc, `window.irParaAba('explore')`, 1500);
await ir(pc, `window.irParaAba('dashboard')`, 1500);
const pacotesB = await casca(pc);
// tudo que foi pra casca depois do login de B não pode carregar dado PRIVADO de A
const vazouPrivado = pacotesB.filter(m => /Casa Lucio|Espanha|ana\.teste@/.test(JSON.stringify(m))).map(m => m.tipo);
confere(!vazouPrivado.length, 'pacotes da casca com B não carregam o privado de A', vazouPrivado);
const pacViagensB = pacotesB.filter(m => m.tipo === 'viagens' && m.pronto).pop();
confere(pacViagensB && !/Casa Lucio|"Espanha"|São Paulo/.test(JSON.stringify(pacViagensB)), 'pacote Viagens com B não traz viagens de A', pacViagensB && JSON.stringify(pacViagensB).slice(0, 300));
const pacPerfilB = pacotesB.filter(m => m.tipo === 'perfil').pop();
confere(!pacPerfilB || !/Ana Teste|anateste/.test(JSON.stringify(pacPerfilB)), 'pacote Perfil com B não traz o perfil de A', pacPerfilB && JSON.stringify(pacPerfilB).slice(0, 300));
const telaWeb = await ev(pc, () => ['dashboard', 'profile', 'explore'].map(id => (document.getElementById(id) || {}).innerText || '').join('\n'));
confere(!/Casa Lucio|Ana Teste|anateste/.test(telaWeb), 'telas web com B sem nome/spot privado de A', (telaWeb.match(/.{0,40}(Casa Lucio|Ana Teste|anateste).{0,40}/) || [])[0]);
const recentes = await ev(pc, () => localStorage.getItem('spot_explorar_recentes_v1'));
confere(!recentes || !/Lisboa/.test(recentes), 'buscas recentes do Explorar de A não aparecem pra B', recentes);
['C'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 7 · Apple com e-mail escondido (08/10, família do sócio) ═══
// O perfil nasce com o começo do e-mail de retransmissão como nome
// ("V66gc4kfmt" no Perfil, mesmo depois de trocar o @), e as cidades marcadas
// num país só marcado não apareciam em lugar nenhum.
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 7) await fim();
JORNADA = '7 apple sem nome';
console.log('\n── ' + JORNADA);
const D = novaConta('x7k2p9ab@privaterelay.appleid.com', 'senhaD-teste-4', { onboarding_done: true });
DB.profiles.push({ id: D.id, display_name: 'x7k2p9ab', username: 'gjezler', home_city: 'Salvador', home_country: 'Brasil', avatar_url: null, bio: '', created_at: agora() });
DB.trips.push({ id: uuid(), user_id: D.id, name: 'Portugal', destinations: ['Portugal'], dates: '__quickvisit__', status: 'done', privada: false, proxima: false, created_at: agora() });
const pd = await abrirAparelho('D', { casca: true });
await carregar(pd);
await entrar(pd, D.email, D.senha, false);
// Sem pergunta (o Lucas, 08/10): o @ trocado vira o nome, sozinho, e é ele que os amigos veem.
const virouArroba = await ate(() => nomeDe(D.id) === 'gjezler', 6000);
confere(virouArroba, 'nome automático vira o @ no banco (é o que amigo vê e a busca acha)', nomeDe(D.id));
confere(!(await janelas(pd)).length, 'nenhuma folha aberta sozinha', await janelas(pd));
const nomeAntes = await ev(pd, () => nomeDeExibicao());
confere(nomeAntes === 'gjezler', 'o Perfil mostra o @, não o e-mail', nomeAntes);
await ir(pd, `(async()=>{await loadProfile()})()`, 1500);
const pacPerfilD = await ultimoPacote(pd, 'perfil');
confere(pacPerfilD && pacPerfilD.dados && pacPerfilD.dados.nome === 'gjezler', 'o Perfil do app mostra gjezler', pacPerfilD && pacPerfilD.dados && pacPerfilD.dados.nome);
// Ajustes também troca o nome
await ir(pd, `(async()=>{abrirConfig();document.getElementById('displayNameInput').value='Gabi Jezler';await salvarPerfil()})()`, 1500);
confere(nomeDe(D.id) === 'Gabi Jezler', 'Ajustes troca o nome', nomeDe(D.id));
// Cidade num país só marcado
await ir(pd, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');abrirMarcarCidades('Portugal')})()`, 1200);
await ir(pd, `(()=>{const i=document.getElementById('cvBusca');i.value='Sintra';cvBuscar('Sintra')})()`, 1200);
await ir(pd, `(()=>{const l=[...document.querySelectorAll('#cvLista .cv-linha:not(.on)')].find(x=>/Sintra/.test(x.innerText));if(l)l.click()})()`, 300);
await ir(pd, `cvSalvar()`, 1500);
confere(DB.cidades_visitadas.some(c => c.user_id === D.id && c.nome === 'Sintra'), 'D marca Sintra', DB.cidades_visitadas.filter(c => c.user_id === D.id));
await ir(pd, `(async()=>{await loadDashboard()})()`, 1500);
const pacViagensD = await ultimoPacote(pd, 'viagens');
const vd = (pacViagensD && pacViagensD.dados) || {};
const portugal = (vd.viagensDaRegiao || []).find(t => t.nome === 'Portugal');
confere(!!portugal, 'Portugal (só marcado) aparece na lista de Viagens do app com a cidade', (vd.viagensDaRegiao || []).map(t => t.nome));
confere(portugal && /1 cidade/.test(portugal.meta), 'o card diz "1 cidade"', portugal && portugal.meta);
confere(!vd.primeiro, 'com cidade marcada, a aba não fica no "Seu primeiro spot"', vd.primeiro);
confere(vd.cidades >= 1, 'placar conta a cidade', vd.cidades);
// Pedido que ninguém via (Roberta → Felipe, 08/10): o app recebe quantos pedidos esperam e acende o ponto na aba Amigos.
DB.follows.push({ id: uuid(), follower_id: A.id, following_id: D.id, status: 'pending', created_at: agora() });
await limpaCasca(pd);
await ir(pd, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');PEDIDOS_CONFERIDOS_EM=0;await loadDashboard()})()`, 2500);
const pedPac = await ultimoPacote(pd, 'pedidos');
confere(pedPac && pedPac.n === 1, 'ao abrir, o app recebe 1 pedido esperando (ponto na aba Amigos)', pedPac);
confere(await tela(pd) === 'dashboard', 'nenhuma tela abre sozinha', await tela(pd));
await ir(pd, `(async()=>{await loadFriends();const r=FRIENDS_DATA.incoming[0];await respondRequest(r.id,true)})()`, 2000);
const pedPac2 = await ultimoPacote(pd, 'pedidos');
confere(pedPac2 && pedPac2.n === 0, 'aceitou: o ponto apaga', pedPac2);
// Auditoria 09/10: país só marcado (com Sintra marcada) vira a viagem do spot
// novo, sem nascer uma 2ª "Portugal"; e excluir a viagem leva as cidades junto.
const rD = await adicionarSpot(pd, { busca: 'Café Santiago', status: 'been', nota: 4 });
const spD = DB.spots.find(x => x.user_id === D.id && x.name === 'Café Santiago');
confere(spD && spD.city === 'Porto', 'D salva Café Santiago (Porto)', rD.erro || spD);
const viagensPT = DB.trips.filter(t => t.user_id === D.id && t.name === 'Portugal');
confere(viagensPT.length === 1 && viagensPT[0].dates === '', 'uma viagem Portugal só (o país marcado virou a viagem)', viagensPT.map(t => t.dates));
await ir(pd, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));S.curTrip=S.trips.find(t=>t.name==='Portugal');await deleteTrip()})()`, 2000);
confere(!DB.trips.some(t => t.user_id === D.id && t.name === 'Portugal'), 'D exclui a viagem Portugal');
confere(!DB.cidades_visitadas.some(c => c.user_id === D.id && c.pais === 'Portugal'), 'as cidades marcadas de Portugal saem junto (não ficam no placar)', DB.cidades_visitadas.filter(c => c.user_id === D.id));
['D'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ JORNADA 8 · pedidos de amizade: casos de borda ═══
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 8) await fim();
JORNADA = '8 pedidos de borda';
console.log('\n── ' + JORNADA);
const E = novaConta('elisa.teste@exemplo.test', 'senhaE-teste-5', { full_name: 'Elisa Teste', onboarding_done: true });
const F = novaConta('fabio.teste@exemplo.test', 'senhaF-teste-6', { full_name: 'Fabio Teste', onboarding_done: true });
DB.profiles.push({ id: E.id, display_name: 'Elisa Teste', username: 'elisateste', home_city: 'Lisboa', home_country: 'Portugal', avatar_url: null, bio: '', created_at: agora() });
DB.profiles.push({ id: F.id, display_name: 'Fabio Teste', username: 'fabioteste', home_city: 'Porto', home_country: 'Portugal', avatar_url: null, bio: '', created_at: agora() });
const pe = await abrirAparelho('E', { casca: false });
const pf = await abrirAparelho('F', { casca: true });
await carregar(pe); await entrar(pe, E.email, E.senha, false);
await carregar(pf); await entrar(pf, F.email, F.senha, false);
const entre = (x, y) => DB.follows.filter(f => (f.follower_id === x && f.following_id === y) || (f.follower_id === y && f.following_id === x));
const zera = (x, y) => { DB.follows = DB.follows.filter(f => !entre(x, y).includes(f)) };
const fechaTudo = `document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));`;
const abrirBusca = (pg, termo) => ir(pg, `(()=>{${fechaTudo}abrirAddFriend();const i=document.getElementById('friendUsernameInput');i.value=${JSON.stringify(termo)};buscarPessoas(i.value)})()`, 1300);
const pedirPelaBusca = async (pg, termo, alvoId) => { await abrirBusca(pg, termo); await ir(pg, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${alvoId}'))`, 1300) };
const tocarAbaAmigos = (pg, ms = 1500) => ir(pg, `(()=>{${fechaTudo}window.irParaAba('friends')})()`, ms);
const ultimoToast = pg => ev(pg, () => document.getElementById('toastTitle').textContent + ' | ' + document.getElementById('toastMsg').textContent);

// (1) E pede; F (casca) já tinha aberto Amigos há < 30 s e toca na aba de novo.
await tocarAbaAmigos(pf);
await pedirPelaBusca(pe, 'fabio', F.id);
const p1 = DB.follows.find(f => f.follower_id === E.id && f.following_id === F.id);
confere(p1 && p1.status === 'pending', '(1) pedido E→F gravado', p1);
await limpaCasca(pf);
await tocarAbaAmigos(pf);
const pac1 = await ultimoPacote(pf, 'amigos');
confere(pac1 && (pac1.dados.recebidos || []).some(x => x.pedido === (p1 || {}).id), '(1) F vê o pedido ao tocar na aba Amigos (sem puxar pra atualizar)', pac1 && { recebidos: pac1.dados.recebidos, vazio: pac1.dados.vazio });
confere(pac1 && pac1.dados.vazio && pac1.dados.vazio.pedidos === 1, '(1) o vazio nativo de F anuncia 1 pedido', pac1 && pac1.dados.vazio);
await ir(pf, `(async()=>{FRIENDS_DATA=null;await loadFriends()})()`, 1500);   // contorno pra seguir
await ir(pf, `window.acaoDeAmigos('atividade')`, 1500);
const at1 = await texto(pf, '#atCorpo');
confere(await tela(pf) === 'atividade' && /Elisa Teste/.test(at1 || '') && /Aceitar/.test(at1 || ''), '(1) Atividade de F (aberta pela aba nativa) mostra o pedido com Aceitar', at1);
await ir(pf, `(()=>{const b=document.querySelector('#atCorpo .at-aceitar');if(!b)throw new Error('sem Aceitar');b.click()})()`, 1800);
confere(p1 && p1.status === 'accepted', '(1) F aceita pela Atividade', p1 && p1.status);
const pac1b = await ultimoPacote(pf, 'amigos');
confere(pac1b && (pac1b.dados.amigos || []).some(x => x.id === E.id) && !pac1b.dados.vazio && !(pac1b.dados.recebidos || []).length, '(1) pacote de F já lista E, sem vazio e sem pedido', pac1b && pac1b.dados);
confere(!/quer adicionar você/.test(await texto(pf, '#atCorpo') || ''), '(1) Atividade de F tira o pedido aceito', await texto(pf, '#atCorpo'));
await tocarAbaAmigos(pe);
const dE1 = await ev(pe, () => ({ amigos: FRIENDS_DATA.friendIds, enviados: FRIENDS_DATA.outgoing.length, idade: Date.now() - AMIGOS_CARREGADO_EM }));
confere(dE1.amigos.includes(F.id) && !dE1.enviados, '(1) E vê F como amigo ao tocar na aba (sem recarregar)', dE1);
['E', 'F'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, '(1) sem erro de JS no aparelho ' + n, e) });

// (2) Os dois pedem ao mesmo tempo (cada um com a busca aberta antes do pedido do outro).
zera(E.id, F.id);
await ir(pe, `(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1000);
await ir(pf, `(async()=>{FRIENDS_DATA=null;goTo('friends');await loadFriends()})()`, 1000);
await abrirBusca(pe, 'fabio');
await abrirBusca(pf, 'elisa');
await Promise.all([
  ir(pe, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${F.id}'))`, 1500),
  ir(pf, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${E.id}'))`, 1500),
]);
confere(entre(E.id, F.id).length >= 1, '(2) pedidos cruzados chegam ao banco', entre(E.id, F.id));
await ir(pe, `(async()=>{FRIENDS_DATA=null;await loadFriends()})()`, 1500);
await ir(pf, `(async()=>{FRIENDS_DATA=null;await loadFriends()})()`, 1500);
const dE2 = await ev(pe, f => ({ rec: FRIENDS_DATA.incoming.filter(r => r.follower_id === f).length, env: FRIENDS_DATA.outgoing.filter(r => r.following_id === f).length, amigo: FRIENDS_DATA.friendIds.includes(f) }), F.id);
confere(dE2.amigo || dE2.rec + dE2.env === 1, '(2) E não fica com F em Recebidos E Enviados ao mesmo tempo', dE2);
const pac2 = await ultimoPacote(pf, 'amigos');
const dF2 = pac2 && { rec: (pac2.dados.recebidos || []).filter(x => x.id === E.id).length, env: (pac2.dados.enviados || []).filter(x => x.id === E.id).length, amigo: (pac2.dados.amigos || []).some(x => x.id === E.id) };
confere(dF2 && (dF2.amigo || dF2.rec + dF2.env === 1), '(2) pacote de F não traz E em Recebidos E Enviados', dF2);
// E aceita o de F; sobra o E→F pendente no banco?
const pFE = DB.follows.find(f => f.follower_id === F.id && f.following_id === E.id && f.status === 'pending');
if (pFE) await ir(pe, `respondRequest('${pFE.id}',true)`, 1800);
confere(amigos(E.id, F.id), '(2) aceitar um dos dois cruzados → amigos');
const sobra2 = DB.follows.filter(f => f.status === 'pending' && entre(E.id, F.id).includes(f));
confere(!sobra2.length, '(2) nenhum pedido pendente sobra entre quem já é amigo', sobra2);
await ir(pf, `(async()=>{PEDIDOS_CONFERIDOS_EM=0;await avisarPedidosEsperando()})()`, 800);
const nPed2 = await ultimoPacote(pf, 'pedidos');
confere(nPed2 && nPed2.n === 0, '(2) ponto de pedidos da casca de F não conta pedido de quem já é amigo', nPed2);
['E', 'F'].forEach(n => errosDe(PAGINAS[n]));

// (3) E cancela antes de F aceitar; a tela de F acompanha.
zera(E.id, F.id);
await ir(pe, `(async()=>{FRIENDS_DATA=null;await loadFriends()})()`, 800);
await pedirPelaBusca(pe, 'fabio', F.id);
const p3 = DB.follows.find(f => f.follower_id === E.id && f.following_id === F.id);
await ir(pf, `(async()=>{${fechaTudo}FRIENDS_DATA=null;window.irParaAba('friends')})()`, 1800);
const pac3a = await ultimoPacote(pf, 'amigos');
confere(pac3a && (pac3a.dados.recebidos || []).some(x => x.pedido === (p3 || {}).id), '(3) F vê o pedido antes do cancelamento', pac3a && pac3a.dados.recebidos);
await ir(pe, `(async()=>{${fechaTudo}goTo('friends');await loadFriends();await cancelRequest('${p3 && p3.id}')})()`, 1500);
confere(p3 && !DB.follows.some(f => f.id === p3.id), '(3) E cancela → pedido apagado');
confere(!(await ev(pe, () => FRIENDS_DATA.outgoing.length)), '(3) E sem pedido enviado depois de cancelar');
await limpaCasca(pf);
await tocarAbaAmigos(pf);
const pac3b = await ultimoPacote(pf, 'amigos');
confere(pac3b && !(pac3b.dados.recebidos || []).length, '(3) F toca na aba e o pedido cancelado some', pac3b && pac3b.dados.recebidos);
errosDe(pf);
await limpaCasca(pf);
await ir(pf, `window.acaoDeAmigos('aceitar','${p3 && p3.id}')`, 1800);
confere(!amigos(E.id, F.id), '(3) aceitar pedido cancelado não cria amizade');
const avisos3 = await casca(pf, 'aviso');
confere(!avisos3.some(a => /tenta de novo/i.test(a.texto || '')), '(3) aceitar pedido cancelado não pede "tenta de novo"', avisos3);
const pac3c = await ultimoPacote(pf, 'amigos');
confere(pac3c && !(pac3c.dados.recebidos || []).length, '(3) depois do toque, o pedido cancelado sai da tela de F', pac3c && pac3c.dados.recebidos);
errosDe(pf);   // dbUpdate escreve console.error 'nenhuma linha' — esperado

// (4) F recusa; E (tela velha) toca Cancelar; E pede de novo.
zera(E.id, F.id);
await pedirPelaBusca(pe, 'fabio', F.id);
const p4 = DB.follows.find(f => f.follower_id === E.id && f.following_id === F.id);
await ir(pf, `(async()=>{FRIENDS_DATA=null;await loadFriends()})()`, 1500);
await ir(pf, `window.acaoDeAmigos('recusar','${p4 && p4.id}')`, 1500);
confere(p4 && !DB.follows.some(f => f.id === p4.id), '(4) F recusa → pedido apagado');
await ir(pe, `(()=>{${fechaTudo}abrirAtividade()})()`, 1200);
await ir(pe, `(()=>{const b=[...document.querySelectorAll('#atCorpo .at-recusar')].find(x=>/Cancelar/.test(x.innerText));if(!b)throw new Error('sem Cancelar na Atividade');b.click()})()`, 1500);
const toast4 = await ultimoToast(pe);
confere(!/amigos/i.test(toast4), '(4) cancelar pedido já recusado não diz "Vocês já são amigos"', toast4);
confere(!amigos(E.id, F.id), '(4) e de fato não são amigos');
confere(!(await ev(pe, () => FRIENDS_DATA.outgoing.length)), '(4) E fica sem pedido enviado na tela');
await pedirPelaBusca(pe, 'fabio', F.id);
const p4b = DB.follows.find(f => f.follower_id === E.id && f.following_id === F.id);
confere(p4b && p4b.status === 'pending' && p4b.id !== (p4 || {}).id, '(4) E pede de novo depois da recusa', p4b);
confere(/pedido enviado/i.test(await texto(pe, '#buscaPessoasRes') || ''), '(4) busca de E mostra "pedido enviado" no 2º pedido');
['E', 'F'].forEach(n => errosDe(PAGINAS[n]));

// (5) E pede com o cache de Amigos fresco (< 30 s): a tela mostra o pedido na hora.
zera(E.id, F.id);
await tocarAbaAmigos(pe, 1200);
const idade5 = await ev(pe, () => Date.now() - AMIGOS_CARREGADO_EM);
await pedirPelaBusca(pe, 'fabio', F.id);
const p5 = DB.follows.find(f => f.follower_id === E.id && f.following_id === F.id);
await tocarAbaAmigos(pe, 600);
confere(idade5 < 30000, '(5) pré-condição: cache de Amigos de E fresco', idade5);
confere((await ev(pe, () => FRIENDS_DATA.outgoing.map(r => r.id))).includes(p5 && p5.id), '(5) E vê o pedido enviado na hora, com o cache fresco');
confere(/1 pedido enviado/.test(await texto(pe, '#friendsContainer') || ''), '(5) tela de Amigos de E diz "1 pedido enviado"', (await texto(pe, '#friendsContainer') || '').slice(0, 200));

// (8) F (casca, sem amigos) pede: nenhum pacote mostra o vazio sem o pedido.
zera(E.id, F.id);
await ir(pf, `(async()=>{${fechaTudo}FRIENDS_DATA=null;window.irParaAba('friends')})()`, 1500);
await limpaCasca(pf);
await pedirPelaBusca(pf, 'elisa', E.id);
const p8 = DB.follows.find(f => f.follower_id === F.id && f.following_id === E.id);
confere(p8 && p8.status === 'pending', '(8) pedido F→E gravado', p8);
const pacs8 = await casca(pf, 'amigos');
const enganosos = pacs8.filter(m => m.pronto && m.dados.vazio && !(m.dados.enviados || []).length);
confere(pacs8.length && !enganosos.length, '(8) nenhum pacote depois do pedido mostra o vazio sem o pedido enviado', pacs8.map(m => m.pronto ? { vazio: m.dados.vazio, env: (m.dados.enviados || []).length } : 'carregando'));
const ult8 = pacs8[pacs8.length - 1];
confere(ult8 && (ult8.dados.enviados || []).some(x => x.pedido === (p8 || {}).id), '(8) último pacote de F traz o pedido enviado', ult8 && ult8.dados);
confere(ult8 && ult8.dados.vazio && !(ult8.dados.vazio.pedidos && !(ult8.dados.recebidos || []).length), '(8) vazio nativo não anuncia "N pedido de amizade" pra quem só ENVIOU', ult8 && ult8.dados.vazio);
['E', 'F'].forEach(n => errosDe(PAGINAS[n]));

// (7) Pedido pra quem bloqueou: o banco recusa e a pessoa vê uma mensagem.
zera(E.id, F.id);
await abrirBusca(pe, 'fabio');
await ir(pf, `(async()=>{${fechaTudo}await bloquearUsuario('${E.id}','Elisa')})()`, 1500);
confere(DB.bloqueios.some(b => b.bloqueador_id === F.id && b.bloqueado_id === E.id), '(7) F bloqueia E');
await ir(pe, `pedirAmizade(BUSCA_PESSOAS.findIndex(p=>p.id==='${F.id}'))`, 1200);
confere(!DB.follows.some(f => f.follower_id === E.id && f.following_id === F.id), '(7) banco recusa o pedido pra quem bloqueou');
const err7 = (await texto(pe, '#friendAddErr') || '').trim(), toast7 = await ultimoToast(pe);
confere(!!err7 || /não enviado/i.test(toast7), '(7) a recusa aparece pra E', { err7, toast7 });
confere(!/conex/i.test(toast7 + ' ' + err7), '(7) recusa por bloqueio não manda "conferir a conexão"', { err7, toast7 });
await abrirBusca(pf, 'elisa');
confere(!/Elisa Teste/.test(await texto(pf, '#buscaPessoasRes') || ''), '(7) quem bloqueou não acha o bloqueado na busca');
const pedido7 = await ev(pf, async e => { const r = await dbInsert('follows', { follower_id: S.user.id, following_id: e, status: 'pending' }); return !!r.error }, E.id);
confere(pedido7 && !DB.follows.some(f => f.follower_id === F.id && f.following_id === E.id), '(7) quem bloqueou também não consegue pedir');
await ir(pf, `desbloquearUsuario('${E.id}')`, 800);
['E', 'F'].forEach(n => errosDe(PAGINAS[n]));   // console.error do insert recusado é esperado

// (6) Busca por nome (não só @) e conta Apple com e-mail escondido.
const G = novaConta('k3m9q2zz@privaterelay.appleid.com', 'senhaG-teste-7', { full_name: 'Roberta Félix', onboarding_done: true });
criarPerfil(G);
const ph = await abrirAparelho('H', { casca: true });
await carregar(ph);
await ev(ph, () => window.voltouDoLoginApple({ token: 'apple:p8w3n6tt@privaterelay.appleid.com', nome: 'Carla Nogueira' }));
const H = await ate(() => CONTAS['p8w3n6tt@privaterelay.appleid.com'], 6000);
const hNome = await ate(() => H && nomeDe(H.id) === 'Carla Nogueira', 6000);
confere(hNome, '(6) Apple 1º login: o nome que a Apple manda vira o display_name (é o que a busca acha)', H && nomeDe(H.id));
const buscas6 = [['roberta', G.id, 'primeiro nome'], ['felix', G.id, 'sobrenome sem acento'], ['Félix', G.id, 'sobrenome com acento'], ['@' + (DB.profiles.find(p => p.id === G.id) || {}).username, G.id, '@username'],
  ['nogueira', H && H.id, 'nome vindo da Apple'], ['jezler', D.id, 'nome trocado em Ajustes'], ['gabi jez', D.id, 'nome + começo do sobrenome']];
for (const [termo, alvo, rot] of buscas6) {
  await abrirBusca(pe, termo);
  const ids = await ev(pe, () => BUSCA_PESSOAS.map(p => p.id));
  confere(ids.includes(alvo), '(6) busca acha pelo ' + rot + ' ("' + termo + '")', (await texto(pe, '#buscaPessoasRes') || '').slice(0, 200));
}
confere(!/privaterelay|k3m9q2zz|p8w3n6tt/.test(await texto(pe, '#buscaPessoasRes') || ''), '(6) a busca não mostra o e-mail de retransmissão');
['E', 'F', 'H'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// (9) O MESMO SPOT DUAS VEZES NO BANCO (30/12/2026). Uma pessoa salvou um
// restaurante em Lisboa e ele entrou duas vezes, 11 s de diferença, com a
// mesma resenha: o banco gravou, a resposta se perdeu no caminho, o app disse
// "Não salvou" e o 2º toque gravou de novo. Aqui a rede faz exatamente isso.
const linhasDe = nome => DB.spots.filter(s => s.user_id === E.id && s.name === nome);
// Abre a folha de adicionar como a pessoa faz: + → busca → resultado.
const abrirFolhaDe = async (busca, frase) => {
  await ir(pe, `(()=>{${fechaTudo}goTo('dashboard');S.addTrip=null;abrirBuscaDeSpot();const i=document.getElementById('placeSearch');i.value=${JSON.stringify(busca)};searchPlaces(i.value)})()`, 300);
  await ate(() => ev(pe, () => document.querySelectorAll('#searchResults .search-result').length), 4000);
  await ir(pe, `document.querySelector('#searchResults .search-result').click()`, 300);
  await ate(() => ev(pe, () => document.getElementById('ov-note').classList.contains('show')), 4000);
  await ev(pe, frase => { setSpotStatus('been'); document.getElementById('noteField').value = frase }, frase);
};
// O toque de verdade no botão: botão travado não dispara nada.
const tocarSalvar = (ms = 300) => ir(pe, `document.getElementById('saveSpotBtn').click()`, ms);
const botaoSalvar = () => ev(pe, () => { const b = document.getElementById('saveSpotBtn'); return { travado: b.disabled, texto: b.textContent.trim() } });
await adicionarSpot(pe, { busca: 'Pastéis de Belém', status: 'been', nota: 4, texto: 'vale a fila' });   // a viagem de Lisboa já existe
confere(linhasDe('Pastéis de Belém').length === 1, '(9) preparo: um spot em Lisboa', linhasDe('Pastéis de Belém').length);
errosDe(pe);

// (9a) A rede cai inteira: a resposta se perde e nem dá pra conferir.
await abrirFolhaDe('Cervejaria Ramiro', 'O bar é muito melhor que o restaurante.');
REDE = 'fora';
await tocarSalvar();
await ate(async () => !(await botaoSalvar()).travado, 8000);
confere(linhasDe('Cervejaria Ramiro').length === 1, '(9a) o banco gravou, mesmo com a resposta perdida', linhasDe('Cervejaria Ramiro').length);
confere(/Não salvou/.test(await ultimoToast(pe)) && (await janelas(pe)).includes('ov-note'), '(9a) sem resposta e sem como conferir, o app avisa e a folha fica aberta', { toast: await ultimoToast(pe), janelas: await janelas(pe) });
REDE = 'ok';
await tocarSalvar();
await ate(async () => !(await janelas(pe)).includes('ov-note'), 8000);
confere(linhasDe('Cervejaria Ramiro').length === 1, '(9a) o 2º toque NÃO grava outra linha', linhasDe('Cervejaria Ramiro').map(s => s.id));
confere(!(await janelas(pe)).includes('ov-note') && await tela(pe) === 'place', '(9a) o 2º toque fecha a folha e abre a ficha do spot', { janelas: await janelas(pe), tela: await tela(pe) });
const naMemoria9a = await ev(pe, () => allSpotsFlat().filter(s => s.name === 'Cervejaria Ramiro').length);
confere(naMemoria9a === 1, '(9a) e o app mostra um só', naMemoria9a);

// (9b) Só a resposta se perde: o app confere sozinho e não manda tentar de novo.
await abrirFolhaDe('Taberna da Rua das Flores', 'peça o prato do dia');
await ev(pe, () => { document.getElementById('toastTitle').textContent = '' });   // o "Não salvou" do (9a) ainda está escrito lá
REDE = 'perde';
await tocarSalvar();
await ate(async () => !(await janelas(pe)).includes('ov-note') || !(await botaoSalvar()).travado, 8000);
confere(linhasDe('Taberna da Rua das Flores').length === 1 && !(await janelas(pe)).includes('ov-note') && !/Não salvou/.test(await ultimoToast(pe)),
  '(9b) resposta perdida com a rede de pé: salvo de primeira, sem "Não salvou"', { linhas: linhasDe('Taberna da Rua das Flores').length, janelas: await janelas(pe), toast: await ultimoToast(pe) });
REDE = 'ok';

// (9c) Mudou a frase entre uma tentativa e outra: vale a última. A viagem
// já existe (como no caso real): sem ela, é a criação da viagem que falha.
DB.trips.push({ id: uuid(), user_id: E.id, name: 'Espanha', destinations: ['Espanha'], dates: '', status: 'done', initial_city: 'Madri', privada: false, proxima: false, created_at: agora() });
await ir(pe, `(async()=>{goTo('dashboard');await loadDashboard()})()`, 600);
await abrirFolhaDe('Casa Lucio', 'primeira frase');
REDE = 'fora';
await tocarSalvar();
await ate(async () => !(await botaoSalvar()).travado, 8000);
REDE = 'ok';
await ev(pe, () => { document.getElementById('noteField').value = 'segunda frase' });
await tocarSalvar();
await ate(async () => !(await janelas(pe)).includes('ov-note'), 8000);
confere(linhasDe('Casa Lucio').length === 1 && linhasDe('Casa Lucio')[0].my_review === 'segunda frase', '(9c) uma linha só, com a frase da última tentativa', linhasDe('Casa Lucio').map(s => s.my_review));

// (9d) Dois toques juntos no mesmo lugar por um caminho sem folha (o + do
// Explorar, o salvar do amigo): cada tela trava o seu botão, a regra não pode
// depender disso. Espera a recarga do salvar anterior acabar: uma carga que
// saiu antes troca S.trips e levaria embora o que este passo põe na memória.
await sossego(pe);
const juntos = await ev(pe, async () => {
  const p = { name: 'Ponto Final', address: 'Rua do Ginjal 72, Lisboa, Portugal', city: 'Lisboa', country: 'Portugal', maps_url: 'https://maps.google.com/?cid=1', lat: 38.73, lng: -9.13 };
  const [a, b] = await Promise.all([salvarSpotDireto(p, 'food', 'want', ''), salvarSpotDireto(Object.assign({}, p), 'food', 'want', '')]);
  return { a: a && a.id, b: b && b.id, memoria: allSpotsFlat().filter(s => s.name === 'Ponto Final').length };
});
confere(linhasDe('Ponto Final').length === 1 && juntos.a && juntos.a === juntos.b && juntos.memoria === 1, '(9d) dois pedidos juntos do mesmo lugar viram um spot só', { banco: linhasDe('Ponto Final').length, juntos });
{ const e = errosDe(pe).filter(x => !/dbInsert (rede|error)|dbGet rede|Failed to fetch/.test(x)); confere(!e.length, '(9) sem erro de JS no aparelho E', e) }

// ═══ JORNADA 9 · convite aberto antes de instalar o app (08/10) ═══
// A família do sócio do Lucas: o Elton mandou o link, cada um abriu no Safari,
// instalou pela App Store e entrou — e ninguém virou amigo do Elton, porque o
// código ficou no Safari. Agora a conexão que abriu o link é lembrada.
if (Number(process.env.SO_ATE) && Number(process.env.SO_ATE) < 9) await fim();
JORNADA = '9 convite pela conexao';
console.log('\n── ' + JORNADA);
DB.invites.push({ code: 'convElisa123', user_id: E.id, created_at: agora(), revoked: false });
CONVITE_CONEXAO = 'convElisa123';
const pi = await abrirAparelho('I', { casca: true });
await carregar(pi);
await entrar(pi, 'irene.teste@exemplo.test', 'senhaI-teste-8', true);
const I = CONTAS['irene.teste@exemplo.test'];
const perguntaI = await ate(async () => (await janelas(pi)).includes('ov-pergunta'), 6000);
const tituloI = await texto(pi, '#perguntaTitulo');
confere(perguntaI && /Elisa Teste te convidou/.test(tituloI || ''), 'conta nova vinda do link pergunta quem convidou', tituloI);
confere(!amigos(I.id, E.id), 'sem o toque, ainda não são amigos');
await ir(pi, 'window.responderPergunta(0)', 1800);
confere(amigos(I.id, E.id), 'tocou em Adicionar: viram amigos');
await espera(800);
confere(AVISOS.some(x => x.tipo === 'aceite' && x.alvo === E.id && x.de === I.id && x.convite === true), 'quem convidou recebe o aviso de que a pessoa entrou pelo link', AVISOS.map(x => x.tipo + '→' + nomeDe(x.alvo)));
// Outra conta nova pela mesma conexão, que diz "Agora não": nada acontece.
const pj = await abrirAparelho('J', { casca: true });
await carregar(pj);
await entrar(pj, 'joao.teste@exemplo.test', 'senhaJ-teste-9', true);
const J = CONTAS['joao.teste@exemplo.test'];
await ate(async () => (await janelas(pj)).includes('ov-pergunta'), 6000);
await ir(pj, 'window.responderPergunta(-1)', 1200);
confere(!amigos(J.id, E.id), '"Agora não" não cria amizade');
// Lista pública aberta antes de instalar (26/10): "Elisa te mandou 2 spots de Lisboa".
CONVITE_CONEXAO = '';
LISTA_CONEXAO = { codigo: 'listaElisa12', dono: { id: E.id, nome: 'Elisa Teste', username: 'elisa' }, spots: [
  { id: '0a0a0a0a-0000-4000-8000-000000000001', name: 'Cervejaria da Lista', category: 'food', city: 'Lisboa', address: 'Rua 1, 1000-001 Lisboa, Portugal', lat: 38.72, lng: -9.14 },
  { id: '0a0a0a0a-0000-4000-8000-000000000002', name: 'Café da Lista', category: 'food', city: 'Lisboa', address: 'Rua 2, 1000-002 Lisboa, Portugal', lat: 38.71, lng: -9.13 }] };
const pl = await abrirAparelho('L', { casca: true });
await carregar(pl);
await entrar(pl, 'lia.teste@exemplo.test', 'senhaL-teste-1', true);
const Lc = CONTAS['lia.teste@exemplo.test'];
await ate(async () => (await janelas(pl)).includes('ov-pergunta'), 6000);
const tituloL = await texto(pl, '#perguntaTitulo');
confere(/Elisa te mandou 2 spots de Lisboa/.test(tituloL || ''), 'conta nova vinda da lista vê a lista no app', tituloL);
await ir(pl, 'window.responderPergunta(0)', 600);
// Salvar a lista é uma fila de idas ao servidor: espera os dois spots chegarem
// (até 15 s), em vez de conferir depois de 3 s cravados.
const daLista = () => DB.spots.filter((s) => s.user_id === Lc.id && /da Lista/.test(s.name));
await ate(() => daLista().length === 2, 15000);
const salvosL = daLista();
confere(salvosL.length === 2 && salvosL.every((s) => s.status === 'want' && s.from_user_id === E.id), 'salva os spots da lista em Quero ir, com quem indicou', salvosL.map((s) => s.name + ':' + s.status + ':' + (s.from_user_id === E.id)));
await ate(async () => /Adicionar Elisa como amigo/.test((await texto(pl, '#perguntaTitulo')) || ''), 6000);
await ir(pl, 'window.responderPergunta(0)', 1500);
confere(DB.follows.some((f) => f.follower_id === Lc.id && f.following_id === E.id && f.status === 'pending'), 'depois, pede amizade a quem mandou a lista', null);
confere(AVISOS.some((x) => x.tipo === 'pedido' && x.alvo === E.id && x.de === Lc.id), 'quem mandou a lista recebe o aviso do pedido', AVISOS.slice(-3));
LISTA_CONEXAO = null;
// Como o Spot funciona (09/10): fim do primeiro acesso abre o tutorial uma vez;
// o pedido de notificação espera ele fechar.
await limpaCasca(pj);
await ir(pj, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));localStorage.removeItem(chaveDoTutorial());localStorage.removeItem(chaveDaAba('dashboard'));onbTerminar()})()`, 900);
confere((await janelas(pj)).includes('ov-aba'), 'fim do primeiro acesso explica a aba Você', await janelas(pj));
confere(!(await casca(pj, 'pedir-push')).length, 'notificação ainda não foi pedida com a explicação aberta');
await ir(pj, `fecharExplicaAba()`, 500);
confere((await casca(pj, 'pedir-push')).length === 1, 'fechar a explicação pede a notificação');
await ir(pj, `(()=>{onbTerminar()})()`, 900);
confere(!(await janelas(pj)).includes('ov-aba'), 'a explicação não aparece de novo', await janelas(pj));
// Conta antiga (Ana, criada em 01/09) não é perguntada nem consulta o servidor.
A.criada = '2026-09-01T10:00:00Z';
const antes9 = CONSULTAS_CONEXAO;
const pk = await abrirAparelho('K', { casca: true });
await carregar(pk);
await entrar(pk, A.email, A.senha, false);
await espera(1500);
confere(!(await janelas(pk)).includes('ov-pergunta') && CONSULTAS_CONEXAO === antes9, 'conta antiga não é perguntada nem consulta o servidor', { janelas: await janelas(pk), consultas: CONSULTAS_CONEXAO - antes9 });
CONVITE_CONEXAO = '';
// Explorar abre com o último guardado (08/10) e troca quando a busca nova chega.
await ir(pk, `(()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));
  localStorage.setItem('spot_aqui_v2',JSON.stringify({lat:38.7223,lng:-9.1393,cidade:'Lisboa',t:Date.now()}));
  localStorage.setItem('spot_explorar_ultimo_'+S.user.id,JSON.stringify({t:Date.now()-3600e3,campo:'Lisboa',rotulo:'Perto de você',cat:EXPLORE.cat,cozinha:EXPLORE.cozinha,
    items:[{name:'Guardado da Última Vez',city:'Lisboa',address:'Rua X, Lisboa',rating:'4.8',count:100,lat:38.72,lng:-9.14}],area:null,lugar:null,lugarTexto:'',termo:'restaurantes em Lisboa',ondeTermo:'Lisboa'}));
  EXPLORE_ABRIU=false;EXPLORE.city='';EXPLORE.items=[];goTo('explore');EXPLORE_ABRIU=false;EXPLORE.city='';loadExplore();window.__logo=EXPLORE.items.map(i=>i.name)})()`, 50);
const logo = await ev(pk, () => window.__logo);
confere(logo[0] === 'Guardado da Última Vez', 'Explorar mostra na hora o último guardado', logo);
const depois = await ate(() => ev(pk, () => EXPLORE.items.length && EXPLORE.items[0].name !== 'Guardado da Última Vez' ? EXPLORE.items.map(i => i.name) : null), 8000);
confere(depois && depois.length, 'e troca pela busca nova quando ela chega', depois);
const guardadoNovo = await ev(pk, () => { try { return JSON.parse(localStorage.getItem('spot_explorar_ultimo_' + S.user.id)).items[0].name } catch (e) { return null } });
confere(guardadoNovo && guardadoNovo !== 'Guardado da Última Vez', 'a busca nova vira o guardado', guardadoNovo);
// Toque na notificação (09/10): comentário abre o spot comentado (o seu e o do amigo); pedido abre Amigos.
const spA9 = DB.spots.find(s => s.user_id === A.id);
const spB9 = DB.spots.find(s => s.user_id === B.id && s.status === 'been');
if (spA9) {
  await ir(pk, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');await aoTocarNotificacao({tipo:'comentario',spot:'${spA9.id}'})})()`, 1500);
  confere(await tela(pk) === 'place', 'notificação de comentário no MEU spot abre a ficha', await tela(pk));
}
if (spB9 && amigos(A.id, B.id)) {
  await ir(pk, `(async()=>{goTo('dashboard');await aoTocarNotificacao({tipo:'comentario',spot:'${spB9.id}'})})()`, 1500);
  confere(await tela(pk) === 'place', 'notificação de comentário no spot do AMIGO abre a ficha', await tela(pk));
}
await ir(pk, `(async()=>{goTo('dashboard');await aoTocarNotificacao({tipo:'pedido'})})()`, 1200);
confere(await tela(pk) === 'atividade', 'notificação de pedido abre a Atividade (onde os pedidos moram)', await tela(pk));
// 11/10 (o Lucas): o card "Onde você mora" abre direto a lista de spots da cidade; voltar vai pra Viagens.
await ir(pk, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');await loadDashboard();await abrirCasa()})()`, 1500);
const telaCasa = await tela(pk);
confere(telaCasa === 'city', 'card "Onde você mora" abre direto a cidade (sem a tela da viagem no meio)', telaCasa);
if (telaCasa === 'city') {
  // Filtro Fui/Quero ir: tocar no lado vazio TEM que mudar (antes voltava sozinho).
  const cont = await ev(pk, () => { const l = spotsDaCidade(); const fui = l.filter(foiNoSpot).length; return { fui, quero: l.length - fui } });
  const vazio = cont.quero === 0 ? 'want' : (cont.fui === 0 ? 'been' : 'want');
  await ir(pk, `setCityStatus('${vazio}')`, 400);
  confere(await ev(pk, () => curCityStatus) === vazio, 'tocar no filtro muda o filtro, mesmo sem spot daquele tipo', { cont, agora: await ev(pk, () => curCityStatus) });
  await ir(pk, `voltarDaMinhaCidade()`, 1200);
  confere(await tela(pk) === 'dashboard', 'voltar da cidade aberta pela casa leva pra Viagens', await tela(pk));
}
['I', 'J', 'K'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n, e) });

// ═══ 10 listas compartilhadas e curtidas (038, redesenho) ═══
JORNADA = '10 listas e curtidas';
console.log('\n── ' + JORNADA);
if (!amigos(A.id, B.id)) DB.follows.push({ id: uuid(), follower_id: A.id, following_id: B.id, status: 'accepted', created_at: agora(), accepted_at: agora() });
const spA10 = DB.spots.find(s => s.user_id === A.id && !s.trip_id || s.user_id === A.id);
const spB10 = DB.spots.find(s => s.user_id === B.id);
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));PLN_AMIGOS.t=0;await lsAbrir();LS2.nova={tipo:'tema',nome:'Pra ir com a B',quando:'',com:new Set(['${B.id}'])};await lsCriar()})()`, 2500);
const l10 = DB.listas.find(l => l.dono_id === A.id && l.nome === 'Pra ir com a B');
confere(!!l10, 'A cria a lista "Pra ir com a B"', DB.listas);
confere(l10 && DB.lista_membros.some(m => m.lista_id === l10.id && m.user_id === A.id && m.papel === 'dono'), 'A entra como dono');
confere(l10 && DB.lista_membros.some(m => m.lista_id === l10.id && m.user_id === B.id), 'B foi chamada na criação');
confere(l10 && await ate(() => AVISOS.some(x => x.tipo === 'lista' && x.alvo === B.id && x.lista === l10.id), 3000), 'B recebe o aviso de que foi chamada pra lista', AVISOS.filter(x => x.tipo === 'lista'));
await ir(pb, "(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));abrirAtividade();await lsCarregar();ATIV_ABA='listas';pintarAtividade()})()", 2000);
confere(/te chamou pra lista/.test(await texto(pb, '#atCorpo') || ''), 'a Atividade de B mostra o convite pra lista', await texto(pb, '#atCorpo'));
await ir(pb, "(async()=>{await abrirAmigos()})()", 2500);
const am10 = await texto(pb, '#amigos') || '';
confere(await tela(pb) === 'amigos' && /Ana Teste/.test(am10) && /Convidar/.test(am10) && !/Recente/.test(am10), 'Amigos abre a tela nova, com a Ana e sem o feed antigo', am10.slice(0, 200));
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-amigos-v3.png' }) } catch (e) {}
await ir(pb, 'voltarDeAmigos()', 600);
confere(await tela(pa) === 'lista', 'criar abre a lista', await tela(pa));
if (l10 && spA10) {
  await ir(pa, `lsPor('${spA10.id}')`, 1500);
  confere(DB.lista_spots.some(x => x.lista_id === l10.id && x.spot_id === spA10.id && x.posto_por === A.id), 'A põe um spot dela', DB.lista_spots);
}
if (l10) {
  await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await lsAbrir();await lsVer('${l10.id}')})()`, 2000);
  const txt10 = await texto(pb, '#lsDetalhe');
  confere(/Pra ir com a B/.test(txt10 || '') && (!spA10 || txt10.includes(spA10.name)), 'B vê a lista e o spot que A pôs', txt10);
  confere(/pôs/.test(txt10 || ''), 'a linha diz quem pôs', txt10);
  try { await pb.screenshot({ path: process.env.TEMP + '/jornada-lista.png' }); await ir(pb, `lsAbrir()`, 1200); await pb.screenshot({ path: process.env.TEMP + '/jornada-listas.png' }); await ir(pb, `lsVer('${l10.id}')`, 800) } catch (e) {}
  if (spB10) {
    await ir(pb, `lsPor('${spB10.id}')`, 1500);
    confere(DB.lista_spots.some(x => x.lista_id === l10.id && x.posto_por === B.id), 'B põe um spot dela na lista de A');
  }
  if (spA10) {
    await ir(pb, `curtirSpot('${spA10.id}',lsPintarDetalhe)`, 1200);
    confere(DB.spot_curtidas.some(c => c.spot_id === spA10.id && c.user_id === B.id), 'B curte o spot de A pela lista');
    await ir(pb, `curtirSpot('${spA10.id}',lsPintarDetalhe)`, 1200);
    confere(!DB.spot_curtidas.some(c => c.spot_id === spA10.id && c.user_id === B.id), 'B descurte');
  }
}
// V4 das Listas (039): viagem com data, Fui pela lista, viagem feita sai da aba.
await ir(pa, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await lsAbrir();LS2.nova={tipo:'viagem',nome:'Portugal V4',quando:'',com:new Set()};await lsCriar()})()`, 2500);
const v10 = DB.listas.find(l => l.dono_id === A.id && l.nome === 'Portugal V4');
confere(!!v10 && v10.tipo === 'viagem', 'A cria a viagem "Portugal V4"', v10);
if (v10 && spA10) {
  await ir(pa, `(async()=>{lsAbrirQuando();lsAno(2027);LSQ.mes=2;lsDia(+new Date(2027,2,12));lsDia(+new Date(2027,2,18));await lsSalvarQuando()})()`, 1500);
  confere(v10.data_ini === '2027-03-12' && v10.data_fim === '2027-03-18', 'o calendário grava ida e volta', v10);
  confere(/12–18 mar 2027/.test(await texto(pa, '#lsDetalhe') || ''), 'a viagem mostra a data', await texto(pa, '#lsDetalhe'));
  // 25/11: a folha de adicionar de uma viagem mostra só os spots daquele lugar
  await ir(pa, `lsAbrirPor()`, 600);
  const por10 = await texto(pa, '#lsPorLista') || '';
  confere(/Seus spots em Portugal V4|Busque um lugar em Portugal V4/.test(por10) && !/Dos seus spots/.test(por10), 'adicionar numa viagem não lista spots de outros lugares', por10.slice(0, 160));
  await ir(pa, `closeOv('ov-poralista')`, 300);
  await ir(pa, `lsPor('${spA10.id}')`, 1500);
  await ir(pa, `lsAbrir()`, 1200);
  confere(/Portugal V4/.test(await texto(pa, '#lsCorpo') || ''), 'viagem em planejamento aparece em Listas', await texto(pa, '#lsCorpo'));
  try { await pa.screenshot({ path: process.env.TEMP + '/jornada-listas-v4.png' }) } catch (e) {}
  await ir(pa, `(async()=>{LS2.q='${String(spA10.name).slice(0, 4).replace(/'/g, '')}';lsPintar()})()`, 400);
  confere(/Portugal V4/.test(await texto(pa, '#lsCorpo') || ''), 'a busca acha a lista pelo spot de dentro', await texto(pa, '#lsCorpo'));
  await ir(pa, `(async()=>{LS2.q='';await lsVer('${v10.id}')})()`, 1200);
  const linha10 = DB.lista_spots.find(x => x.lista_id === v10.id && x.spot_id === spA10.id);
  // roteiro à mão: dias, pôr num turno, tirar um dia
  await ir(pa, `(async()=>{lsAbrirRoteiro();window._diasSug=LSR.dias;LSR.dias=3;await lsCriarRoteiro()})()`, 1200);
  confere(v10.roteiro_dias === 3, 'A monta um roteiro de 3 dias', v10);
  confere(await pa.evaluate(() => window._diasSug) === 7, 'os dias sugeridos vêm das datas (12 a 18 = 7)', await pa.evaluate(() => window._diasSug));
  await ir(pa, `(async()=>{lsMover('${linha10.id}');lsRotDia(2);lsRotTurno(1);await lsPorAqui()})()`, 1200);
  confere(linha10.dia === 2 && linha10.turno === 1, 'o spot vai pro almoço do dia 2', linha10);
  const rot10 = await texto(pa, '#lsDetalhe') || '';
  confere(/Dia 2/.test(rot10) && /sáb 13\/03/.test(rot10) && /Falta um jantar/.test(rot10), 'o roteiro mostra dias, data e turnos vagos', rot10);
  try { await pa.screenshot({ path: process.env.TEMP + '/jornada-roteiro-v4.png' }) } catch (e) {}
  await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await lsAbrir()})()`, 1200);
  await ir(pa, `(setTimeout(()=>responderPergunta(0),250),lsTirarDia(1))`, 1500);
  confere(v10.roteiro_dias === 2 && linha10.dia === 1 && linha10.turno === 1, 'tirar o dia 1: o dia 2 vira dia 1', { v10, linha10 });
  await ir(pa, `(setTimeout(()=>responderPergunta(0),250),lsTirarDia(1))`, 1500);
  confere(v10.roteiro_dias === 1 && linha10.dia == null, 'tirar o dia do spot: ele vai pra Se der tempo', { v10, linha10 });
  confere(/Se der tempo/.test(await texto(pa, '#lsDetalhe') || ''), 'Se der tempo aparece', await texto(pa, '#lsDetalhe'));
  await ir(pa, `lsVista('lista')`, 300);
  const antes10 = spA10.status, nota10 = spA10.my_rating;
  if (antes10 === 'been') { spA10.status = 'want'; await ir(pa, `(async()=>{lsMeuSpot('${spA10.id}').status='want';lsPintarDetalhe()})()`, 300) }
  await ir(pa, `lsFui('${linha10.id}')`, 1500);
  confere(spA10.status === 'been', 'arrastar (lsFui) marca o spot como Fui', spA10);
  // 09/12: o 1º Fui no meio da viagem (com data por vir) NÃO fecha mais a lista.
  confere(!v10.feita_em, 'primeiro Fui no meio da viagem: a lista continua aberta', v10);
  await ir(pa, `lsNota('${linha10.id}',4)`, 1200);
  confere(Number(spA10.my_rating) === 4, 'a nota dada na linha grava', spA10.my_rating);
  try { await pa.screenshot({ path: process.env.TEMP + '/jornada-lista-v4.png' }) } catch (e) {}
  await ir(pa, `lsAbrir()`, 1200);
  confere(/Portugal V4/.test(await texto(pa, '#lsCorpo') || ''), 'a viagem em curso continua na aba Listas', await texto(pa, '#lsCorpo'));
  await ir(pa, `(async()=>{await lsVer('${v10.id}');await lsTirar('${linha10.id}')})()`, 1500);
  confere(!DB.lista_spots.some(x => x.id === linha10.id), 'tirar o spot da lista');
  spA10.status = antes10; spA10.my_rating = nota10;
  await ir(pa, `(async()=>{const s=lsMeuSpot('${spA10.id}');if(s){s.status='${antes10}';s.my_rating=${nota10 == null ? 'null' : Number(nota10)}}})()`, 200);
}
// Hotspots (redesenho): a lista da semana e o que os amigos salvaram.
await ir(pb, `(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await hsAbrir()})()`, 1500);
const hs10 = await texto(pb, '#hsCorpo');
confere(/Nº 1 da semana/.test(hs10 || '') && /Bar do Teste[\s\S]*Cantina Dois|Boteco Rio/.test(hs10 || ''), 'Hotspots mostra a lista da semana', hs10);
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-hotspots.png' }) } catch (e) {}
// 08/12: a cidade troca numa folha com todas as que têm lista (antes era um toque no nome).
await ir(pb, `(()=>{const l=HSV.dados.listas;hsAbrirCidades();hsEscolherCidade((l.findIndex(x=>x.cidade===HSV.cidade)+1)%l.length)})()`, 500);
const hsb10 = await texto(pb, '#hsCorpo') || '';
confere(/Boteco Rio/.test(hs10 || '') ? /Bar do Teste/.test(hsb10) : /Boteco Rio/.test(hsb10), 'tocar na cidade troca de cidade', hsb10);
await ir(pb, `hsAba('amigos')`, 2000);
const hsa10 = await texto(pb, '#hsCorpo');
confere(!spA10 || (hsa10 || '').includes(spA10.name), 'Hotspots · Amigos mostra o spot de A', hsa10);
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-hotspots-amigos.png' }) } catch (e) {}
// Mora onde não há lista publicada (08/12, o Lucas: "deixar disponível pro
// cara visualizar hotspots em todos os lugares"): abre no feed dos amigos, e
// "Para você" fica ao lado com as cidades que têm lista. Voltando pra cidade
// com lista, abre nela.
await ir(pb, `(async()=>{window._casaDeAntes=S.profile.home_city;window._cidadeOrig0=cidadeOndeEstou;cidadeOndeEstou=async()=>'';S.profile.home_city='Curitiba';await hsAbrir()})()`, 2000);
const hsc10 = await texto(pb, '#hsCorpo') || '';
confere(!/Nº 1 da semana|Bar do Teste|Boteco Rio/.test(hsc10) && /Para você/.test(hsc10) && /Amigos/.test(hsc10) && (!spA10 || hsc10.includes(spA10.name)), 'sem Hotspots na cidade: abre no feed dos amigos', hsc10);
await ir(pb, `hsAba('voce')`, 600);
const hsf10 = await texto(pb, '#hsCorpo') || '';
confere(/Nº 1 da semana/.test(hsf10) && /Bar do Teste|Boteco Rio/.test(hsf10), 'quem mora fora vê os Hotspots de outra cidade em Para você', hsf10.slice(0, 160));
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-hotspots-sem-lista.png' }) } catch (e) {}
await ir(pb, `(async()=>{S.profile.home_city=window._casaDeAntes;cidadeOndeEstou=window._cidadeOrig0;await hsAbrir()})()`, 1500);
const hsd10 = await texto(pb, '#hsCorpo') || '';
confere(/Para você/.test(hsd10) && /Nº 1 da semana/.test(hsd10), 'cidade com lista: Para você volta', hsd10);
// Sem 'Onde moro' (24/11): vale a cidade onde o celular está.
await ir(pb, "(async()=>{window._casaDeAntes=S.profile.home_city;window._cidadeOrig=cidadeOndeEstou;S.profile.home_city='';HSV.cidadeAqui='';cidadeOndeEstou=async()=>'São Paulo';await hsAbrir()})()", 2000);
const hse10 = await texto(pb, '#hsCorpo') || '';
confere(/Nº 1 da semana/.test(hse10) && /São Paulo/.test(hse10), 'sem Onde moro, a lista é a da cidade onde o celular está', hse10.slice(0, 120));
await ir(pb, "(async()=>{S.profile.home_city='São Paulo';cidadeOndeEstou=async()=>'Rio de Janeiro';await hsAbrir()})()", 2000);
const hsr10 = await texto(pb, '#hsCorpo') || '';
confere(/Rio de Janeiro/.test(hsr10) && /Boteco Rio/.test(hsr10), 'mora em SP mas está no Rio: a lista é a do Rio', hsr10.slice(0, 120));
await ir(pb, "(async()=>{S.profile.home_city=window._casaDeAntes;cidadeOndeEstou=window._cidadeOrig;HSV.cidadeAqui='';await hsAbrir()})()", 1200);
// Hotspot aberto: a ficha de sempre com a linha de quantos perfis indicaram.
await ir(pb, `(async()=>{HSV.cidade='São Paulo';hsPintar();hsAbrirLugar(0)})()`, 1200);
confere(/Indicado por 6 perfis/.test(await texto(pb, '#fiIndic') || ''), 'ficha do hotspot diz por quantos perfis foi indicado', await texto(pb, '#fiIndic'));
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-hotspot-ficha.png' }) } catch (e) {}
await ir(pb, `(async()=>{HSV.cidade='São Paulo';hsPintar();hsAbrirLugar(1)})()`, 1200);
confere(!(await texto(pb, '#fiIndic') || '').trim(), 'sem a conta, a linha não aparece', await texto(pb, '#fiIndic'));
await ir(pb, `goTo('hotspots',true)`, 400);
['A', 'B'].forEach(n => { const e = errosDe(PAGINAS[n]); confere(!e.length, 'sem erro de JS no aparelho ' + n + ' (listas)', e) });

// Mapa da Você: arrasta ali mesmo (18/11), sem abrir o mapa-múndi.
await ir(pa, "(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));goTo('dashboard');await loadDashboard();await renderMiniMapa()})()", 2500);
const vbAntes = await pa.evaluate(() => { const s = document.querySelector('#dashMapa svg'); return s && s.getAttribute('viewBox') });
const caixa = await pa.evaluate(() => { const s = document.querySelector('#dashMapa svg'); if (!s) return null; const r = s.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } });
if (caixa) {
  // zoom com duplo clique e depois arrasta
  const quadroDoMapa = () => pa.evaluate(() => { const s = document.querySelector('#dashMapa svg'); return s && s.getAttribute('viewBox') });
  await pa.mouse.click(caixa.x, caixa.y); await pa.mouse.click(caixa.x, caixa.y);
  await ate(async () => (await quadroDoMapa()) !== vbAntes, 3000);
  await pa.mouse.move(caixa.x, caixa.y); await pa.mouse.down(); await pa.mouse.move(caixa.x + 60, caixa.y + 20, { steps: 6 }); await pa.mouse.up();
  await ate(async () => (await quadroDoMapa()) !== vbAntes, 3000);
}
const vbDepois = await pa.evaluate(() => { const s = document.querySelector('#dashMapa svg'); return s && s.getAttribute('viewBox') });
const telaMapa = await pa.evaluate(() => (document.querySelector('.screen.active') || {}).id);
confere(!!vbAntes && vbAntes !== vbDepois && telaMapa === 'dashboard', 'o mapa da Você se move ali mesmo, sem trocar de tela', { vbAntes, vbDepois, telaMapa });
// Foto de amigo abre o perfil em qualquer lugar (23/11), e voltar devolve pra onde estava.
const tocaFoto = (pg, sel) => pg.evaluate((sel, id) => { const el = [...document.querySelectorAll(sel + ' [data-perfil="' + id + '"]')].find(e => e.getBoundingClientRect().width > 0); if (!el) return false; el.click(); return true }, sel, A.id);
await ir(pb, "(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await hsAbrir();hsAba('amigos')})()", 2000);
const tocou1 = await tocaFoto(pb, '#hsCorpo');
await espera(1500);
confere(tocou1 && await tela(pb) === 'friend' && await pb.evaluate(() => FRIEND.id) === A.id, 'foto da Ana no feed dos Hotspots abre o perfil dela', { tocou1, tela: await tela(pb) });
await ir(pb, 'backToFriends()', 800);
confere(await tela(pb) === 'hotspots', 'voltar do perfil devolve pros Hotspots', await tela(pb));
await ir(pb, "(async()=>{const s=(HSV.amigos||[])[0];if(s)hsAbrirDoAmigo(0)})()", 2500);
const tocou2 = await tocaFoto(pb, '#place');
await espera(1500);
confere(tocou2 && await tela(pb) === 'friend', 'foto da Ana na ficha do spot abre o perfil dela', { tocou2, tela: await tela(pb) });
await ir(pb, 'backToFriends()', 800);
confere(await tela(pb) === 'place', 'voltar do perfil devolve pra ficha', await tela(pb));
await ir(pb, "(async()=>{abrirAtividade();await lsCarregar();ATIV_ABA='listas';pintarAtividade()})()", 2000);
const tocou3 = await tocaFoto(pb, '#atCorpo');
await espera(1500);
confere(tocou3 && await tela(pb) === 'friend', 'nome ou foto da Ana na Atividade abre o perfil dela', { tocou3, tela: await tela(pb) });
await ir(pb, 'backToFriends()', 800);
// Busca com IA (19/11): nome de lugar não passa pela IA; pedido com condição passa.
await ir(pb, "(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));biaConferir()})()", 800);
const bia = await pb.evaluate(() => ['Japão','Barbacoa','Vila Madalena','restaurantes','japonês no Itaim até 100','trilha perto de São Paulo','bar bom pra date','pizza perto de casa'].map(t => [t, pareceDePedido(t)]));
confere(bia.slice(0, 4).every(x => !x[1]) && bia.slice(4).every(x => x[1]), 'só pedido com condição chama a IA (Japão e Barbacoa não)', bia);
// Campo vazio mostra os exemplos de pedido; nome sem resultado oferece a IA.
await ir(pb, "(async()=>{goTo('explore');const c=document.getElementById('exploreCitySearch');c.focus();c.value='';sugerirLugar('');await new Promise(r=>setTimeout(r,400));pintarSugestoes()})()", 800);
confere(!/Peça do seu jeito|por pessoa|pra date/.test(await texto(pb, '#exploreSugestoes') || '') && await pb.evaluate(() => document.getElementById('exploreCitySearch').placeholder) === 'Spot, bairro ou cidade', 'o campo do Explorar não oferece mais exemplos de IA: pedir é no SpotAI', await texto(pb, '#exploreSugestoes'));
await ir(pb, "(async()=>{const c=document.getElementById('exploreCitySearch');c.blur()})()", 300);
await ir(pb, "(async()=>{await buscarComIA('japonês em Lisboa até 100')})()", 2500);
const bia10 = await texto(pb, '#biaCorpo') || '';
confere(/Japonês/.test(bia10) && /Até R\$ 100/.test(bia10) && /Taberna da Rua das Flores/.test(bia10) && /R\$ 60–90 por pessoa/.test(bia10) && /Ana foi/.test(bia10), 'a busca com IA mostra etiquetas, preço por pessoa e Ana foi', bia10);
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-busca-ia.png' }) } catch (e) {}
// SpotAI: UMA conversa só, guardada na conta (08/12, migração 042).
await espera(600);
const cv1 = DB.spotai_conversas.filter(c => c.user_id === B.id);
confere(cv1.length === 1 && cv1[0].titulo === 'japonês em Lisboa até 100' && cv1[0].turnos.length === 1 && cv1[0].turnos[0].d.lugares.length > 0, 'a conversa com o SpotAI fica guardada na conta', cv1.map(c => [c.titulo, c.turnos.length]));
await ir(pb, "biaPerguntar('mais barato')", 2500);
const cv2 = DB.spotai_conversas.filter(c => c.user_id === B.id);
const bia11 = await pb.evaluate(() => ({ turnos: BIA.turnos.length, ordem: [...document.querySelectorAll('#biaCorpo .bia-eu')].map(e => e.textContent) }));
confere(cv2.length === 1 && cv2[0].turnos.length === 2 && bia11.turnos === 2 && bia11.ordem.length === 2 && bia11.ordem[1] === 'mais barato', 'continuar a pergunta segue na MESMA conversa, em ordem, e não cria outra', { guardadas: cv2.map(c => c.turnos.length), bia11 });
const pedidoIA = PEDIDOS_IA[PEDIDOS_IA.length - 1] || {};
confere(pedidoIA.q === 'mais barato' && pedidoIA.antes === 'japonês em Lisboa até 100', 'a pergunta anterior vai junto pro servidor', pedidoIA);
const deA = await pa.evaluate(async () => { const r = await sbFetch('/rest/v1/spotai_conversas?select=id', {}); return r.ok ? (await r.json()).length : -1 });
confere(deA === 0, 'a conversa do SpotAI de uma conta não aparece pra outra', deA);
await ir(pb, "closeOv('ov-buscaia')", 300);
await ir(pb, "abrirSpotAI()", 700);
confere(await pb.evaluate(() => document.querySelectorAll('#biaCorpo .bia-eu').length) === 2, 'fechar e abrir o SpotAI não perde a conversa');
await ir(pb, "(async()=>{await biaAbrirHistorico()})()", 900);
const hist11 = await texto(pb, '#biaHistCorpo') || '';
await ir(pb, "biaNova()", 500);
const zerou11 = await pb.evaluate(() => BIA.turnos.length === 0 && !!document.querySelector('#biaCorpo .bia-ola') && !document.getElementById('ov-biahist').classList.contains('show'));
await ir(pb, "(async()=>{await biaAbrirHistorico();await biaAbrirConversa(0)})()", 1400);
const voltou11 = await pb.evaluate(() => [...document.querySelectorAll('#biaCorpo .bia-eu')].map(e => e.textContent));
confere(/Nova conversa/.test(hist11) && /japonês em Lisboa até 100/.test(hist11) && zerou11 && voltou11.length === 2 && voltou11[1] === 'mais barato', 'o relógio lista as conversas, Nova conversa zera e a antiga reabre inteira', { hist11, zerou11, voltou11 });
await ir(pb, "closeOv('ov-buscaia')", 300);
// Resumo do país (V3): tocar num país do mapa abre a folha com os dados.
await ir(pb, "(async()=>{document.querySelectorAll('.overlay.show').forEach(o=>closeOv(o.id));await tocouNoPais('Portugal')})()", 1500);
const pais10 = await texto(pb, '#paisCorpo') || '';
confere(/Portugal/.test(pais10) && /Lisboa/.test(pais10) && /10,3 milhões/.test(pais10) && /Euro/.test(pais10) && /1 vale/.test(pais10) && /São Paulo/.test(pais10) && /(Ver seus spots|Marcar como visitado)/.test(pais10), 'tocar em Portugal abre o resumo do país', pais10);
try { await pb.screenshot({ path: process.env.TEMP + '/jornada-pais.png' }) } catch (e) {}
await ir(pb, "closeOv('ov-pais')", 300);
// ═══ fim ═══
await fim();
async function fim() {
JORNADA = 'geral';
confere(!ERROS_APP.length, 'o app não reportou erro pra /api/erro', ERROS_APP.slice(0, 5));
if (VERBOSO) console.log('recusas do RLS:', JSON.stringify(RECUSAS).slice(0, 2000));
console.log('\nASSERÇÕES: ' + (OKS.length + FALHAS.length) + ' · ok ' + OKS.length);
console.log('FALHAS (' + FALHAS.length + '):'); FALHAS.forEach(f => console.log(' -', f));
if (process.env.IDIOMA === 'en') {
  const fs = await import('node:fs');
  fs.writeFileSync('_local/i18n-faltando-jorn.json', JSON.stringify([...I18N_FALTA].sort(), null, 1));
  console.log('SEM TRADUÇÃO: ' + I18N_FALTA.size + ' → _local/i18n-faltando-jorn.json');
}
await br.close();
process.exit(FALHAS.length ? 1 : 0);
}
