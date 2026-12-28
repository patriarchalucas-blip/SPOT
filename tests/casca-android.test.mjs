// O que a casca precisa pra o Android se comportar como o iPhone (28/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Os arquivos da casca são .js com export: o Node só os importa como .mjs.
const tmp = mkdtempSync(path.join(os.tmpdir(), 'spot-casca-'));
writeFileSync(path.join(tmp, 'cabe.mjs'), readFileSync('mobile/cabe.js', 'utf8'));
const { quantasCabem, bandeirasQueCabem } = await import(pathToFileURL(path.join(tmp, 'cabe.mjs')));

test('o site dentro do app não cresce com a letra grande do Android', () => {
  // Sem textZoom o WebView do Android multiplica toda letra do site pelo
  // tamanho de letra do sistema; as caixas não crescem e o cabeçalho quebra.
  const app = readFileSync('mobile/App.js', 'utf8');
  const janela = app.slice(app.indexOf('<WebView'), app.indexOf('/>', app.indexOf('<WebView')));
  assert.match(janela, /textZoom=\{100\}/);
});

// O placar da aba Você em tela estreita (360 pontos é o Android mais comum):
// o texto fica inteiro e quem sai são as fotos e as bandeiras.
test('fotos do cartão: duas se couberem, uma, ou nenhuma; nunca a palavra cortada', () => {
  // leque: 30 a primeira, +16 a segunda
  assert.equal(quantasCabem(48, 30, 16, 2), 2);
  assert.equal(quantasCabem(46, 30, 16, 2), 2);
  assert.equal(quantasCabem(45, 30, 16, 2), 1);
  assert.equal(quantasCabem(30, 30, 16, 2), 1);
  assert.equal(quantasCabem(29, 30, 16, 2), 0);
  assert.equal(quantasCabem(-12, 30, 16, 2), 0);
  assert.equal(quantasCabem(500, 30, 16, 2), 2, 'nunca mais do que existem');
  assert.equal(quantasCabem(500, 30, 16, 0), 0, 'sem foto, nada');
});

test('bandeiras: as que não cabem viram número no +N, e o +N também ocupa lugar', () => {
  const b = (sobra, tem, fora) => bandeirasQueCabem(sobra, tem, fora, 36, 20, 14);
  assert.deepEqual(b(162, 6, 12), { mostra: 6, mais: 12 }, 'iPhone de 390: como sempre foi');
  assert.deepEqual(b(92, 6, 12), { mostra: 3, mais: 15 }, '320 pontos: três bandeiras e +15');
  assert.deepEqual(b(90, 6, 0), { mostra: 6, mais: 0 }, 'cabem todas e não há +N: nada reservado');
  assert.deepEqual(b(89, 6, 0), { mostra: 3, mais: 3 }, 'uma não coube: nasce o +N e ele pede lugar');
  assert.deepEqual(b(10, 6, 2), { mostra: 0, mais: 8 }, 'sem lugar pra bandeira: só o número');
  for (let s = 0; s < 220; s++) { const r = b(s, 6, 4); assert.equal(r.mostra + r.mais, 10, 'a soma dos países não muda'); }
});

test('a aba Você mede o texto do placar em vez de confiar na largura do iPhone', () => {
  const v = readFileSync('mobile/TelaViagens.js', 'utf8');
  assert.ok(v.includes("from './cabe'") && v.includes('function useSobra('));
  assert.equal((v.match(/<Medida aoMedir=/g) || []).length, 3, 'países, cidades e spots');
  assert.equal((v.match(/quantas=\{fotosQueCabem\(/g) || []).length, 2);
});
