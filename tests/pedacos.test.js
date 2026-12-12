// Os pedaços do app em app/ (12/12/2026): ver ferramentas/carimbar.mjs.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { RAIZ, pedacosDoApp, lerIndexCru } = require('./_ajuda.js');

const impressao = (p) => crypto.createHash('sha256')
  .update(fs.readFileSync(path.join(RAIZ, p), 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 10);

test('cada pedaço que o index.html carrega existe e não está vazio', () => {
  for (const p of pedacosDoApp()) {
    const f = path.join(RAIZ, p);
    assert.ok(fs.existsSync(f), 'o index.html carrega /' + p + ' e o arquivo não existe: tela quebrada');
    assert.ok(fs.statSync(f).size > 100, '/' + p + ' está vazio ou truncado');
  }
});

test('o carimbo ?v= de cada pedaço está em dia', () => {
  // Carimbo velho = o iPhone não percebe a mudança (a versão do site é a
  // impressão do index.html) e pode seguir com o arquivo antigo guardado.
  const html = lerIndexCru();
  for (const m of html.matchAll(/\/(app\/[a-z0-9-]+\.(?:js|css))\?v=([0-9a-f]*)/g)) {
    assert.strictEqual(m[2], impressao(m[1]), 'carimbo velho em /' + m[1] + ': rode  node ferramentas/carimbar.mjs');
  }
});

test('todo arquivo em app/ está ligado no index.html', () => {
  // Arquivo esquecido fora do index.html é código que ninguém roda.
  const pasta = path.join(RAIZ, 'app');
  if (!fs.existsSync(pasta)) return;
  const ligados = new Set(pedacosDoApp());
  for (const f of fs.readdirSync(pasta)) {
    assert.ok(ligados.has('app/' + f), 'app/' + f + ' existe mas o index.html não carrega');
  }
});

test('os pedaços .js vêm antes do script principal', () => {
  // Eles só definem funções; o principal usa essas funções já na carga.
  const html = lerIndexCru();
  const principal = html.indexOf('/* ═══ O SPOT É SÓ O APP (05/10) ═══');
  for (const p of pedacosDoApp().filter((x) => x.endsWith('.js'))) {
    assert.ok(html.indexOf('/' + p + '?v=') < principal, '/' + p + ' é carregado depois do script principal');
  }
});
