// TOQUE NOS WIDGETS DA TELA DE INÍCIO (21/12/2026).
//
// Os widgets abrem o app por endereços do esquema próprio:
//   spot://spotai          → abre o SpotAI
//   spot://mais            → abre a folha do "+" (Spot · Cidade · País)
//   spot://novo/<o quê>    → já entra num dos três da folha: spot, cidades, paises
//   spot://aba/<aba>       → vai pra uma aba: dashboard (Você), hotspots, explore, listas
// Todos estão ESCRITOS dentro dos desenhos (widgetDesenhos.js), que não
// enxergam nada de fora da própria função. Mudou aqui, mude lá.
//
// A ação é sempre um nome de LISTA FIXA: nada do endereço vira código.
//
// Arquivo sem nada de React Native de propósito: o teste roda no Node
// (tests/widget.test.mjs).
const ABAS = ['dashboard', 'hotspots', 'explore', 'listas'];
const NOVOS = ['spot', 'cidades', 'paises'];

// 'spotai' | 'mais' | 'novo:<o quê>' | 'aba:<aba>' | '' (não é do widget)
export function acaoDoWidget(url) {
  const m = String(url || '').match(/^spot:\/\/(spotai|mais|novo\/[a-z]+|aba\/[a-z]+)\/?$/i);
  if (!m) return '';
  const [tipo, valor] = m[1].toLowerCase().split('/');
  if (tipo === 'novo') return NOVOS.includes(valor) ? 'novo:' + valor : '';
  if (tipo === 'aba') return ABAS.includes(valor) ? 'aba:' + valor : '';
  return tipo;
}

// A aba pedida, quando a ação é de aba: quem troca de aba é a casca
// (`trocarDeAba`), que também pede os dados da aba nativa.
export function abaDoWidget(acao) {
  const m = String(acao || '').match(/^aba:([a-z]+)$/);
  return m && ABAS.includes(m[1]) ? m[1] : '';
}

// O que a casca manda o SITE fazer. Como toda ação, quem executa é o site.
export function comandoDoWidget(acao) {
  if (acao === 'spotai') return 'window.abrirSpotAI && window.abrirSpotAI();true;';
  if (acao === 'mais') return "window.irParaAba && window.irParaAba('mais');true;";
  const novo = String(acao || '').match(/^novo:([a-z]+)$/);
  if (novo && NOVOS.includes(novo[1])) return "window.adEscolher && window.adEscolher('" + novo[1] + "');true;";
  const aba = abaDoWidget(acao);
  if (aba) return "window.irParaAba && window.irParaAba('" + aba + "');true;";
  return '';
}

// O site já pode receber a ação? `site` é o que a casca ouviu na última
// mensagem `tela`: { dentro: não está na tela de login, spotai: IA ligada }.
// App aberto pelo toque ainda está carregando e logando: a ação espera.
export function widgetPodeAgir(acao, site) {
  if (!site || !site.dentro || !comandoDoWidget(acao)) return false;
  return acao === 'spotai' ? !!site.spotai : true;
}
