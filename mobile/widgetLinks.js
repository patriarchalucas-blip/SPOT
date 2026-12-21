// TOQUE NO WIDGET DA TELA DE INÍCIO (21/12/2026).
//
// O widget do SpotAI abre o app por dois endereços do esquema próprio:
//   spot://spotai  → abre o SpotAI
//   spot://mais    → abre a folha do "+" (Spot · Cidade · País)
// Os dois estão ESCRITOS dentro do desenho do widget (WidgetSpotAI.js), que
// não enxerga nada de fora da própria função. Mudou aqui, mude lá.
//
// Arquivo sem nada de React Native de propósito: o teste roda no Node
// (tests/widget.test.mjs).
export function acaoDoWidget(url) {
  const m = String(url || '').match(/^spot:\/\/(spotai|mais)\/?$/i);
  return m ? m[1].toLowerCase() : '';
}

// O que a casca manda o SITE fazer. Como toda ação, quem executa é o site.
export function comandoDoWidget(acao) {
  if (acao === 'spotai') return 'window.abrirSpotAI && window.abrirSpotAI();true;';
  if (acao === 'mais') return "window.irParaAba && window.irParaAba('mais');true;";
  return '';
}

// O site já pode receber a ação? `site` é o que a casca ouviu na última
// mensagem `tela`: { dentro: não está na tela de login, spotai: IA ligada }.
// App aberto pelo toque ainda está carregando e logando: a ação espera.
export function widgetPodeAgir(acao, site) {
  if (!site || !site.dentro) return false;
  return acao === 'spotai' ? !!site.spotai : acao === 'mais';
}
