// O mapa do Explorar depois da leva 2 (24/12/2026): mapa verde, pinos sem
// sobrepor, nome só onde cabe, folha fechada. O desenho em si se confere com
// node ferramentas/explorar-mapa.mjs (o mapa roda com um Google de mentira).
const test = require('node:test');
const assert = require('node:assert');
const { app, lerIndex, lerArquivo } = require('./_ajuda.js');

const A = app();

test('caixas do mapa: encostar é bater; lado a lado, não', () => {
  const foto = A.exmCx({ x: 100, y: 100 }, 24);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(foto)), { x: 76, y: 76, w: 48, h: 48 });
  assert.strictEqual(A.exmBate({ x: 110, y: 110, w: 60, h: 16 }, [foto]), true, 'nome em cima da foto');
  assert.strictEqual(A.exmBate({ x: 124, y: 76, w: 60, h: 16 }, [foto]), false, 'nome que começa onde a foto acaba');
  assert.strictEqual(A.exmBate({ x: 0, y: 0, w: 10, h: 10 }, []), false, 'mapa vazio');
});

test('nome comprido no mapa é cortado; curto fica inteiro', () => {
  assert.strictEqual(A.exmCurto('Bar Léo'), 'Bar Léo');
  const longo = A.exmCurto('Restaurante Consulado Mineiro da Vila');
  assert.strictEqual(longo.length, 22);
  assert.ok(longo.endsWith('…'));
  assert.strictEqual(A.exmCurto(null), '');
});

test('o mapa do Explorar é da cor do app (--map-bg)', () => {
  // Se um mudar sem o outro, aparece a emenda onde o mapa acaba, atrás da barra de abas.
  const estilo = JSON.parse(JSON.stringify(A.avaliar('ESTILO_DO_EXPLORAR')));
  const terra = estilo.find((e) => e.featureType === 'landscape').stylers.find((s) => s.color).color;
  const ficha = lerIndex().match(/--map-bg:\s*(#[0-9a-fA-F]{6})/);
  assert.ok(ficha, 'não achei --map-bg no :root');
  assert.strictEqual(terra.toUpperCase(), ficha[1].toUpperCase());
});

test('folha fechada some de vez (o mapa vai até embaixo)', () => {
  assert.strictEqual(A.avaliar('EXM_PEEK'), 0);
});

test('topo: só categorias e o botão de filtros; Amigos e Cozinha moram nos filtros', () => {
  const js = lerArquivo('app/explorar.js');
  assert.ok(!/exm-chip[^s]/.test(js), 'sobrou chip antigo no topo');
  assert.ok(js.includes("['amigos','Dos amigos']"), 'Dos amigos tem que estar na folha de filtros');
  assert.ok(js.includes('abrirCozinhas()'), 'Cozinha tem que abrir pela folha de filtros');
});

test('pino não leva rosto de amigo nem anel duplo', () => {
  const js = lerArquivo('app/explorar.js');
  const pino = js.slice(js.indexOf('function exmPinoHTML('), js.indexOf('function exmLarg('));
  assert.ok(pino.length > 200, 'não achei exmPinoHTML');
  assert.ok(!pino.includes('exmAvsDoItem'), 'rosto de amigo voltou pro pino');
});
