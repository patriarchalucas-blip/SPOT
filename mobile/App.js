// Casca nativa do Spot.
//
// O app continua sendo o mesmo index.html publicado no Cloudflare. Esta casca
// existe pra ele poder morar na App Store — e pra fazer as coisas que um site
// dentro de uma janela não faz bem.
//
// ATENÇÃO À REGRA 4.2 DA APPLE ("funcionalidade mínima"): app que é só um site
// embrulhado é reprovado. O que está aqui não é enfeite, é o que diferencia:
//
//   1. Link externo abre no app certo. Instagram, Google Maps e telefone saem
//      pro aplicativo nativo em vez de navegar por cima do Spot e prender o
//      usuário numa página sem botão de voltar. Isso também conserta um
//      problema real que existiria no site dentro da casca.
//   2. Tela de sem-conexão de verdade, com botão de tentar de novo, no lugar
//      da página de erro do navegador.
//   3. Compartilhar pela folha nativa do sistema.
//   4. Permissão de localização e de câmera pedidas pelo aparelho, com texto
//      em português explicando pra quê.
//   5. Área segura, barra de status e splash tratados nativamente.
//   6. Barra de abas NATIVA. A primeira coisa que o revisor toca já não é
//      HTML: o toque responde na hora, sem esperar o WebView. É também a
//      peça que permite migrar o resto tela por tela — com a navegação fora
//      da página, cada aba pode virar nativa no seu tempo.
//   7. Notificação no celular — pedido de amizade, lugar novo de um amigo,
//      comentário. É a coisa da lista da 4.2 que o navegador mais claramente
//      não faz, e a que resolve um problema real: hoje um pedido de amizade
//      fica parado até a pessoa abrir o app por acaso.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import BarraDeAbas, { espacoDaBarra } from './BarraDeAbas';
import TelaAmigos from './TelaAmigos';
import TelaExplorar from './TelaExplorar';
import TelaViagens from './TelaViagens';
import Abertura from './Abertura';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import * as Location from 'expo-location';
import { useFonts } from 'expo-font';
// Importar pela RAIZ do pacote arrasta a familia inteira pro aplicativo:
// 38 arquivos de fonte, quando os usados sao cinco. O caminho com o peso
// dentro traz so o arquivo pedido.
// UMA FAMILIA SO, igual ao site: Inter Tight. Fraunces e IBM Plex Mono sairam
// do app inteiro — eram 4 arquivos de fonte (479KB no pacote) que nenhuma tela
// referencia mais. A Cinzel fica: e o wordmark.
//
// Cada PESO e registrado como uma FAMILIA propria. No React Native, fontWeight
// nao combina com fontFamily de fonte carregada: no iOS ele e ignorado, e a
// familia registrada e que manda. Por isso 'Inter Tight SemiBold' e um nome,
// nao um peso.
// Redesenho 06/11: Archivo, igual ao site. Títulos e números na Archivo
// CONDENSADA (o font-stretch 68% do site). Arquivos estáticos tirados do
// Google Fonts (licença OFL), em assets/fontes: o pacote
// @expo-google-fonts/archivo não tem a largura condensada.
import { Cinzel_500Medium } from '@expo-google-fonts/cinzel/500Medium';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { BASE, INK, INK2, GREEN } from './cores';
import { t, definirIdioma } from './idioma';
import { atualizarWidgets, GeradorDoMapa, limparMapaDoWidget } from './widgets';
import { abaDoWidget, acaoDoWidget, comandoDoWidget, widgetPodeAgir } from './widgetLinks';

// Para onde o navegador do sistema devolve o login. Tem que ser IGUALZINHO
// ao que está liberado no banco, senão a volta cai no site e a pessoa fica
// olhando pra tela de entrada de novo. O 'spot' vem do app.json.
const VOLTA_DO_LOGIN = 'spot://auth';

// Entrar com a Apple, NATIVO: a folha do sistema com Face ID. É obrigatório
// porque o app oferece Google (diretriz 4.8), e o nativo dispensa o Services
// ID, a chave e o segredo de 6 meses que o caminho pela web exigiria — o
// Supabase só confere o token contra o bundle id.
//
// Carregado com try: um JS novo entregue por atualização pelo ar pode chegar
// a um build antigo que não tem este módulo nativo. Sem o try, o app morreria
// na abertura; com ele, o site só não mostra o botão (cascaTemApple=false).
let AppleAuth = null;
try {
  AppleAuth = require('expo-apple-authentication');
} catch (e) {
  AppleAuth = null;
}
const TEM_APPLE = Platform.OS === 'ios' && !!AppleAuth;

// Notificação recebida com o app ABERTO também aparece. Sem isto ela chega
// silenciosa e a pessoa jura que o app não avisa.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Pede permissão e devolve o endereço de entrega do aparelho.
//
// Devolve null em vez de explodir em três casos normais: simulador (não tem
// como receber notificação), pessoa que recusou a permissão, e projeto ainda
// sem id do EAS. Nenhum deles pode impedir o app de abrir.
// perguntar=false: só pega o endereço se a permissão JÁ foi dada. O pedido
// ao iOS acontece depois do login (o site avisa com 'pedir-push'): pedir na
// primeira tela, antes de a pessoa saber o que é o app, fazia muita gente
// recusar — e quem recusa nunca mais é perguntado.
async function pegarEnderecoDeEntrega(perguntar) {
  if (!Device.isDevice) return null;
  try {
    const atual = await Notifications.getPermissionsAsync();
    let permitido = atual.granted;
    // Só pergunta se ainda dá: quem já recusou não deve ser perguntado de
    // novo a cada abertura — o iOS nem mostra o alerta, e insistir é ruído.
    if (!permitido && perguntar && atual.canAskAgain) {
      const pedida = await Notifications.requestPermissionsAsync();
      permitido = pedida.granted;
    }
    if (!permitido) return null;
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ||
      Constants?.easConfig?.projectId;
    if (!projectId) return null;
    const t = await Notifications.getExpoPushTokenAsync({ projectId });
    return t?.data || null;
  } catch (e) {
    return null;
  }
}

// O endereço que a casca carrega. Ele fica GRAVADO no arquivo enviado pra
// Apple: trocar depois exige nova versão e nova revisão. Por isso o domínio
// próprio veio antes do envio, e não depois.
//
// O endereço antigo (spotted-38b.pages.dev) continua no ar e funcionando — a
// Cloudflare não desliga o .pages.dev — então nada quebra durante a troca.
const SITE = 'https://meuspot.app';

// Qual componente desenha cada aba. Aba que nao estiver aqui continua vindo
// do site — e assim que uma tela migra: entra nesta tabela.
// Toda acao de tela nativa e executada PELO SITE: ele tem as regras e a
// sessao. Daqui so atravessa o nome da acao e um valor simples.
//
// Fica FORA do componente, ao lado do TELAS: dentro, a tabela nascia de novo
// a cada desenho e arrastava junto tudo que dependia dela.
const FUNCAO_DA_ABA = {
  friends: 'acaoDeAmigos',
  explore: 'acaoDeExplorar',
  dashboard: 'acaoDeViagens',
};

// O PERFIL SAIU DAQUI em 22/09/2026, e voltou a vir do site.
//
// Ele foi redesenhado por inteiro (handoff do Lucas: cabeçalho, Meus lugares
// com status/cidade/categoria, convite) e o desenho pede coisas que só
// existem no navegador — a começar pelo mapa de ruas com pins, que do lado
// nativo não existe pronto.
//
// Manter as duas versões custou caro uma vez: as quatro abas ficaram uma
// geração atrás do site sem ninguém perceber, porque não há como abrir o app
// nativo na máquina onde ele é escrito. Uma tela é uma tela pra manter.
//
// A regra 4.2 da Apple continua atendida pelas outras três abas nativas, a
// barra, a notificação, a folha de compartilhar, as permissões, a tela de
// offline e o link externo.
const TELAS = {
  dashboard: TelaViagens,
  explore: TelaExplorar,
  friends: TelaAmigos,
};

// A casca (fundo atras da WebView, aviso de offline, girador) acompanha o
// resto do app. TINTA era o azul-escuro que sumiu do projeto; hoje o fundo e
// claro, entao o nome ficou mentindo — trocar e edicao mecanica pra quando
// alguem estiver com o app rodando na frente.
const TINTA = BASE;
const PAPEL = INK;
const TERRA = GREEN;

// A BARRA QUE ENCURTA AO ROLAR (08/12). Numa aba nativa quem rola é a tela
// daqui, então é a casca que mede: passou deste tanto, a barra vira "Pergunte
// ao SpotAI"; voltou pra cima dele, volta ao normal. Nas telas do site quem
// mede é o site, e avisa com { tipo: 'barra', curta }.
const ROLAGEM_QUE_ENCURTA = 24;
// O aviso flutua logo acima da barra, com este respiro.
const AVISO_ACIMA_DA_BARRA = 4;

// Host do próprio app: tudo que for daqui navega dentro da casca. O resto sai
// pro sistema.
function caminhoDe(url) {
  try { return new URL(url).pathname; } catch (e) { return ''; }
}
function ehDoApp(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return u.host === new URL(SITE).host;
  } catch (e) {
    return false;
  }
}

// O login do Google acontece no domínio do Supabase e precisa continuar
// dentro da casca, senão a volta do OAuth não encontra a sessão.
// So o dominio do banco continua navegando dentro da casca (a volta do
// OAuth passa por la). accounts.google.com saiu de proposito: dentro da
// janela embutida o Google recusa o login, e deixar entrar so produz uma
// tela de erro sem saida. Quem abre o Google e a folha de autenticacao.
function ehFluxoDeLogin(url) {
  try {
    return new URL(url).host.endsWith('.supabase.co');
  } catch (e) {
    return false;
  }
}

// O provedor de area segura fica aqui, sozinho. Quem LE a margem e o
// Conteudo, que e filho dele — ler no mesmo componente que cria o provedor
// significa ler antes de ele existir, e o app quebra na primeira tela.
// As tres fontes da marca. Elas estavam ESCRITAS nas quatro telas nativas
// desde o comeco, mas nenhum arquivo de fonte existia no projeto: o iPhone
// caia calado na fonte do sistema, e a separacao "texto x dado" que o design
// do Spot inteiro usa simplesmente nao existia dentro do app.
//
// Os nomes sao os mesmos que as telas ja pediam, entao nenhuma tela precisou
// mudar. As duas variantes de peso da monoespacada ganham nome proprio: o
// iOS nao escolhe o arquivo mais pesado sozinho, ele engorda o desenho na
// marra e o resultado fica borrado.
//
// O texto corrido continua na fonte do sistema (a DM Sans do site nao entrou
// aqui): num app de iPhone, a fonte do sistema e a escolha certa pra corpo de
// texto, e as tres de cima e que carregam a marca.
const FONTES = {
  Archivo: require('./assets/fontes/Archivo-400.ttf'),
  'Archivo Bold': require('./assets/fontes/Archivo-700.ttf'),
  'Archivo Condensada': require('./assets/fontes/Archivo-Condensada-700.ttf'),
  Cinzel: Cinzel_500Medium,
};

// Link de convite que abriu o app (meuspot.app/?c=X ou /c/X). Só funciona
// quando o app tem "Associated Domains" (applinks:meuspot.app) e o site serve
// .well-known/apple-app-site-association — os dois já existem; falta ligar a
// capacidade no cadastro do app. Antes disso, o link abre no Safari, como hoje.
// Por expressão, sem `new URL`: o URL do React Native é incompleto
// (`searchParams.get` lança "not implemented" em várias versões), e o erro
// caía no catch — o link de convite abriria o app sem abrir o convite.
export function conviteDoLink(url) {
  // Newsletter dos Hotspots (09/12): o quiz da sexta (/q/<data>?r=<n>) e a
  // aba Hotspots ou um lugar dela (/?hs=1 | /?hs=<id do Google>) abrem DENTRO
  // do app — pelo link universal ou pelo esquema (spot://q/..., spot://hs/...).
  const doSpot = hotspotDoLink(url);
  if (doSpot) return doSpot;
  // Esquema próprio (06/10): link do mesmo domínio tocado DENTRO do Safari
  // não abre o app (regra da Apple). spot://c/<código> e
  // spot://salvar/<código>.<id> abrem — as páginas /c/ e /l/ passam a usar
  // quando esta versão estiver na mão da maioria.
  const esq = String(url || '').match(/^spot:\/\/(c|salvar)\/([A-Za-z0-9_.%-]{4,80})\/?$/i);
  if (esq) {
    const v = esq[2].replace('%2E', '.');
    if (esq[1].toLowerCase() === 'c' && /^[A-Za-z0-9_-]{4,64}$/.test(v)) return SITE + '/?c=' + v;
    if (/^[A-Za-z0-9]{8,24}\.[0-9a-fA-F-]{36}$/.test(v)) return SITE + '/?salvar=' + v;
    return '';
  }
  const m = String(url || '').match(/^https:\/\/(?:www\.)?meuspot\.app(?=[/?#]|$)(\/[^?#]*)?(?:\?([^#]*))?/i);
  if (!m) return '';
  const caminho = (m[1] || '/').match(/^\/c\/([A-Za-z0-9_-]{4,64})\/?$/);
  const doParametro = ((m[2] || '').match(/(?:^|&)c=([A-Za-z0-9_-]{4,64})(?:&|$)/) || [])[1];
  const c = caminho ? caminho[1] : doParametro || '';
  if (c) return SITE + '/?c=' + c;
  // "Salvar no meu Spot" da lista pública (/?salvar=<código>.<id>, 30/09): o
  // site guarda o pedido e salva depois do login — só repassar o link.
  const salvar = ((m[2] || '').match(/(?:^|&)salvar=([A-Za-z0-9]{8,24}(?:\.|%2E)[0-9a-fA-F-]{36})(?:&|$)/) || [])[1];
  return salvar ? SITE + '/?salvar=' + salvar.replace('%2E', '.') : '';
}

// Só o que a página do quiz usa passa adiante (r = alternativa, teste = chave
// do e-mail de teste do dono); o resto do endereço é descartado.
export function hotspotDoLink(url) {
  const u = String(url || '');
  const q = u.match(/^(?:https:\/\/(?:www\.)?meuspot\.app\/q\/|spot:\/\/q\/)(\d{4}-\d{2}-\d{2})\/?(?:\?([^#]*))?/i);
  if (q) {
    const r = ((q[2] || '').match(/(?:^|&)r=([1-4])(?:&|$)/) || [])[1];
    const teste = ((q[2] || '').match(/(?:^|&)teste=([a-f0-9]{24})(?:&|$)/) || [])[1];
    return SITE + '/q/' + q[1] + (r || teste ? '?' + [r && 'r=' + r, teste && 'teste=' + teste].filter(Boolean).join('&') : '');
  }
  const esq = u.match(/^spot:\/\/hs\/([A-Za-z0-9_-]{1,300})\/?$/i);
  if (esq) return SITE + '/?hs=' + esq[1];
  const web = u.match(/^https:\/\/(?:www\.)?meuspot\.app\/?\?(?:[^#]*&)?hs=([A-Za-z0-9_-]{1,300})(?:[&#]|$)/i);
  return web ? SITE + '/?hs=' + web[1] : '';
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Conteudo />
    </SafeAreaProvider>
  );
}

function Conteudo() {
  // Sem travar a tela: o WebView demora mais que as fontes, e o pior caso e
  // um piscar de fonte do sistema em vez de uma tela preta esperando.
  useFonts(FONTES);
  const webRef = useRef(null);

  // NOVIDADE SEM FECHAR O APP (18/11, o Lucas: "vou pedir pra 40 pessoas
  // fecharem o app?"). Antes, a atualização das abas baixava em silêncio e só
  // valia na PRÓXIMA abertura do zero — quem só troca de app nunca via. E o
  // site dentro do app ficava o mesmo enquanto a página estivesse aberta.
  // Agora: na abertura e a cada volta pro app (depois de 20 s fora), confere
  // se há atualização das abas; havendo, baixa e recarrega na hora. Sem
  // atualização das abas, pede ao site pra conferir a versão dele.
  const foraDesde = useRef(0);
  useEffect(() => {
    let vivo = true, conferindo = false;
    const conferir = async (motivo) => {
      if (conferindo) return;
      conferindo = true;
      try {
        if (!__DEV__ && Updates.isEnabled) {
          const r = await Updates.checkForUpdateAsync();
          if (vivo && r.isAvailable) {
            const f = await Updates.fetchUpdateAsync();
            if (vivo && f.isNew) { await Updates.reloadAsync(); return }
          }
        }
        if (vivo && motivo === 'volta') {
          webRef.current?.injectJavaScript('window.conferirVersaoDoSite&&window.conferirVersaoDoSite();true;');
        }
      } catch (e) {
        // sem rede ou servidor fora: fica com o que tem
      } finally { conferindo = false }
    };
    conferir('abertura');
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        const fora = foraDesde.current ? Date.now() - foraDesde.current : 0;
        foraDesde.current = 0;
        if (fora > 20000) conferir('volta');
      } else if (!foraDesde.current) foraDesde.current = Date.now();
    });
    return () => { vivo = false; sub.remove() };
  }, []);
  const [carregando, setCarregando] = useState(true);
  // A abertura (09/12): o logo se montando, só na 1ª carga do app.
  const [abrindo, setAbrindo] = useState(true);
  const fimDaAbertura = useCallback(() => setAbrindo(false), []);
  const [semRede, setSemRede] = useState(false);
  const [podeVoltar, setPodeVoltar] = useState(false);
  // Guardado aqui porque o endereço costuma chegar ANTES de o site terminar
  // de carregar. Sem guardar, ele se perde e a pessoa nunca recebe nada.
  const enderecoRef = useRef(null);
  const margem = useSafeAreaInsets();
  // Qual aba está acesa e se a barra deve aparecer. Quem manda nisso é o
  // SITE, não a barra: ele tem telas de detalhe (viagem, cidade, lugar) que
  // escondem a navegação, e o botão de voltar dele muda de tela sem passar
  // por aqui. A barra reflete o app, nunca o contrário.
  const [abaAtiva, setAbaAtiva] = useState('dashboard');
  const [pedidosEsperando, setPedidosEsperando] = useState(0);
  // Língua das telas nativas (13/10): o site avisa qual é; o estado só existe
  // pra redesenhar as abas quando muda.
  const [, setIdioma] = useState('pt');
  const [mostrarAbas, setMostrarAbas] = useState(false);
  // O site diz se o Explorar dele é o que vale (o Explorar com mapa, 30/09).
  // Aí a tela nativa não cobre a aba: quem desenha é a página, e a barra de
  // abas continua sendo a daqui.
  const [explorarDoSite, setExplorarDoSite] = useState(false);
  // O site do redesenho avisa que tem Listas e Hotspots (18/11): só então a
  // barra vira a de cinco. Com o site de antes, seguem as quatro abas.
  const [barraNova, setBarraNova] = useState(false);
  // A barra nova encurta ao rolar e vira "Pergunte ao SpotAI" (08/12). São
  // duas respostas separadas: `temSpotAI` é o site dizendo que a tela do
  // SpotAI existe (campo `spotai` da mensagem `tela`; o site de antes não
  // manda e a barra nunca encurta), e `barraCurta` é a rolagem — do site
  // ({ tipo: 'barra' }) ou da aba nativa (aoRolarNaAba). Toda troca de tela
  // devolve a barra inteira.
  const [temSpotAI, setTemSpotAI] = useState(false);
  const [barraCurta, setBarraCurta] = useState(false);
  // Aba nativa que quebrou ao desenhar (11/10, auditoria): sai da frente e o
  // site aparece no lugar, em vez de o app inteiro cair. Volta a tentar quando
  // o site recarrega.
  const [abasComErro, setAbasComErro] = useState({});
  const marcarAbaComErro = useCallback((aba) => setAbasComErro((e) => ({ ...e, [aba]: true })), []);
  // Dados da tela de Amigos, mandados pelo site já prontos pra desenhar.
  // null = ainda não chegou; a tela mostra o indicador de carregando.
  // Dados de cada tela nativa, mandados pelo site ja prontos pra desenhar.
  // Um mapa so em vez de um par de estados por tela: tela nova passa a mexer
  // num lugar, nao em cinco.
  const [dadosDaTela, setDadosDaTela] = useState({});
  const [ocupada, setOcupada] = useState('');
  // Aviso e faixa de sem-conexao: os dois existem no site, mas a tela nativa
  // fica NA FRENTE dele. Todo aviso escrito la era invisivel quando a acao
  // partia de uma aba nativa — inclusive os de erro, que viravam falha
  // silenciosa: a pessoa toca, nada acontece, e nada explica.
  const [aviso, setAviso] = useState(null);
  const tirarAviso = useCallback(() => setAviso(null), []);
  const [semSinal, setSemSinal] = useState(false);

  // Toque em notificação esperando a página ficar pronta (ver aoTocar).
  const toqueRef = useRef(null);
  const paginaProntaRef = useRef(false);
  // Convite esperando a página ficar pronta, igual ao toque em notificação.
  const linkRef = useRef('');
  const aplicarLink = useCallback(() => {
    const l = linkRef.current;
    if (!l || !paginaProntaRef.current || !webRef.current) return;
    linkRef.current = '';
    webRef.current.injectJavaScript('location.href=' + JSON.stringify(l) + ';true;');
  }, []);
  // Toque no widget da tela de início (21/12: spot://spotai e spot://mais).
  // Não é endereço pra carregar: é uma ação que o SITE executa. App aberto
  // pelo toque ainda está carregando e logando, então a ação espera o site
  // dizer (mensagem `tela`) que saiu do login; passou de 30 s, é esquecida.
  const widgetRef = useRef(null);
  const siteRef = useRef({ dentro: false, spotai: false });
  // A troca de aba é da casca (trocarDeAba, mais abaixo: acende a aba e pede
  // os dados da tela nativa). Por referência, porque ela nasce depois daqui.
  const trocarDeAbaRef = useRef(null);
  const aplicarWidget = useCallback(() => {
    const w = widgetRef.current;
    if (!w || !webRef.current) return;
    if (Date.now() > w.ate) { widgetRef.current = null; return; }
    if (!widgetPodeAgir(w.acao, siteRef.current)) return;
    widgetRef.current = null;
    const aba = abaDoWidget(w.acao);
    if (aba && trocarDeAbaRef.current) trocarDeAbaRef.current(aba);
    else webRef.current.injectJavaScript(comandoDoWidget(w.acao));
  }, []);
  // O desenho e os textos do widget vão pra extensão quando o app abre.
  useEffect(() => { atualizarWidgets(t); }, []);
  useEffect(() => {
    const abrir = (url) => {
      const doWidget = acaoDoWidget(url || '');
      if (doWidget) {
        widgetRef.current = { acao: doWidget, ate: Date.now() + 30000 };
        aplicarWidget();
        return;
      }
      const destino = conviteDoLink(url || '');
      if (!destino) return;
      linkRef.current = destino;
      aplicarLink();
    };
    Linking.getInitialURL().then(abrir).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => abrir(e && e.url));
    return () => sub.remove();
  }, [aplicarLink, aplicarWidget]);

  const aplicarToque = useCallback(() => {
    const toque = toqueRef.current;
    if (!toque || !paginaProntaRef.current || !webRef.current) return;
    toqueRef.current = null;
    const tipo = toque.tipo || 'amigos';
    const aba = tipo === 'pedido' ? "if(window.switchFriendsTab)switchFriendsTab('pedidos');" : '';
    // Site novo decide (aoTocarNotificacao); site antigo, o de sempre.
    webRef.current.injectJavaScript(
      'try{if(window.aoTocarNotificacao){aoTocarNotificacao(' + JSON.stringify(toque) + ')}else{' +
        "if(window.irParaAba)irParaAba('friends');" + aba + '}}catch(e){}true;'
    );
  }, []);

  // Entrega o endereço pro site, que é quem sabe qual conta está logada.
  const entregarEndereco = useCallback(() => {
    const e = enderecoRef.current;
    if (!e || !webRef.current) return;
    webRef.current.injectJavaScript(
      'window.__spotPush=' + JSON.stringify(e) + ';' +
      'window.dispatchEvent(new Event("spot-push-pronto"));true;'
    );
  }, []);

  useEffect(() => {
    let vivo = true;
    pegarEnderecoDeEntrega(false).then((e) => {
      if (!vivo || !e) return;
      enderecoRef.current = e;
      entregarEndereco();
    });
    // Tocar na notificação leva à aba Amigos (pedido de amizade abre em
    // Pedidos). Antes recarregava o app inteiro: quem estava escrevendo uma
    // nota perdia o texto e caía em Viagens. Com o app fechado, o toque fica
    // guardado e é aplicado quando a página terminar de carregar.
    const aoTocar = (resp) => {
      // O pacote inteiro vai pro site (09/10): ele decide o que abrir — o
      // comentário abre o spot comentado. Mudar isso depois não pede build.
      const d = resp?.notification?.request?.content?.data || {};
      toqueRef.current = { tipo: String(d.tipo || 'amigos'), de: String(d.de || ''), spot: String(d.spot || ''), lista: String(d.lista || '') };
      aplicarToque();
    };
    const sub = Notifications.addNotificationResponseReceivedListener(aoTocar);
    Notifications.getLastNotificationResponseAsync().then((r) => { if (vivo && r) aoTocar(r); }).catch(() => {});
    return () => {
      vivo = false;
      sub.remove();
    };
  }, [entregarEndereco, aplicarToque]);

  // Android: o botão físico de voltar navega no histórico do site antes de
  // fechar o app. Sem isto, voltar fecha tudo e perde o que a pessoa fazia.
  React.useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    // O site troca de tela sem histórico de navegador, então quem decide o que
    // o voltar faz é ele (window.voltarDoAndroid): fecha janela, volta de tela,
    // vai pra aba Viagens — e só responde 'sair' quando não há mais pra onde.
    // Site antigo, sem a função: cai no histórico, como era.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!webRef.current) return false;
      webRef.current.injectJavaScript(
        'if(window.voltarDoAndroid){window.voltarDoAndroid()}else{window.ReactNativeWebView.postMessage(' +
          JSON.stringify(JSON.stringify({ tipo: podeVoltar ? 'voltar-historico' : 'sair' })) + ')};true;'
      );
      return true;
    });
    return () => sub.remove();
  }, [podeVoltar]);

  const tentarDeNovo = useCallback(() => {
    setSemRede(false);
    setCarregando(true);
    webRef.current?.reload();
  }, []);

  // O site pede pra compartilhar mandando uma mensagem pra cá; a folha nativa
  // é melhor que a do navegador e é o que o usuário de iPhone espera.
  const aoReceberMensagem = useCallback((evento) => {
    let dados;
    try {
      dados = JSON.parse(evento.nativeEvent.data);
    } catch (e) {
      return;
    }
    // Onde a pessoa está, pro "Perto de você" do Explorar. Pela página, o
    // WKWebView quase nunca dizia se a localização estava liberada, e o
    // Explorar abria sempre na cidade de casa, mesmo em viagem. Aqui o iPhone
    // responde — mas SÓ com permissão já dada: nunca pergunta daqui.
    // 'pedir-permissao-local' (02/12): o mesmo, mas PERGUNTA — só vem de um
    // toque da pessoa ("Usar minha localização"). Sem isto o app nunca pedia
    // e o iPhone nem mostrava "Localização" nos Ajustes do Spot: quem pulou o
    // passo do cadastro ficava sem jeito de ligar. Já recusou (o iOS não
    // pergunta 2x): abre os Ajustes do Spot, onde a chave agora existe.
    if (dados && (dados.tipo === 'pedir-local' || dados.tipo === 'pedir-permissao-local')) {
      const perguntar = dados.tipo === 'pedir-permissao-local';
      (async () => {
        let pos = null;
        try {
          let p = await Location.getForegroundPermissionsAsync();
          if (!p.granted && perguntar) {
            if (p.canAskAgain) p = await Location.requestForegroundPermissionsAsync();
            else Linking.openSettings().catch(() => {});
          }
          if (p.granted) {
            pos = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
            if (!pos) pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          }
        } catch (e) { pos = null; }
        const v = pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
        webRef.current?.injectJavaScript(
          'window.__spotLocal=' + JSON.stringify(v) + ';window.dispatchEvent(new Event("spot-local-pronto"));true;'
        );
      })();
      return;
    }
    if (dados && dados.tipo === 'pedir-push') {
      pegarEnderecoDeEntrega(true).then((e) => {
        if (!e) return;
        enderecoRef.current = e;
        entregarEndereco();
      });
      return;
    }
    if (dados && dados.tipo === 'compartilhar' && typeof dados.texto === 'string') {
      Share.share({ message: dados.texto }).catch(() => {});
      return;
    }
    // O site diz em que tela está. Sem isso a barra acenderia a aba errada
    // assim que a pessoa usasse o voltar de dentro da página.
    // O site montou o endereco de autorizacao e pede o navegador do sistema.
    // Precisa ser o do sistema: o Google BLOQUEIA login dentro de janela
    // embutida (politica 'use secure browsers'), e a nossa e exatamente isso.
    // openAuthSessionAsync usa a folha de autenticacao do iOS, que eles
    // aceitam, e volta sozinha quando o endereco spot://auth aparece.
    if (dados && dados.tipo === 'aviso') {
      setAviso({ titulo: dados.titulo || '', texto: dados.texto || '', erro: !!dados.erro });
      return;
    }
    if (dados && dados.tipo === 'offline') {
      setSemSinal(!!dados.semRede);
      return;
    }
    // O site pede o login da Apple; a folha é do sistema e o token volta pro
    // site, que é quem guarda a sessão (igual ao Google). Cancelar não é erro.
    if (dados && dados.tipo === 'login-apple') {
      const devolver = (x) => webRef.current?.injectJavaScript(
        'window.voltouDoLoginApple && window.voltouDoLoginApple(' + JSON.stringify(x) + ');true;'
      );
      if (!TEM_APPLE) { devolver({ erro: 'indisponivel' }); return; }
      AppleAuth.signInAsync({
        requestedScopes: [
          AppleAuth.AppleAuthenticationScope.FULL_NAME,
          AppleAuth.AppleAuthenticationScope.EMAIL,
        ],
      })
        .then((c) => {
          // O nome só vem no PRIMEIRO login com a Apple; depois vem vazio.
          const n = (c && c.fullName) || {};
          devolver({
            token: (c && c.identityToken) || '',
            // Código de uso único: o servidor troca por uma chave de revogação,
            // usada se a pessoa excluir a conta (exigência 5.1.1(v) da Apple).
            codigo: (c && c.authorizationCode) || '',
            nome: [n.givenName, n.familyName].filter(Boolean).join(' '),
          });
        })
        .catch((e) => devolver({ erro: e && e.code === 'ERR_REQUEST_CANCELED' ? 'cancelado' : 'falhou' }));
      return;
    }
    if (dados && dados.tipo === 'login-google' && typeof dados.url === 'string') {
      WebBrowser.openAuthSessionAsync(dados.url, VOLTA_DO_LOGIN)
        .then((r) => {
          // Cancelou ou fechou a folha: o site mostra o aviso e nada quebra.
          const volta = r && r.type === 'success' ? r.url : '';
          webRef.current?.injectJavaScript(
            'window.voltouDoLoginGoogle && window.voltouDoLoginGoogle(' +
              JSON.stringify(volta) + ');true;'
          );
        })
        .catch(() => {
          webRef.current?.injectJavaScript(
            'window.voltouDoLoginGoogle && window.voltouDoLoginGoogle("");true;'
          );
        });
      return;
    }
    if (dados && dados.tipo === 'sair') {
      BackHandler.exitApp();
      return;
    }
    // O site saiu da conta (Sair ou Excluir conta): o widget do mapa esquece ela.
    if (dados && dados.tipo === 'saiu') {
      limparMapaDoWidget();
      return;
    }
    if (dados && dados.tipo === 'voltar-historico') {
      webRef.current?.goBack();
      return;
    }
    // Quantos pedidos de amizade esperam resposta (08/10): o site manda ao
    // carregar e depois de aceitar/recusar. Acende o ponto na aba Amigos.
    if (dados && dados.tipo === 'idioma') {
      definirIdioma(dados.lang);
      setIdioma(dados.lang);
      atualizarWidgets(t);
      return;
    }
    if (dados && dados.tipo === 'pedidos') {
      setPedidosEsperando(Number(dados.n) || 0);
      return;
    }
    if (dados && dados.tipo === 'tela') {
      if (typeof dados.aba === 'string') setAbaAtiva(dados.aba);
      setMostrarAbas(!!dados.comAbas);
      if ('explorarWeb' in dados) setExplorarDoSite(!!dados.explorarWeb);
      setBarraNova(!!dados.barraNova);
      // Site de antes não manda `spotai`: vira false e a barra não encurta.
      setTemSpotAI(!!dados.spotai);
      // O site está de pé e fora do login: toque no widget que esperava, vai.
      siteRef.current = { dentro: dados.aba !== 'login', spotai: !!dados.spotai };
      aplicarWidget();
      // Tela nova começa no topo, com a barra inteira.
      setBarraCurta(false);
      // Saiu de Amigos pra uma tela de detalhe (perfil de amigo, ficha de
      // lugar): quem desenha volta a ser o site, então a tela nativa sai da
      // frente. Ela reaparece com os dados que já tinha.
      return;
    }
    // O site rolou (ou voltou ao topo) numa tela dele: encurta ou devolve a
    // barra. Sem o campo `curta`, é barra inteira.
    if (dados && dados.tipo === 'barra') {
      setBarraCurta(!!dados.curta);
      return;
    }
    // amigos | explorar | viagens | perfil -> a aba correspondente
    const DE_ONDE = { amigos: 'friends', explorar: 'explore', viagens: 'dashboard', perfil: 'profile' };
    const qual = DE_ONDE[dados && dados.tipo];
    if (qual) {
      setOcupada((o) => (o === qual ? '' : o));
      if (dados.pronto !== false) {
        setDadosDaTela((d) => ({ ...d, [qual]: dados.dados }));
      } else {
        // "Ainda não tenho dados" também é resposta: sem apagar, a tela
        // nativa seguia mostrando a conta ANTERIOR depois de trocar de conta.
        // A tela volta pro "carregando", sem rolagem: a barra volta inteira.
        setBarraCurta(false);
        setDadosDaTela((d) => {
          if (!(qual in d)) return d;
          const n = { ...d };
          delete n[qual];
          return n;
        });
      }
    }
  }, [entregarEndereco, aplicarWidget]);

  // Tocar numa aba não navega nada aqui: manda o SITE trocar de tela, que é
  // quem sabe carregar os dados daquela aba. Acender a aba localmente antes
  // da resposta deixa o toque instantâneo; se o site discordar, ele corrige
  // na mensagem de volta.
  const trocarDeAba = useCallback((tela) => {
    // O "+" não é aba: o site abre a folha de adicionar e a aba acesa não muda.
    if (tela === 'mais') {
      webRef.current?.injectJavaScript("window.irParaAba && window.irParaAba('mais');true;");
      return;
    }
    setAbaAtiva(tela);
    // Pede os dados da aba: ela pode nunca ter sido aberta nesta sessao.
    const PEDIDO = {
      explore: 'darDadosDeExplorar',
      dashboard: 'darDadosDeViagens',
      profile: 'darDadosDePerfil',
    };
    if (PEDIDO[tela]) {
      webRef.current?.injectJavaScript(
        'window.' + PEDIDO[tela] + ' && window.' + PEDIDO[tela] + '();true;'
      );
    }
    webRef.current?.injectJavaScript(
      'window.irParaAba && window.irParaAba(' + JSON.stringify(tela) + ');true;'
    );
  }, []);
  useEffect(() => { trocarDeAbaRef.current = trocarDeAba; }, [trocarDeAba]);

  const acaoDaTela = useCallback((aba) => (acao, valor) => {
    if (acao === 'recarregar' || acao === 'buscar') setOcupada(aba);
    webRef.current?.injectJavaScript(
      'window.' + FUNCAO_DA_ABA[aba] + ' && window.' + FUNCAO_DA_ABA[aba] + '(' +
        JSON.stringify(acao) + ',' + JSON.stringify(valor === undefined ? null : valor) + ');true;'
    );
  }, []);

  // Uma funcao por aba, memorizada. Chamar acaoDaTela(aba) no meio do desenho
  // criava funcao nova a cada volta e fazia a tela nativa redesenhar sem
  // motivo — e a checagem reclama com razao.
  const acaoDaAbaAtiva = useCallback(
    (acao, valor) => acaoDaTela(abaAtiva)(acao, valor),
    [acaoDaTela, abaAtiva]
  );

  // A aba nativa conta onde a rolagem dela está (y, em pontos). Chega a cada
  // quadro da rolagem, mas o estado só muda ao cruzar a linha — valor igual
  // não redesenha nada.
  const aoRolarNaAba = useCallback((y) => {
    setBarraCurta(Number(y) > ROLAGEM_QUE_ENCURTA);
  }, []);

  // Toque em "Pergunte ao SpotAI". Como toda ação, quem executa é o site: ele
  // troca pra tela do SpotAI e manda a mensagem `tela`, que tira a aba nativa
  // da frente e devolve a barra inteira. Nada é aceso aqui antes da resposta:
  // se o site não tiver a função, a casca não fica apontando pra uma tela que
  // não abriu.
  const abrirSpotAI = useCallback(() => {
    webRef.current?.injectJavaScript('window.abrirSpotAI && window.abrirSpotAI();true;');
  }, []);

  // Decide o que navega dentro e o que sai pro sistema.
  const aoNavegar = useCallback((req) => {
    const url = req.url || '';
    if (url.startsWith('about:') || url.startsWith('data:')) return true;
    // Termos, privacidade, suporte e sobre são páginas do site, mas abrir
    // dentro da casca trocava o app pela página, sem gesto de voltar. Abrem
    // numa janela por cima, que fecha e devolve a pessoa onde estava.
    if (ehDoApp(url) && /^\/(termos|privacidade|suporte|sobre)(\.html)?\/?$/.test(caminhoDe(url))) {
      WebBrowser.openBrowserAsync(url).catch(() => {});
      return false;
    }
    if (ehDoApp(url) || ehFluxoDeLogin(url)) return true;
    Linking.openURL(url).catch(() => {});
    return false;
  }, []);

  if (semRede) {
    return (
      <>
        <StatusBar style="light" />
        <SafeAreaView style={estilo.fundo}>
          <ScrollView
            contentContainerStyle={estilo.centro}
            refreshControl={<RefreshControl refreshing={false} onRefresh={tentarDeNovo} tintColor={PAPEL} />}
          >
            <Text style={estilo.titulo}>{t("Sem conexão")}</Text>
            <Text style={estilo.texto}>
              {t("O Spot precisa de internet para carregar seus lugares. Confere a conexão e tenta de novo.")}
            </Text>
            <Pressable onPress={tentarDeNovo} style={estilo.botao} accessibilityRole="button">
              <Text style={estilo.botaoTexto}>{t("Tentar de novo")}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <SafeAreaView style={estilo.fundo} edges={['top', 'left', 'right']}>
        <View style={estilo.pilha}>
          <WebView
            ref={webRef}
            source={{ uri: SITE }}
            style={estilo.web}
            containerStyle={estilo.fundo}
            // Sem isso o WKWebView não entrega a posição pro site.
            geolocationEnabled
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            // Puxar pra baixo no topo recarrega; no resto do app não interfere.
            pullToRefreshEnabled
            // Android: a janela do site cresce a letra junto com a "letra grande" do
            // sistema, sem crescer as caixas, e cabeçalho e botão saem do lugar
            // (visto no primeiro APK, 28/12). No iPhone o site nunca muda de
            // tamanho; 100 deixa o Android igual. A casca nativa segue a letra do
            // sistema nos dois.
            textZoom={100}
            // Sem destaque cinza no toque, que denuncia navegador.
            allowsLinkPreview={false}
            // Sem a barra ^ v ✓ em cima do teclado: é do navegador, não de app.
            hideKeyboardAccessoryView
            originWhitelist={['https://*', 'http://*']}
            onShouldStartLoadWithRequest={aoNavegar}
            // O site precisa saber o endereço de volta ANTES de montar o link
            // do Google, então entra antes do conteúdo carregar.
            injectedJavaScriptBeforeContentLoaded={
              'window.enderecoDeVoltaDoLogin=' +
              JSON.stringify(VOLTA_DO_LOGIN) + ';' +
              'window.cascaTemApple=' + (TEM_APPLE ? 'true' : 'false') + ';' +
              // Casca que responde 'pedir-local' (build 14+). As antigas não
              // respondem, e o site não pode ficar esperando por elas.
              'window.cascaTemLocal=true;' +
              // Casca que PERGUNTA a localização ('pedir-permissao-local').
              'window.cascaPedeLocal=true;' +
              // Casca que sabe mostrar o Explorar do SITE na aba (build 17+,
              // o Explorar com mapa). As antigas seguem com a tela nativa.
              'window.cascaTemExplorarWeb=true;' +
              // Casca com a barra que encurta e vira "Pergunte ao SpotAI"
              // (08/12): entende `spotai` na mensagem `tela`, a mensagem
              // `barra` e chama window.abrirSpotAI(). As antigas ignoram os
              // três, e o site precisa saber pra não contar com o botão.
              'window.cascaBarraSpotAI=true;true;'
            }
            onMessage={aoReceberMensagem}
            // O iOS encerra o processo da página quando falta memória com o app
            // em segundo plano. Sem isto as telas nativas ficavam desenhadas,
            // mas todo toque caía numa página morta.
            onContentProcessDidTerminate={() => webRef.current && webRef.current.reload()}
            onLoadStart={() => {
              paginaProntaRef.current = false;
              siteRef.current = { dentro: false, spotai: false };
              setCarregando(true);
              // Recarregou: até o site dizer onde está, a barra some. Melhor
              // nenhuma barra que uma barra apontando pra tela errada.
              setMostrarAbas(false);
              setBarraCurta(false);
              // Troca de conta (06/10): as abas nativas não seguram o pacote
              // da conta anterior enquanto o site recarrega.
              setDadosDaTela({});
              setPedidosEsperando(0);
              setAbasComErro({});
            }}
            onLoadEnd={() => {
              setCarregando(false);
              // Toda vez que o site termina de carregar, inclusive depois de
              // recarregar: o endereço vive no app, não na página.
              entregarEndereco();
              paginaProntaRef.current = true;
              // dá um instante pro site montar as abas antes de navegar
              setTimeout(aplicarToque, 1200);
              aplicarLink();
            }}
            onNavigationStateChange={(s) => setPodeVoltar(!!s.canGoBack)}
            onError={() => {
              setCarregando(false);
              setSemRede(true);
            }}
            onHttpError={(e) => {
              // 4xx/5xx na própria página inicial é falha de verdade; erro de um
              // recurso solto (uma foto) não deve derrubar a tela.
              const { statusCode, url } = e.nativeEvent;
              if (url === SITE || url === SITE + '/') {
                if (statusCode >= 500) setSemRede(true);
              }
            }}
          />
          {/* Amigos é nativa: cobre o WebView enquanto a aba está aberta. O
              site continua carregado por baixo — é ele que executa as ações
              e que desenha as telas de detalhe quando a pessoa entra numa. */}
          {/* As quatro abas sao nativas: a tela cobre o WebView enquanto a
              aba esta aberta. O site continua carregado por baixo — e ele que
              executa as acoes e desenha as telas de detalhe. */}
          {mostrarAbas && TELAS[abaAtiva] && !(abaAtiva === 'explore' && explorarDoSite) && !abasComErro[abaAtiva] ? (
            <View style={StyleSheet.absoluteFill}>
              {/* A checagem acusa "acesso a ref durante o desenho" por causa
                  da funcao de acao, que por dentro usa a referencia do
                  WebView. E falso positivo: a referencia so e LIDA quando a
                  pessoa toca em alguma coisa, nunca enquanto a tela e
                  montada. O verificador nao consegue provar isso e assume o
                  pior. Desligado so nesta linha, e so esta regra. */}
              <ProtecaoDaAba aba={abaAtiva} aoFalhar={marcarAbaComErro}>
                {/* eslint-disable-next-line react-hooks/refs */}
                {React.createElement(TELAS[abaAtiva], {
                  dados: dadosDaTela[abaAtiva],
                  ocupado: ocupada === abaAtiva,
                  acao: acaoDaAbaAtiva,
                  // Só mede a rolagem quando ela muda alguma coisa: sem
                  // SpotAI a barra não encurta, e medir seria redesenhar a
                  // casca à toa no meio da rolagem.
                  aoRolar: barraNova && temSpotAI ? aoRolarNaAba : undefined,
                  // A aba já está montada enquanto o girador de abertura
                  // ainda cobre tudo; quem anima na chegada (o placar da
                  // Você) espera por isto pra não animar escondido.
                  visivel: !carregando,
                })}
              </ProtecaoDaAba>
            </View>
          ) : null}
          {mostrarAbas ? (
            <BarraDeAbas
              ativa={abaAtiva}
              aoTocar={trocarDeAba}
              margemDeBaixo={margem.bottom}
              pontos={{ friends: pedidosEsperando > 0, dashboard: barraNova && pedidosEsperando > 0 }}
              nova={barraNova}
              // Curta só com as duas respostas: rolou E o site tem o SpotAI.
              curta={barraNova && temSpotAI && barraCurta}
              aoAbrirSpotAI={abrirSpotAI}
            />
          ) : null}
          {/* Por cima de TUDO, inclusive das telas nativas: e o unico jeito
              de um aviso do site chegar em quem esta numa aba nativa. */}
          {semSinal ? (
            <View style={estilo.faixaSemSinal} pointerEvents="none">
              <Text style={estilo.faixaSemSinalTxt}>
                Sem conexão — mostrando o que está salvo no aparelho
              </Text>
            </View>
          ) : null}
          {/* A barra flutuante é mais alta que a de antes: o aviso sobe com
              ela. Na barra de quatro abas fica onde sempre esteve. */}
          {aviso ? (
            <Aviso
              aviso={aviso}
              aoSumir={tirarAviso}
              baixo={barraNova ? espacoDaBarra(margem.bottom, true) + AVISO_ACIMA_DA_BARRA : undefined}
            />
          ) : null}
        </View>
        {/* Gera a imagem do mapa pro widget quando os países mudam (21/12).
            Invisível; só existe em build que tem widget. */}
        {GeradorDoMapa ? <GeradorDoMapa dados={dadosDaTela.dashboard} /> : null}
        {abrindo ? (
          <Abertura pronto={!carregando} aoTerminar={fimDaAbertura} />
        ) : carregando ? (
          <View style={estilo.carregando} pointerEvents="none">
            <ActivityIndicator size="large" color={TERRA} />
          </View>
        ) : null}
      </SafeAreaView>
    </>
  );
}

// Se uma aba nativa quebrar ao desenhar (dado inesperado do site), ela some
// e avisa a casca — que deixa o site aparecer. Sem isto, um campo errado no
// site derrubava o app inteiro em todas as builds de uma vez (11/10, auditoria).
class ProtecaoDaAba extends React.Component {
  constructor(p) { super(p); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidCatch() { if (this.props.aoFalhar) this.props.aoFalhar(this.props.aba); }
  componentDidUpdate(antes) { if (antes.aba !== this.props.aba && this.state.erro) this.setState({ erro: false }); }
  render() { return this.state.erro ? null : this.props.children; }
}

// O aviso some sozinho, como o do site: 3,5 segundos. O key no elemento pai
// faz um aviso novo reiniciar a contagem em vez de herdar a do anterior.
function Aviso({ aviso, aoSumir, baixo }) {
  useEffect(() => {
    const t = setTimeout(aoSumir, 3500);
    return () => clearTimeout(t);
  }, [aviso, aoSumir]);
  return (
    <View style={[estilo.aviso, baixo === undefined ? null : { bottom: baixo }]} pointerEvents="none">
      <View style={[estilo.avisoCaixa, aviso.erro && estilo.avisoErro]}>
        <Text style={estilo.avisoTitulo}>{aviso.titulo}</Text>
        {aviso.texto ? <Text style={estilo.avisoTexto}>{aviso.texto}</Text> : null}
      </View>
    </View>
  );
}

const estilo = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: TINTA },
  // Sistema F (09/10): sem vermelho — erro e aviso são tinta, não cor própria.
  faixaSemSinal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: INK,
    paddingVertical: 7,
    paddingHorizontal: 16,
  },
  faixaSemSinalTxt: { color: BASE, fontSize: 12, textAlign: 'center', fontFamily: 'Archivo' },
  // O mesmo aviso do site (.toast, 09/10): tinta, raio 14, sem borda e sem
  // sombra; erro não ganha cor própria.
  aviso: { position: 'absolute', left: 0, right: 0, bottom: 94, alignItems: 'center', paddingHorizontal: 20 },
  avisoCaixa: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: INK,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  avisoErro: {},
  avisoTitulo: { color: BASE, fontSize: 15, fontFamily: 'Archivo Bold', marginBottom: 2 },
  avisoTexto: { color: 'rgba(12,23,20,0.72)', fontSize: 14, lineHeight: 19.6, fontFamily: 'Archivo' },
  // Empilha a barra por cima do WebView em vez de dividir a tela: o site
  // continua ocupando a altura inteira e a barra flutua, exatamente como a
  // .bottom-nav do CSS faz hoje.
  pilha: { flex: 1 },
  web: { flex: 1, backgroundColor: TINTA },
  carregando: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TINTA,
  },
  centro: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  titulo: {
    color: PAPEL,
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  texto: {
    color: INK2,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 26,
    maxWidth: 320,
  },
  botao: {
    backgroundColor: TERRA,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 999,
    minHeight: 48,
    justifyContent: 'center',
  },
  botaoTexto: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
