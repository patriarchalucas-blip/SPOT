// ÍCONES DO APP EM IMAGEM, PRO WIDGET DO iPHONE (21/12/2026).
//
// O widget não desenha caminho livre (só forma pronta e símbolo do sistema),
// então os ícones do app entram nele como imagem. Pra não existir uma terceira
// cópia dos desenhos, este script LÊ os caminhos do `ICONS` do index.html (a
// fonte de sempre) e grava cada um em PNG, no traço do site (1.8, ponta
// redonda, sem preenchimento) e na cor do destaque.
//
//   node ferramentas/icones-do-widget.mjs
//
// Sai em mobile/assets/widget/<nome>@2x.png e @3x.png (24 pontos). Quem põe
// esses arquivos dentro da extensão é o plugin mobile/plugins/recursos-do-widget.cjs.
// Mudou um ícone no site ou a cor do destaque: rodar de novo e subir os PNG.

import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, carregarPuppeteer, acharChrome } from './_base-de-teste.mjs';

// nome no widget → nome no ICONS do site
export const ICONES_DO_WIDGET = {
  'spot-voce': 'user',
  'spot-hotspots': 'fire',
  'spot-explorar': 'search',
  'spot-listas': 'grade',
  'spot-pin': 'pin',
  'spot-cidade': 'city',
  'spot-pais': 'globe',
};
const PONTOS = 24;
const COR = '#F2EDE3'; // --green do :root (o único destaque)

export function lerIcones(html) {
  const bloco = html.slice(html.indexOf('const ICONS={'));
  const achados = {};
  for (const nome of new Set(Object.values(ICONES_DO_WIDGET))) {
    const m = bloco.match(new RegExp('\\n' + nome + ":'([^'\\n]+)'"));
    if (!m) throw new Error('Não achei o ícone "' + nome + '" no ICONS do index.html.');
    achados[nome] = m[1];
  }
  return achados;
}

async function gerar() {
  const icones = lerIcones(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
  const saida = path.join(RAIZ, 'mobile', 'assets', 'widget');
  fs.mkdirSync(saida, { recursive: true });
  const puppeteer = carregarPuppeteer();
  const navegador = await puppeteer.launch({ executablePath: acharChrome() });
  try {
    for (const escala of [2, 3]) {
      const pagina = await navegador.newPage();
      await pagina.setViewport({ width: PONTOS, height: PONTOS, deviceScaleFactor: escala });
      for (const [nome, doSite] of Object.entries(ICONES_DO_WIDGET)) {
        await pagina.setContent(
          '<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="' + PONTOS + '" height="' + PONTOS +
          '" viewBox="0 0 24 24" fill="none" stroke="' + COR + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">' +
          icones[doSite] + '</svg></body>'
        );
        await pagina.screenshot({ path: path.join(saida, nome + '@' + escala + 'x.png'), omitBackground: true, clip: { x: 0, y: 0, width: PONTOS, height: PONTOS } });
      }
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
  console.log('Ícones do widget gravados em mobile/assets/widget/ (' + Object.keys(ICONES_DO_WIDGET).length + ' × 2 tamanhos).');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  gerar().catch((e) => { console.error(e.message); process.exit(1); });
}
