// Widgets da tela de início (21/12): SpotAI, Adicionar, Abas e Mapa. O toque abre o
// app por spot://..., e a casca manda o SITE agir quando ele já saiu do
// login. Os widgets em si só rodam no iPhone; aqui fica travado o que dá pra
// conferir sem ele: os endereços, a espera e as amarras entre os arquivos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-'));
fs.copyFileSync('mobile/widgetLinks.js', path.join(dir, 'widgetLinks.mjs'));
const { acaoDoWidget, abaDoWidget, comandoDoWidget, widgetPodeAgir } = await import(pathToFileURL(path.join(dir, 'widgetLinks.mjs')));
const { comFontesNoPlist, imagensDaPasta } = createRequire(import.meta.url)('../mobile/plugins/recursos-do-widget.cjs');

// Fim de linha do Windows (CRLF) não pode mudar o resultado.
const ler = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const desenhos = ler('mobile/widgetDesenhos.js');
const porta = ler('mobile/widgets.js');
const app = ler('mobile/App.js');
const site = ler('index.html');
const config = JSON.parse(fs.readFileSync('mobile/app.json', 'utf8')).expo;
const iPlugin = (nome) => config.plugins.findIndex((p) => (Array.isArray(p) ? p[0] : p) === nome);
const doWidget = config.plugins[iPlugin('expo-widgets')][1];
const recursos = (config.plugins[iPlugin('./plugins/recursos-do-widget.cjs')] || [])[1] || {};
// Só o que vira texto e roda na extensão (do kit até o fim do último desenho).
const naExtensao = desenhos.slice(desenhos.indexOf('function kit()'), desenhos.indexOf('// Junta o TEXTO do kit'));

test('só os endereços dos widgets viram ação', () => {
  assert.equal(acaoDoWidget('spot://spotai'), 'spotai');
  assert.equal(acaoDoWidget('spot://mais'), 'mais');
  assert.equal(acaoDoWidget('SPOT://SpotAI/'), 'spotai');
  assert.equal(acaoDoWidget('spot://novo/spot'), 'novo:spot');
  assert.equal(acaoDoWidget('spot://novo/cidades'), 'novo:cidades');
  assert.equal(acaoDoWidget('spot://novo/paises'), 'novo:paises');
  assert.equal(acaoDoWidget('spot://aba/hotspots'), 'aba:hotspots');
  assert.equal(acaoDoWidget('spot://aba/dashboard/'), 'aba:dashboard');
  for (const u of ['', null, 'spot://hs/abc', 'spot://c/ABCD1234', 'https://meuspot.app/?hs=1', 'spot://spotai/x', 'spot://mais?x=1', 'outro://spotai',
    'spot://aba/friends', 'spot://aba/mais', 'spot://novo/qualquer', "spot://aba/x');alert(1);('", 'spot://novo/spot/extra']) {
    assert.equal(acaoDoWidget(u), '', String(u));
  }
});

test('a ação é uma função do site com valor de lista fixa, nunca texto vindo do endereço', () => {
  assert.equal(comandoDoWidget('spotai'), 'window.abrirSpotAI && window.abrirSpotAI();true;');
  assert.equal(comandoDoWidget('mais'), "window.irParaAba && window.irParaAba('mais');true;");
  assert.equal(comandoDoWidget('novo:cidades'), "window.adEscolher && window.adEscolher('cidades');true;");
  assert.equal(comandoDoWidget('aba:listas'), "window.irParaAba && window.irParaAba('listas');true;");
  for (const ruim of ['qualquer', 'novo:x', 'aba:friends', "aba:x');alert(1);('", 'novo:', '']) assert.equal(comandoDoWidget(ruim), '', ruim);
  assert.equal(abaDoWidget('aba:explore'), 'explore');
  assert.equal(abaDoWidget('novo:spot'), '');
});

test('o site tem as funções que os widgets chamam', () => {
  assert.match(site, /\nfunction adEscolher\(o\)\{/);
  assert.match(site, /window\.irParaAba=function\(id\)\{/);
  assert.match(ler('app/spotai.js'), /\nfunction abrirSpotAI\(\)\{/);
  // As abas do widget são abas de verdade do app; os três do "novo", os da folha do +.
  const abas = site.match(/const ABAS_DO_APP=\{([^}]*)\}/)[1];
  for (const a of ['dashboard', 'hotspots', 'explore', 'listas']) assert.ok(abas.includes(a + ':1'), a);
  for (const o of ['spot', 'cidades', 'paises']) assert.ok(site.includes("adEscolher('" + o + "')"), o);
});

test('a ação espera o site sair do login (e o SpotAI estar ligado)', () => {
  assert.equal(widgetPodeAgir('spotai', { dentro: false, spotai: true }), false);
  assert.equal(widgetPodeAgir('spotai', { dentro: true, spotai: false }), false);
  assert.equal(widgetPodeAgir('spotai', { dentro: true, spotai: true }), true);
  for (const a of ['mais', 'novo:spot', 'aba:hotspots']) {
    assert.equal(widgetPodeAgir(a, { dentro: false, spotai: true }), false, a);
    assert.equal(widgetPodeAgir(a, { dentro: true, spotai: false }), true, a);
  }
  assert.equal(widgetPodeAgir('mais', null), false);
  assert.equal(widgetPodeAgir('inventada', { dentro: true, spotai: true }), false);
});

test('os endereços escritos nos desenhos são os que a casca entende', () => {
  const usados = [...naExtensao.matchAll(/['"](spot:\/\/[^'"]+)['"]/g)].map((m) => m[1]);
  assert.ok(usados.length >= 10);
  for (const u of usados) assert.notEqual(acaoDoWidget(u), '', u);
  for (const u of ['spot://spotai', 'spot://mais', 'spot://novo/spot', 'spot://novo/cidades', 'spot://novo/paises',
    'spot://aba/dashboard', 'spot://aba/hotspots', 'spot://aba/explore', 'spot://aba/listas']) assert.ok(usados.includes(u), u);
});

test('os widgets são os mesmos no código e no app.json', () => {
  const noCodigo = desenhos.match(/const DESENHOS = \{([^}]*)\}/)[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.deepEqual(doWidget.widgets.map((w) => w.name), noCodigo);
  assert.deepEqual(noCodigo, ['SpotAI', 'Adicionar', 'Abas', 'Mapa']);
  for (const w of doWidget.widgets) {
    assert.deepEqual(w.supportedFamilies, ['systemSmall', 'systemMedium'], w.name);
    assert.ok(w.displayName && w.description, w.name);
    assert.match(desenhos, new RegExp('\\nfunction ' + w.name + '\\(props, ambiente, k\\) \\{\\n  \'widget\';'), w.name);
  }
  // O grupo é por onde o app entrega o desenho pra extensão: tem que ser do app.
  assert.equal(doWidget.groupIdentifier, 'group.' + config.ios.bundleIdentifier);
  assert.equal(config.scheme, 'spot');
});

test('a biblioteca nativa só carrega em build que tem o widget', () => {
  // App.js e a porta não importam a biblioteca nem os desenhos no topo: quem
  // está numa build anterior recebe este código por EAS Update.
  for (const [nome, src] of [['App.js', app], ['widgets.js', porta]]) {
    assert.doesNotMatch(src, /from 'expo-widgets'|from '@expo\/ui|from '\.\/widgetDesenhos'|from '\.\/GeradorDoMapa'/, nome);
  }
  assert.match(porta, /if \(!temWidgets\) return null;[\s\S]*require\('\.\/widgetDesenhos'\)/);
  assert.match(porta, /VERSAO_COM_WIDGETS = \[1, 0, 6\]/);
  assert.match(porta, /function carregarGerador\(\) \{\n  if \(!temWidgets\) return null;\n  try \{ return require\('\.\/GeradorDoMapa'\)/);
  assert.match(app, /\{GeradorDoMapa \? <GeradorDoMapa dados=\{dadosDaTela\.dashboard\} \/> : null\}/);
});

test('o que roda na extensão não usa nada de fora', () => {
  // Vira texto e roda na extensão: constante do arquivo, hook e tradução lá não existem.
  assert.ok(naExtensao.length > 3000);
  assert.doesNotMatch(naExtensao, /\b(t|require|import|useState|useEffect|Platform|Updates|comKit|createWidget)\(/);
  assert.doesNotMatch(naExtensao, /\bDESENHOS\b|\bwidgets\b/);
  // Os desenhos só falam com o kit pelo terceiro parâmetro.
  for (const nome of ['SpotAI', 'Adicionar', 'Abas', 'Mapa']) {
    const corpo = desenhos.slice(desenhos.indexOf('function ' + nome + '('), desenhos.indexOf('\n}\n', desenhos.indexOf('function ' + nome + '(')));
    assert.ok(corpo.length > 400, nome);
    assert.doesNotMatch(corpo, /(^|[^.\w])(trilha|marcaDoSpotAI|botaoMais|marca|mais|icone|base)\(/, nome + ' chama o kit sem o k.');
    assert.doesNotMatch(corpo, /(^|[^.\w])(cor|fonte)\./, nome + ' usa cor ou fonte sem o k.');
  }
});

test('o kit e o desenho viram UMA função que a extensão consegue rodar', async () => {
  // comKit só junta texto: dá pra conferir com um kit e um desenho de mentira.
  const trecho = desenhos.slice(desenhos.indexOf('export function comKit'), desenhos.indexOf('// Os nomes têm que ser os mesmos'));
  fs.writeFileSync(path.join(dir, 'comKit.mjs'), trecho);
  const { comKit } = await import(pathToFileURL(path.join(dir, 'comKit.mjs')));
  const texto = comKit('function(){return {dobro:function(n){return n*2}}}', 'function(props,ambiente,k){return [k.dobro(props.n),ambiente.f]}');
  // A extensão avalia assim: "(" + texto + ")".
  const funcao = (0, eval)('(' + texto + ')');
  assert.deepEqual(funcao({ n: 21 }, { f: 'systemSmall' }), [42, 'systemSmall']);
});

// ── as fontes e os ícones do app dentro do widget (plugins/recursos-do-widget.cjs) ──
// A extensão é outro pacote: sem embutir, o texto cai na fonte do iPhone e o ícone some.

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

test('o plugin dos recursos vem ANTES do expo-widgets (é assim que roda depois dele)', () => {
  assert.ok(iPlugin('./plugins/recursos-do-widget.cjs') >= 0, 'plugin dos recursos no app.json');
  assert.ok(iPlugin('./plugins/recursos-do-widget.cjs') < iPlugin('expo-widgets'));
});

test('toda fonte que o widget chama está embutida, com o nome interno certo', () => {
  const fontes = recursos.fontes || {};
  const usadas = [...naExtensao.matchAll(/family: '([^']+)'/g)].map((m) => m[1]);
  assert.ok(usadas.length >= 4);
  for (const f of usadas) assert.ok(fontes[f + '.ttf'], 'falta embutir ' + f);
  assert.doesNotMatch(naExtensao, /font\(\{ size:/, 'texto sem fonte do app');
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

test('todo ícone que o widget chama existe em PNG, nos dois tamanhos, e sai do ICONS do site', async () => {
  const pasta = path.join('mobile', recursos.imagens);
  const imagens = imagensDaPasta(fs.readdirSync(pasta));
  // Os ícones entram pelos cartões do Adicionar e pelas abas: cartao('pin', ...), aba('voce', ...).
  const usados = [...naExtensao.matchAll(/\{(?:cartao|aba)\('([a-z]+)'/g)].map((m) => 'spot-' + m[1]);
  assert.equal(usados.length, 7);
  assert.match(naExtensao, /assetName=\{'spot-' \+ nome\}/);
  for (const u of usados) assert.ok(imagens[u], 'falta o PNG de ' + u);
  for (const [nome, arquivos] of Object.entries(imagens)) {
    for (const [i, a] of arquivos.entries()) {
      const b = fs.readFileSync(path.join(pasta, a));
      assert.equal(b.toString('latin1', 1, 4), 'PNG', a);
      assert.equal(b.readUInt32BE(16), 24 * (i + 2), a + ': 24 pontos');
      assert.equal(b[25], 6, a + ': fundo transparente');
    }
    assert.ok(nome.startsWith('spot-'));
  }
  // O gerador lê os caminhos do site: ícone que sumir de lá para o script.
  const { ICONES_DO_WIDGET, lerIcones } = await import(pathToFileURL(path.resolve('ferramentas/icones-do-widget.mjs')));
  assert.deepEqual(Object.keys(ICONES_DO_WIDGET).sort(), Object.keys(imagens).sort());
  assert.equal(Object.keys(lerIcones(site)).length, 7);
  assert.throws(() => imagensDaPasta(['spot-x@2x.png']), /dois tamanhos/);
});

// ── o widget do mapa (widgetMapa.js: o que desenhar; GeradorDoMapa.js: a imagem) ──
for (const a of ['widgetMapa', 'acharPais', 'rotulos', 'mundo']) {
  fs.writeFileSync(path.join(dir, a + '.mjs'), ler('mobile/' + a + '.js').replace("from './mundo'", "from './mundo.mjs'"));
}
const { PAISES } = await import(pathToFileURL(path.join(dir, 'mundo.mjs')));
const { projetar } = await import(pathToFileURL(path.join(dir, 'rotulos.mjs')));
const { paisNoPonto } = await import(pathToFileURL(path.join(dir, 'acharPais.mjs')));
const { quadroDoMundo, janelasDoMundo, janelaDeCasa, terraDe, camadasDoMapa, assinaturaDoMapa } = await import(pathToFileURL(path.join(dir, 'widgetMapa.mjs')));
const QUADRO = quadroDoMundo(PAISES);
const [ESQUERDA, MEIO, DIREITA] = janelasDoMundo(QUADRO);
const casaEm = (lng, lat) => { const [x, y] = projetar(lng, lat); return { x, pais: paisNoPonto(PAISES, x, y, 6) }; };

test('o mapa do widget cabe em três janelas quadradas, sem a Antártida', () => {
  assert.ok(QUADRO[2] > QUADRO[3] * 2 && QUADRO[2] < QUADRO[3] * 2.5, 'o mundo tem pouco mais de dois quadrados de largura');
  for (const j of [ESQUERDA, MEIO, DIREITA]) { assert.equal(j[2], QUADRO[3]); assert.equal(j[3], QUADRO[3]); }
  assert.equal(ESQUERDA[0], QUADRO[0]);
  assert.equal(DIREITA[0] + DIREITA[2], QUADRO[0] + QUADRO[2]);
  assert.ok(QUADRO[1] + QUADRO[3] < 360, 'a Antártida ficou de fora');
});

test('a terra de casa sai do próprio mapa: Américas inteiras, ilha sozinha', () => {
  const americas = terraDe(PAISES, 'Brazil');
  for (const n of ['Canada', 'United States of America', 'Mexico', 'Panama', 'Colombia', 'Argentina', 'Chile']) assert.ok(americas.includes(n), n);
  for (const n of ['Portugal', 'France', 'Morocco', 'Japan', 'Cuba', 'Greenland']) assert.ok(!americas.includes(n), n + ' não é terra das Américas');
  assert.deepEqual(terraDe(PAISES, 'Japan'), ['Japan']);
  const velho = terraDe(PAISES, 'Portugal');
  for (const n of ['Spain', 'Germany', 'Egypt', 'South Africa', 'India', 'China']) assert.ok(velho.includes(n), n);
  assert.deepEqual(terraDe(PAISES, 'Não existe'), []);
});

test('o widget pequeno mostra o lado do mundo onde a pessoa mora', () => {
  const de = (lng, lat) => janelaDeCasa(QUADRO, PAISES, [], casaEm(lng, lat));
  // Américas: São Paulo fica perto do meio do mapa, mas a terra dele é a da esquerda.
  for (const [n, c] of Object.entries({ 'São Paulo': [-46.63, -23.55], 'Nova York': [-74, 40.7], 'Buenos Aires': [-58.38, -34.6], Havana: [-82.37, 23.11], Vancouver: [-123.1, 49.28] })) assert.deepEqual(de(...c), ESQUERDA, n);
  for (const [n, c] of Object.entries({ Lisboa: [-9.14, 38.72], Londres: [-0.12, 51.5], 'Nairóbi': [36.82, -1.29], Reykjavik: [-21.9, 64.15], 'Cidade do Cabo': [18.42, -33.92] })) assert.deepEqual(de(...c), MEIO, n);
  for (const [n, c] of Object.entries({ 'Tóquio': [139.69, 35.68], Sydney: [151.2, -33.87], Mumbai: [72.88, 19.08], Bangkok: [100.5, 13.75] })) assert.deepEqual(de(...c), DIREITA, n);
  // Sem casa: onde há mais países visitados; sem nenhum, o meio.
  assert.deepEqual(janelaDeCasa(QUADRO, PAISES, ['Japan', 'Thailand', 'Brazil'], null), DIREITA);
  assert.deepEqual(janelaDeCasa(QUADRO, PAISES, ['Brazil', 'Argentina', 'Japan'], null), ESQUERDA);
  assert.deepEqual(janelaDeCasa(QUADRO, PAISES, [], null), MEIO);
  // Casa sem país achado (ponto no mar): decide pela posição.
  assert.deepEqual(janelaDeCasa(QUADRO, PAISES, [], { x: ESQUERDA[0] + 50, pais: null }), ESQUERDA);
});

test('o desenho do mapa: terra, halo em duas voltas e os visitados por cima', () => {
  const cores = { fundo: '#072019', terra: '#2C4A41', visitado: '#F2EDE3' };
  const c = camadasDoMapa(PAISES, ['Brazil', 'Japan'], cores);
  const mapa = PAISES.filter((p) => !/antarct/i.test(p.n)).length;
  assert.equal(c.length, (mapa - 2) + 2 * 3);
  assert.equal(c.filter((x) => x.preenche === cores.visitado).length, 2);
  assert.equal(c.filter((x) => x.preenche === 'none' && x.traco === cores.visitado).length, 4);
  // Os visitados são os últimos: nada de terra por cima deles.
  assert.deepEqual(c.slice(-2).map((x) => x.preenche), [cores.visitado, cores.visitado]);
  assert.equal(camadasDoMapa(PAISES, null, cores).length, mapa);
  // As cores são as da aba Você.
  const gerador = ler('mobile/GeradorDoMapa.js');
  assert.match(gerador, /const CORES = \{ fundo: BASE, terra: MAP_LAND, visitado: GREEN \};/);
});

test('o mapa só é refeito quando muda o que ele mostra', () => {
  const a = assinaturaDoMapa(['Brazil', 'Japan'], ESQUERDA);
  assert.equal(assinaturaDoMapa(['Japan', 'Brazil', 'Brazil'], ESQUERDA), a, 'ordem e repetição não mudam');
  assert.notEqual(assinaturaDoMapa(['Brazil', 'Japan', 'Peru'], ESQUERDA), a);
  assert.notEqual(assinaturaDoMapa(['Brazil', 'Japan'], MEIO), a, 'mudou de casa, mudou a janela');
  const gerador = ler('mobile/GeradorDoMapa.js');
  assert.match(gerador, /if \(vivo && atual !== plano\.assinatura\) setGerando\(plano\);/);
  // Os textos dos outros widgets não podem apagar o mapa que já está lá.
  assert.match(desenhos, /if \(nome !== 'Mapa'\) widgets\[nome\]\.updateSnapshot\(textos \|\| \{\}\);/);
  const doMapa = doWidget.widgets.find((w) => w.name === 'Mapa');
  assert.equal(doMapa.contentMarginsDisabled, true, 'de borda a borda');
});
