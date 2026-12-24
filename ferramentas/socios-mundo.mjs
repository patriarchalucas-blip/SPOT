// Gera /socios-mundo.json: os contornos do mundo pro mapa da Central dos
// sócios (24/12/2026), já com o nome de cada país como o app escreve.
//
// De onde vem: os contornos são os do mapa nativo (mobile/mundo.js, Natural
// Earth 50m já projetado em 800x420); o nome em português → nome do contorno
// é a tabela de países do index.html (campo `geo`). Juntar aqui evita carregar
// d3 + topojson (700 KB) numa página que só quer pintar países.
//
//   node ferramentas/socios-mundo.mjs
//
// Entrou país novo no app? Rode de novo (tests/socios-pulso.test.mjs avisa).
import { readFileSync, writeFileSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);

export function tabelaDoApp(html) {
  const nomes = {};
  for (const m of html.matchAll(/name:'((?:[^'\\]|\\.)+)',region:'[^']*',geo:(?:'((?:[^'\\]|\\.)+)'|"([^"]+)")/g)) {
    nomes[m[1].replace(/\\'/g, "'")] = (m[2] || m[3]).replace(/\\'/g, "'");
  }
  return nomes;
}

export function montar(html, mundoJs) {
  const PAISES = JSON.parse(mundoJs.match(/export const PAISES=(\[.*\]);?\s*$/s)[1]);
  const [, larg, alt] = mundoJs.match(/LARGURA=(\d+);[\s\S]*?ALTURA=(\d+);/);
  const nomes = tabelaDoApp(html);
  const contornos = {};
  for (const p of PAISES) if (p.n !== 'Antarctica') contornos[p.n] = p.d;
  return { larg: +larg, alt: +alt, quadro: '18 22 764 330', nomes, contornos };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const m = montar(readFileSync(new URL('index.html', raiz), 'utf8'), readFileSync(new URL('mobile/mundo.js', raiz), 'utf8'));
  writeFileSync(new URL('socios-mundo.json', raiz), JSON.stringify(m) + '\n');
  const semContorno = Object.entries(m.nomes).filter(([, geo]) => !m.contornos[geo]).map(([pt]) => pt);
  console.log('socios-mundo.json:', Object.keys(m.nomes).length, 'países do app,', Object.keys(m.contornos).length, 'contornos');
  console.log('sem contorno (contam, mas não acendem):', semContorno.join(', ') || 'nenhum');
}
