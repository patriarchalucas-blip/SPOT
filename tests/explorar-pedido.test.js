// O QUÊ E ONDE no campo do Explorar (12/12/2026): ver lerPedidoDoExplorar.
const test = require('node:test');
const assert = require('node:assert');
const { app } = require('./_ajuda.js');

const A = app();
// JSON: os objetos vêm do contexto do app (outro realm), e a comparação estrita olha o protótipo.
const ler = (t) => JSON.parse(JSON.stringify(A.lerPedidoDoExplorar(t)));

test('"<o quê> em <onde>" separa o assunto do lugar', () => {
  assert.deepStrictEqual(ler('japonês em Pinheiros'), { assunto: 'japonês', onde: 'Pinheiros', cozinha: 'japonesa' });
  assert.deepStrictEqual(ler('pizzaria no Itaim'), { assunto: 'pizzaria', onde: 'Itaim', cozinha: 'pizza' });
  assert.deepStrictEqual(ler('bares na Vila Madalena'), { assunto: 'bares', onde: 'Vila Madalena', cozinha: 'bar' });
  assert.deepStrictEqual(ler('sorvete perto de Pinheiros'), { assunto: 'sorvete', onde: 'Pinheiros', cozinha: '' });
});

test('uma palavra que é cozinha é o quê, não o lugar ("bar" não é Bar, Montenegro)', () => {
  for (const [t, c] of [['bar', 'bar'], ['Bar', 'bar'], ['pizza', 'pizza'], ['café', 'cafe'], ['cafeteria', 'cafe'], ['hamburguer', 'hamburguer']]) {
    assert.deepStrictEqual(ler(t), { assunto: t, onde: '', cozinha: c }, t);
  }
});

test('lugar continua sendo lugar, mesmo parecido com cozinha', () => {
  for (const t of ['Lisboa', 'Barra', 'Itália', 'México', 'Peru', 'Japão', 'São Paulo', 'Rio de Janeiro', 'Rua Itapura']) {
    assert.deepStrictEqual(ler(t), { assunto: '', onde: t, cozinha: '' }, t);
  }
});

test('a busca com assunto não segue pra outras cozinhas', () => {
  A.avaliar("EXPLORE.cat='food';EXPLORE.cozinha='';EXPLORE.assunto='sorvete'");
  assert.strictEqual(A.termoDoExplorar('Pinheiros'), 'sorvete em Pinheiros');
  assert.strictEqual(A.filaDoExplorar().length, 0);
  A.avaliar("EXPLORE.assunto=''");
});
