// Cloudflare Pages Function — O PAINEL DOS ROBÔS: /api/robos (23/12/2026).
// A página é /robos (robos.html); o registro de cada rodada é o _robos.js.
//
//   GET                     → o estado de todos os robôs. Só pros sócios: pede
//                             o mesmo passe da Central (/socios, cabeçalho
//                             X-Passe, ver socios-passos.js).
//   POST { op:'vigiar' }    → o RELÓGIO: confere quem atrasou ou falhou, avisa
//                             no celular na virada (parou / voltou) e bate o
//                             próprio ponto. Sem login, como as operações dos
//                             Hotspots: quem chama só dispara, o trabalho é
//                             daqui, e não repete em menos de 4 minutos.
//                             Chamam: .github/workflows/vigia.yml (toda hora)
//                             e o Worker spot-agendador (a cada 15 min).
//   POST { op:'ponto', id, ok, ms, resumo } → robô que roda FORA do Cloudflare
//                             (a ronda das fotos, no GitHub) bate o ponto.
//                             Assinado: X-Ponto = assinaturaDoPonto do dia.
//
// QUEM VIGIA O RELÓGIO: ninguém. Se ele parar, não sai aviso; o painel mostra
// os traços apagados. É o único ponto cego, e está escrito no cartão dele.
import { lerKV, gravarKV } from './_kv.js';
import { avisarDono } from './_aviso-dono.js';
import { autorizado } from './socios-passos.js';
import { ROBOS, ORIGENS, DESTINOS, roboDe, lerRegistros, registrarRodada, situacao, assinaturaDoPonto, diaUTC } from './_robos.js';

const VIGIA = 'robos_vigia';     // { nasceu, avisados: { id: { estado, em } } }
const ANO = 60 * 60 * 24 * 365;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

async function lerVigia(env) {
  try { return JSON.parse((await lerKV(env, VIGIA)) || 'null') || {} } catch (e) { return {} }
}

// "quarta-feira às 23:00", no horário de Brasília.
export function quandoFoi(ms) {
  const d = new Date(ms);
  const dia = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  return dia + ' às ' + hora;
}

// O que o painel mostra. Só nome, horário e números: nada de pessoa.
export async function estadoDosRobos(env, agora = Date.now()) {
  const [regs, vigia] = await Promise.all([lerRegistros(env), lerVigia(env)]);
  return {
    agora,
    origens: ORIGENS,
    destinos: DESTINOS,
    robos: ROBOS.map((r) => {
      const reg = regs[r.id];
      return { id: r.id, nome: r.nome, faz: r.faz, quando: r.quando, cada: r.cada, de: r.de, para: r.para,
        ...situacao(r, reg, agora, vigia.nasceu), ult: (reg && reg.ult) || null, hist: (reg && reg.hist) || [] };
    }),
  };
}

// O relógio. Devolve o que fez (só números e nomes de robô).
export async function vigiar(env, agora = Date.now(), avisar = avisarDono) {
  const t0 = Date.now();
  const regs = await lerRegistros(env);
  const rel = regs.relogio && regs.relogio.ult;
  if (rel && agora - rel.em < 4 * 60 * 1000) return { ok: true, pulou: 'cedo' };

  const vigia = await lerVigia(env);
  let mudou = false;
  if (!vigia.nasceu) { vigia.nasceu = agora; mudou = true }
  const avisados = vigia.avisados || {};
  const comProblema = [], voltaram = [];
  for (const r of ROBOS) {
    if (r.id === 'relogio') continue;   // ele mesmo: se está aqui, está rodando
    const s = situacao(r, regs[r.id], agora, vigia.nasceu);
    const ruim = s.estado === 'parado' || s.estado === 'falhou';
    if (ruim) comProblema.push(r.id);
    if (ruim && !avisados[r.id]) {
      avisados[r.id] = { estado: s.estado, em: agora }; mudou = true;
      if (s.estado === 'falhou') {
        await avisar(env, r.nome + ' falhou', (regs[r.id].ult.resumo || 'Rodou e deu erro').replace(/\.$/, '') + '. Foi ' + quandoFoi(s.desde) + '.', 'robo');
      } else {
        await avisar(env, r.nome + ' parou', (s.desde ? 'Não roda desde ' + quandoFoi(s.desde) : 'Ainda não rodou nenhuma vez') + '. Era pra rodar ' + r.quando + '.', 'robo');
      }
    } else if (s.estado === 'ok' && avisados[r.id]) {
      delete avisados[r.id]; mudou = true; voltaram.push(r.id);
      await avisar(env, r.nome + ' voltou', 'Rodou ' + quandoFoi(regs[r.id].ult.em) + ' e deu certo.', 'robo');
    }
  }
  vigia.avisados = avisados;
  if (mudou) await gravarKV(env, VIGIA, JSON.stringify(vigia), ANO);
  const olhados = ROBOS.length - 1;
  await registrarRodada(env, 'relogio', { ok: true, ms: Date.now() - t0, em: agora,
    resumo: olhados + ' robôs conferidos · ' + (comProblema.length ? comProblema.length + ' com problema' : 'todos no horário') });
  return { ok: true, conferidos: olhados, com_problema: comProblema, voltaram };
}

async function assinaturaConfere(request, env, id, agora) {
  const veio = String(request.headers.get('x-ponto') || '');
  if (!env.SUPABASE_SERVICE_KEY_SP || !/^[a-f0-9]{64}$/.test(veio)) return false;
  // Vale a de hoje e a de ontem (UTC): a rodada pode cruzar a meia-noite.
  for (const dia of [diaUTC(agora), diaUTC(agora - 86400000)]) {
    const certa = await assinaturaDoPonto(env.SUPABASE_SERVICE_KEY_SP, id, dia);
    let dif = 0;
    for (let i = 0; i < 64; i++) dif |= veio.charCodeAt(i) ^ certa.charCodeAt(i);
    if (dif === 0) return true;
  }
  return false;
}

export async function onRequestGet({ request, env }) {
  if (!env.SPOT_KV) return json({ erro: 'sem armazenamento' }, 503);
  if (!(await autorizado(request, env))) return json({ erro: 'senha' }, 403);
  return json(await estadoDosRobos(env));
}

export async function onRequestPost({ request, env }) {
  if (!env.SPOT_KV) return json({ erro: 'sem armazenamento' }, 503);
  let corpo;
  try { corpo = await request.json() } catch (e) { return json({ erro: 'corpo' }, 400) }
  const op = String((corpo && corpo.op) || '');

  if (op === 'vigiar') return json(await vigiar(env));

  if (op === 'ponto') {
    const robo = roboDe(String(corpo.id || ''));
    if (!robo || !robo.deFora) return json({ erro: 'robo' }, 400);
    if (!(await assinaturaConfere(request, env, robo.id, Date.now()))) return json({ erro: 'assinatura' }, 403);
    const ms = Number(corpo.ms);
    const gravou = await registrarRodada(env, robo.id, { ok: corpo.ok === true, ms: Number.isFinite(ms) ? Math.min(ms, 6 * 3600 * 1000) : 0,
      resumo: String(corpo.resumo || '').replace(/[<>]/g, '') });
    return json({ ok: gravou });
  }
  return json({ erro: 'op' }, 400);
}
