// A HISTÓRIA DE CADA LUGAR da newsletter (08/12/2026, pedido do Lucas: "faz a
// IA rascunhar a história de cada lugar").
//
// Na rodada da semana (quarta à noite), cada lugar da lista ganha um rascunho:
// uma frase de gancho, duas ou três frases de história e o que pedir. A IA
// (Haiku, como o resto do robô) PESQUISA na web antes de escrever e só pode
// usar o que achou: quem abriu, desde quando, prêmio, prato conhecido. O dono
// lê na página de aprovar e tira o lugar se o texto não prestar; sem história
// boa, o e-mail mostra o lugar sem ela.
//
// O QUE NÃO PODE: inventar fato, citar quem indicou o lugar (influenciador,
// canal, crítico — a lista nunca diz de onde vem), copiar frase de resenha.
//
// Custo: busca na web a US$ 10 por mil, até 3 por lugar, ~10 lugares por
// semana. Guardado 60 dias por lugar: lugar que volta não paga de novo.

import { lerKV, gravarKV } from './_kv.js';

const MODELO = 'claude-haiku-4-5';

const SISTEMA = `Você escreve a história curta de um restaurante, bar ou café para a newsletter semanal do Spot, um app de lugares. Tom: informativo, informal, com um pouco de humor. Português do Brasil.

Antes de escrever, PESQUISE o lugar na web (site do lugar, imprensa, guias). Use SÓ fatos que você achou nas fontes: quem abriu, desde quando, de onde veio a ideia, prêmio, prato conhecido, detalhe curioso do espaço. Nunca invente. Se não achar fato concreto, devolva tudo vazio.

Proibido: citar influenciador, canal de YouTube, perfil de Instagram ou crítico que indicou o lugar; copiar frase de resenha; avaliar com nota; falar mal; usar "imperdível", "experiência única", "não pode faltar".

No fim, responda SÓ com um objeto JSON, sem texto antes ou depois:
{"gancho": "uma frase curta e curiosa, até 90 caracteres", "historia": "duas ou três frases com os fatos, até 320 caracteres; pode terminar com uma piada leve", "peca": "o que pedir, se a fonte disser; senão vazio", "fontes": ["endereços das páginas que você usou"]}`;

export function lerHistoria(texto) {
  const t = String(texto || '');
  const ini = t.lastIndexOf('{"gancho"') >= 0 ? t.lastIndexOf('{"gancho"') : t.indexOf('{');
  const fim = t.lastIndexOf('}');
  if (ini < 0 || fim <= ini) return null;
  let o;
  try { o = JSON.parse(t.slice(ini, fim + 1)) } catch (e) { return null }
  const limpa = (v, max) => String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const h = {
    gancho: limpa(o.gancho, 120),
    historia: limpa(o.historia, 420),
    peca: limpa(o.peca, 160),
    fontes: (Array.isArray(o.fontes) ? o.fontes : []).map((u) => String(u || '')).filter((u) => /^https:\/\/[^\s"<>]+$/.test(u)).slice(0, 4)
  };
  // Sem fonte, não sai: a regra é só fato achado.
  if (!h.historia || !h.fontes.length) return null;
  return h;
}

// Uma chamada por lugar. Devolve null quando não deu (sem chave, sem fonte,
// a IA recusou): o e-mail sai sem a história desse lugar.
// `lugar` vem da lista da semana ({ nome, g: { id, nome, endereco, tipo } })
// ou da vitrine publicada ({ id, nome, endereco, tipo }).
export async function escreverHistoria(env, lugar, cidade) {
  const g = lugar && (lugar.g || (lugar.id ? lugar : null));
  if (!env.ANTHROPIC_API_KEY || !g || !g.id) return null;
  const k = 'hs_hist_' + g.id;
  const guardada = await lerKV(env, k);
  if (guardada) { try { return JSON.parse(guardada) } catch (e) {} }
  // A IA já procurou e não achou fato: não paga a busca de novo por 5 dias
  // (a edição que para no teto continua no dia seguinte e chamaria de novo).
  if (await lerKV(env, k + '_nao')) return null;
  const pedido = 'Lugar: ' + (g.nome || lugar.nome) + '\nEndereço: ' + (g.endereco || lugar.endereco || '') + '\nCidade: ' + cidade
    + (g.tipo ? '\nTipo no Google: ' + g.tipo : '');
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODELO, max_tokens: 2000, system: SISTEMA,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3, user_location: { type: 'approximate', country: 'BR', city: cidade } }],
        messages: [{ role: 'user', content: pedido }]
      })
    });
  } catch (e) { return null }
  if (!r.ok) return null;
  let d;
  try { d = await r.json() } catch (e) { return null }
  if (d.stop_reason === 'refusal' || d.stop_reason === 'max_tokens') return null;
  const texto = (d.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  const h = lerHistoria(texto);
  if (h) await gravarKV(env, k, JSON.stringify(h), 60 * 60 * 24 * 60);
  else if (d.stop_reason === 'end_turn') await gravarKV(env, k + '_nao', '1', 60 * 60 * 24 * 5);
  return h;
}
