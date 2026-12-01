const { test } = require('node:test');
const assert = require('node:assert');
const { app } = require('./_ajuda.js');

// 01/12 (divulgação): quando o serviço de e-mail chega ao teto do dia, o
// Supabase devolve "Error sending confirmation email" e isso ia cru pra tela.
test('erro de envio de e-mail vira frase com saída pelo Apple/Google', () => {
  const A = app();
  for (const m of ['Error sending confirmation email', 'Error sending recovery email', 'Error sending magic link email']) {
    assert.match(A.traduzirErroAuth(m), /Apple ou o Google/);
  }
  assert.strictEqual(A.traduzirErroAuth('Invalid login credentials'), 'E-mail ou senha errados.');
});
