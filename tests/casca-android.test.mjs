// O que a casca precisa pra o Android se comportar como o iPhone (28/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('o site dentro do app não cresce com a letra grande do Android', () => {
  // Sem textZoom o WebView do Android multiplica toda letra do site pelo
  // tamanho de letra do sistema; as caixas não crescem e o cabeçalho quebra.
  const app = readFileSync('mobile/App.js', 'utf8');
  const janela = app.slice(app.indexOf('<WebView'), app.indexOf('/>', app.indexOf('<WebView')));
  assert.match(janela, /textZoom=\{100\}/);
});
