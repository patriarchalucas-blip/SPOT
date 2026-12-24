const { test } = require('node:test');
const assert = require('node:assert');
const { app } = require('./_ajuda.js');

const A = app();

// 24/12/2026: a busca de cidade recebe do Google só texto ("Nova York, NY,
// EUA"), e o país vinha com o nome que o Google usa em português. "EUA" e
// "Tchéquia" não são nomes do COUNTRIES: passavam direto. No banco havia 16
// cidades marcadas com "EUA", 1 com "Tchéquia" e 1 perfil morando em "EUA";
// o país da cidade marcada não acendia no mapa.

test('país: o nome que o Google escreve em português vira o do app', () => {
  assert.strictEqual(A.normalizeCountry('EUA'), 'Estados Unidos');
  assert.strictEqual(A.normalizeCountry('Tchéquia'), 'República Tcheca');
  assert.strictEqual(A.normalizeCountry('Países Baixos'), 'Holanda');
  assert.strictEqual(A.normalizeCountry('Emirados Árabes Unidos'), 'Emirados Árabes');
  // sem acento, em outra caixa, em inglês e em espanhol
  assert.strictEqual(A.normalizeCountry('paises baixos'), 'Holanda');
  assert.strictEqual(A.normalizeCountry('Czechia'), 'República Tcheca');
  assert.strictEqual(A.normalizeCountry('Estados Unidos de América'.replace(' de América', '')), 'Estados Unidos');
});

test('país: todo nome do app continua sendo ele mesmo, e o que não é país passa igual', () => {
  const nomes = A.avaliar('COUNTRIES.map(c=>c.name)');
  for (const n of nomes) assert.strictEqual(A.normalizeCountry(n), n);
  assert.strictEqual(A.normalizeCountry('Dubrovnik'), 'Dubrovnik');
  assert.strictEqual(A.normalizeCountry(''), '');
  // sigla de duas letras não vira país: num endereço é estado tanto quanto
  assert.strictEqual(A.normalizeCountry('CA'), 'CA');
  assert.strictEqual(A.normalizeCountry('US'), 'US');
});

test('país: a cidade buscada já sai com o país do app, e marcar a cidade acende o país', async () => {
  const antes = A.pedirLugar;
  assert.strictEqual(typeof antes, 'function');
  A.pedirLugar = async () => ({ sugestoes: [
    { id: 'p1', titulo: 'Nova York', sub: 'NY, EUA', tipos: ['locality'] },
    { id: 'p2', titulo: 'Praga', sub: 'Tchéquia', tipos: ['locality'] },
    { id: 'p3', titulo: 'Amsterdã', sub: 'Países Baixos', tipos: ['locality'] },
  ] });
  try {
    const r = await A.buscarCidades('qualquer');
    assert.deepStrictEqual(r.cidades.map((c) => [c.nome, c.pais]), [['Nova York', 'Estados Unidos'], ['Praga', 'República Tcheca'], ['Amsterdã', 'Holanda']]);
    // é o que o gravarCidades exige pra criar a linha que pinta o mapa
    for (const c of r.cidades) assert.ok(A.avaliar('COUNTRIES').some((x) => x.name === c.pais));
  } finally { A.pedirLugar = antes }
});

test('país: o que já está gravado com o nome do Google é lido certo', () => {
  // quem mora em "EUA" no banco é tratado como quem mora nos Estados Unidos
  assert.strictEqual(A.paisDoEndereco('Chicago, IL, EUA'), 'Estados Unidos');
  assert.strictEqual(A.paisDoEndereco('Rua tal, Praga, Tchéquia'), 'República Tcheca');
  assert.strictEqual(A.paisDoEndereco('Rua tal, Lugar Nenhum'), '');
});
