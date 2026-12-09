// Cloudflare Pages Function — o QUIZ DA SEXTA: /api/quiz (08/12/2026).
//
// A newsletter traz a pergunta da semana com as alternativas como links pra
// meuspot.app/q/<data>?r=<n> (functions/q/). Aquela página chama esta API:
//
//   POST { id, opcao, quem }  → guarda o voto e devolve a resposta certa, o
//                               texto e quantos por cento foram em cada uma.
//
// Sem conta: `quem` é um número aleatório guardado no navegador, só pra mesma
// pessoa não votar duas vezes (o 1º voto fica). Não identifica ninguém.
// A pergunta só abre no dia dela (Brasília): antes, a resposta não sai daqui.
//
// O VOTO mora no KV como uma chave por pessoa (quiz_v_<id>_<quem>) com a
// opção nos metadados. A conta lista as chaves do prefixo — sem contador
// compartilhado, dois votos ao mesmo tempo não se apagam. O total é guardado
// 60 s pra não listar a cada voto.

import { lerKV } from './_kv.js';
import { PERGUNTAS } from './_quiz-perguntas.js';
import { dataBR } from './_newsletter.js';

const ANO = 60 * 60 * 24 * 365;

// Abre sexta às 8h de Brasília, junto com a newsletter (antes, a resposta
// vazaria pela API pra quem adivinhasse o endereço).
export function perguntaAberta(id, agora) {
  const p = PERGUNTAS.find((x) => x.id === id);
  if (!p) return null;
  return id <= dataBR(agora - 8 * 3600 * 1000) ? p : null;
}

// O e-mail de TESTE do dono (_newsletter.js) leva &teste=<chave>: com a chave
// certa, a pergunta abre antes da sexta e os votos vão pra outra gaveta
// (quizteste_v_), fora da porcentagem de verdade. A chave vale 14 dias.
export async function perguntaDoTeste(env, id, teste) {
  if (!/^[a-f0-9]{24}$/.test(String(teste || ''))) return null;
  const chave = await lerKV(env, 'quiz_teste_chave');
  if (!chave || chave !== teste) return null;
  return PERGUNTAS.find((x) => x.id === id) || null;
}

// Pra página: a pergunta SEM a resposta.
export function semResposta(p) {
  return { id: p.id, formato: p.formato, pergunta: p.pergunta, opcoes: p.opcoes };
}

async function contar(env, prefixo) {
  const kv = env.SPOT_KV;
  const votos = {};
  let cursor;
  try {
    for (let i = 0; i < 50; i++) {
      const r = await kv.list({ prefix: prefixo, cursor });
      for (const k of r.keys || []) votos[k.name] = k.metadata && k.metadata.o;
      if (r.list_complete || !r.cursor) break;
      cursor = r.cursor;
    }
  } catch (e) {}
  return votos;
}

export function porcentagens(votos, nOpcoes) {
  const c = new Array(nOpcoes).fill(0);
  for (const o of Object.values(votos)) if (Number.isInteger(o) && o >= 0 && o < nOpcoes) c[o]++;
  const total = c.reduce((a, b) => a + b, 0);
  return { total, por: c.map((x) => (total ? Math.round((x * 100) / total) : 0)) };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let b;
  try { b = await request.json() } catch (e) { return json({ error: 'bad_request' }, 400) }
  const id = String(b.id || '');
  let p = perguntaAberta(id, Date.now());
  let gaveta = 'quiz_v_';
  if (!p && b.teste) { p = await perguntaDoTeste(env, id, b.teste); gaveta = 'quizteste_v_' }
  if (!p) return json({ error: 'fechada' }, 404);
  const opcao = Number(b.opcao);
  const quem = String(b.quem || '');
  if (!Number.isInteger(opcao) || opcao < 0 || opcao >= p.opcoes.length) return json({ error: 'opcao' }, 400);
  if (!/^[a-z0-9]{16,40}$/.test(quem)) return json({ error: 'quem' }, 400);

  const chave = gaveta + p.id + '_' + quem;
  let minha = opcao;
  if (env.SPOT_KV) {
    const antes = await lerKV(env, chave);
    if (antes != null && antes !== '') minha = Number(antes);
    else { try { await env.SPOT_KV.put(chave, String(opcao), { expirationTtl: ANO, metadata: { o: opcao } }) } catch (e) {} }
  }
  const votos = env.SPOT_KV ? await contar(env, gaveta + p.id + '_') : {};
  // O KV demora um pouco pra listar o que acabou de ser gravado.
  if (!(chave in votos)) votos[chave] = minha;
  const { total, por } = porcentagens(votos, p.opcoes.length);
  return json({
    id: p.id, minha, certa: p.certa, acertou: minha === p.certa,
    titulo: p.titulo, texto: p.texto, fontes: p.fontes, total, por
  });
}

export async function onRequestGet(context) {
  const id = new URL(context.request.url).searchParams.get('id') || '';
  const p = perguntaAberta(id, Date.now());
  return p ? json(semResposta(p)) : json({ error: 'fechada' }, 404);
}

function json(o, s) {
  return new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
