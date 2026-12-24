// Cloudflare Pages Function — O PULSO DO SPOT pra Central dos sócios:
// /api/socios-pulso (24/12/2026).
//
// O Lucas, depois do painel dos robôs ("ficou ótimo, mas inútil"): o que falta
// pros sócios é ver o Spot vivo. Até aqui, saber quantas pessoas salvaram spot
// na semana era pedir uma consulta no banco. Esta rota conta e a /socios mostra:
//   - a TRILHA: até onde as pessoas chegaram (criou conta → disse onde mora →
//     1º spot → 5 spots → voltou noutra semana → salvou neste mês);
//   - o PLACAR e os países de todo mundo junto (o mapa);
//   - a semana, a versão que está na loja e os robôs.
//
// SÓ NÚMEROS. Nenhum nome, e-mail ou id sai daqui: a rota lê as tabelas com a
// chave de serviço e devolve contagens. Só pros sócios (mesmo passe da
// Central, ver socios-passos.js).
//
// COMO CONTA: lê perfis, spots e viagens pelo REST (só as colunas que usa,
// de mil em mil) e soma aqui. Com centenas de linhas isso é instantâneo; o
// resultado fica 10 minutos no KV. Se um dia forem dezenas de milhares de
// spots, a soma deve virar uma função no banco (migração), não mais páginas.
import { lerKV, gravarKV } from './_kv.js';
import { autorizado } from './socios-passos.js';
import { estadoDosRobos } from './robos.js';

const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
const CONTA_FONTE = 'oqms_previa';   // a conta dos Hotspots não é gente
const APP_ID = '6814856044';
const CACHE = 'socios_pulso';
const VALE_MIN = 10;
const D = 24 * 3600 * 1000;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

async function lerTudo(env, caminho) {
  const out = [];
  for (let de = 0; de < 200000; de += 1000) {
    const r = await fetch(SB_URL + caminho, { headers: {
      apikey: env.SUPABASE_SERVICE_KEY_SP, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY_SP, Range: de + '-' + (de + 999) } });
    if (!r.ok) throw new Error('banco ' + r.status);
    const pag = await r.json();
    out.push(...pag);
    if (pag.length < 1000) break;
  }
  return out;
}

const semanaDe = (ms) => Math.floor((ms + 3 * D) / (7 * D));   // semanas de segunda a domingo (UTC)

// A conta em si, separada da rede pra ter teste (tests/socios-pulso.test.mjs).
// Cada número é literalmente o que o rótulo diz; não é um funil em que um
// passo exige o anterior (quem pulou "onde mora" e salvou spot conta no spot).
export function contar({ perfis, spots, viagens }, agora) {
  const gente = new Set(perfis.filter((p) => !p.oculta && p.username !== CONTA_FONTE).map((p) => p.id));
  const porPessoa = new Map();   // id → { n, semanas:Set, ultimo }
  let spots7 = 0;
  const pessoas7 = new Set(), cidades = new Set();
  let total = 0;
  for (const s of spots) {
    if (!gente.has(s.user_id)) continue;
    total++;
    const em = Date.parse(s.created_at) || 0;
    const p = porPessoa.get(s.user_id) || { n: 0, semanas: new Set(), ultimo: 0 };
    p.n++; p.semanas.add(semanaDe(em)); if (em > p.ultimo) p.ultimo = em;
    porPessoa.set(s.user_id, p);
    if (agora - em < 7 * D) { spots7++; pessoas7.add(s.user_id) }
    const c = String(s.city || '').trim().toLowerCase();
    if (c) cidades.add(c);
  }
  const quantos = (teste) => [...porPessoa.values()].filter(teste).length;
  const doPerfil = perfis.filter((p) => gente.has(p.id));
  const novas = (dias) => doPerfil.filter((p) => agora - (Date.parse(p.created_at) || 0) < dias * D).length;

  // Países: de quantas pessoas cada um é (viagem planejada ainda não conta).
  const porPais = new Map();
  for (const v of viagens) {
    if (!gente.has(v.user_id) || v.proxima) continue;
    for (const nome of Array.isArray(v.destinations) ? v.destinations : []) {
      const k = String(nome || '').trim();
      if (!k) continue;
      if (!porPais.has(k)) porPais.set(k, new Set());
      porPais.get(k).add(v.user_id);
    }
  }
  return {
    contas: gente.size,
    trilha: [
      { id: 'conta', n: gente.size },
      { id: 'mora', n: doPerfil.filter((p) => p.home_country).length },
      { id: 'spot', n: porPessoa.size },
      { id: 'cinco', n: quantos((p) => p.n >= 5) },
      { id: 'voltou', n: quantos((p) => p.semanas.size >= 2) },
      { id: 'mes', n: quantos((p) => agora - p.ultimo < 30 * D) },
    ],
    semana: { spots: spots7, pessoas: pessoas7.size, contas_novas: novas(7) },
    contas_novas_mes: novas(30),
    placar: { pessoas: gente.size, spots: total, cidades: cidades.size },
    paises: [...porPais].map(([nome, quem]) => [nome, quem.size]).sort((a, b) => b[1] - a[1]),
  };
}

// O que a loja mostra hoje: a consulta pública da Apple, sem chave. Versão em
// revisão não aparece aqui (isso só a API do App Store Connect diz).
async function daLoja() {
  try {
    const r = await fetch('https://itunes.apple.com/lookup?id=' + APP_ID + '&country=br');
    if (!r.ok) return null;
    const a = ((await r.json()).results || [])[0];
    if (!a || !a.version) return null;
    return { versao: String(a.version), desde: a.currentVersionReleaseDate || null, avaliacoes: Number(a.userRatingCount) || 0 };
  } catch (e) { return null }
}

export async function pulso(env, agora = Date.now()) {
  let guardado = null;
  try { guardado = JSON.parse((await lerKV(env, CACHE)) || 'null') } catch (e) {}
  if (guardado && agora - guardado.em < VALE_MIN * 60 * 1000) return guardado;
  let perfis, spots, viagens, loja;
  try {
    [perfis, spots, viagens, loja] = await Promise.all([
      lerTudo(env, '/rest/v1/profiles?select=id,created_at,home_country,oculta,username&order=id'),
      lerTudo(env, '/rest/v1/spots?select=user_id,created_at,city&order=id'),
      lerTudo(env, '/rest/v1/trips?select=user_id,destinations,proxima&order=id'),
      daLoja(),
    ]);
  } catch (e) {
    if (guardado) return guardado;   // banco fora: o último número guardado (até 1 dia)
    throw e;
  }
  const novo = { em: agora, ...contar({ perfis, spots, viagens }, agora), loja: loja || (guardado && guardado.loja) || null };
  await gravarKV(env, CACHE, JSON.stringify(novo), 60 * 60 * 24);
  return novo;
}

export async function onRequestGet({ request, env }) {
  if (!env.SPOT_KV) return json({ erro: 'sem armazenamento' }, 503);
  if (!(await autorizado(request, env))) return json({ erro: 'senha' }, 403);
  if (!env.SUPABASE_SERVICE_KEY_SP) return json({ erro: 'sem chave' }, 503);
  let p;
  try { p = await pulso(env) } catch (e) { return json({ erro: 'banco' }, 502) }
  // Os robôs vão sempre frescos (são 8 leituras de KV): o resto pode ter 10 min.
  const rs = (await estadoDosRobos(env)).robos;
  const ruins = rs.filter((r) => r.estado === 'parado' || r.estado === 'falhou').map((r) => r.nome);
  return json({ ...p, robos: { total: rs.length, ruins } });
}
