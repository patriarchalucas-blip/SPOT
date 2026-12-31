const { test } = require('node:test');
const assert = require('node:assert');
const { app, trocar } = require('./_ajuda.js');

// 01/12 (divulgação): quando o serviço de e-mail chega ao teto do dia, o
// Supabase devolve "Error sending confirmation email" e isso ia cru pra tela.
test('erro de envio de e-mail vira frase com saída pelo Apple/Google', () => {
  const A = app();
  for (const m of ['Error sending confirmation email', 'Error sending recovery email', 'Error sending magic link email']) {
    assert.match(A.traduzirErroAuth(m), /Apple ou o Google/);
  }
  assert.strictEqual(A.traduzirErroAuth('Invalid login credentials'), 'E-mail ou senha errados.');
});

// 30/12: "Esqueci a senha" diz a verdade. A tia do Lucas tinha conta do Google
// (sem senha) e ficou esperando um link que nunca ia sair; o app respondia
// "Link enviado" pra qualquer e-mail. Agora o servidor diz por onde a conta
// entra (/api/como-entra) e a folha fala isso.
async function comFolha(A, como, fazer) {
  const campos = { authEmail: { value: ' tia@empresa.com ' }, authPassword: { value: 'senha1234' } };
  const getAntes = A.document.getElementById, fetchAntes = A.fetch;
  A.document.getElementById = (id) => campos[id] || getAntes(id);
  const visto = { erros: [], avisos: [], pedidos: [], links: 0 };
  A.fetch = (url, o) => {
    visto.pedidos.push({ url: String(url), corpo: o && o.body });
    if (como === 'rede') return Promise.reject(new Error('Load failed'));
    if (como === 'fora') return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ como }) });
  };
  A.__recuperar = () => { visto.links++; return Promise.resolve({ error: null }) };
  A.__entrar = () => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } });
  A.avaliar('sb.auth.resetPasswordForEmail=__recuperar;sb.auth.signInWithPassword=__entrar;authMode="signin"');
  const desfaz = [
    trocar(A, 'showAuthErr', (m) => { visto.erros.push(A.traduzirErroAuth(m)) }),
    trocar(A, 'toast', (t, s) => { visto.avisos.push(s) }),
    trocar(A, 'hideAuthErr', () => {})
  ];
  try { await fazer(visto) } finally {
    desfaz.forEach((d) => d());
    A.document.getElementById = getAntes; A.fetch = fetchAntes;
  }
  return visto;
}

test('esqueci a senha: conta do Google ou da Apple diz por onde entra e NÃO manda link', async () => {
  const A = app();
  for (const [como, frase] of [['google', /entra com o Google/], ['apple', /entra com a Apple/]]) {
    const v = await comFolha(A, como, () => A.pedirRecuperacao());
    assert.match(v.erros[0], frase);
    assert.strictEqual(v.links, 0, como + ': não há senha pra recuperar');
    assert.strictEqual(v.avisos.length, 0, 'nada de "Link enviado"');
    assert.strictEqual(v.pedidos[0].url, '/api/como-entra');
    assert.strictEqual(JSON.parse(v.pedidos[0].corpo).email, 'tia@empresa.com');
  }
});

test('esqueci a senha: e-mail sem conta diz que não achou', async () => {
  const v = await comFolha(app(), 'sem_conta', () => app().pedirRecuperacao());
  assert.match(v.erros[0], /Não achei conta com esse e-mail/);
  assert.strictEqual(v.links, 0);
  assert.strictEqual(v.avisos.length, 0);
});

test('esqueci a senha: conta com senha manda o link e afirma que saiu', async () => {
  const v = await comFolha(app(), 'senha', () => app().pedirRecuperacao());
  assert.strictEqual(v.links, 1);
  assert.match(v.avisos[0], /Chega em instantes/);
  assert.strictEqual(v.erros.length, 0);
});

test('esqueci a senha: sem resposta do servidor vale o jeito antigo, que não afirma nada', async () => {
  for (const como of ['nao_sei', 'rede', 'fora', 'palavra_nova']) {
    const v = await comFolha(app(), como, () => app().pedirRecuperacao());
    assert.strictEqual(v.links, 1, como + ': o link é pedido do mesmo jeito');
    assert.match(v.avisos[0], /Se existir conta/, como);
    assert.strictEqual(v.erros.length, 0, como);
  }
});

test('entrar: senha recusada em conta do Google diz por onde entra; nas outras, a frase de sempre', async () => {
  const A = app();
  let v = await comFolha(A, 'google', () => A.handleAuth());
  assert.match(v.erros[0], /entra com o Google/);
  for (const como of ['senha', 'sem_conta', 'rede']) {
    v = await comFolha(A, como, () => A.handleAuth());
    assert.strictEqual(v.erros[0], 'E-mail ou senha errados.', como);
  }
});

// A tia, avisada de que era "com o Google", escolheu o Gmail pessoal e abriu a
// TERCEIRA conta. Com o quadrado aceso, o e-mail do campo vai como dica.
test('entrar com o Google aceso leva o e-mail da conta como dica; fora disso, nada', () => {
  const A = app();
  const getAntes = A.document.getElementById, qsAntes = A.document.querySelector;
  A.document.getElementById = (id) => (id === 'authEmail' ? { value: ' tia@empresa.com ' } : getAntes(id));
  try {
    A.document.querySelector = () => ({});
    assert.deepStrictEqual(JSON.parse(JSON.stringify(A.dicaDaContaGoogle('google'))), { queryParams: { login_hint: 'tia@empresa.com' } });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(A.dicaDaContaGoogle('apple'))), {});
    A.document.querySelector = () => null;
    assert.deepStrictEqual(JSON.parse(JSON.stringify(A.dicaDaContaGoogle('google'))), {}, 'quadrado apagado: a pessoa escolhe a conta');
  } finally { A.document.getElementById = getAntes; A.document.querySelector = qsAntes }
});
