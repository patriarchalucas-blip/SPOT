const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar, lerIndex } = require('./_ajuda.js');

const A = app();

// Pontos "nebulosos" (21/12/2026): onde a pessoa tocava sem saber o que ia
// acontecer. Aqui, as regras que mudaram comportamento (não só texto).

test('apagar o último spot só pergunta do mapa em viagem que não é feita', () => {
  assert.strictEqual(A.viagemSoDeSpots({ dates: '', status: 'planning' }), true);
  assert.strictEqual(A.viagemSoDeSpots({ dates: '', status: 'done' }), false);
  assert.strictEqual(A.viagemSoDeSpots({ dates: '__quickvisit__', status: 'done' }), false);
  assert.strictEqual(A.viagemSoDeSpots({ dates: '__casa__', status: 'planning' }), false);
  assert.strictEqual(A.viagemSoDeSpots({ dates: '', status: 'planning', proxima: true }), false);
});

test('país marcado que vira viagem continua contando como ida', async () => {
  A.avaliar("S.user={id:'eu',email:'l@x.z'}");
  A.avaliar("S.profile={home_city:'São Paulo',home_country:'Brasil'}");
  A.avaliar("S.trips=[{id:'m1',name:'Japão',destinations:['Japão'],dates:'__quickvisit__',status:'done'}]");
  const patches = [];
  const volta = trocar(A, 'dbUpdate', async (t, id, patch) => { patches.push(patch); return { error: null } });
  try {
    const v = await A.garantirViagem('Tóquio', 'Japão', false, 'want');
    assert.strictEqual(v.id, 'm1');
    assert.strictEqual(JSON.stringify(patches[0]), JSON.stringify({ dates: '', status: 'done' }));
    assert.strictEqual(v.status, 'done');
  } finally { volta() }
});

test('Desfazer não apaga um spot que já existia', async () => {
  const apagados = [];
  const volta = trocar(A, 'dbDelete', async (t, id) => { apagados.push(id); return { error: null } });
  const voltaToast = trocar(A, 'toast', () => {});
  try {
    await A.exmDesfazerSalvo({ id: 'antigo', _jaExistia: true });
    assert.strictEqual(apagados.length, 0);
  } finally { volta(); voltaToast() }
});

// 28/12 (o Lucas): "Não recomendo" não existe mais. Um spot é Quero ir ou Fui,
// e o que a pessoa achou é a nota. O banco recusa outro status (migração 048).
test('o status do spot são só dois: Quero ir e Fui', () => {
  const html = lerIndex();
  const botoes = [...html.matchAll(/onclick="setStatus\('(\w+)'\)"/g)].map(m => m[1]);
  assert.deepStrictEqual(botoes, ['want', 'been']);
  assert.deepStrictEqual(Object.keys(A.avaliar('STATUS_ROTULO')), ['want', 'been']);
  assert.ok(!/'skip'/.test(html), "sobrou 'skip' no app");
  assert.ok(!/>N[ãa]o recomend/i.test(html), 'sobrou "Não recomendo" na tela');
});

test('compartilhar spot diz quando é Quero ir', async () => {
  const enviados = [];
  const volta = trocar(A, 'mandarTextoPraFora', async (txt) => { enviados.push(txt) });
  try {
    A.avaliar("S.curPlace={name:'Maní',status:'want',my_rating:4}");
    await A.compartilharLugar();
    A.avaliar("S.curPlace={name:'Mocotó',status:'been',my_rating:5}");
    await A.compartilharLugar();
    assert.match(enviados[0].split('\n')[0], /^Maní · quero ir$/);
    assert.match(enviados[1].split('\n')[0], /^Mocotó \(5★\)$/);
  } finally { volta() }
});

test('apagar o último spot pergunta se tira o país do mapa', async () => {
  A.avaliar("S.user={id:'eu',email:'l@x.z'}");
  A.avaliar("S.trips=[{id:'jp',name:'Japão',destinations:['Japão'],dates:'',status:'planning',_spots:[{id:'s1',trip_id:'jp',status:'want'}]}]");
  A.avaliar("S.curPlace={id:'s1',trip_id:'jp',name:'Sushi'};S.placeOrigin='trip';S.curTrip=S.trips[0]");
  const apagados = [], perguntas = [];
  const v = [
    trocar(A, 'confirmar', async () => true),
    trocar(A, 'perguntar', async (tit, txt) => { perguntas.push(tit + ' / ' + txt); return true }),
    trocar(A, 'dbDelete', async (t, id) => { apagados.push(t + ':' + id); return { error: null } }),
    trocar(A, 'dbGet', async () => []),
    trocar(A, 'limparCidadesDePaisQueSaiu', async () => {}),
    trocar(A, 'goTo', () => {}), trocar(A, 'loadDashboard', async () => {}), trocar(A, 'loadTrip', async () => {}),
    trocar(A, 'toast', () => {}), trocar(A, 'atualizarPlacar', () => {}),
  ];
  try {
    await A.deleteSpot();
    assert.strictEqual(apagados.join(), 'spots:s1,trips:jp');
    assert.match(perguntas[0], /Era o último spot de Japão\. \/ Tirar Japão do seu mapa\?/);
    assert.strictEqual(A.avaliar('S.trips.length'), 0);
  } finally { v.forEach(f => f()) }
});

// Compartilhar (21/12, noite): Quero ir de viagem "Só eu vejo" não sai nem na
// lista nem no texto de reserva; a viagem só com eles avisa em vez de mandar vazio.
function cenarioPrivado() {
  A.avaliar(`S.trips=[
    {id:'jp',name:'Japão',destinations:['Japão'],dates:'',status:'planning',privada:true,proxima:true,_spots:[{id:'a',trip_id:'jp',name:'Sushi Saito',city:'Tóquio',status:'want'}]},
    {id:'pt',name:'Portugal',destinations:['Portugal'],dates:'',status:'done',privada:true,_spots:[
      {id:'b',trip_id:'pt',name:'Taberna',city:'Lisboa',status:'been',my_rating:4},
      {id:'c',trip_id:'pt',name:'Majestic',city:'Lisboa',status:'want'}]}]`);
}
test('próxima viagem "Só eu vejo" avisa em vez de mandar lista vazia', () => {
  cenarioPrivado();
  const avisos = [];
  const volta = trocar(A, 'toast', (t) => avisos.push(t));
  try {
    A.avaliar("S.curTrip=S.trips[0];S.curCity='Tóquio'");
    assert.strictEqual(A.avaliar('alvoDaListaDoPais()'), null);
    assert.strictEqual(A.avaliar('alvoDaListaDaCidade()'), null);
    assert.match(avisos[0], /Só eu vejo/);
  } finally { volta() }
});
test('viagem privada com Fui manda só os Fui, na lista e no texto sem rede', () => {
  cenarioPrivado();
  A.avaliar("S.curTrip=S.trips[1];S.curCity='Lisboa'");
  assert.strictEqual(A.avaliar("alvoDaListaDaCidade().spots.map(s=>s.name).join()"), 'Taberna');
  const txt = A.avaliar('textoDaCidadePraCompartilhar()');
  assert.match(txt, /Taberna/);
  assert.doesNotMatch(txt, /Majestic/);
});

// 2ª varredura (22/12).
test('foto que a pessoa subiu não vai pro spot de outra conta; a do Google vai', () => {
  assert.strictEqual(A.fotoQueViaja('https://hkbynilmpsfamsqochnk.supabase.co/storage/v1/object/public/uploads/u1/spot-1.jpg'), '');
  assert.strictEqual(A.fotoQueViaja('/api/foto?ref=places%2Fabc'), '/api/foto?ref=places%2Fabc');
  assert.strictEqual(A.fotoQueViaja(''), '');
});

// "Montar minha viagem" (23/12, o Lucas escolheu): próxima viagem "Só eu vejo".
test('Montar cria a próxima viagem "Só eu vejo" do país, não usa a viagem antiga', async () => {
  A.avaliar("S.user={id:'eu',email:'l@x.z'};S.profile={home_city:'São Paulo',home_country:'Brasil'}");
  A.avaliar("S.trips=[{id:'v19',name:'Japão',destinations:['Japão'],dates:'',status:'done',privada:false,_spots:[{status:'been'}]}]");
  A.avaliar("PLN.destinos=[{tipo:'pais',nome:'Japão'}]");
  const criadas = [];
  const v = [
    trocar(A, 'dbInsert', async (t, obj) => { criadas.push(obj); return { error: null, data: Object.assign({ id: 'nova' }, obj) } }),
    trocar(A, 'salvarSpotDireto', async () => 'sem_pais'),
    trocar(A, 'toast', () => {}), trocar(A, 'plnPintarLista', () => {}),
  ];
  try {
    await A.plnSalvarMontagemDeVerdade(null, [
      { base: { name: 'Sushi', city: 'Tóquio', _pais: 'Japão' }, foram: [], querem: [] },
      { base: { name: 'Mocotó', city: 'São Paulo', _pais: 'Brasil' }, foram: [], querem: [] }]);
    assert.strictEqual(criadas.length, 1);
    assert.strictEqual(criadas[0].privada, true);
    assert.strictEqual(criadas[0].proxima, true);
    // O spot da cidade onde mora vai pra casa: o Brasil não entra na viagem.
    assert.strictEqual(JSON.stringify(criadas[0].destinations), JSON.stringify(['Japão']));
  } finally { v.forEach(f => f()) }
});

// 28/12 (o Lucas: o SpotAI "criou um card da Jamaica, mesmo sem nenhum spot").
// O + cria a viagem pro spot; o Desfazer apagava o spot e deixava a viagem,
// porque a marca "nasceu agora" morava no objeto que a recarga troca.
function trocasDoDesfazer(apagados, restoNoBanco, patches) {
  return [
    trocar(A, 'dbDelete', async (t, id) => { apagados.push(t + ':' + id); return { error: null } }),
    trocar(A, 'dbUpdate', async (t, id, patch) => { (patches || []).push(t + ':' + id + ':' + JSON.stringify(patch)); return { error: null } }),
    trocar(A, 'dbGet', async () => restoNoBanco()),
    trocar(A, 'loadDashboard', async () => {}), trocar(A, 'toast', () => {}),
    trocar(A, 'atualizarPlacar', () => {}), trocar(A, 'exmAgendar', () => {}),
  ];
}
async function nasceJamaica() {
  A.avaliar("S.user={id:'eu',email:'l@x.z'};S.profile={home_city:'São Paulo',home_country:'Brasil'};S.trips=[]");
  const volta = trocar(A, 'dbInsert', async (t, obj) => ({ error: null, data: Object.assign({ id: 'jm' }, obj) }));
  try { assert.strictEqual((await A.garantirViagem('Montego Bay', 'Jamaica', false, 'want')).id, 'jm') } finally { volta() }
  // A recarga de depois de salvar: objetos NOVOS em S.trips, com o spot dentro.
  A.avaliar("S.trips=[{id:'jm',name:'Jamaica',destinations:['Jamaica'],dates:'',status:'planning',_spots:[{id:'s1',trip_id:'jm',status:'want'}]}]");
}
test('Desfazer o spot leva junto a viagem que nasceu pra ele, mesmo depois da recarga', async () => {
  await nasceJamaica();
  const apagados = [];
  const v = trocasDoDesfazer(apagados, () => []);
  try {
    await A.exmDesfazerSalvo({ id: 's1', trip_id: 'jm' });
    assert.strictEqual(apagados.join(), 'spots:s1,trips:jm');
    assert.strictEqual(A.avaliar('S.trips.length'), 0);
  } finally { v.forEach(f => f()) }
});
test('Desfazer não apaga a viagem se o banco não respondeu ou ainda tem spot nela', async () => {
  for (const resto of [() => A.listaComFalha(), () => [{ id: 'outro' }]]) {
    await nasceJamaica();
    const apagados = [];
    const v = trocasDoDesfazer(apagados, resto);
    try {
      await A.exmDesfazerSalvo({ id: 's1', trip_id: 'jm' });
      assert.strictEqual(apagados.join(), 'spots:s1');
      assert.strictEqual(A.avaliar('S.trips.length'), 1);
    } finally { v.forEach(f => f()) }
  }
});
test('Desfazer não apaga viagem que já existia antes do spot', async () => {
  A.avaliar("S.user={id:'eu',email:'l@x.z'};S.profile={home_city:'São Paulo',home_country:'Brasil'}");
  A.avaliar("S.trips=[{id:'velha',name:'Peru',destinations:['Peru'],dates:'',status:'planning',_spots:[{id:'s9',trip_id:'velha',status:'want'}]}]");
  const apagados = [];
  const v = trocasDoDesfazer(apagados, () => []);
  try {
    await A.exmDesfazerSalvo({ id: 's9', trip_id: 'velha' });
    assert.strictEqual(apagados.join(), 'spots:s9');
    assert.strictEqual(A.avaliar('S.trips.length'), 1);
  } finally { v.forEach(f => f()) }
});
test('Desfazer devolve o país só marcado a ser só marcado', async () => {
  A.avaliar("S.user={id:'eu',email:'l@x.z'};S.profile={home_city:'São Paulo',home_country:'Brasil'}");
  A.avaliar("S.trips=[{id:'mk',name:'Chile',destinations:['Chile'],dates:'__quickvisit__',status:'done'}]");
  const apagados = [], patches = [];
  const v = trocasDoDesfazer(apagados, () => [], patches);
  try {
    assert.strictEqual((await A.garantirViagem('Santiago', 'Chile', false, 'want')).id, 'mk');
    A.avaliar("S.trips=[{id:'mk',name:'Chile',destinations:['Chile'],dates:'',status:'done',_spots:[{id:'s2',trip_id:'mk',status:'want'}]}]");
    await A.exmDesfazerSalvo({ id: 's2', trip_id: 'mk' });
    assert.strictEqual(apagados.join(), 'spots:s2');
    assert.strictEqual(patches[patches.length - 1], 'trips:mk:{"dates":"__quickvisit__"}');
    assert.strictEqual(A.avaliar('S.trips[0].dates'), '__quickvisit__');
  } finally { v.forEach(f => f()) }
});
