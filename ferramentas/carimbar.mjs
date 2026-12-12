// CARIMBO DE VERSÃO dos pedaços do app (12/12/2026).
//
// O app está saindo do index.html aos poucos, uma tela por vez, pra arquivos em
// app/ (ver "Dívida técnica" no CLAUDE.md). Duas coisas supõem arquivo único:
//
//   - o iPhone recarrega sozinho quando /api/versao muda, e ela é a impressão
//     digital SÓ de "/" (o index.html). Tela mudada em app/x.js não mudaria nada;
//   - o celular guarda o que baixou. app/x.js com o mesmo endereço pode vir velho.
//
// A saída: o index.html carrega cada pedaço como /app/x.js?v=<impressão do
// arquivo>. Mudou o pedaço → muda o ?v → muda o index.html → a versão muda, o
// iPhone recarrega e baixa o endereço novo. Sem build: só este carimbo.
//
//   node ferramentas/carimbar.mjs            atualiza os ?v= do index.html
//   node ferramentas/carimbar.mjs --conferir só diz se algum está velho (sai 1)
//
// O teste tests/pedacos.test.js reprova carimbo velho, então o antes-de-subir
// (e o CI) pegam o esquecimento.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = path.join(RAIZ, 'index.html');
// Mesmo cálculo do teste: sem \r, porque o Windows guarda CRLF e o git/CI, LF.
export const PEDACO = /(\/app\/[a-z0-9-]+\.(?:js|css))\?v=([0-9a-f]*)/g;
export const impressao = (arquivo) =>
  crypto.createHash('sha256').update(fs.readFileSync(arquivo, 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 10);

const conferir = process.argv.includes('--conferir');
const html = fs.readFileSync(INDEX, 'utf8');
const velhos = [];
const novo = html.replace(PEDACO, (tudo, rota, v) => {
  const arquivo = path.join(RAIZ, rota);
  if (!fs.existsSync(arquivo)) { console.error('falta o arquivo ' + rota); process.exit(1) }
  const certo = impressao(arquivo);
  if (certo !== v) velhos.push(rota);
  return rota + '?v=' + certo;
});
if (!velhos.length) { console.log('Carimbos em dia.'); process.exit(0) }
if (conferir) { console.error('Carimbo velho: ' + velhos.join(', ') + '\nRode: node ferramentas/carimbar.mjs'); process.exit(1) }
fs.writeFileSync(INDEX, novo);
console.log('Carimbado: ' + velhos.join(', '));
