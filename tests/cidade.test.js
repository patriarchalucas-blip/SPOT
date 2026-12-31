const { test } = require('node:test');
const assert = require('node:assert');
const { app } = require('./_ajuda.js');

const A = app();

// Componentes de endereço copiados de respostas REAIS da API do Places, não
// inventados. Se o Google mudar o formato, é aqui que se descobre.
const comp = (lista) => lista.map(([longText, tipo]) => ({ longText, types: [tipo, 'political'] }));

const LUGARES = {
  senso_ji:      comp([['Taito City', 'locality'], ['Tokyo', 'administrative_area_level_1'], ['Japão', 'country']]),
  shibuya:       comp([['Shibuya', 'locality'], ['Tóquio', 'administrative_area_level_1'], ['Japão', 'country']]),
  akihabara:     comp([['Tokyo', 'administrative_area_level_1'], ['Japão', 'country']]),
  hakone:        comp([['Hakone', 'locality'], ['Kanagawa', 'administrative_area_level_1'], ['Japão', 'country']]),
  fushimi_inari: comp([['Kyoto', 'locality'], ['Kyoto', 'administrative_area_level_1'], ['Japão', 'country']]),
  gyeongbokgung: comp([['Seoul', 'administrative_area_level_1'], ['Coreia do Sul', 'country']]),
  wat_arun:      comp([['Krung Thep Maha Nakhon', 'administrative_area_level_1'], ['Tailândia', 'country']]),
  hagia_sophia:  comp([['Fatih', 'administrative_area_level_2'], ['İstanbul', 'administrative_area_level_1'], ['Turquia', 'country']]),
  machu_picchu:  comp([['Urubamba', 'administrative_area_level_2'], ['Cusco', 'administrative_area_level_1'], ['Peru', 'country']]),
  coliseu:       comp([['Roma', 'locality'], ['Lazio', 'administrative_area_level_1'], ['Itália', 'country']]),
  torre_eiffel:  comp([['Paris', 'locality'], ['Paris', 'administrative_area_level_2'], ['Île-de-France', 'administrative_area_level_1'], ['França', 'country']]),
  riva_split:    comp([['Split', 'locality'], ['Grad Split', 'administrative_area_level_2'], ['Splitsko-dalmatinska županija', 'administrative_area_level_1'], ['Croácia', 'country']]),
  kotor:         comp([['Kotor', 'locality'], ['Kotor', 'administrative_area_level_1'], ['Montenegro', 'country']]),
  sagrada:       comp([['Barcelona', 'locality'], ['Catalunya', 'administrative_area_level_1'], ['Espanha', 'country']])
};

test('locality manda quando existe — e por isso os Balcas nao mudam', () => {
  // Foi um defeito real: sem essa prioridade, o app gravava
  // "Split-Dalmatia County" e contava duas cidades onde havia uma.
  assert.strictEqual(A.cityFromComponents(LUGARES.riva_split), 'Split');
  assert.strictEqual(A.cityFromComponents(LUGARES.kotor), 'Kotor');
  assert.strictEqual(A.cityFromComponents(LUGARES.coliseu), 'Roma');
  assert.strictEqual(A.cityFromComponents(LUGARES.torre_eiffel), 'Paris');
  assert.strictEqual(A.cityFromComponents(LUGARES.sagrada), 'Barcelona');
});

// No Brasil o MUNICIPIO vem em adm2 e o ESTADO em adm1, e a maioria dos
// lugares nem tem locality. Eu tinha posto adm1 na frente do adm2 pra resolver
// Istambul, e com isso Braganca Paulista, Santos e Campos do Jordao viravam
// todos "Sao Paulo" — tres cidades fundidas numa.
const BRASIL = {
  braganca: comp([['Bragança Paulista', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1'], ['Brasil', 'country']]),
  santos:   comp([['Santos', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1'], ['Brasil', 'country']]),
  jordao:   comp([['Campos do Jordão', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1'], ['Brasil', 'country']]),
  sampa:    comp([['São Paulo', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1'], ['Brasil', 'country']]),
  petropolis: comp([['Petrópolis', 'locality'], ['Petrópolis', 'administrative_area_level_2'], ['Rio de Janeiro', 'administrative_area_level_1'], ['Brasil', 'country']])
};

test('cidade do interior nao e engolida pelo estado de mesmo nome', () => {
  assert.strictEqual(A.cityFromComponents(BRASIL.braganca), 'Bragança Paulista');
  assert.strictEqual(A.cityFromComponents(BRASIL.santos), 'Santos');
  assert.strictEqual(A.cityFromComponents(BRASIL.jordao), 'Campos do Jordão');
  assert.strictEqual(A.cityFromComponents(BRASIL.sampa), 'São Paulo');
  assert.strictEqual(A.cityFromComponents(BRASIL.petropolis), 'Petrópolis');
});

test('sem locality NEM subdivisao, a divisao e a unica resposta', () => {
  assert.strictEqual(A.cityFromComponents(LUGARES.gyeongbokgung), 'Seoul');
  assert.strictEqual(A.cityFromComponents(LUGARES.akihabara), 'Tokyo');
});

test('a subdivisao ganha da divisao — troca consciente', () => {
  // Aqui a resposta fica PIOR que antes: "Fatih" e um bairro de Istambul,
  // "Urubamba" e a provincia de Machu Picchu. Foi escolhido assim porque o
  // erro na outra direcao e muito pior: adm1 na frente funde cidades
  // diferentes (Braganca virando Sao Paulo), enquanto isto so e especifico
  // demais dentro do lugar certo. Perder granularidade da pra viver; perder a
  // cidade, nao.
  assert.strictEqual(A.cityFromComponents(LUGARES.hagia_sophia), 'Fatih');
  assert.strictEqual(A.cityFromComponents(LUGARES.machu_picchu), 'Urubamba');
});


test('o pais sai em portugues e casa com a lista que pinta o mapa', () => {
  const COUNTRIES = A.avaliar('COUNTRIES');
  for (const chave of Object.keys(LUGARES)) {
    const pais = A.countryFromComponents(LUGARES[chave]);
    assert.ok(pais, chave + ' ficou sem pais');
    assert.ok(COUNTRIES.some(c => c.name === pais),
      chave + ' devolveu "' + pais + '", que nao existe em COUNTRIES — o mapa nao pinta e a bandeira nao aparece');
  }
});

test('normalizeCountry traduz o que vem em ingles', () => {
  assert.strictEqual(A.normalizeCountry('Japan'), 'Japão');
  assert.strictEqual(A.normalizeCountry('France'), 'França');
  assert.strictEqual(A.normalizeCountry('Bosnia and Herzegovina'), 'Bósnia e Herzegovina');
  assert.strictEqual(A.normalizeCountry('Japão'), 'Japão', 'ja em portugues deve passar intacto');
});

test('todo pais de COUNTRIES tem nome geografico pro mapa e bandeira', () => {
  const COUNTRIES = A.avaliar('COUNTRIES');
  assert.ok(COUNTRIES.length > 200, 'a lista encolheu: ' + COUNTRIES.length);
  // Comparado por nome, não com deepStrictEqual: o array vem de dentro do
  // contexto simulado e tem outro prototype de Array, então uma lista vazia de
  // lá nunca é "estritamente igual" a uma lista vazia daqui — o teste
  // reprovava um código correto.
  const quebrados = COUNTRIES.filter(c => !c.name || !c.geo || !c.flag || !c.region).map(c => c.name || '(sem nome)');
  assert.strictEqual(quebrados.length, 0, 'paises sem bandeira, regiao ou nome geografico: ' + quebrados.join(', '));
});

test('America Central e continente proprio: o istmo e o Caribe saem da America do Norte', () => {
  // 30/12: o Lucas estranhou Cuba embaixo de "América do Norte". Vale a divisão
  // que se aprende no Brasil (Norte, Central e Sul), e ela conta no placar.
  const regiao = (n) => A.avaliar('regionFor(' + JSON.stringify(n) + ')');
  ['Costa Rica', 'Panamá', 'Guatemala', 'Belize', 'Cuba', 'Jamaica', 'República Dominicana', 'Aruba', 'Trinidade e Tobago']
    .forEach(n => assert.strictEqual(regiao(n), 'América Central', n));
  ['Canadá', 'Estados Unidos', 'México', 'Groenlândia', 'Bermuda']
    .forEach(n => assert.strictEqual(regiao(n), 'América do Norte', n));
  // O placar conta continentes pelo mesmo campo: México + Costa Rica = 2.
  assert.strictEqual(new Set(['México', 'Costa Rica'].map(regiao)).size, 2);
  // E a aba de viagens sabe onde pôr a pasta nova.
  assert.ok(A.avaliar('REGION_ORDER').includes('América Central'));
});

// ── metropole fatiada em distritos ───────────────────────────────────────────


test('cidade de verdade na mesma prefeitura NAO e engolida', () => {
  // A trava do teste acima: Hakone fica em Kanagawa, nao em Tóquio.
  return A.resolverCidadeDoSpot({ city: 'Hakone', region: 'Kanagawa', country: 'Japão' }, { initial_city: 'Tóquio' })
    .then(r => assert.strictEqual(r, 'Hakone'));
});

test('viagem sem cidade nao altera nada', async () => {
  const r = await A.resolverCidadeDoSpot({ city: 'Shibuya', region: 'Tóquio', country: 'Japão' }, {});
  assert.strictEqual(r, 'Shibuya');
});

// ── fusao de nomes ───────────────────────────────────────────────────────────

test('cidade e condado com o mesmo nome contam como uma so', () => {
  const canon = A.buildCityCanon(['Split', 'Split-Dalmatia County', 'Dubrovnik']);
  assert.strictEqual(canon['Split-Dalmatia County'], 'Split');
  assert.strictEqual(canon['Split'], 'Split');
  assert.strictEqual(canon['Dubrovnik'], 'Dubrovnik');
});

test('acento nao separa a mesma cidade em duas', () => {
  const canon = A.buildCityCanon(['São Paulo', 'Sao Paulo']);
  assert.strictEqual(canon['São Paulo'], canon['Sao Paulo']);
  assert.strictEqual(canon['Sao Paulo'], 'São Paulo', 'o nome com acento e o que aparece');
});

test('cidade com hifen no nome proprio nao e cortada', () => {
  // "Baden-Baden" nao pode virar "Baden" — o corte no hifen so vale quando ha
  // palavra administrativa junto.
  assert.strictEqual(A.cityCore('Baden-Baden'), 'baden-baden');
  assert.strictEqual(A.cityCore('Split-Dalmatia County'), 'split');
});


test('viagem nao pede mais data', () => {
  // Uma viagem no Spot nao e um evento com comeco e fim: a mesma pessoa pode
  // ter ido a Paris cinco vezes, e escolher UMA data entre elas nao diz nada.
  const { lerIndex } = require('./_ajuda.js');
  const html = lerIndex();
  for (const id of ['tripStart', 'tripEnd', 'editStart', 'editEnd']) {
    assert.ok(!html.includes('id="' + id + '"'), 'o campo de data ' + id + ' voltou');
  }
  assert.ok(!html.includes('openEditDates'), 'o botao de editar datas voltou');
});

// ═══ O CRITERIO, EM UM TESTE SO ═══
// A cidade e o MUNICIPIO: a menor unidade administrativa que o Google
// reconhece. Sem regra especial, sem lista, sem pais privilegiado.
//
// Existia aqui uma regra que juntava os distritos de Toquio comparando a
// divisao do lugar com a cidade da viagem. Ela morreu: nao havia sinal que
// separasse "Shibuya e bairro de Toquio" de "Braganca e cidade vizinha de Sao
// Paulo" (quatro caminhos testados, todos falharam em algum caso), e juntar
// era o lado errado — quem mora em Toquio diz "vou em Shibuya".




// ═══ O CRITERIO ═══
// A cidade e o MUNICIPIO: locality -> adm2 -> adm1. Uma excecao no mundo
// inteiro, os 23 distritos de Toquio, porque la o Google nao devolve a cidade
// (ela nao existe legalmente: sao 23 municipios sob uma metropole).

test('cidades vizinhas nunca se fundem, em nenhum pais', () => {
  const c = (l) => comp(l);
  const casos = [
    // Brasil: o estado tem o nome da capital e nao pode engolir o interior
    [c([['Bragança Paulista', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1']]), 'Bragança Paulista'],
    [c([['Guarulhos', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1']]), 'Guarulhos'],
    [c([['Santos', 'administrative_area_level_2'], ['São Paulo', 'administrative_area_level_1']]), 'Santos'],
    [c([['Petrópolis', 'locality'], ['Petrópolis', 'administrative_area_level_2'], ['Rio de Janeiro', 'administrative_area_level_1']]), 'Petrópolis'],
    // Japao: prefeitura + cidade, SEM nivel de municipio. Foi tentando subir
    // pra prefeitura aqui que eu quase transformei Yokohama em "Kanagawa".
    [c([['Yokohama', 'locality'], ['Kanagawa', 'administrative_area_level_1']]), 'Yokohama'],
    [c([['Nagoya', 'locality'], ['Aichi', 'administrative_area_level_1']]), 'Nagoya'],
    [c([['Kobe', 'locality'], ['Hyogo', 'administrative_area_level_1']]), 'Kobe'],
    [c([['Kamakura', 'locality'], ['Kanagawa', 'administrative_area_level_1']]), 'Kamakura'],
    [c([['Osaka', 'locality'], ['Osaka', 'administrative_area_level_1']]), 'Osaka'],
    // Irlanda: o adm1 e "Condado de Dublin" e nao pode substituir Dublin
    [c([['Dublin', 'locality'], ['Condado de Dublin', 'administrative_area_level_1']]), 'Dublin']
  ];
  for (const [comps, esperado] of casos) {
    assert.strictEqual(A.cityFromComponents(comps), esperado);
  }
});

test('os 23 distritos de Toquio viram Toquio', () => {
  for (const d of ['Shibuya', 'Shinjuku City', 'Taito City', 'Chiyoda', 'Setagaya', 'Edogawa']) {
    const r = A.cityFromComponents(comp([[d, 'locality'], ['Tokyo', 'administrative_area_level_1'], ['Japão', 'country']]));
    assert.strictEqual(r, 'Tóquio', d + ' virou ' + r);
  }
});

test('bairro homonimo em OUTRA cidade nao vira Toquio', () => {
  // Osaka e Sapporo tambem tem Kita e Chuo. Sem checar a divisao, um endereco
  // de la seria lido como Toquio.
  assert.strictEqual(A.cityFromComponents(comp([['Kita', 'locality'], ['Osaka', 'administrative_area_level_1']])), 'Kita');
  assert.strictEqual(A.cityFromComponents(comp([['Chuo', 'locality'], ['Hokkaido', 'administrative_area_level_1']])), 'Chuo');
});

test('a lista de distritos tem exatamente 23 e nao cresce', () => {
  // Se alguem comecar a acrescentar cidade aqui, vira a lista que este
  // arquivo inteiro existe pra evitar.
  assert.strictEqual(A.avaliar('TOQUIO_DISTRITOS.size'), 23);
});

test('a mesma cidade nos dois alfabetos conta como uma so', () => {
  // Montenegro, Servia, Russia, Bulgaria e Macedonia escrevem as cidades em
  // latino E cirilico, e o Google devolve ora um ora outro. Sem juntar, o app
  // mostra duas linhas — e a cirilica parece nome errado pra quem le em
  // latino: "Котор" vira "Kotop".
  for (const [latino, cirilico] of [['Kotor', 'Котор'], ['Beograd', 'Београд'],
    ['Moskva', 'Москва'], ['Sofia', 'София'], ['Skopje', 'Скопје']]) {
    assert.strictEqual(A.cityCore(latino), A.cityCore(cirilico),
      latino + ' e ' + cirilico + ' deveriam ser a mesma cidade');
  }
});

test('o nome exibido fica no alfabeto latino', () => {
  // O app inteiro esta em portugues; cirilico no meio da lista parece erro.
  const canon = A.buildCityCanon(['Котор', 'Kotor', 'Београд', 'Beograd']);
  assert.strictEqual(canon['Котор'], 'Kotor');
  assert.strictEqual(canon['Kotor'], 'Kotor');
  assert.strictEqual(canon['Београд'], 'Beograd');
});

test('transliterar nao pode fundir cidades diferentes', () => {
  assert.notStrictEqual(A.cityCore('Kotor'), A.cityCore('Split'));
  assert.notStrictEqual(A.cityCore('Moskva'), A.cityCore('Minsk'));
  assert.notStrictEqual(A.cityCore('Москва'), A.cityCore('Минск'));
});

test('nome sem cirilico passa intacto', () => {
  assert.strictEqual(A.cityCore('São Paulo'), 'sao paulo');
  assert.strictEqual(A.cityCore('Bragança Paulista'), 'braganca paulista');
  assert.strictEqual(A.cityCore('Tóquio'), 'toquio');
});

// Montevideu: o Google poe a regiao da cidade como "Municipio B" (a cidade e
// dividida em Municipios A-G e CH). A letra nao e cidade: dois spots do Lucas
// (Abasto, La Cocina de Pedro) viraram a cidade "B" em 29/11.
test('Municipio com letra (Montevideu) fica com a cidade, nao com a letra', () => {
  const montevideu = comp([['Montevideo', 'locality'], ['Municipio B', 'administrative_area_level_2'], ['Departamento de Montevideo', 'administrative_area_level_1'], ['Uruguai', 'country']]);
  assert.strictEqual(A.cityFromComponents(montevideu), 'Montevideo');
  const ch = comp([['Montevideo', 'locality'], ['Municipio CH', 'administrative_area_level_2'], ['Departamento de Montevideo', 'administrative_area_level_1'], ['Uruguai', 'country']]);
  assert.strictEqual(A.cityFromComponents(ch), 'Montevideo');
});

// 30/11: o adm2 só vence a locality quando é a CAPITAL da região de cima
// (Lima, Santiago). No resto do mundo ele é região, e dezenas de spots no
// banco tinham a região no lugar da cidade. Endereços copiados do banco.
test('adm2 que é região não toma o lugar da cidade', () => {
  const casos = [
    ['Lyon', [['Lyon', 'locality'], ['Rhône', 'administrative_area_level_2'], ['Auvergne-Rhône-Alpes', 'administrative_area_level_1']]],
    ['Heidelberg', [['Heidelberg', 'locality'], ['Karlsruhe', 'administrative_area_level_2'], ['Baden-Württemberg', 'administrative_area_level_1']]],
    ['Versailles', [['Versailles', 'locality'], ['Yvelines', 'administrative_area_level_2'], ['Île-de-France', 'administrative_area_level_1']]],
    ['Liverpool', [['Liverpool', 'locality'], ['Merseyside', 'administrative_area_level_2'], ['England', 'administrative_area_level_1']]],
    ['Ramatuelle', [['Ramatuelle', 'locality'], ['Var', 'administrative_area_level_2'], ["Provence-Alpes-Côte d'Azur", 'administrative_area_level_1']]],
    ['München', [['München', 'locality'], ['Alta Baviera', 'administrative_area_level_2'], ['Baviera', 'administrative_area_level_1']]],
    ['Obertraun', [['Obertraun', 'locality'], ['Gmunden', 'administrative_area_level_2'], ['Alta Áustria', 'administrative_area_level_1']]],
    ['Alcalá de Henares', [['Alcalá de Henares', 'locality'], ['Madrid', 'administrative_area_level_2'], ['Comunidad de Madrid', 'administrative_area_level_1']]],
  ];
  for (const [esperado, c] of casos) assert.strictEqual(A.cityFromComponents(comp(c)), esperado);
});

test('distrito de Lima e de Santiago continua indo pra capital', () => {
  assert.strictEqual(A.cityFromComponents(comp([['Barranco', 'locality'], ['Lima', 'administrative_area_level_2'], ['Lima', 'administrative_area_level_1'], ['Peru', 'country']])), 'Lima');
  assert.strictEqual(A.cityFromComponents(comp([['Providencia', 'locality'], ['Santiago', 'administrative_area_level_2'], ['Región Metropolitana de Santiago', 'administrative_area_level_1'], ['Chile', 'country']])), 'Santiago');
});

test('sem locality e com adm2 de divisão, a cidade sai do endereço', () => {
  assert.strictEqual(A.cityFromComponents(comp([['Città metropolitana di Roma Capitale', 'administrative_area_level_2'], ['Lazio', 'administrative_area_level_1'], ['Itália', 'country']]), 'V. Ferrùccio, 12/b/c, 00185 Roma RM, Itália'), 'Roma');
  assert.strictEqual(A.cityFromComponents(comp([['Comuna 14', 'administrative_area_level_2'], ['Buenos Aires', 'administrative_area_level_1'], ['Argentina', 'country']]), 'Guatemala 4699, C1425 Cdad. Autónoma de Buenos Aires, Argentina'), 'Cdad. Autónoma de Buenos Aires');
});

test('conserto de 30/11 só reconfere spot com cidade fora do endereço', () => {
  const f = A.cidadeForaDoEndereco;
  assert.strictEqual(f({ city: 'Rhône', address: '102 Cr Lafayette F, 69003 Lyon, França' }), true);
  assert.strictEqual(f({ city: 'B', address: 'Salto 1050, 11200 Montevideo, Uruguai' }), true);
  assert.strictEqual(f({ city: 'Lyon', address: '102 Cr Lafayette F, 69003 Lyon, França' }), false);
  assert.strictEqual(f({ city: 'São Paulo', address: 'R. Augusta, 100 - Consolação, São Paulo - SP, Brasil' }), false);
  assert.strictEqual(f({ city: 'Lyon', address: '' }), false);
});
