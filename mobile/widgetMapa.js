// O MAPA DO WIDGET: o que desenhar (21/12/2026; o Lucas escolheu "só o mapa").
//
// O widget médio mostra o mundo; o pequeno, que é quadrado, mostra o LADO DO
// MUNDO ONDE A PESSOA MORA. O mapa tem a altura de um quadrado e cabe em três
// janelas quadradas lado a lado: a da esquerda pega as Américas inteiras, a do
// meio a Europa e a África, a da direita a Ásia e a Oceania. Vale a janela
// que pega mais do pedaço de terra onde a casa fica (terraDe). São medidas e
// vizinhanças tiradas do próprio mapa, não uma lista de países por continente.
//
// Aqui só conta e geometria, sem React Native: o teste roda no Node
// (tests/widget.test.mjs) e o ensaio desenha exatamente estas camadas.

// Sem a Antártida, como no mapa da Você.
const ehMapa = (p) => !/antarct/i.test(p.n);

// A caixa [x, y, largura, altura] de um caminho ("M1,2L3,4...").
export function caixaDoCaminho(d) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const r = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
  let m;
  while ((m = r.exec(d))) {
    const x = +m[1], y = +m[2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return x0 === Infinity ? null : [x0, y0, x1 - x0, y1 - y0];
}

// A caixa do mundo desenhado, com 2 de folga pra o halo não cortar na borda.
export function quadroDoMundo(paises) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paises.filter(ehMapa)) {
    const c = caixaDoCaminho(p.d);
    if (!c) continue;
    x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]);
    x1 = Math.max(x1, c[0] + c[2]); y1 = Math.max(y1, c[1] + c[3]);
  }
  return [Math.floor(x0) - 2, Math.floor(y0) - 2, Math.ceil(x1 - x0) + 4, Math.ceil(y1 - y0) + 4];
}

// As três janelas quadradas do mapa: esquerda, meio, direita.
export function janelasDoMundo(quadro) {
  const [x, y, w, h] = quadro;
  return [
    [x, y, h, h],
    [x + (w - h) / 2, y, h, h],
    [x + w - h, y, h, h],
  ];
}

// Os países ligados POR TERRA ao país `nome` (ele incluído): o pedaço de terra
// onde a pessoa mora. Dois países são vizinhos quando os contornos têm um ponto
// em comum (a fronteira é o mesmo traço nos dois). As Américas saem inteiras,
// do Canadá à Argentina; ilha fica sozinha; Europa, Ásia e África saem juntas.
export function terraDe(paises, nome) {
  const mapa = paises.filter(ehMapa);
  const grupo = mapa.map((_, i) => i);
  const raiz = (i) => { while (grupo[i] !== i) { grupo[i] = grupo[grupo[i]]; i = grupo[i]; } return i; };
  const dono = new Map();
  const r = /-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g;
  mapa.forEach((p, i) => {
    for (const ponto of p.d.match(r) || []) {
      const outro = dono.get(ponto);
      if (outro === undefined) dono.set(ponto, i);
      else if (raiz(outro) !== raiz(i)) grupo[raiz(i)] = raiz(outro);
    }
  });
  const eu = mapa.findIndex((p) => p.n === nome);
  if (eu < 0) return [];
  return mapa.filter((_, i) => raiz(i) === raiz(eu)).map((p) => p.n);
}

// A janela do widget pequeno. `casa`: { x, pais } no mapa, ou null.
//   1. com o país de casa: a janela que pega mais da TERRA onde ele fica
//      (quem mora no Brasil vê as Américas, não o Atlântico com a África);
//   2. a terra não cabe em janela nenhuma (Europa-Ásia-África), cabe em mais de
//      uma, ou não há país: a janela de centro mais perto da casa;
//   3. sem casa: a janela com mais países visitados; sem nenhum, a do meio.
export function janelaDeCasa(quadro, paises, visitados, casa) {
  const janelas = janelasDoMundo(quadro);
  const centro = (j) => j[0] + j[2] / 2;
  const maisPerto = (lista, x) => lista.reduce((a, j) => (Math.abs(centro(j) - x) < Math.abs(centro(a) - x) ? j : a));
  const casaX = casa && typeof casa.x === 'number' && isFinite(casa.x) ? casa.x : null;

  if (casa && casa.pais) {
    // Quanto da terra de casa cada janela pega, medido pedaço por pedaço (cada
    // ilha e cada continente é um contorno): as ilhas do Alasca cruzam a borda
    // do mapa e reaparecem do outro lado, e pela caixa do PAÍS as Américas
    // pareceriam ocupar o mundo inteiro.
    const terra = new Set(terraDe(paises, casa.pais));
    const pega = janelas.map(() => 0);
    let toda = 0;
    for (const p of paises) {
      if (!terra.has(p.n)) continue;
      for (const pedaco of p.d.split('M')) {
        const c = pedaco && caixaDoCaminho(pedaco);
        if (!c || !c[2] || !c[3]) continue;
        toda += c[2] * c[3];
        janelas.forEach((j, i) => {
          pega[i] += Math.max(0, Math.min(c[0] + c[2], j[0] + j[2]) - Math.max(c[0], j[0])) * c[3];
        });
      }
    }
    // A terra CABE numa janela (quase toda dentro dela): é essa. Cabendo em
    // mais de uma (ilha na sobreposição), ou em nenhuma (Europa-Ásia-África),
    // decide a casa, logo abaixo.
    const cabe = janelas.filter((_, i) => toda > 0 && pega[i] >= toda * 0.9);
    if (cabe.length === 1) return cabe[0];
    if (cabe.length > 1 && casaX !== null) return maisPerto(cabe, casaX);
  }
  if (casaX !== null) return maisPerto(janelas, casaX);

  const marcados = new Set(visitados || []);
  const conta = janelas.map((j) => paises.filter((p) => {
    if (!marcados.has(p.n)) return false;
    const c = caixaDoCaminho(p.d);
    const cx = c ? c[0] + c[2] / 2 : NaN;
    return cx >= j[0] && cx <= j[0] + j[2];
  }).length);
  const maior = Math.max(...conta);
  return maior > 0 ? janelas[conta.indexOf(maior)] : janelas[1];
}

// As camadas do desenho, na ordem: a terra, o halo dos visitados (duas voltas,
// como no mapa "vivo" da Você) e os visitados por cima. Cada camada é
// { d, preenche, traco, largura, opacidade }.
export function camadasDoMapa(paises, visitados, cores) {
  const marcados = new Set(visitados || []);
  const mapa = paises.filter(ehMapa);
  const terra = mapa.filter((p) => !marcados.has(p.n));
  const vistos = mapa.filter((p) => marcados.has(p.n));
  return [
    ...terra.map((p) => ({ d: p.d, preenche: cores.terra, traco: cores.fundo, largura: 0.5, opacidade: 1 })),
    ...vistos.map((p) => ({ d: p.d, preenche: 'none', traco: cores.visitado, largura: 5.5, opacidade: 0.22 })),
    ...vistos.map((p) => ({ d: p.d, preenche: 'none', traco: cores.visitado, largura: 2.4, opacidade: 0.45 })),
    ...vistos.map((p) => ({ d: p.d, preenche: cores.visitado, traco: cores.fundo, largura: 0.5, opacidade: 1 })),
  ];
}

// Muda quando o desenho tem que ser refeito: outros países, outra janela, ou
// uma versão nova do desenho (subir o número ao mexer nas camadas ou nas cores).
const VERSAO_DO_DESENHO = 1;
export function assinaturaDoMapa(visitados, janela) {
  const nomes = [...new Set(visitados || [])].sort().join('|');
  return 'v' + VERSAO_DO_DESENHO + ':' + (janela ? Math.round(janela[0]) : '') + ':' + nomes;
}
