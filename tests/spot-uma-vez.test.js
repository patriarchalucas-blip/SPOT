const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar, scriptDoApp } = require('./_ajuda.js');

// O MESMO SPOT DUAS VEZES NO BANCO (30/12/2026).
//
// Uma pessoa salvou um restaurante em Lisboa e ele entrou duas vezes, 11 s de
// diferença, com a mesma resenha. O banco gravou o 1º pedido, a resposta se
// perdeu no caminho de volta, o app disse "Não salvou" e o 2º toque gravou de
// novo: o app não sabia que o 1º tinha entrado, e o banco não sabia que o 2º
// era o mesmo.
//
// A regra que estes testes seguram: toda criação de spot passa por criarSpot,
// que escolhe o id ANTES de mandar e usa o mesmo id pro mesmo lugar. Repetir
// o pedido não cria outra linha.
//
// Aqui o banco é falso, mas se comporta como o de verdade no que importa:
// id repetido é 409 com código 23505, e a rede pode cair DEPOIS de gravar.

const A = app();

function banco() {
  const b = { linhas: new Map(), pedidos: [], rede: 'ok', recusarColunas: false };
  const resp = (status, corpo) => new Response(JSON.stringify(corpo), { status });
  b.fetch = async (url, opts) => {
    const u = String(url), metodo = (opts && opts.method) || 'GET';
    if (!u.includes('/rest/v1/spots')) return resp(200, {});
    b.pedidos.push(metodo);
    if (metodo === 'POST') {
      const linha = JSON.parse(opts.body);
      if (b.recusarColunas && ('lat' in linha || 'tipo' in linha || 'phone' in linha)) return resp(400, { code: 'PGRST204', message: "Could not find the 'tipo' column of 'spots' in the schema cache" });
      if (b.linhas.has(linha.id)) return resp(409, { code: '23505', message: 'duplicate key value violates unique constraint "spots_pkey"' });
      const gravada = Object.assign({ created_at: new Date().toISOString() }, linha);
      b.linhas.set(gravada.id, gravada);
      // A rede cai no caminho de volta: o banco JÁ gravou.
      if (b.rede !== 'ok') { if (b.rede === 'perde') b.rede = 'ok'; throw new TypeError('Load failed') }
      return resp(201, [gravada]);
    }
    if (b.rede === 'fora') throw new TypeError('Load failed');
    const id = decodeURIComponent((u.match(/id=eq\.([^&]+)/) || [])[1] || '');
    if (metodo === 'PATCH') {
      const l = b.linhas.get(id); if (!l) return resp(200, []);
      Object.assign(l, JSON.parse(opts.body)); return resp(200, [l]);
    }
    return resp(200, b.linhas.has(id) ? [b.linhas.get(id)] : []);
  };
  return b;
}

// Cada teste com o seu banco, ids de verdade (o casco dos testes devolve
// sempre o mesmo) e a memória da porta limpa.
async function com(fn) {
  const b = banco();
  const desfaz = trocar(A, 'ensureToken', async () => 'tk');
  const fetchAntes = A.fetch, uuidAntes = A.crypto.randomUUID;
  let n = 0;
  A.fetch = b.fetch;
  A.crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0');
  A.avaliar('SPOTS_NASCENDO.clear()');
  try { await fn(b) } finally { desfaz(); A.fetch = fetchAntes; A.crypto.randomUUID = uuidAntes; A.avaliar('SPOTS_NASCENDO.clear()') }
}

const lugar = (mais) => Object.assign({
  user_id: 'eu', trip_id: 't1', name: 'JNcQUOI Avenida', category: 'food', city: 'Lisboa',
  address: 'Av. da Liberdade 182 184, 1250-146 Lisboa, Portugal', maps_url: 'https://maps.google.com/?cid=1',
  status: 'been', my_note: '', my_review: 'O bar é muito melhor que o restaurante.', phone: '+351 21 936 9900'
}, mais || {});

test('resposta perdida e rede fora: o 2º toque não grava outra linha', async () => {
  await com(async (b) => {
    b.rede = 'fora';
    const r1 = await A.criarSpot(lugar());
    assert.ok(r1.error && !r1.data, 'sem resposta e sem como conferir, tem que avisar que não salvou');
    assert.strictEqual(b.linhas.size, 1, 'o banco gravou, mesmo sem a resposta chegar');
    b.rede = 'ok';
    const r2 = await A.criarSpot(lugar());
    assert.strictEqual(b.linhas.size, 1, 'o 2º toque criou OUTRA linha: o duplicado voltou');
    assert.ok(!r2.error && r2.data, 'o 2º toque tem que dar certo');
    assert.strictEqual(r2.data.id, [...b.linhas.keys()][0], 'devolveu outra linha que não a que está no banco');
  });
});

test('resposta perdida com a rede de pé: confere sozinho e já está salvo', async () => {
  await com(async (b) => {
    b.rede = 'perde';
    const r = await A.criarSpot(lugar());
    assert.ok(!r.error && r.data, 'disse "Não salvou" de um spot que está no banco');
    assert.strictEqual(b.linhas.size, 1);
    assert.strictEqual(r.data.my_review, 'O bar é muito melhor que o restaurante.');
  });
});

test('falha de rede que NÃO gravou: a tentativa seguinte grava uma vez', async () => {
  await com(async (b) => {
    const fetchBom = A.fetch;
    A.fetch = async () => { throw new TypeError('Load failed') };   // nem chegou no banco
    const r1 = await A.criarSpot(lugar());
    assert.ok(r1.error && !r1.data);
    assert.strictEqual(b.linhas.size, 0);
    A.fetch = fetchBom;
    const r2 = await A.criarSpot(lugar());
    assert.ok(!r2.error && r2.data);
    assert.strictEqual(b.linhas.size, 1);
  });
});

test('dois pedidos juntos do mesmo lugar viram um só', async () => {
  await com(async (b) => {
    const [x, y] = await Promise.all([A.criarSpot(lugar()), A.criarSpot(lugar({ trip_id: 't2' }))]);
    assert.strictEqual(b.linhas.size, 1, 'dois toques juntos gravaram duas linhas');
    assert.strictEqual(b.pedidos.filter((m) => m === 'POST').length, 1, 'o 2º pedido tinha que esperar o 1º, não ir ao banco');
    assert.ok(x.data && y.data && x.data.id === y.data.id);
  });
});

test('o id é escolhido pelo app e é o mesmo pro mesmo lugar, mesmo depois de salvo', async () => {
  await com(async (b) => {
    const r1 = await A.criarSpot(lugar());
    assert.match(r1.data.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    // A memória do app perdeu o spot (uma carga velha trocou S.trips) e a
    // pessoa salva o mesmo lugar de novo: o banco continua com um.
    const r2 = await A.criarSpot(lugar({ my_review: '' }));
    assert.strictEqual(b.linhas.size, 1);
    assert.strictEqual(r2.data.id, r1.data.id);
    assert.strictEqual(r2.data.my_review, 'O bar é muito melhor que o restaurante.', 'campo vazio apagou o que já estava escrito');
  });
});

test('mudou a frase e a nota entre as tentativas: vale a última', async () => {
  await com(async (b) => {
    b.rede = 'fora';
    await A.criarSpot(lugar({ my_review: 'primeira frase' }));
    b.rede = 'ok';
    const r = await A.criarSpot(lugar({ my_review: 'segunda frase', my_rating: 4.5 }));
    const l = [...b.linhas.values()];
    assert.strictEqual(l.length, 1);
    assert.strictEqual(l[0].my_review, 'segunda frase');
    assert.strictEqual(l[0].my_rating, 4.5);
    assert.strictEqual(r.data.my_review, 'segunda frase');
  });
});

test('Quero ir na 2ª tentativa não rebaixa o Fui que já entrou', async () => {
  await com(async (b) => {
    b.rede = 'fora';
    await A.criarSpot(lugar());
    b.rede = 'ok';
    await A.criarSpot(lugar({ status: 'want', my_review: '', my_note: 'voltar no almoço' }));
    const l = [...b.linhas.values()][0];
    assert.strictEqual(l.status, 'been');
    assert.strictEqual(l.my_note, 'voltar no almoço');
  });
});

test('outra loja da mesma rede (outro endereço) é outro spot', async () => {
  await com(async (b) => {
    await A.criarSpot(lugar({ name: 'Starbucks', address: 'Rua Augusta 100, Lisboa, Portugal' }));
    await A.criarSpot(lugar({ name: 'Starbucks', address: 'Av. de Roma 5, Lisboa, Portugal' }));
    assert.strictEqual(b.linhas.size, 2);
  });
});

test('coluna que o banco ainda não tem: grava sem os opcionais, uma vez só', async () => {
  await com(async (b) => {
    b.recusarColunas = true;
    const r = await A.criarSpot(lugar({ lat: 38.72, lng: -9.14, tipo: 'restaurant' }));
    assert.ok(!r.error && r.data, 'perdeu o spot por causa de uma coluna opcional');
    assert.strictEqual(b.linhas.size, 1);
    assert.ok(!('lat' in r.data) && !('tipo' in r.data) && !('phone' in r.data));
    assert.strictEqual(b.pedidos.filter((m) => m === 'POST').length, 2);
  });
});

test('recusa do banco que não é rede nem id repetido volta como erro, sem conferência', async () => {
  await com(async (b) => {
    const fetchBom = A.fetch;
    A.fetch = async (u, o) => (o && o.method === 'POST')
      ? new Response('{"code":"42501","message":"new row violates row-level security policy"}', { status: 403 })
      : fetchBom(u, o);
    const r = await A.criarSpot(lugar());
    assert.ok(r.error && !r.data);
    assert.strictEqual(b.pedidos.length, 0, 'foi conferir no banco uma recusa que não deixa dúvida');
  });
});

// A regra só vale se não houver outra porta. Quem criar spot com
// dbInsert('spots') direto volta a duplicar no 2º toque.
test("não existe dbInsert('spots') fora de criarSpot", () => {
  const s = scriptDoApp();
  const corpo = (nome) => {
    const i = s.indexOf('async function ' + nome + '(');
    assert.ok(i >= 0, 'sumiu a função ' + nome);
    const fim = s.indexOf('\nasync function ', i + 10), fim2 = s.indexOf('\nfunction ', i + 10);
    return s.slice(i, Math.min(...[fim, fim2].filter((x) => x > 0)));
  };
  const total = (s.match(/dbInsert(?:Many)?\(\s*['"]spots['"]/g) || []).length;
  const naPorta = (corpo('gravarSpotNovo').match(/dbInsert\(\s*['"]spots['"]/g) || []).length;
  assert.ok(naPorta >= 1, 'gravarSpotNovo não grava mais?');
  assert.strictEqual(total, naPorta, "há dbInsert('spots') fora da porta única: use criarSpot(rec)");
  assert.ok(/criarSpot\(rec\)/.test(corpo('saveSpot')), 'a folha de adicionar não passa por criarSpot');
  assert.ok(/criarSpot\(rec\)/.test(corpo('salvarSpotDireto')), 'o salvar direto não passa por criarSpot');
});

// O spot gravado entra na memória uma vez (dois pedidos juntos recebem a
// mesma linha e os dois tentam pôr).
test('porSpotNaViagem não repete o spot na viagem', () => {
  const t = { id: 't1' }, s = { id: 's1', name: 'x' };
  A.porSpotNaViagem(t, s); A.porSpotNaViagem(t, Object.assign({}, s));
  assert.strictEqual(t._spots.length, 1);
});
