// O painel dos robôs (23/12/2026): cada robô bate o ponto, o relógio avisa
// quando um para e quando volta, e só os sócios leem.
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { ROBOS, registrarRodada, lerRegistro, comRegistro, situacao, assinaturaDoPonto, diaUTC, textoDoErro } from '../functions/api/_robos.js';
import { vigiar, estadoDosRobos, onRequestGet, onRequestPost } from '../functions/api/robos.js';
import { resumoDaLeitura, resumoDaPublicacao, resumoDaNewsletter } from '../functions/api/hotspots.js';

const raiz = new URL('../', import.meta.url);
const H = 3600 * 1000, D = 24 * H;

function envFalso(extra = {}) {
  const mem = new Map();
  return { mem, SPOT_KV: { get: async (k) => (mem.has(k) ? mem.get(k) : null), put: async (k, v) => { mem.set(k, String(v)) } }, ...extra };
}
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const PASSE = 'a'.repeat(64);
async function comSocios(env) {
  const passe = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(PASSE)));
  env.ASSETS = { fetch: async () => new Response(JSON.stringify({ passe })) };
  return env;
}

test('robôs: a lista não repete id e todo robô diz de onde vem e pra onde vai', () => {
  assert.strictEqual(new Set(ROBOS.map((r) => r.id)).size, ROBOS.length);
  for (const r of ROBOS) {
    assert.ok(r.nome && r.faz && r.quando, r.id);
    assert.ok(r.de.length && r.para.length, r.id + ' ligado no mapa');
    assert.ok(r.cada === 0 || r.folga > 0, r.id + ' com folga');
  }
});

test('robôs: bater o ponto guarda a última rodada e um histórico com teto', async () => {
  const env = envFalso();
  for (let i = 0; i < 80; i++) await registrarRodada(env, 'ronda-fotos', { ok: i !== 79, ms: 1000 + i, resumo: 'rodada ' + i, em: 1000 + i });
  const reg = await lerRegistro(env, 'ronda-fotos');
  assert.strictEqual(reg.hist.length, 72);
  assert.deepStrictEqual(reg.hist[71], [1079, 0, 1079]);
  assert.deepStrictEqual(reg.ult, { em: 1079, ok: false, ms: 1079, resumo: 'rodada 79' });
  assert.strictEqual(await registrarRodada(env, 'robo-que-nao-existe', {}), false);
  assert.strictEqual(env.mem.size, 1);
});

test('robôs: chamada repetida que não faz nada não enche o histórico', async () => {
  const env = envFalso();
  await registrarRodada(env, 'newsletter', { em: 10 * H });
  assert.strictEqual(await registrarRodada(env, 'newsletter', { em: 11 * H, seNaoHouve: 12 * H }), false);
  await registrarRodada(env, 'newsletter', { em: 30 * H, seNaoHouve: 12 * H });
  assert.strictEqual((await lerRegistro(env, 'newsletter')).hist.length, 2);
});

test('robôs: bater o ponto nunca derruba o robô, nem com o KV fora', async () => {
  const quebrado = { SPOT_KV: { get: async () => { throw new Error('fora') }, put: async () => { throw new Error('fora') } } };
  assert.strictEqual(await registrarRodada(quebrado, 'ronda-fotos', {}), false);
  assert.strictEqual(await registrarRodada({}, 'ronda-fotos', {}), false);
  assert.strictEqual(await comRegistro(quebrado, 'ronda-fotos', async () => 7, () => ({ ok: true })), 7);
});

test('robôs: o que estoura no meio fica registrado como falha e o erro segue', async () => {
  const env = envFalso();
  await assert.rejects(comRegistro(env, 'hotspots-leitura', async () => { throw new Error('caiu') }, () => ({ ok: true })), /caiu/);
  const reg = await lerRegistro(env, 'hotspots-leitura');
  assert.strictEqual(reg.ult.ok, false);
  assert.strictEqual(reg.ult.resumo, textoDoErro('excecao'));
});

test('robôs: funcionando, falhou, parado e esperando a vez', () => {
  const ronda = ROBOS.find((r) => r.id === 'ronda-fotos'), avisos = ROBOS.find((r) => r.id === 'avisos');
  const agora = 100 * D;
  assert.strictEqual(situacao(ronda, { ult: { em: agora - 20 * H, ok: true } }, agora).estado, 'ok');
  // dentro da folga (o agendamento do GitHub já atrasou 17 h) ainda não é parado
  assert.strictEqual(situacao(ronda, { ult: { em: agora - 41 * H, ok: true } }, agora).estado, 'ok');
  assert.deepStrictEqual(situacao(ronda, { ult: { em: agora - 43 * H, ok: true } }, agora), { estado: 'parado', desde: agora - 43 * H });
  assert.strictEqual(situacao(ronda, { ult: { em: agora - H, ok: false } }, agora).estado, 'falhou');
  // nunca rodou: só vira parado depois de ter tido a chance
  assert.strictEqual(situacao(ronda, null, agora, agora - 5 * H).estado, 'novo');
  assert.strictEqual(situacao(ronda, null, agora, agora - 3 * D).estado, 'parado');
  // robô que só trabalha quando precisa não tem hora pra atrasar
  assert.strictEqual(situacao(avisos, { ult: { em: agora - 90 * D, ok: true } }, agora).estado, 'ok');
  assert.strictEqual(situacao(avisos, null, agora, agora - 90 * D).estado, 'novo');
});

test('robôs: o relógio avisa uma vez quando para e uma vez quando volta', async () => {
  const env = envFalso();
  const avisos = [];
  const avisar = async (e, titulo, corpo, tipo) => { avisos.push([titulo, corpo, tipo]); return true };
  const t0 = Date.UTC(2026, 11, 20, 12);
  for (const r of ROBOS) if (r.id !== 'relogio') await registrarRodada(env, r.id, { em: t0 });

  assert.deepStrictEqual((await vigiar(env, t0 + H, avisar)).com_problema, []);
  assert.strictEqual(avisos.length, 0);
  // menos de 4 minutos depois: não confere de novo
  assert.deepStrictEqual(await vigiar(env, t0 + H + 60000, avisar), { ok: true, pulou: 'cedo' });

  // dois dias sem a ronda (os semanais seguem em dia)
  const r2 = await vigiar(env, t0 + 2 * D, avisar);
  assert.deepStrictEqual(r2.com_problema, ['newsletter-resto', 'ronda-fotos']);
  assert.deepStrictEqual(avisos.map((a) => a[0]), ['Resto da newsletter parou', 'Ronda das fotos parou']);
  assert.match(avisos[1][1], /Não roda desde domingo às 09:00\. Era pra rodar todo dia às 5h\./);
  // continua parado: não avisa de novo
  await vigiar(env, t0 + 2 * D + H, avisar);
  assert.strictEqual(avisos.length, 2);

  // a ronda volta; o resto da newsletter roda e falha
  await registrarRodada(env, 'ronda-fotos', { em: t0 + 2 * D + 2 * H });
  await registrarRodada(env, 'newsletter-resto', { ok: false, resumo: 'Falta a chave do e-mail', em: t0 + 2 * D + 2 * H });
  const r3 = await vigiar(env, t0 + 2 * D + 3 * H, avisar);
  assert.deepStrictEqual(r3.voltaram, ['ronda-fotos']);
  assert.deepStrictEqual(avisos.slice(2).map((a) => a[0]), ['Ronda das fotos voltou']);

  // o relógio bateu o próprio ponto a cada conferência
  const rel = await lerRegistro(env, 'relogio');
  assert.strictEqual(rel.hist.length, 4);
  assert.match(rel.ult.resumo, /^6 robôs conferidos · 1 com problema$/);
});

test('robôs: falha de rodada vira aviso com o que o robô disse', async () => {
  const env = envFalso();
  const avisos = [];
  const t0 = Date.UTC(2026, 11, 17, 2);
  await registrarRodada(env, 'hotspots-leitura', { ok: false, resumo: textoDoErro('nao_gravou'), em: t0 });
  await vigiar(env, t0 + H, async (e, titulo, corpo) => { avisos.push([titulo, corpo]) });
  assert.deepStrictEqual(avisos, [['Leitura dos Hotspots falhou', 'Leu tudo, mas a lista não gravou. Foi quarta-feira às 23:00.']]);
});

test('robôs: o painel só abre com o passe dos sócios', async () => {
  const env = await comSocios(envFalso());
  await registrarRodada(env, 'ronda-fotos', { ms: 90000, resumo: '412 fotos abertas · 0 curadas' });
  const pedir = (cab) => onRequestGet({ request: new Request('https://meuspot.app/api/robos', { headers: cab }), env });
  assert.strictEqual((await pedir({})).status, 403);
  assert.strictEqual((await pedir({ 'x-passe': 'b'.repeat(64) })).status, 403);
  const r = await pedir({ 'x-passe': PASSE });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('cache-control'), 'no-store');
  const j = await r.json();
  assert.strictEqual(j.robos.length, ROBOS.length);
  const ronda = j.robos.find((x) => x.id === 'ronda-fotos');
  assert.strictEqual(ronda.estado, 'ok');
  assert.strictEqual(ronda.ult.resumo, '412 fotos abertas · 0 curadas');
  assert.ok(j.origens.relogio && j.destinos.celular);
});

test('robôs: ponto de fora só com a assinatura do dia e só de robô de fora', async () => {
  const env = envFalso({ SUPABASE_SERVICE_KEY_SP: 'chave-de-teste' });
  const mandar = (corpo, cab = {}) => onRequestPost({ env, request: new Request('https://meuspot.app/api/robos', { method: 'POST', headers: cab, body: JSON.stringify(corpo) }) });
  const corpo = { op: 'ponto', id: 'ronda-fotos', ok: true, ms: 91000, resumo: '412 fotos abertas <b>' };
  assert.strictEqual((await mandar(corpo)).status, 403);
  assert.strictEqual((await mandar(corpo, { 'x-ponto': await assinaturaDoPonto('outra-chave', 'ronda-fotos', diaUTC(Date.now())) })).status, 403);
  assert.strictEqual((await mandar(corpo, { 'x-ponto': await assinaturaDoPonto('chave-de-teste', 'ronda-fotos', '2020-01-01') })).status, 403);
  const boa = await assinaturaDoPonto('chave-de-teste', 'ronda-fotos', diaUTC(Date.now()));
  assert.deepStrictEqual(await (await mandar(corpo, { 'x-ponto': boa })).json(), { ok: true });
  assert.strictEqual((await lerRegistro(env, 'ronda-fotos')).ult.resumo, '412 fotos abertas b');
  // a assinatura de um robô não serve pra outro, e robô de dentro não aceita ponto de fora
  assert.strictEqual((await mandar({ ...corpo, id: 'newsletter' }, { 'x-ponto': boa })).status, 400);
  assert.strictEqual((await mandar({ op: 'outra' })).status, 400);
  assert.strictEqual((await onRequestPost({ env: {}, request: new Request('https://meuspot.app/api/robos', { method: 'POST', body: '{}' }) })).status, 503);
});

test('robôs: o resumo de cada rodada dos Hotspots é uma frase só com números', () => {
  assert.deepStrictEqual(resumoDaLeitura({ ok: true, novosVideos: 1, listas: [{ lugares: [1, 2, 3, 4, 5] }, { lugares: [1, 2] }, { lugares: [] }] }),
    { ok: true, resumo: '7 lugares em 2 cidades · 1 vídeo novo' });
  assert.deepStrictEqual(resumoDaLeitura({ ok: false, error: 'nao_gravou' }), { ok: false, resumo: 'Leu tudo, mas a lista não gravou' });
  assert.strictEqual(resumoDaPublicacao({ resultado: [{ cidade: 'a', entraram: 4 }, { cidade: 'b', entraram: 0 }, { cidade: 'c', error: 'viagem' }] }),
    '2 cidades no ar · 4 lugares novos · 1 cidade falhou');
  assert.strictEqual(resumoDaNewsletter({ envios: 31, edicoes: [1, 2, 3], falhas: 0, adiados: 2 }), '31 e-mails em 3 cidades · 2 ficaram pra amanhã');
  assert.strictEqual(resumoDaNewsletter({ error: 'sem_chave_resend' }), 'Falta a chave do e-mail');
  assert.strictEqual(textoDoErro('coisa_nova'), 'Falhou (coisa_nova)');
});

test('robôs: a página não é indexada, não traz dado e segue a noite verde', () => {
  const html = readFileSync(new URL('robos.html', raiz), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.ok(!/text-transform\s*:\s*uppercase/i.test(html), 'sem caixa-alta');
  assert.ok(!/border(-\w+)?\s*:\s*1px/i.test(html), 'sem borda de 1px');
  assert.ok(!/innerHTML/.test(html), 'texto entra por textContent');
  assert.ok(!/letter-spacing:\s*\.?[1-9]/.test(html.replace(/letter-spacing="6"/g, '')), 'sem tracking positivo');
  // a ronda das fotos bate o ponto com a mesma conta de assinatura do servidor
  const ronda = readFileSync(new URL('ferramentas/ronda-fotos.mjs', raiz), 'utf8');
  assert.match(ronda, /assinaturaDoPonto\(K, 'ronda-fotos', diaUTC\(Date\.now\(\)\)\)/);
});

test('robôs: o estado traz todo robô, mesmo sem nenhuma rodada', async () => {
  const j = await estadoDosRobos(envFalso(), 5 * D);
  assert.deepStrictEqual(j.robos.map((r) => r.estado), ROBOS.map(() => 'novo'));
  assert.ok(j.robos.every((r) => r.ult === null && Array.isArray(r.hist)));
});
