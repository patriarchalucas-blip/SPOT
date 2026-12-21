// Widget do SpotAI na tela de início (21/12): o toque abre o app por
// spot://spotai e spot://mais, e a casca manda o SITE agir quando ele já saiu
// do login. O widget em si só roda no iPhone; aqui fica travado o que dá pra
// conferir sem ele: os endereços, a espera e as amarras entre os arquivos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-'));
fs.copyFileSync('mobile/widgetLinks.js', path.join(dir, 'widgetLinks.mjs'));
const { acaoDoWidget, comandoDoWidget, widgetPodeAgir } = await import(pathToFileURL(path.join(dir, 'widgetLinks.mjs')));

const desenho = fs.readFileSync('mobile/WidgetSpotAI.js', 'utf8');
const porta = fs.readFileSync('mobile/widgets.js', 'utf8');
const app = fs.readFileSync('mobile/App.js', 'utf8');
const config = JSON.parse(fs.readFileSync('mobile/app.json', 'utf8')).expo;

test('só os dois endereços do widget viram ação', () => {
  assert.equal(acaoDoWidget('spot://spotai'), 'spotai');
  assert.equal(acaoDoWidget('spot://mais'), 'mais');
  assert.equal(acaoDoWidget('SPOT://SpotAI/'), 'spotai');
  for (const u of ['', null, 'spot://hs/abc', 'spot://c/ABCD1234', 'https://meuspot.app/?hs=1', 'spot://spotai/x', 'spot://mais?x=1', 'outro://spotai']) {
    assert.equal(acaoDoWidget(u), '', String(u));
  }
});

test('a ação é uma função do site, nunca texto vindo do endereço', () => {
  assert.match(comandoDoWidget('spotai'), /^window\.abrirSpotAI && window\.abrirSpotAI\(\);true;$/);
  assert.match(comandoDoWidget('mais'), /^window\.irParaAba && window\.irParaAba\('mais'\);true;$/);
  assert.equal(comandoDoWidget('qualquer'), '');
});

test('a ação espera o site sair do login (e o SpotAI estar ligado)', () => {
  assert.equal(widgetPodeAgir('spotai', { dentro: false, spotai: true }), false);
  assert.equal(widgetPodeAgir('spotai', { dentro: true, spotai: false }), false);
  assert.equal(widgetPodeAgir('spotai', { dentro: true, spotai: true }), true);
  assert.equal(widgetPodeAgir('mais', { dentro: false, spotai: true }), false);
  assert.equal(widgetPodeAgir('mais', { dentro: true, spotai: false }), true);
  assert.equal(widgetPodeAgir('mais', null), false);
});

test('os endereços escritos no desenho são os que a casca entende', () => {
  const usados = [...desenho.matchAll(/['"](spot:\/\/[^'"]+)['"]/g)].map((m) => m[1]);
  assert.ok(usados.length >= 3);
  for (const u of usados) assert.notEqual(acaoDoWidget(u), '', u);
  assert.ok(usados.includes('spot://spotai') && usados.includes('spot://mais'));
});

test('o nome do widget é o mesmo no código e no app.json', () => {
  const plugin = config.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-widgets');
  assert.ok(plugin, 'plugin expo-widgets com opções');
  const nomes = plugin[1].widgets.map((w) => w.name);
  const criado = desenho.match(/createWidget\('([^']+)'/)[1];
  assert.deepEqual(nomes, [criado]);
  assert.deepEqual(plugin[1].widgets[0].supportedFamilies, ['systemSmall', 'systemMedium']);
  // O grupo é por onde o app entrega o desenho pra extensão: tem que ser do app.
  assert.equal(plugin[1].groupIdentifier, 'group.' + config.ios.bundleIdentifier);
  assert.equal(config.scheme, 'spot');
});

test('a biblioteca nativa só carrega em build que tem o widget', () => {
  // App.js e a porta não importam a biblioteca nem o desenho no topo: quem
  // está numa build anterior recebe este código por EAS Update.
  for (const [nome, src] of [['App.js', app], ['widgets.js', porta]]) {
    assert.doesNotMatch(src, /from 'expo-widgets'|from '@expo\/ui|from '\.\/WidgetSpotAI'/, nome);
  }
  assert.match(porta, /if \(!temWidgets\) return null;[\s\S]*require\('\.\/WidgetSpotAI'\)/);
  assert.match(porta, /VERSAO_COM_WIDGETS = \[1, 0, 6\]/);
});

test('a função do widget não usa nada de fora dela', () => {
  // Ela vira texto e roda na extensão: constante do arquivo lá não existe.
  const corpo = desenho.slice(desenho.indexOf("'widget';"), desenho.indexOf('// O nome tem que ser o mesmo'));
  assert.ok(corpo.length > 500);
  assert.doesNotMatch(corpo, /\b(t|require|import|useState|useEffect|Platform|Updates)\(/);
});
