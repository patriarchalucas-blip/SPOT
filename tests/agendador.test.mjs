// O agendador do Cloudflare (ferramentas/agendador) e o do GitHub de reserva
// têm que chamar a mesma operação nos mesmos horários.
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { HORARIOS, VIGIA, chamar, ALVO } from '../ferramentas/agendador/worker.mjs';

const raiz = new URL('../', import.meta.url);

test('agendador: os horários do worker são os do wrangler.toml', () => {
  const toml = readFileSync(new URL('ferramentas/agendador/wrangler.toml', raiz), 'utf8');
  const crons = JSON.parse(toml.match(/crons\s*=\s*(\[[^\]]*\])/)[1]);
  assert.deepStrictEqual(crons.sort(), [...Object.keys(HORARIOS), VIGIA.cron].sort());
});

test('agendador: cada horário do worker existe no GitHub com a mesma operação', () => {
  const yml = readFileSync(new URL('.github/workflows/hotspots.yml', raiz), 'utf8');
  for (const [cron, op] of Object.entries(HORARIOS)) {
    assert.ok(yml.includes("cron: '" + cron + "'"), cron + ' no GitHub');
    if (op === 'rodar') assert.ok(yml.includes('"' + cron + '" ]; then OP=rodar'));
    if (op === 'newsletter_resto') assert.ok(yml.includes('"' + cron + '" ]; then OP=newsletter_resto'));
  }
});

test('agendador: chama o robô com a operação do horário', async () => {
  const pedidos = [];
  const falso = async (u, init) => { pedidos.push([u, JSON.parse(init.body)]); return new Response('{"ok":true}', { status: 200 }) };
  const log = console.log; console.log = () => {};
  try {
    assert.deepStrictEqual(await chamar('0 2 * * 4', falso), { ok: true, op: 'rodar', status: 200 });
    await chamar('5 11 * * 5', falso);
    await chamar('10 12 * * *', falso);
    assert.strictEqual((await chamar('1 1 * * 1', falso)).erro, 'horario_desconhecido');
  } finally { console.log = log }
  assert.deepStrictEqual(pedidos.map((p) => p[1].op), ['rodar', 'publicar', 'newsletter_resto']);
  assert.ok(pedidos.every((p) => p[0] === ALVO));
});

test('agendador: o relógio dos robôs chama o painel, e o GitHub tem a reserva', async () => {
  const pedidos = [];
  const falso = async (u, init) => { pedidos.push([u, JSON.parse(init.body)]); return new Response('{"ok":true}', { status: 200 }) };
  const log = console.log; console.log = () => {};
  try { assert.deepStrictEqual(await chamar(VIGIA.cron, falso), { ok: true, op: 'vigiar', status: 200 }) } finally { console.log = log }
  assert.deepStrictEqual(pedidos, [[VIGIA.alvo, { op: 'vigiar' }]]);
  const yml = readFileSync(new URL('.github/workflows/vigia.yml', raiz), 'utf8');
  assert.ok(yml.includes(VIGIA.alvo) && yml.includes('"op":"vigiar"'));
});
