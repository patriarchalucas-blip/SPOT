const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar, lerIndex } = require('./_ajuda.js');

// Auditoria de 30/12/2026: os oito mais graves. Cada teste falha na versão de antes.
const A = app();
const resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s });

test('logado e sem token é falha de rede, nunca consulta como visitante (conta aparecia em branco)', async () => {
  const f = A.fetch; let pedidos = 0;
  A.fetch = async () => { pedidos++; return resp([]) };
  const d = trocar(A, 'ensureToken', async () => null);
  try {
    A.avaliar("S.user={id:'eu'}");
    assert.strictEqual(A.avaliar('falhou')(await A.dbGet('trips', 'user_id=eq.eu')), true);
    assert.strictEqual(pedidos, 0, 'nem chega a perguntar com a anon key');
    A.avaliar('S.user=null');
    assert.strictEqual(A.avaliar('falhou')(await A.dbGet('x', 'a=1')), false, 'visitante segue podendo');
  } finally { d(); A.fetch = f; A.avaliar('S.user=null') }
});

test('recarga atualiza os objetos abertos e repõe o que foi gravado enquanto ela ia', () => {
  A.avaliar(`GRAVADOS.length=0;S.user={id:'eu'};
    S.trips=[{id:'t',user_id:'eu',privada:false,_spots:[{id:'s',user_id:'eu',trip_id:'t',status:'want',my_rating:null},{id:'x',user_id:'eu',trip_id:'t'}]}];
    S.curTrip=S.trips[0];S.curPlace=S.trips[0]._spots[0]`);
  A.avaliar(`var velhoSpot=S.curPlace;
    anotarGravacao('spots','s',{status:'been',my_rating:5}).fim=200;
    anotarGravacao('trips','t',{privada:true});
    anotarGravacao('spots','x',null).fim=200;
    anotarGravacao('spots','s',{my_note:'antiga'}).fim=50;
    var m=juntarNaMemoria([{id:'t',user_id:'eu',privada:false}],[{id:'s',user_id:'eu',trip_id:'t',status:'want',my_rating:null,my_note:'do banco'},{id:'x',user_id:'eu',trip_id:'t'}],100)`);
  assert.strictEqual(A.avaliar('m.spots.length'), 1, 'o apagado não volta');
  assert.strictEqual(A.avaliar('m.spots[0]===velhoSpot&&m.trips[0]===S.curTrip'), true, 'a ficha aberta é a mesma da memória');
  assert.strictEqual(A.avaliar('[velhoSpot.status,velhoSpot.my_rating,velhoSpot.my_note].join()'), 'been,5,do banco');
  assert.strictEqual(A.avaliar('S.curTrip.privada'), true, 'gravação ainda a caminho também vale');
  A.avaliar('GRAVADOS.length=0;S.trips=[];S.curTrip=null;S.curPlace=null;S.user=null');
});

test('gravação recusada não fica anotada', async () => {
  const d = trocar(A, 'sbFetch', async () => resp([]));
  try { A.avaliar('GRAVADOS.length=0'); assert.ok((await A.dbUpdate('spots', 'a', { status: 'been' })).error); assert.strictEqual(A.avaliar('GRAVADOS.length'), 0) } finally { d() }
});

test('responder: a marca de um spot não vai junto com o comentário de outro', async () => {
  let gravou = null; const campo = { value: 'oi' }; const doc = A.avaliar('document'); const g = doc.getElementById;
  const ds = [trocar(A, 'dbInsert', async (_, o) => { gravou = o; return { error: true } })];
  doc.getElementById = (id) => id === 'campo-placeComentarios' ? campo : g.call(doc, id);
  try {
    A.avaliar("S.user={id:'eu'};COMENTARIOS.A=[{id:'cA'}];COMENTARIOS.B=[];RESPONDENDO.placeComentarios='cA'");
    await A.avaliar("enviarComentario('B','placeComentarios','z')");
    assert.strictEqual(gravou.responde_a, undefined);
    A.avaliar("RESPONDENDO.placeComentarios='cA'"); campo.value = 'oi';
    await A.avaliar("enviarComentario('A','placeComentarios','z')");
    assert.strictEqual(gravou.responde_a, 'cA', 'no spot certo, continua respondendo');
  } finally { ds.forEach((d) => d()); doc.getElementById = g; A.avaliar('S.user=null') }
});

test('SpotAI: gravação que volta depois de "Nova conversa" não passa o id pra nova', async () => {
  const idas = []; let solta;
  const d = trocar(A, 'biaBanco', async (met, q, corpo) => { idas.push([met, corpo && corpo.titulo]); if (idas.length === 1) await new Promise((r) => { solta = r }); return { ok: true, dados: [{ id: 'c' + idas.length }] } });
  try {
    A.avaliar("S.user={id:'eu'};BIA.histOk=null;BIA.fila=null;BIA.turnos=[{q:'Jamaica',estado:'pronto',d:{lugares:[]}}];biaGuardar()");
    await new Promise((r) => setTimeout(r, 5));
    A.avaliar("BIA.turnos=[{q:'Pinheiros',estado:'pronto',d:{lugares:[]}}];biaGuardar()");
    solta(); await A.avaliar('BIA.fila');
    assert.deepStrictEqual(idas, [['POST', 'Jamaica'], ['POST', 'Pinheiros']]);
  } finally { d(); A.avaliar('S.user=null;BIA.turnos=[]') }
});

test('importar: o que não salvou ou não foi achado continua ao alcance', () => {
  A.avaliar("IMP.itens=[{on:true,dup:false,p:{}},{on:false,dup:true,p:{}}];IMP.naoAchou=[{}]");
  assert.strictEqual(A.avaliar('impFaltaram()'), 2);
  assert.ok(lerIndex().includes('que faltaram'));
  A.avaliar('IMP.itens=[];IMP.naoAchou=[]');
});

test('fotos: rede caindo vira resposta, não botão preso nem silêncio', async () => {
  const d = trocar(A, 'sbFetch', async () => { throw new TypeError('Failed to fetch') });
  try {
    A.avaliar("S.user={id:'eu'}");
    assert.strictEqual(await A.apagarMinhasFotos(), false);
    assert.strictEqual(await A.uploadToStorage({ name: 'a.jpg', type: 'image/jpeg' }, 'avatar'), null);
  } finally { d(); A.avaliar('S.user=null') }
});

test('amigos: falha de rede não fica guardada como "nenhum amigo"', async () => {
  let rede = false;
  const ds = [trocar(A, 'idsDosAmigos', async () => ['a']), trocar(A, 'dbGet', async (t) => !rede ? A.listaComFalha() : t === 'spots' ? [{ id: 's', user_id: 'a', name: 'Bar', city: 'Lisboa', status: 'been' }] : [])];
  try {
    A.avaliar('PLN_DELES.t=0;PLN_DELES.p=null;PLN_AMIGOS.t=0;PLN_AMIGOS.p=null');
    assert.strictEqual(A.avaliar('falhou')(await A.plnSpotsDeles()), true);
    rede = true;
    assert.strictEqual((await A.plnSpotsDeles()).length, 1, 'a rede voltou: tenta de novo na hora');
  } finally { ds.forEach((d) => d()); A.avaliar('PLN_DELES.t=0;PLN_DELES.p=null;PLN_AMIGOS.t=0;PLN_AMIGOS.p=null') }
});
