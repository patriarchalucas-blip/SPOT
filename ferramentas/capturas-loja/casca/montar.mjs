// Monta a pasta que o srv.js serve pra captura COM A CASCA:
//   1. tira do git o que está NO AR (origin/main): o site e o mobile/. A pasta
//      de trabalho costuma ter mudança aberta de outra sessão, e foto da loja
//      tem que ser do app que as pessoas têm;
//   2. compila a aba Você e a barra nativas (TelaViagens.js, BarraDeAbas.js,
//      os mesmos arquivos do iPhone) pro navegador, com react-native-web;
//   3. junta a página que empilha relógio, site e casca (index.html).
// Uso, da raiz do projeto:  node ferramentas/capturas-loja/casca/montar.mjs
// Imprime a pasta montada. REF=<commit ou ramo> troca a origem.
import { build } from 'esbuild';
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '../../..');
const REF = process.env.REF || 'origin/main';
const pasta = path.join(os.tmpdir(), 'spot-captura');

fs.rmSync(pasta, { recursive: true, force: true });
fs.mkdirSync(path.join(pasta, '__casca'), { recursive: true });
execSync('git archive ' + REF + ' | tar -x -C "' + pasta + '"', { cwd: raiz, stdio: 'inherit' });

const stub = (n) => path.join(aqui, 'stubs', n);
await build({
  entryPoints: [path.join(aqui, 'entrada.jsx')], bundle: true, format: 'iife',
  outfile: path.join(pasta, '__casca/casca.js'),
  loader: { '.js': 'jsx' },
  // `.web.js` primeiro: é como o react-native-svg entrega a versão de navegador.
  resolveExtensions: ['.web.js', '.web.jsx', '.web.ts', '.web.tsx', '.js', '.jsx', '.ts', '.tsx', '.json'],
  nodePaths: [path.join(aqui, 'node_modules')],
  alias: {
    '@casca': path.join(pasta, 'mobile'),
    'react-native': stub('rn.js'),
    'react-native-safe-area-context': stub('safe-area.js'),
    'expo-blur': stub('blur.js'),
    'expo-updates': stub('updates.js'),
    'react-native-maps': stub('maps.js'),
    '@react-native/assets-registry/registry': stub('assets.js'),
  },
  define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', global: 'window' },
  logLevel: 'warning',
});
for (const f of fs.readdirSync(path.join(pasta, 'mobile/assets/fontes'))) {
  fs.copyFileSync(path.join(pasta, 'mobile/assets/fontes', f), path.join(pasta, '__casca', f));
}
fs.copyFileSync(path.join(aqui, 'index.html'), path.join(pasta, '__casca/index.html'));
console.log(pasta);
