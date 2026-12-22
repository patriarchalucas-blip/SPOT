// WIDGETS DA TELA DE INÍCIO: a porta de entrada da casca (21/12/2026).
//
// O widget depende de bibliotecas nativas (`expo-widgets`, `@expo/ui`) que só
// existem a partir da build 1.0.6. Este código também chega por EAS Update em
// quem ainda está numa build anterior, e lá carregar essas bibliotecas
// derrubaria o app. Então, como no mapa de ruas (MapaDeRuas.js), o arquivo dos
// desenhos (widgetDesenhos.js) só é carregado quando o APARELHO tem a versão certa.

import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

const VERSAO_COM_WIDGETS = [1, 0, 6];
function versaoMinima(v, min) {
  const p = String(v || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < min.length; i++) {
    if ((p[i] || 0) !== min[i]) return (p[i] || 0) > min[i];
  }
  return true;
}
// runtimeVersion é a do APARELHO (a build instalada), não a do update.
export const temWidgets = Platform.OS === 'ios' &&
  (Updates.runtimeVersion ? versaoMinima(Updates.runtimeVersion, VERSAO_COM_WIDGETS) : __DEV__);

// Carregado uma vez, e só no aparelho que tem a biblioteca.
let desenhos;
function carregar() {
  if (!temWidgets) return null;
  if (desenhos === undefined) {
    try { desenhos = require('./widgetDesenhos') } catch { desenhos = null }
  }
  return desenhos;
}

// O componente que gera a imagem do mapa pro widget (GeradorDoMapa.js), ou
// null em aparelho sem a biblioteca. O App só desenha se existir.
function carregarGerador() {
  if (!temWidgets) return null;
  try { return require('./GeradorDoMapa').default } catch { return null }
}
export const GeradorDoMapa = carregarGerador();

// Sair ou excluir a conta (22/12): o widget do mapa não pode ficar com os
// países da conta anterior num celular emprestado. Sem mapa, ele volta à Trilha.
export function limparMapaDoWidget() {
  const m = carregar();
  if (!m) return;
  try { m.mostrarMapaNoWidget({}); } catch {}
}

// Chamado quando o app abre e quando a língua muda: sem isto a extensão não
// tem desenho nenhum pra mostrar (o widget fica vazio até o app abrir uma vez
// depois de instalado). Nunca derruba o app.
export function atualizarWidgets(t) {
  const m = carregar();
  if (!m) return;
  try {
    m.atualizarDesenhos({
      pergunte: t('Pergunte ao SpotAI'),
      adicionar: t('Adicionar'),
      adicionarSpot: t('Adicionar spot'),
      spot: t('Spot'), spotSub: t('Um lugar'),
      cidade: t('Cidade'), cidadeSub: t('Onde já foi'),
      pais: t('País'), paisSub: t('Pinta o mapa'),
      voce: t('Você'), hotspots: t('Hotspots'), explorar: t('Explorar'), listas: t('Listas'),
    });
  } catch {}
}
