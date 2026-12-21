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

// ── as fontes do app dentro do widget (plugins/fontes-do-widget.cjs) ──
// A extensão é outro pacote: sem embutir, o texto cai na fonte do iPhone.
import { createRequire } from 'node:module';
const { comFontesNoPlist } = createRequire(import.meta.url)('../mobile/plugins/fontes-do-widget.cjs');
const iPlugin = (nome) => config.plugins.findIndex((p) => (Array.isArray(p) ? p[0] : p) === nome);
const fontes = (config.plugins[iPlugin('./plugins/fontes-do-widget.cjs')] || [])[1]?.fontes || {};

// O nome "PostScript" gravado dentro do .ttf: é por ele que o iPhone acha a fonte.
function nomeInterno(arquivo) {
  const b = fs.readFileSync(arquivo);
  let off = 0;
  for (let i = 0; i < b.readUInt16BE(4); i++) { const p = 12 + i * 16; if (b.toString('latin1', p, p + 4) === 'name') off = b.readUInt32BE(p + 8); }
  const n = b.readUInt16BE(off + 2), textos = off + b.readUInt16BE(off + 4);
  let achado = '';
  for (let i = 0; i < n; i++) {
    const p = off + 6 + i * 12;
    if (b.readUInt16BE(p + 6) !== 6) continue;
    const cru = b.subarray(textos + b.readUInt16BE(p + 10), textos + b.readUInt16BE(p + 10) + b.readUInt16BE(p + 8));
    const unicode = b.readUInt16BE(p) !== 1;
    if (unicode || !achado) achado = unicode ? Buffer.from(cru).swap16().toString('utf16le') : cru.toString('latin1');
  }
  return achado;
}

test('o plugin das fontes vem ANTES do expo-widgets (é assim que roda depois dele)', () => {
  assert.ok(iPlugin('./plugins/fontes-do-widget.cjs') >= 0, 'plugin das fontes no app.json');
  assert.ok(iPlugin('./plugins/fontes-do-widget.cjs') < iPlugin('expo-widgets'));
});

test('toda fonte que o widget chama está embutida, com o nome interno certo', () => {
  const usadas = [...desenho.matchAll(/family: '([^']+)'/g)].map((m) => m[1]);
  assert.ok(usadas.length >= 3);
  for (const f of usadas) assert.ok(fontes[f + '.ttf'], 'falta embutir ' + f);
  assert.doesNotMatch(desenho.slice(desenho.indexOf("'widget';")), /font\(\{ size:/, 'texto sem fonte do app');
  let conferidas = 0;
  for (const [nome, caminho] of Object.entries(fontes)) {
    const arquivo = path.join('mobile', caminho);
    // A Cinzel vem do node_modules da casca, que o CI do site não instala.
    if (!fs.existsSync(arquivo)) { assert.match(caminho, /^\.\/node_modules\//, 'arquivo de fonte sumiu: ' + caminho); continue; }
    assert.equal(nomeInterno(arquivo) + '.ttf', nome, caminho);
    conferidas++;
  }
  assert.ok(conferidas >= 3);
});

test('a lista de fontes entra no Info.plist da extensão uma vez só', () => {
  const base = '<plist version="1.0">\n<dict>\n\t<key>CFBundleVersion</key>\n\t<string>1</string>\n</dict>\n</plist>\n';
  const um = comFontesNoPlist(base, ['A.ttf', 'B.ttf']);
  assert.match(um, /<key>UIAppFonts<\/key>\s*<array>\s*<string>A\.ttf<\/string>\s*<string>B\.ttf<\/string>\s*<\/array>\s*<\/dict>\s*<\/plist>/);
  const dois = comFontesNoPlist(um, ['A.ttf']);
  assert.equal(dois.match(/UIAppFonts/g).length, 1);
  assert.doesNotMatch(dois, /B\.ttf/);
  assert.match(dois, /<key>CFBundleVersion<\/key>/);
});
