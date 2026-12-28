// O app na largura dos Androids (28/12/2026).
//
//   node ferramentas/pente-largura.mjs            → 360 e 320 contra 390
//   node ferramentas/pente-largura.mjs 360        → só uma
//
// Roda o pente-fino (as mesmas telas, o mesmo banco falso) na largura do
// iPhone e nas estreitas, e diz o que SÓ a tela estreita tem: botão que quebra
// em duas linhas, fileira que desmonta, coisa que passa da borda, texto
// cortado. Os prints ficam em %TEMP%/pente-<largura>-<passo>.png.
// Sai com 1 se achar algo. Não entra no antes-de-subir: leva o triplo do tempo.
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { RAIZ } from './_base-de-teste.mjs';
import { comparar } from './_medir-layout.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const BASE = 390;
const pedidas = process.argv.slice(2).map(Number).filter(Boolean);
const LARGURAS = pedidas.length ? pedidas : [360, 320];

const porta = await new Promise((ok) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const servidor = spawn(process.execPath, [path.join(aqui, 'antes-de-subir.mjs'), '--servidor', '--porta=' + porta], { cwd: RAIZ, stdio: 'ignore' });
const fechar = () => { try { servidor.kill(); } catch (e) {} };
process.on('exit', fechar);
await new Promise((r) => setTimeout(r, 1500));

function rodar(larg) {
  const arq = path.join(os.tmpdir(), 'pente-medidas-' + larg + '.json');
  const r = spawnSync(process.execPath, [path.join(aqui, 'pente-fino.mjs')], { cwd: RAIZ, encoding: 'utf8',
    env: Object.assign({}, process.env, { SPOT_SITE: 'http://localhost:' + porta, LARGURA: String(larg), MEDIR: arq }) });
  const erros = (r.stdout.match(/ERROS \((\d+)\)/) || [])[1];
  console.log('largura ' + larg + ': ' + (erros === undefined ? 'o pente-fino não terminou' : 'ERROS (' + erros + ')'));
  if (erros !== '0') console.log(r.stdout.split('\n').slice(-12).join('\n'), r.stderr.slice(-600));
  return JSON.parse(fs.readFileSync(arq, 'utf8'));
}

const base = rodar(BASE);
let total = 0;
for (const larg of LARGURAS) {
  const achados = comparar(base, rodar(larg));
  console.log('\n━━━ ' + larg + ' pontos: ' + achados.length + ' passo(s) com diferença ━━━');
  for (const a of achados) { total += a.novo.length; console.log('\n' + a.passo + '  (' + a.tela + ')'); a.novo.forEach((n) => console.log('   · ' + n)); }
}
console.log('\nDIFERENÇAS (' + total + ')');
fechar();
process.exit(total ? 1 : 0);
