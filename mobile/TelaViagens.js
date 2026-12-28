// Tela de Viagens — NATIVA.
//
// Terceira tela que deixa de ser HTML, e a primeira que a pessoa vê ao abrir
// o app. Mesma divisão das outras: o site tem as regras, aqui é só o desenho.
//
// POR QUE ELA FOI REDESENHADA EM 22/09/2026
//
// O site trocou a composição do Início e esta tela ficou pra trás — invisível,
// porque não há como abrir o app nativo na máquina onde ele é escrito. Ela
// ainda tinha o painel de três retângulos escuros, as pílulas coloridas de
// continente e o carrossel de cards, todos aposentados no site. Além disso as
// cores escuras estavam ESCRITAS aqui dentro, então a unificação de `cores.js`
// passou por cima delas sem tocar em nada.
//
// Agora é a composição do site: o mapa como metade de cima da tela, o placar
// num card com o anel, continente como aba de texto, e as viagens em mosaico
// com a primeira ocupando o dobro.
//
// Valores copiados do CSS (.dash-mapa-area, .placar-card, .cont-aba,
// .mosaico, .vg-card, .checkin-banner). Não inventar aqui.

import React from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { MapaNavegavel, MapaCheio } from './MapaMundi';
import { BASE, SURFACE, INK, INK2, INK3, GREEN, ON_GREEN, PHOTO_EMPTY, DISPLAY, CORPO, NEGRITO } from './cores';
import { folgaDeRolagem } from './BarraDeAbas';
import { t } from './idioma';
import { quantasCabem, bandeirasQueCabem } from './cabe';

// Mesmo denominador do site. Ver a nota de PAISES_NO_MUNDO no index.html:
// não é o tamanho de COUNTRIES (243), que inclui território não soberano.
const PAISES_NO_MUNDO = 195;

// "Você conheceu N% do mundo" (15a, 08/10): o anel saiu. SEMPRE INTEIRO
// (13/10, o Lucas: "5,6%" tem que ser "6%"). Mesma regra no site.
function fracaoDoMundo(n) {
  return Math.round(Math.min(100, ((Number(n) || 0) / PAISES_NO_MUNDO) * 100)) + '%';
}

// A CONTAGEM DO PLACAR (08/12; 09/12 o Lucas: "ao abrir o app ele ir contando
// de 0 a 9, e não uma foto de 9 países — vibe de app vivo"). Os números sobem
// de 0 até o valor e o anel enche junto, desacelerando no fim.
// Na 1ª versão ele quase não via: contava uma vez só, quando o app abria do
// zero, em 0,9 s — e se o placar montava antes de os números chegarem, a
// contagem acontecia no 0 e o valor de verdade aparecia pronto.
// Agora conta: (1) ao abrir do zero e (2) toda vez que o app volta pra frente
// (AppState 'active'), e só quando há número pra contar. Voltar pra aba sem
// sair do app não conta de novo (seria espera). A marca mora no módulo porque
// a tela é desmontada e montada a cada troca de aba.
const DURACAO_DA_CONTAGEM = 1500;
const desacelerar = Easing.out(Easing.cubic);
let contagemPendente = true;
const ouvintes = new Set();
AppState.addEventListener('change', (s) => {
  if (s !== 'active') return;
  contagemPendente = true;
  ouvintes.forEach((f) => f());
});

// Devolve o avanço da contagem, de 0 a 1. `pronto`: já chegaram os números.
// `visivel`: na abertura o girador da casca cobre a tela; a contagem espera
// ele sair, senão acontece escondida e a pessoa só vê o fim.
function useContagemDoPlacar(visivel, pronto) {
  const [avanco, setAvanco] = React.useState(contagemPendente ? 0 : 1);
  const [vez, setVez] = React.useState(0);
  const [rodada, setRodada] = React.useState(0);
  React.useEffect(() => {
    const f = () => { setAvanco(0); setVez((v) => v + 1); };
    ouvintes.add(f);
    return () => { ouvintes.delete(f); };
  }, []);
  React.useEffect(() => {
    if (!contagemPendente || !visivel || !pronto) return undefined;
    contagemPendente = false;
    const inicio = Date.now();
    let quadro = 0, primeiro = true;
    const passo = () => {
      // a rodada (que dispara a entrada dos cartões) nasce no 1º quadro da contagem
      if (primeiro) { primeiro = false; setRodada((n) => n + 1); }
      const x = Math.min(1, (Date.now() - inicio) / DURACAO_DA_CONTAGEM);
      setAvanco(desacelerar(x));
      if (x < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(quadro); setAvanco(1); };
  }, [visivel, pronto, vez]);
  return { avanco, rodada };
}

// O número na altura `avanco` da contagem. No fim devolve o valor ORIGINAL,
// intocado; e o que não for número (o site mandou outra coisa) não conta.
function contado(valor, avanco) {
  const n = Number(valor);
  if (avanco >= 1 || !Number.isFinite(n)) return valor;
  return Math.round(n * avanco);
}

// Sem onPress (continentes, desenho c1 de 05/10), a linha não é botão e
// não leva a seta.
// `n` é o que aparece; `total` é o valor de verdade, pro leitor de tela não
// ler um número do meio da contagem.
// "Você está no X?" — a faixa que aparece quando o aparelho reconhece um
// lugar por perto. No site ela virou um bloco verde inteiro, e o ícone saiu:
// dentro de um bloco verde ele só repetia que ali tem algo acontecendo.
function FaixaDeCheckin({ nome, acao }) {
  return (
    <View style={e.checkin}>
      <Text style={e.checkinQ} numberOfLines={2}>
        Você está em <Text style={e.checkinNome}>{nome}</Text>?
      </Text>
      <Pressable
        onPress={() => acao('checkinAdd')}
        style={({ pressed }) => [e.checkinAdd, pressed && { opacity: 0.85 }]}
        accessibilityRole="button"
      >
        <Text style={e.checkinAddTxt}>{t("Adicionar")}</Text>
      </Pressable>
      <Pressable
        onPress={() => acao('checkinIgnorar')}
        hitSlop={6}
        style={({ pressed }) => [e.checkinX, pressed && { opacity: 0.4 }]}
        accessibilityRole="button"
        accessibilityLabel={t("Ignorar")}
      >
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke={ON_GREEN} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
    </View>
  );
}

// Os três passos de quem ainda não marcou país nenhum. O primeiro pinta o
// mapa na hora, sem precisar criar viagem.
function MapaEmBranco({ nome, acao }) {
  const passos = [
    ['marcarPaises', t('Marcar países que já visitei'), t('o mapa pinta na hora')],
    ['novoLugar', t('Salvar seu primeiro spot'), t('um lugar que você amou ou quer ir')],
    ['convidar', t('Chamar um amigo'), t('e vejam os spots um do outro')],
  ];
  return (
    <View style={e.branco}>
      <Text style={e.brancoTitulo}>{nome ? t('Oi, ') + nome + '. ' : ''}{t('Seu mapa está em branco.')}</Text>
      <Text style={e.brancoSub}>{t("Comece pelos países onde você já esteve. Leva um minuto.")}</Text>
      {passos.map(([a, titulo, sub], i) => (
        <Pressable
          key={a}
          onPress={() => acao(a)}
          style={({ pressed }) => [e.passo, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          <View style={e.passoN}><Text style={e.passoNTxt}>{i + 1}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={e.passoTitulo}>{titulo}</Text>
            <Text style={e.passoSub}>{sub}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function CardDeViagem({ t, grande, altura, aoAbrir }) {
  const [falhou, setFalhou] = React.useState(false);
  return (
    <Pressable
      onPress={aoAbrir}
      style={({ pressed }) => [e.vgCard, { height: altura }, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={t.nome}
    >
      {t.foto && !falhou ? (
        <Image
          source={{ uri: t.foto }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setFalhou(true)}
        />
      ) : null}
      {/* O site usa um degradê só (preto .55 embaixo, transparente aos 55%).
          Aqui são três faixas: é a única forma sem arrastar biblioteca de
          gradiente pra dentro do aplicativo por causa de um véu. */}
      <View style={e.veu1} pointerEvents="none" />
      <View style={e.veu2} pointerEvents="none" />
      <View style={e.veu3} pointerEvents="none" />
      <View style={e.vgPe}>
        <Text style={grande ? e.vgNomeG : e.vgNome} numberOfLines={2}>{t.nome}</Text>
        <Text style={grande ? e.vgMetaG : e.vgMeta} numberOfLines={1}>
          {(grande ? t.meta : t.metaCurta || t.meta) || ''}
        </Text>
      </View>
    </Pressable>
  );
}

// O mosaico do site é uma grade 2fr/1fr em que o primeiro card ocupa duas
// linhas. Não existe grade em React Native, então a mesma disposição é montada
// à mão — e o resultado é o mesmo que o navegador produz por posicionamento
// automático: o destaque na coluna larga, os dois seguintes empilhados na
// estreita, e daí em diante uma linha larga + uma estreita por vez.
const LINHA = 118;
const FOLGA = 8;

// eslint-disable-next-line no-unused-vars -- o mosaico saiu no redesenho (06/11); fica até a fileira ser aprovada no iPhone
function Mosaico({ viagens, acao }) {
  const abrir = (t) => () => acao('abrir', t.id);
  const [destaque, ...resto] = viagens;
  const coluna = resto.slice(0, 2);
  const pares = [];
  for (let i = 2; i < resto.length; i += 2) pares.push(resto.slice(i, i + 2));

  return (
    <View style={e.mosaico}>
      <View style={e.mosaicoLinha}>
        <View style={e.colLarga}>
          <CardDeViagem t={destaque} grande altura={LINHA * 2 + FOLGA} aoAbrir={abrir(destaque)} />
        </View>
        <View style={e.colEstreita}>
          {coluna.map((t) => (
            <CardDeViagem key={t.id} t={t} altura={LINHA} aoAbrir={abrir(t)} />
          ))}
          {/* Com uma viagem só na coluna, o vazio embaixo é o próprio fundo:
              nada de card fantasma pra fechar a grade. */}
        </View>
      </View>
      {pares.map((par) => (
        <View key={par[0].id} style={e.mosaicoLinha}>
          <View style={e.colLarga}>
            <CardDeViagem t={par[0]} altura={LINHA} aoAbrir={abrir(par[0])} />
          </View>
          <View style={e.colEstreita}>
            {par[1] ? (
              <CardDeViagem t={par[1]} altura={LINHA} aoAbrir={abrir(par[1])} />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

// OS CARTÕES VIVOS (09/12, aprovado pelo Lucas: "Pode levar"). Os números
// saíram do tamanho gigante e foram pra três cartões de vidro: Países (o globo
// dentro do anel "% do mundo" e as bandeiras), Cidades e Spots (fotos em leque
// e "+N este mês"). O que dá vida, tudo junto com a contagem: os cartões entram
// em fila, números e anel contam do zero, as bandeiras caem quicando, as fotos
// abrem em leque, um brilho atravessa uma vez e a borda do cartão Países tem
// uma luz que dá a volta, como a da barra do SpotAI. Inclinar com o dedo foi
// testado e recusado ("não gostei"). Mesmo desenho da prévia do site
// (_local/design-pais/numeros.js, 'cards').
const ICONE = {
  globo: ['M3 12h18', 'M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
  cidade: ['M3 21V9l6-2.5v14.5', 'M9 21V11l8-3v13', 'M17 21V13l4 1.5V21', 'M3 21h18'],
  pino: ['M12 21c4-4.4 6-7.7 6-10.5a6 6 0 1 0-12 0C6 13.3 8 16.6 12 21Z'],
};
function Icone({ nome, tam = 18 }) {
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24">
      {nome === 'globo' ? <Circle cx={12} cy={12} r={9} stroke={INK} strokeWidth={1.7} fill="none" /> : null}
      {nome === 'pino' ? <Circle cx={12} cy={10.5} r={2.2} stroke={INK} strokeWidth={1.7} fill="none" /> : null}
      {ICONE[nome].map((d, i) => (
        <Path key={i} d={d} stroke={INK} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

// O vidro: degradê de fundo, brilho de cor no canto de cima e borda de 1px que
// acende em cima. `luz` (0 a 1, opcional) é a posição da luz que corre na borda.
function Vidro({ id, w, h, cor, luz }) {
  if (!w || !h) return null;
  const a = (luz || 0) * 2 * Math.PI;
  const lx = w / 2 + (w / 2) * Math.cos(a), ly = h / 2 + (h / 2) * Math.sin(a);
  return (
    <Svg style={StyleSheet.absoluteFill} width={w} height={h} pointerEvents="none">
      <Defs>
        <LinearGradient id={id + 'f'} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.075} />
          <Stop offset="0.65" stopColor="#FFFFFF" stopOpacity={0.02} />
        </LinearGradient>
        <LinearGradient id={id + 'b'} x1="0" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.22} />
          <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.04} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.02} />
        </LinearGradient>
        <RadialGradient id={id + 'g'} cx={w} cy={0} r={110} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={cor} stopOpacity={0.2} />
          <Stop offset="1" stopColor={cor} stopOpacity={0} />
        </RadialGradient>
        {luz != null ? (
          <RadialGradient id={id + 'l'} cx={lx} cy={ly} r={Math.max(w, h) * 0.42} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#B9E8C9" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#B9E8C9" stopOpacity={0} />
          </RadialGradient>
        ) : null}
      </Defs>
      <Rect x={0} y={0} width={w} height={h} rx={20} fill={'url(#' + id + 'f)'} />
      <Rect x={0} y={0} width={w} height={h} rx={20} fill={'url(#' + id + 'g)'} />
      <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={19.5} fill="none" stroke={'url(#' + id + 'b)'} strokeWidth={1} />
      {luz != null ? (
        <Rect x={0.75} y={0.75} width={w - 1.5} height={h - 1.5} rx={19.25} fill="none" stroke={'url(#' + id + 'l)'} strokeWidth={1.5} />
      ) : null}
    </Svg>
  );
}

// A luz que dá a volta na borda: uma volta a cada 6 s, ~30 quadros por segundo
// (só redesenha o Svg do vidro de um cartão).
function useLuzQueRoda() {
  const [luz, setLuz] = React.useState(0);
  React.useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => setLuz(((Date.now() - t0) / 6000) % 1), 33);
    return () => clearInterval(id);
  }, []);
  return luz;
}

// O brilho que atravessa o cartão uma vez, quando a contagem termina.
function Brilho({ id, w, h, passo }) {
  if (!w || !h) return null;
  const larg = w * 0.4;
  const x = passo.interpolate({ inputRange: [0, 1], outputRange: [-larg * 1.6, w * 1.3] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -h * 0.2, width: larg, height: h * 1.4, transform: [{ translateX: x }, { skewX: '-18deg' }] }}>
      <Svg width={larg} height={h * 1.4}>
        <Defs>
          <LinearGradient id={id + 'br'} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={larg} height={h * 1.4} fill={'url(#' + id + 'br)'} />
      </Svg>
    </Animated.View>
  );
}

function Cartao({ id, cor, luz, entrada, brilho, onPress, falado, estilo, children }) {
  const [tam, setTam] = React.useState({ w: 0, h: 0 });
  const y = entrada.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  const s = entrada.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] });
  return (
    <Animated.View style={[estilo, { opacity: entrada, transform: [{ translateY: y }, { scale: s }] }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={falado}
        onLayout={(ev) => { const l = ev.nativeEvent.layout; setTam({ w: l.width, h: l.height }); }}
        style={({ pressed }) => [e.cartao, pressed && { opacity: 0.7 }]}
      >
        <Vidro id={id} w={tam.w} h={tam.h} cor={cor} luz={luz} />
        <View style={[StyleSheet.absoluteFill, e.cartaoClip]} pointerEvents="none">
          <Brilho id={id} w={tam.w} h={tam.h} passo={brilho} />
        </View>
        {children}
      </Pressable>
    </Animated.View>
  );
}

// Bandeira que cai quicando, como ficha na mesa.
function Ficha({ estilo, i, rodada, animar, children }) {
  const [v] = React.useState(() => new Animated.Value(animar ? 0 : 1));
  React.useEffect(() => {
    if (!rodada) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 500, delay: 550 + i * 90, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }).start();
  }, [rodada, i, v]);
  const y = v.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] });
  return <Animated.View style={[estilo, { opacity: v, transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

// Três fotos empilhadas que abrem em leque.
const GIRO = [-8, 4, -3];
function Leque({ fotos, abre, quantas }) {
  // 09/12 (placar compacto): duas fotos de 28. 28/12: menos, se o texto do
  // cartão precisar do lugar (quantas vem da medida, ver useSobra).
  const lista = (fotos || []).slice(0, Math.min(2, quantas == null ? 2 : quantas));
  if (!lista.length) return null;
  return (
    <View style={{ width: 30 + (lista.length - 1) * 16, height: 32 }}>
      {lista.map((u, i) => {
        const x = abre.interpolate({ inputRange: [0, 1], outputRange: [i * 4, i * 16] });
        const r = abre.interpolate({ inputRange: [0, 1], outputRange: ['0deg', GIRO[i] + 'deg'] });
        return (
          <Animated.Image key={i} source={{ uri: u }}
            style={[e.leqFoto, { zIndex: i, transform: [{ translateX: x }, { rotate: r }] }]} />
        );
      })}
    </View>
  );
}

// As medidas das peças dos cartões, as mesmas do estilo lá embaixo.
const LEQUE = { primeira: 30, cadaOutra: 16 };   // Leque: 30 + 16 por foto a mais
const FICHA = { primeira: 20, cadaOutra: 14, reserva: 36 }; // ficha de 20 que entra 6 na vizinha; o "+12"

// Quanto sobra na fileira de um cartão depois do que é fixo (ícone e vãos) e
// do TEXTO INTEIRO. O texto é medido numa cópia invisível com o valor final
// (não o da contagem, que vai crescendo), pra as peças não saírem no meio da
// animação. Antes da primeira medida devolve null: vale o desenho cheio.
function useSobra(fixo) {
  const [m, setM] = React.useState({ caixa: 0, texto: 0 });
  const [medir] = React.useState(() => (qual) => (ev) => {
    // A favor do texto: a caixa arredonda pra baixo e o texto pra cima. Com os
    // dois pra cima, meio ponto bastava pra "spots" virar "sp…" em 360.
    const l = ev.nativeEvent.layout.width;
    const w = qual === 'caixa' ? Math.floor(l) : Math.ceil(l);
    setM((a) => (a[qual] === w ? a : { ...a, [qual]: w }));
  });
  const [aoMedirCaixa] = React.useState(() => medir('caixa'));
  const [aoMedirTexto] = React.useState(() => medir('texto'));
  // -1: a medida chega arredondada (no navegador das capturas, pro inteiro
  // mais perto), e 29,45 lido como 29 já cortava a palavra. Um ponto de folga.
  return { aoMedirCaixa, aoMedirTexto, sobra: m.caixa && m.texto ? m.caixa - fixo - m.texto - 1 : null };
}
function Medida({ aoMedir, children }) {
  return (
    <View style={e.medida} onLayout={aoMedir} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
  );
}

function Placar({ d, acao, visivel }) {
  const pronto = (Number(d.paises) || 0) + (Number(d.spots) || 0) + (Number(d.cidades) || 0) > 0;
  const { avanco, rodada } = useContagemDoPlacar(visivel, pronto);
  const c = d.cartoes || {};
  const animar = avanco < 1;
  // entrada em fila, leque e brilho: valores que a contagem dispara juntos
  const [ent] = React.useState(() => [0, 1, 2].map(() => new Animated.Value(animar ? 0 : 1)));
  const [leque] = React.useState(() => new Animated.Value(animar ? 0 : 1));
  const [brilho] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    if (!rodada) return;
    ent.forEach((v) => v.setValue(0)); leque.setValue(0); brilho.setValue(0);
    Animated.stagger(90, ent.map((v) => Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start();
    Animated.sequence([
      Animated.delay(250 + DURACAO_DA_CONTAGEM),
      Animated.spring(leque, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
      Animated.timing(brilho, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [rodada, ent, leque, brilho]);
  // Rede: se a contagem foi interrompida antes do 1º quadro (o avanço pula pro
  // fim sem rodada), os cartões não podem ficar invisíveis.
  React.useEffect(() => {
    if (avanco >= 1 && !rodada) { ent.forEach((v) => v.setValue(1)); leque.setValue(1); }
  }, [avanco, rodada, ent, leque]);
  const luz = useLuzQueRoda();
  const paises = contado(d.paises, avanco);
  const volta = 2 * Math.PI * 24;
  const f = Math.min(1, (Number(d.paises) || 0) / PAISES_NO_MUNDO);
  const arco = (d.paises > 0 ? Math.max(f * volta, 3) : 0) * avanco;
  const selo = (n) => (n > 0 ? <Text style={e.novo}>{' +' + n}</Text> : null);
  const band = c.bandeiras || [];
  // O texto manda; fotos e bandeiras ocupam o que sobrar.
  const sp = useSobra(48 + 12 + 12), sc = useSobra(32 + 10 + 10), ss = useSobra(32 + 10 + 10);
  const fotosQueCabem = (s) => (s.sobra == null ? 2 : quantasCabem(s.sobra, LEQUE.primeira, LEQUE.cadaOutra, 2));
  const fichas = sp.sobra == null ? { mostra: band.length, mais: c.maisPaises || 0 }
    : bandeirasQueCabem(sp.sobra, band.length, c.maisPaises || 0, FICHA.reserva, FICHA.primeira, FICHA.cadaOutra);
  return (
    <View style={e.cartoes}>
      <Cartao id="cp" cor="#7FD3A6" luz={luz} entrada={ent[0]} brilho={brilho} onPress={() => acao('mapa')}
        falado={d.paises + ' ' + t('países')} estilo={null}>
        <View style={e.cartaoLargo} onLayout={sp.aoMedirCaixa}>
          <Medida aoMedir={sp.aoMedirTexto}>
            <Text style={e.cartaoV}>{(Number(d.paises) || 0) + ' ' + t('países')}</Text>
            <Text style={e.cartaoR}>{fracaoDoMundo(Number(d.paises) || 0) + ' ' + t('do mundo')}</Text>
          </Medida>
          <View style={e.anelP}>
            <Svg width={48} height={48} viewBox="0 0 52 52" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="anelP" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#7FD3A6" />
                  <Stop offset="1" stopColor="#F2EDE3" />
                </LinearGradient>
              </Defs>
              <Circle cx={26} cy={26} r={24} fill="none" stroke="rgba(245,245,243,0.09)" strokeWidth={3} />
              <Circle cx={26} cy={26} r={24} fill="none" stroke="url(#anelP)" strokeWidth={3} strokeLinecap="round"
                strokeDasharray={arco + ' ' + volta} transform="rotate(-90 26 26)" />
            </Svg>
            <View style={e.icChip32}><Icone nome="globo" tam={15} /></View>
          </View>
          <View style={e.cartaoMeio}>
            <Text style={e.cartaoV}>{paises + ' ' + t('países')}</Text>
            <Text style={e.cartaoR}>{fracaoDoMundo(paises) + ' ' + t('do mundo')}</Text>
          </View>
          <View style={e.fichas}>
              {band.slice(0, fichas.mostra).map((b, i) => (
                <Ficha key={i} i={i} rodada={rodada} animar={animar} estilo={[e.ficha, i ? e.fichaJunta : null]}>
                  <Text style={e.fichaTx}>{b}</Text>
                </Ficha>
              ))}
              {fichas.mais > 0 ? (
                <Ficha i={fichas.mostra} rodada={rodada} animar={animar} estilo={null}>
                  <Text style={e.fichaMais}>{'+' + fichas.mais}</Text>
                </Ficha>
              ) : null}
          </View>
        </View>
      </Cartao>
      <View style={e.cartoesLinha}>
        <Cartao id="cc" cor="#5AAAC8" entrada={ent[1]} brilho={brilho} onPress={() => acao('lista', 'cities')}
          falado={d.cidades + ' ' + t('cidades')} estilo={e.metade}>
          <View style={e.cartaoBase} onLayout={sc.aoMedirCaixa}>
            <Medida aoMedir={sc.aoMedirTexto}><Text style={e.cartaoV}>{Number(d.cidades) || 0}</Text><Text style={e.cartaoR}>{t('cidades')}{selo(c.novasCidades)}</Text></Medida>
            <View style={e.icChip32}><Icone nome="cidade" tam={15} /></View>
            <View style={e.cartaoMeio}><Text style={e.cartaoV}>{contado(d.cidades, avanco)}</Text><Text style={e.cartaoR} numberOfLines={1}>{t('cidades')}{selo(c.novasCidades)}</Text></View>
            <Leque fotos={c.fotosCidades} abre={leque} quantas={fotosQueCabem(sc)} />
          </View>
        </Cartao>
        <Cartao id="cs" cor="#F2EDE3" entrada={ent[2]} brilho={brilho} onPress={() => acao('lista', 'spots')}
          falado={d.spots + ' ' + t('spots')} estilo={e.metade}>
          <View style={e.cartaoBase} onLayout={ss.aoMedirCaixa}>
            <Medida aoMedir={ss.aoMedirTexto}><Text style={e.cartaoV}>{Number(d.spots) || 0}</Text><Text style={e.cartaoR}>{t('spots')}{selo(c.novosSpots)}</Text></Medida>
            <View style={e.icChip32}><Icone nome="pino" tam={15} /></View>
            <View style={e.cartaoMeio}><Text style={e.cartaoV}>{contado(d.spots, avanco)}</Text><Text style={e.cartaoR} numberOfLines={1}>{t('spots')}{selo(c.novosSpots)}</Text></View>
            <Leque fotos={c.fotosSpots} abre={leque} quantas={fotosQueCabem(ss)} />
          </View>
        </Cartao>
      </View>
    </View>
  );
}

// aoRolar (08/12): a casca quer saber onde a rolagem está pra encurtar a
// barra de baixo. Opcional — casca que não manda, nada muda.
// visivel (08/12): false enquanto o girador de abertura cobre a tela. Só o
// `false` segura a contagem do placar; sem a prop, vale como visível.
export default function TelaViagens({ dados, ocupado, acao, aoRolar, visivel }) {
  const margem = useSafeAreaInsets();
  // Dedo no mapa: a página não rola (o arrasto é do mapa).
  const [travado, setTravado] = React.useState(false);
  // O mapa em tela cheia (28/12): guarda a vista com que ele abre. Desenhado
  // AO LADO da rolagem, não dentro dela (o porquê está em MapaCheio).
  const [mapaCheio, setMapaCheio] = React.useState(null);

  if (!dados) {
    return (
      <View style={[e.fundo, e.centro]}>
        <ActivityIndicator size="large" color={GREEN} />
      </View>
    );
  }

  const d = dados;
  const viagens = d.viagensDaRegiao || [];

  return (
    <>
    <ScrollView
      style={e.fundo}
      scrollEnabled={!travado}
      // A cada quadro (16 ms): a barra tem que reagir junto com o dedo.
      scrollEventThrottle={16}
      onScroll={aoRolar ? (ev) => aoRolar(ev.nativeEvent.contentOffset.y) : undefined}
      contentContainerStyle={{ paddingBottom: folgaDeRolagem(margem.bottom) }}
      refreshControl={
        <RefreshControl refreshing={!!ocupado} onRefresh={() => acao('recarregar')} tintColor={INK3} />
      }
    >
      {/* A faixa da marca fica ACIMA do mapa, não em cima dele: o logotipo
          caía sobre o Canadá e o avatar sobre o Japão. */}
      {/* Sem margem.top: a casca já está dentro de um SafeAreaView com a
          borda de cima, e somar de novo dobrava o vão acima do SPOT (25/09). */}
      <View style={[e.mapaArea, { paddingTop: 18 }]}>
        <View style={e.topoLinha}>
          <Text style={e.marca}>SPOT</Text>
          <View style={e.topoAcoes}>
            {/* 18/11: o + de cima saiu (o Lucas): o + da barra de baixo é o único. */}
            {/* 18/11: Amigos saiu da barra; a entrada é aqui, ao lado do sino. */}
            <Pressable
              onPress={() => acao('amigos')}
              style={({ pressed }) => [e.mais, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t("Amigos")}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Circle cx="9" cy="8.5" r="3" stroke={INK} strokeWidth={1.8} fill="none" />
                <Path d="M3.8 19a5.2 5.2 0 0 1 10.4 0" stroke={INK} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Path d="M16 6.2a3 3 0 0 1 0 5.6" stroke={INK} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                <Path d="M17.2 14.4a5.2 5.2 0 0 1 3 4.6" stroke={INK} strokeWidth={1.8} strokeLinecap="round" fill="none" />
              </Svg>
            </Pressable>
            {/* Redesenho 06/11: o sino da Atividade, como no canvas. */}
            <Pressable
              onPress={() => acao('atividade')}
              style={({ pressed }) => [e.mais, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t("Atividade")}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path d="M6.5 16.5h11l-1.3-1.8V10.5a4.2 4.2 0 0 0-8.4 0v4.2l-1.3 1.8Z" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
                <Path d="M10.2 19a1.9 1.9 0 0 0 3.6 0" stroke={INK} strokeWidth={1.8} strokeLinecap="round" fill="none" />
              </Svg>
            </Pressable>
            <Pressable
              onPress={() => acao('perfil')}
              accessibilityRole="button"
              accessibilityLabel={t("Abrir seu perfil")}
            >
              {d.avatar ? (
                <Image source={{ uri: d.avatar }} style={e.avatar} />
              ) : (
                <View style={e.avatar}>
                  <Text style={e.avatarTxt}>{d.inicial}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
        {/* 18/11 (V3): o mapa se move aqui mesmo; tocar num país abre o resumo dele. */}
        <View style={e.mapa} accessibilityLabel={t("Seu mapa")}>
          <MapaNavegavel visitados={d.mapa} cidades={d.cidadesNoMapa} spots={d.spotsNoMapa} aoTocarPais={(n) => acao('pais', n)} aoTocarSpot={(id) => acao('spot', id)} aoSegurar={setTravado} ativo={visivel !== false} aoAbrirCheio={setMapaCheio} cheiaAberta={!!mapaCheio} />
        </View>
      </View>

      {/* A SOMBRA AQUI É EXCEÇÃO, e é a única do app: o --surface está a 12
          pontos de luminosidade do --base e sem ela o olho não acha a borda do
          bloco. Escolha do Lucas entre três saídas testadas. */}
      {/* Redesenho 06/11 (quadro Você): o anel "% do mundo" ao lado dos
          números, sem caixa em volta. */}
      {d.placar !== false ? <Placar d={d} acao={acao} visivel={visivel !== false} /> : null}

      {/* Sem país nenhum, o placar zerado some e entram os três passos
          (rodada 1 do desenho de 25/09). */}
      {d.emBranco ? <MapaEmBranco nome={d.emBranco.nome} acao={acao} /> : null}

      {d.convite ? (
        <Text style={e.convite}>{t("Crie uma viagem para pintar o primeiro país.")}</Text>
      ) : null}

      {d.checkin ? <FaixaDeCheckin nome={d.checkin.nome} acao={acao} /> : null}

      {/* Onde você mora: fixa, acima das viagens, e não some nunca. Lugar da
          cidade de casa não é viagem. */}
      {d.casa ? (
        <View style={e.corpo}>
          <View style={e.cab}>
            <Text style={e.secaoTitulo}>{t("Em casa")}</Text>
            {d.casa.n ? (
              <Pressable onPress={() => acao('casa')} accessibilityRole="button">
                <Text style={e.cabMais}>{t('Ver os ') + d.casa.n}</Text>
              </Pressable>
            ) : null}
          </View>
          {/* Foto grande só com o nome (o Lucas: "odeio esses rodapés") e as
              fotos dos 3 últimos spots no canto. */}
          <Pressable
            onPress={() => acao('casa')}
            style={({ pressed }) => [e.casa, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={d.casa.cidade}
          >
            {d.casa.foto ? <Image source={{ uri: d.casa.foto }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
            <View style={e.veu1} pointerEvents="none" />
            <View style={e.veu2} pointerEvents="none" />
            <View style={e.veu3} pointerEvents="none" />
            <Text style={e.casaNome} numberOfLines={1}>{d.casa.cidade}</Text>
            {(d.casa.minis || []).length ? (
              <View style={e.minis} pointerEvents="none">
                {d.casa.minis.map((u, i) => (
                  <Image key={u + i} source={{ uri: u }} style={[e.mini, i > 0 && { marginLeft: -10 }]} />
                ))}
              </View>
            ) : null}
          </Pressable>
        </View>
      ) : null}

      {d.primeiro ? (
        // a3 (handoff 01/10): conta sem nenhum spot. 'Colar uma lista' só com a
        // IA ligada no servidor (o site manda primeiro.ia).
        <View style={e.corpo}>
          <Text style={e.primeiroTitulo}>{t("Seu primeiro spot")}</Text>
          <Text style={e.vazioTexto}>{t("Salve um lugar que você indicaria pra qualquer amigo.")}</Text>
          <Pressable
            onPress={() => acao('novoLugar')}
            style={({ pressed }) => [e.adicionar, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <Text style={e.adicionarTxt}>{t("Adicionar spot")}</Text>
          </Pressable>
          {d.primeiro.ia ? (
            <>
              <Pressable
                onPress={() => acao('importar')}
                style={({ pressed }) => [e.adicionar, e.secundario, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
              >
                <Text style={[e.adicionarTxt, e.secundarioTxt]}>{t("Colar uma lista do celular")}</Text>
              </Pressable>
              <Text style={e.primeiroNota}>{t("Notas, WhatsApp, Instagram: cole o texto e o Spot encontra os lugares.")}</Text>
            </>
          ) : null}
        </View>
      ) : d.vazio ? (
        <View style={e.corpo}>
          <Text style={e.secaoTitulo}>{t("Viagens")}</Text>
          <Text style={e.vazioTexto}>{d.vazioTexto || t('Salve o primeiro spot e a viagem aparece aqui sozinha.')}</Text>
          <Pressable
            onPress={() => acao('novoLugar')}
            style={({ pressed }) => [e.adicionar, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <Text style={e.adicionarTxt}>{t("Adicionar spot")}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={e.corpo}>
          <View style={e.cab}>
            <Text style={e.secaoTitulo}>{t("Viagens")}</Text>
            <Pressable onPress={() => acao('novoLugar')} accessibilityRole="button">
              <Text style={e.cabMais}>{t("+ Adicionar")}</Text>
            </Pressable>
          </View>

          {/* Redesenho 06/11: pílulas Todas · Europa · Américas…, a ligada no
              branco quente; as viagens numa fileira de fotos só com o nome. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={e.foraDaMargem}
            contentContainerStyle={e.pilulas}
          >
            {(d.regioes || []).map((r) => {
              const on = r.nome === d.regiao;
              return (
                <Pressable
                  key={r.nome}
                  onPress={() => acao('regiao', r.nome)}
                  style={({ pressed }) => [e.pil, on && e.pilOn, pressed && { opacity: 0.6 }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[e.pilTxt, on && e.pilTxtOn]}>{r.nome}</Text>
                  <Text style={[e.pilN, on && e.pilTxtOn]}>{r.n}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {viagens.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={e.foraDaMargem}
              contentContainerStyle={e.trilho}
            >
              {viagens.map((v) => (
                <Pressable
                  key={v.id}
                  onPress={() => acao('abrir', v.id)}
                  style={({ pressed }) => [e.via, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                  accessibilityLabel={v.nome}
                >
                  {v.foto ? <Image source={{ uri: v.foto }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
                  <View style={e.veu1} pointerEvents="none" />
                  <View style={e.veu2} pointerEvents="none" />
                  <View style={e.veu3} pointerEvents="none" />
                  <Text style={e.viaNome} numberOfLines={2}>{v.nome}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {/* O "Adicionar spot" do fim da lista saiu (09/10, o Lucas): repetia
              o "+" do topo. Fica só no vazio e no "Seu primeiro spot". */}
        </View>
      )}
    </ScrollView>
    {mapaCheio ? (
      <MapaCheio
        visitados={d.mapa}
        cidades={d.cidadesNoMapa}
        spots={d.spotsNoMapa}
        aoTocarPais={(n) => acao('pais', n)}
        aoTocarSpot={(id) => acao('spot', id)}
        inicio={mapaCheio}
        aoFechar={() => setMapaCheio(null)}
      />
    ) : null}
    </>
  );
}

const e = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: BASE },
  centro: { alignItems: 'center', justifyContent: 'center' },

  // .dash-mapa-area — a altura nasce do mapa, não de um número escolhido.
  mapaArea: { overflow: 'hidden' },
  topoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  // O wordmark do site é desenho: Cinzel 100 com espaçamento 6, num quadro de
  // 76 de altura reduzido a 20px na tela. 100×20/76 = 26, e 6×20/76 = 1,6.
  marca: { fontFamily: 'Cinzel', fontSize: 26, lineHeight: 30, color: GREEN, letterSpacing: 1.6 },
  mapa: { marginTop: 24 },
  topoAcoes: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mais: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: BASE,
    alignItems: 'center', justifyContent: 'center',
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: GREEN,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt: { fontSize: 16, color: ON_GREEN, fontWeight: '600' },

  // .placar-card
  // Redesenho 06/11: sem caixa e sem sombra; o anel ao lado dos números.
  placar: { flexDirection: 'row', alignItems: 'center', gap: 22, marginHorizontal: 20, marginTop: 24 },
  cartoes: { marginHorizontal: 20, marginTop: 16, gap: 10 },
  cartoesLinha: { flexDirection: 'row', gap: 10 },
  metade: { flex: 1 },
  cartao: { borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, overflow: 'hidden' },
  cartaoClip: { overflow: 'hidden', borderRadius: 20 },
  cartaoLargo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartaoMeio: { flex: 1, minWidth: 0 },
  anelP: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  icChip32: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(245,245,243,0.08)', alignItems: 'center', justifyContent: 'center' },
  novo: { fontFamily: NEGRITO, color: '#9BE3BC' },
  icChip44: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(245,245,243,0.08)', alignItems: 'center', justifyContent: 'center' },
  icChip: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(245,245,243,0.08)', alignItems: 'center', justifyContent: 'center' },
  cartaoV: { fontFamily: NEGRITO, fontSize: 19, color: INK, letterSpacing: -0.4 },
  cartaoR: { fontFamily: CORPO, fontSize: 12, color: INK2 },
  cartaoTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  cartaoBase: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Cópia invisível do texto do cartão, só pra medir a largura dele inteiro.
  medida: { position: 'absolute', left: 0, top: 0, opacity: 0 },
  selo: { fontFamily: NEGRITO, fontSize: 11, color: '#9BE3BC', backgroundColor: 'rgba(127,211,166,0.12)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  fichas: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
  ficha: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#0E2D24', borderWidth: 2, borderColor: '#10342A', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fichaJunta: { marginLeft: -6 },
  fichaTx: { fontSize: 11, lineHeight: 14 },
  fichaMais: { fontFamily: CORPO, fontSize: 11, color: INK2, marginLeft: 8 },
  leqFoto: { position: 'absolute', left: 0, top: 2, width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: '#0F2E25', backgroundColor: PHOTO_EMPTY },
  // 15a: a frase entre o mapa e o placar. 20 acima, 16 abaixo (marginTop do placar).
  frase: { marginTop: 20, marginHorizontal: 20 },
  frase1: { fontSize: 14, lineHeight: 18, color: INK2 },
  frase2: { fontSize: 30, fontWeight: '700', letterSpacing: -1.2, lineHeight: 32, color: GREEN },
  // Os três em FILEIRA, número em cima e rótulo embaixo — o desenho do site
  // (29/09). Lado a lado eles se comparam; empilhados viravam uma lista.
  placarCol: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  pcItem: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  pcN: { fontFamily: DISPLAY, fontSize: 46, color: INK, lineHeight: 46 },
  pcR: { fontFamily: CORPO, fontSize: 12, color: INK2 },
  pcSeta: { fontSize: 12, color: INK3 },

  convite: { fontSize: 12.5, color: INK3, maxWidth: 230, lineHeight: 18, marginTop: 14, marginHorizontal: 20 },

  // .checkin-banner — bloco verde inteiro, sem borda e sem ícone.
  checkin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginTop: 16,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    backgroundColor: GREEN,
    borderRadius: 14,
  },
  checkinQ: { flex: 1, minWidth: 0, fontSize: 15, color: ON_GREEN, lineHeight: 20 },
  checkinNome: { color: ON_GREEN, fontWeight: '600' },
  checkinAdd: {
    borderRadius: 10, minHeight: 36, paddingHorizontal: 14,
    backgroundColor: BASE, alignItems: 'center', justifyContent: 'center',
  },
  checkinAddTxt: { color: GREEN, fontSize: 14, fontWeight: '600' },
  checkinX: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', opacity: 0.6 },

  // .dash-body
  corpo: { paddingHorizontal: 20, paddingTop: 36 },
  secaoTitulo: { fontFamily: DISPLAY, fontSize: 28, lineHeight: 30, color: INK },

  // .cont-aba
  abas: { gap: 18, paddingRight: 20 },
  aba: { paddingVertical: 6 },
  abaOn: { borderBottomWidth: 2, borderBottomColor: INK },
  abaTxt: { fontSize: 15, fontWeight: '600', color: INK3 },
  abaTxtOn: { color: INK },

  // .mosaico
  mosaico: { marginTop: 14, gap: FOLGA },
  mosaicoLinha: { flexDirection: 'row', gap: FOLGA },
  colLarga: { flex: 2 },
  colEstreita: { flex: 1, gap: FOLGA },

  // .vg-card
  vgCard: { borderRadius: 18, overflow: 'hidden', backgroundColor: PHOTO_EMPTY },
  veu1: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '22%', backgroundColor: 'rgba(0,0,0,0.42)' },
  veu2: { position: 'absolute', left: 0, right: 0, bottom: '22%', height: '16%', backgroundColor: 'rgba(0,0,0,0.26)' },
  veu3: { position: 'absolute', left: 0, right: 0, bottom: '38%', height: '17%', backgroundColor: 'rgba(0,0,0,0.11)' },
  vgPe: { position: 'absolute', left: 14, right: 14, bottom: 12 },
  vgNome: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3, color: '#fff' },
  vgNomeG: { fontSize: 22, fontWeight: '700', letterSpacing: -0.7, color: '#fff' },
  vgMeta: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 3 },
  vgMetaG: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 3 },

  vazioTexto: { fontSize: 15, color: INK2, lineHeight: 22 },

  // .mapa-branco
  branco: { marginHorizontal: 20, marginTop: 24 },
  brancoTitulo: { fontSize: 24, fontWeight: '700', letterSpacing: -0.7, lineHeight: 28, color: INK },
  brancoSub: { fontSize: 15, lineHeight: 22, color: INK2, marginTop: 8, marginBottom: 12 },
  passo: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  passoN: { width: 32, height: 32, borderRadius: 16, backgroundColor: SURFACE, alignItems: 'center', justifyContent: 'center' },
  passoNTxt: { fontSize: 15, fontWeight: '700', color: GREEN },
  passoTitulo: { fontSize: 16, fontWeight: '600', color: INK },
  passoSub: { fontSize: 13, color: INK2, marginTop: 2 },

  // .btn-primario .btn-largo — a ação saiu do botão flutuante e virou palavra
  // escrita no fim da lista.
  adicionar: {
    height: 48, marginTop: 20, borderRadius: 14, backgroundColor: GREEN,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch',
  },
  adicionarSolto: { paddingHorizontal: 24, alignSelf: 'center' },
  adicionarTxt: { color: ON_GREEN, fontSize: 14, fontWeight: '600' },
  secundario: { marginTop: 8, backgroundColor: SURFACE },
  secundarioTxt: { color: INK },
  primeiroTitulo: { fontSize: 26, fontWeight: '700', letterSpacing: -0.8, lineHeight: 30, color: INK, marginBottom: 6 },
  primeiroNota: { fontSize: 14, lineHeight: 20, color: INK3, marginTop: 10 },

  // ── Redesenho 06/11 (quadro Você). Valores do CSS .vc-* do site. ──
  anel: { width: 100, height: 100 },
  anelTx: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  anelPct: { fontFamily: DISPLAY, fontSize: 36, lineHeight: 36, color: GREEN },
  anelRot: { fontFamily: CORPO, fontSize: 11, color: INK2, marginTop: 2 },
  cab: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 },
  cabMais: { fontFamily: NEGRITO, fontSize: 13, color: GREEN },
  // 09/12 ("o card de são paulo está ganhando muito espaço"): faixa baixa.
  casa: { height: 104, borderRadius: 18, overflow: 'hidden', backgroundColor: PHOTO_EMPTY },
  casaNome: { position: 'absolute', left: 16, right: 120, bottom: 12, fontFamily: DISPLAY, fontSize: 28, lineHeight: 30, color: '#F5F5F3' },
  minis: { position: 'absolute', right: 14, bottom: 14, flexDirection: 'row' },
  mini: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: 'rgba(7,32,25,0.8)' },
  foraDaMargem: { marginHorizontal: -20 },
  pilulas: { gap: 8, paddingHorizontal: 20, marginBottom: 14 },
  pil: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: 'rgba(245,245,243,0.08)', flexDirection: 'row', alignItems: 'center', gap: 6 },
  pilOn: { backgroundColor: GREEN },
  pilTxt: { fontFamily: NEGRITO, fontSize: 14, color: 'rgba(245,245,243,0.82)' },
  pilN: { fontFamily: CORPO, fontSize: 14, color: 'rgba(245,245,243,0.45)' },
  pilTxtOn: { color: ON_GREEN },
  trilho: { gap: 10, paddingHorizontal: 20 },
  via: { width: 150, height: 196, borderRadius: 20, overflow: 'hidden', backgroundColor: PHOTO_EMPTY },
  viaNome: { position: 'absolute', left: 14, right: 14, bottom: 12, fontFamily: DISPLAY, fontSize: 24, lineHeight: 25, color: '#F5F5F3' },
});
