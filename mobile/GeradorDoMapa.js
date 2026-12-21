// O MAPA DO WIDGET VIRA IMAGEM AQUI (21/12/2026).
//
// O widget não desenha caminho livre, então o mapa entra nele como imagem. Quem
// gera é o próprio app: este componente monta o mapa (os mesmos contornos e as
// mesmas cores da aba Você) num canto invisível, pede ao `react-native-svg` o
// PNG, grava na pasta que o app divide com a extensão e avisa o widget.
//
// Roda uma vez por mudança: só quando os países visitados (ou a casa) não são
// os que já estão no widget. Espera o app assentar antes de montar: são dois
// mapas inteiros, e a abertura do app não pode pagar por isso.
//
// SÓ CARREGAR POR widgets.js: puxa `expo-widgets`, que só existe a partir da
// build 1.0.6.
//
// Não visto rodando num iPhone. Se qualquer passo falhar (a imagem não sair,
// a gravação recusar), o widget fica como estava: com o mapa anterior ou, na
// primeira vez, com a Trilha.

import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import { BASE, GREEN, MAP_LAND } from './cores';
import { PAISES } from './mundo';
import { paisNoPonto } from './acharPais';
import { projetar } from './rotulos';
import { assinaturaDoMapa, camadasDoMapa, janelaDeCasa, quadroDoMundo } from './widgetMapa';
import { mapaNoWidget, mostrarMapaNoWidget } from './widgetDesenhos';

const CORES = { fundo: BASE, terra: MAP_LAND, visitado: GREEN };
// Em pontos: o maior widget médio tem 364 de largura e o maior pequeno, 170.
// A imagem sai na densidade da tela (3×), então sobra nitidez.
const LARGURA_DO_MUNDO = 364;
const LADO_DO_RECORTE = 170;
const ESPERA_PRA_COMECAR = 2500; // o app abriu e os dados chegaram: deixa assentar
const ESPERA_PRA_FOTOGRAFAR = 700; // os dois mapas montados e desenhados

let quadro; // a caixa do mundo: calculada uma vez, só quando precisa
const oQuadro = () => (quadro = quadro || quadroDoMundo(PAISES));

// O que o widget deve mostrar pra estes dados da aba Você.
function planoPara(dados) {
  if (!dados || !Array.isArray(dados.mapa)) return null;
  const casa = (Array.isArray(dados.cidadesNoMapa) ? dados.cidadesNoMapa : []).find((c) => c && c.casa);
  // Onde a casa fica no mapa e em que país (com folga: cidade de costa cai no mar).
  let ondeMora = null;
  if (casa && typeof casa.lng === 'number' && typeof casa.lat === 'number') {
    const [x, y] = projetar(casa.lng, casa.lat);
    ondeMora = { x, pais: paisNoPonto(PAISES, x, y, 6) };
  }
  const janela = janelaDeCasa(oQuadro(), PAISES, dados.mapa, ondeMora);
  return { visitados: dados.mapa, janela, assinatura: assinaturaDoMapa(dados.mapa, janela) };
}

function Desenho({ caixa, largura, altura, camadas, aoNascer }) {
  return (
    <Svg ref={aoNascer} width={largura} height={altura} viewBox={caixa.join(' ')}>
      {camadas.map((c, i) => (
        <Path key={i} d={c.d} fill={c.preenche} stroke={c.traco} strokeWidth={c.largura} strokeOpacity={c.opacidade} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

// O PNG de um <Svg> montado, em base64 (sem as quebras de linha que o iOS põe).
const fotografar = (svg, largura, altura) => new Promise((ok, erro) => {
  if (!svg || !svg.toDataURL) { erro(new Error('sem svg')); return; }
  svg.toDataURL((b64) => (b64 ? ok(String(b64).replace(/\s/g, '')) : erro(new Error('sem imagem'))), { width: largura, height: altura });
});

function gravar(nome, base64) {
  const arquivo = new File(widgetsDirectory, nome);
  if (!arquivo.exists) arquivo.create();
  arquivo.write(base64, { encoding: 'base64' });
  return arquivo.uri;
}

export default function GeradorDoMapa({ dados }) {
  const plano = React.useMemo(() => planoPara(dados), [dados]);
  const assinatura = plano ? plano.assinatura : '';
  const [gerando, setGerando] = React.useState(null);
  const mundoRef = React.useRef(null);
  const recorteRef = React.useRef(null);

  // Dados novos: confere se o widget já tem este mapa. Só então monta.
  React.useEffect(() => {
    if (!plano || !widgetsDirectory) return undefined;
    let vivo = true;
    const espera = setTimeout(() => {
      mapaNoWidget().then((atual) => {
        if (vivo && atual !== plano.assinatura) setGerando(plano);
      }).catch(() => {});
    }, ESPERA_PRA_COMECAR);
    return () => { vivo = false; clearTimeout(espera); };
    // `plano` muda junto com a assinatura: é ela que decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura]);

  // Montou: fotografa os dois, grava, avisa o widget e desmonta.
  React.useEffect(() => {
    if (!gerando) return undefined;
    let vivo = true;
    const q = oQuadro();
    const espera = setTimeout(async () => {
      try {
        const mundo = await fotografar(mundoRef.current, LARGURA_DO_MUNDO, (LARGURA_DO_MUNDO * q[3]) / q[2]);
        const recorte = await fotografar(recorteRef.current, LADO_DO_RECORTE, LADO_DO_RECORTE);
        if (!vivo) return;
        mostrarMapaNoWidget({
          mundo: gravar('mapa-mundo.png', mundo),
          recorte: gravar('mapa-recorte.png', recorte),
          assinatura: gerando.assinatura,
        });
      } catch {
        // Fica como estava; tenta de novo na próxima abertura do app.
      } finally {
        if (vivo) setGerando(null);
      }
    }, ESPERA_PRA_FOTOGRAFAR);
    return () => { vivo = false; clearTimeout(espera); };
  }, [gerando]);

  const camadas = React.useMemo(() => (gerando ? camadasDoMapa(PAISES, gerando.visitados, CORES) : null), [gerando]);
  if (!gerando || !camadas) return null;
  const q = oQuadro();
  // Na tela (fora dela o React Native pode nem montar), mas invisível e sem toque.
  return (
    <View pointerEvents="none" collapsable={false} style={{ position: 'absolute', left: 0, top: 0, opacity: 0, zIndex: -1 }}>
      <Desenho aoNascer={mundoRef} caixa={q} largura={LARGURA_DO_MUNDO} altura={(LARGURA_DO_MUNDO * q[3]) / q[2]} camadas={camadas} />
      <Desenho aoNascer={recorteRef} caixa={gerando.janela} largura={LADO_DO_RECORTE} altura={LADO_DO_RECORTE} camadas={camadas} />
    </View>
  );
}
