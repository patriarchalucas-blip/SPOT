// Barra de abas NATIVA.
//
// POR QUE ELA EXISTE
//
// É o item da regra 4.2 que ainda faltava: "navegação nativa em vez do
// cabeçalho do site". Com ela, a primeira coisa que o revisor toca no app já
// não é HTML — é componente do sistema, com o toque respondendo na hora, sem
// esperar o WebView processar evento.
//
// E é a peça que torna possível migrar o resto. Enquanto a navegação morava
// dentro da página, trocar UMA tela por nativa era impossível: ou tudo era
// web, ou tudo era nativo. Com a navegação fora, cada aba pode virar nativa
// no seu tempo, e as outras continuam vindo do site sem ninguém perceber.
//
// A REGRA VISUAL: TEM QUE FICAR IDÊNTICA
//
// Todo valor daqui foi copiado do CSS do site (.bottom-nav, .nav-item,
// .nav-icon, .nav-label), não escolhido de novo. Os desenhos dos ícones são
// os MESMOS caminhos de SVG do sistema de ícones do app. Se um dia alguém
// mexer em um dos dois lados, os dois têm que andar juntos — senão o app
// passa a ter duas barras diferentes dependendo de onde abre.
//
// DUAS BARRAS NESTE ARQUIVO (08/12)
//
// A de cima vale pra barra de quatro abas (BarraFixa), que é a do site de
// antes e fica como está. Quando o site manda `barraNova`, quem aparece é a
// BarraFlutuante: uma pílula com as quatro abas e o "+" separado à direita,
// que ao rolar vira "Pergunte ao SpotAI". As medidas dela vêm do desenho que
// o Lucas aprovou, não do CSS: dentro da casca a barra do site nem aparece.

import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { BASE, INK, INK2, INK3, GREEN, ON_GREEN, NEGRITO } from './cores';
import { t } from './idioma';

// Valores lidos do :root do index.html — não inventar aqui.

// Mesmos caminhos do ICONS no index.html. Traço 1.8, ponta e junta
// arredondadas, sem preenchimento — igual ao svg.ic do site.
// O traço é medido no quadro de 24: num ícone menor ele afina junto.
function Icone({ nome, cor, tamanho = 24 }) {
  const comum = { stroke: cor, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24">
      {nome === 'map' && (
        <>
          <Path d="M9 4.5 3.5 6.8v12.7l5.5-2.3 6 2.5 5.5-2.3V4.7L15 7 9 4.5Z" {...comum} />
          <Path d="M9 4.5V17" {...comum} />
          <Path d="M15 7v12.7" {...comum} />
        </>
      )}
      {nome === 'search' && (
        <>
          <Circle cx="11" cy="11" r="6.5" {...comum} />
          <Path d="M16 16l4 4" {...comum} />
        </>
      )}
      {nome === 'users' && (
        <>
          <Circle cx="9" cy="8.5" r="3" {...comum} />
          <Path d="M3.8 19a5.2 5.2 0 0 1 10.4 0" {...comum} />
          <Path d="M16 6.2a3 3 0 0 1 0 5.6" {...comum} />
          <Path d="M17.2 14.4a5.2 5.2 0 0 1 3 4.6" {...comum} />
        </>
      )}
      {nome === 'fire' && (
        <Path d="M12 20c-3.3 0-6-2.4-6-5.7 0-3 2-4.6 3.3-6.6.6 1.6 1.5 2.4 2.5 2.7C12 7.8 12.6 5.6 14.3 4c.2 2.6 1.4 3.9 2.6 5.5.8 1.2 1.1 2.4 1.1 4.8C18 17.6 15.3 20 12 20Z" {...comum} />
      )}
      {nome === 'plus' && <Path d="M12 5.5v13M5.5 12h13" {...comum} />}
      {nome === 'grade' && (
        <>
          <Rect x="4.5" y="4.5" width="6" height="6" rx="1.5" {...comum} />
          <Rect x="13.5" y="4.5" width="6" height="6" rx="1.5" {...comum} />
          <Rect x="4.5" y="13.5" width="6" height="6" rx="1.5" {...comum} />
          <Rect x="13.5" y="13.5" width="6" height="6" rx="1.5" {...comum} />
        </>
      )}
      {nome === 'user' && (
        <>
          <Circle cx="12" cy="8" r="3.6" {...comum} />
          <Path d="M5.5 20a6.5 6.5 0 0 1 13 0" {...comum} />
        </>
      )}
      {/* O brilho do SpotAI: estrela de quatro pontas e uma faísca no canto.
          Desenhado aqui (08/12); se o site ganhar o mesmo ícone, é este caminho. */}
      {nome === 'brilho' && (
        <>
          <Path d="M11 5.5c.6 3.9 3.1 6.4 7 7-3.9.6-6.4 3.1-7 7-.6-3.9-3.1-6.4-7-7 3.9-.6 6.4-3.1 7-7Z" {...comum} />
          <Path d="M19 3.2v3.6M17.2 5h3.6" {...comum} />
        </>
      )}
    </Svg>
  );
}

// A marca do SpotAI (10/12): a pilha de pedras com o brilho, a mesma do site
// (BIA_PILHA e BIA_BRILHO no index.html). Substitui a faísca na pílula.
function MarcaDoSpotAI() {
  return (
    <Svg width={24} height={19} viewBox="0 0 132 104">
      <Ellipse cx="60" cy="84" rx="50" ry="17" fill={INK2} />
      <Ellipse cx="60" cy="50" rx="35" ry="14" fill={INK2} />
      <Ellipse cx="62" cy="21" rx="20" ry="11" fill={INK2} />
      <Path d="M110 2c1.6 8.4 4.6 11.4 13 13-8.4 1.6-11.4 4.6-13 13-1.6-8.4-4.6-11.4-13-13 8.4-1.6 11.4-4.6 13-13Z" fill={INK} />
    </Svg>
  );
}

// A ALTURA DA BARRA, EM UM LUGAR SÓ. As quatro telas precisam reservar espaço
// embaixo pra última coisa da rolagem não morrer atrás da barra, e cada uma
// tinha um `paddingBottom: 120` escrito na mão. Num iPhone com o risquinho a
// barra mede 78 + 34 = 112, então sobravam 8px — a última linha encostava. E
// o número não acompanhava a barra se ela mudasse de altura.
// 56 desde 28/09: com 78 + a folga do risquinho a barra passava de 110 pt e
// o Lucas achou grande. A do iOS tem 49; 56 dá ícone + rótulo com respiro.
export const ALTURA_DA_BARRA = 56;

// ── a barra flutuante (08/12): as medidas do desenho aprovado ─────────────
const FLU_ALTURA = 54;          // da pílula e do diâmetro do "+"
const FLU_MARGEM = 16;          // dos lados da tela
const FLU_VAO = 8;              // entre a pílula e o "+"
const FLU_FOLGA = 10;           // entre a barra e a área segura de baixo
const FLU_RESPIRO = 6;          // por dentro da pílula: (54 − 42) / 2, igual em cima e dos lados
const FLU_ICONE = 22;
const FLU_ATIVA_LARGURA = 62;   // o fundo da aba ativa
const FLU_ATIVA_ALTURA = 42;
const FLU_FUNDO = 'rgba(22,40,34,0.92)';
const FLU_BORDA = 'rgba(255,255,255,0.08)';
const FLU_FUNDO_DA_ATIVA = 'rgba(255,255,255,0.10)';
// A troca barra normal ↔ "Pergunte ao SpotAI": uma some descendo, a outra
// chega subindo. Curta de propósito: é resposta à rolagem, não um efeito.
const TROCA_MS = 240;
const TROCA_DESLOCA = 10;
// O esmaecido atrás da barra começa um pouco acima dela, transparente, e
// chega quase ao fundo cheio na borda da tela.
const ESMAECIDO_ACIMA = 32;
const ESMAECIDO_NO_MEIO = 0.72;
const ESMAECIDO_NO_FIM = 0.96;

// Quanto do rodapé cada barra toma, já com a área segura. A flutuante é 8 pt
// mais alta que a de antes (54 + 10 contra 56).
export const espacoDaBarra = (margemDeBaixo, nova) =>
  (nova ? FLU_ALTURA + FLU_FOLGA : ALTURA_DA_BARRA) + (margemDeBaixo || 0);
// As telas não sabem qual das duas barras está na frente, então reservam pela
// mais alta: sobrar 8 pt de fundo no fim da rolagem não aparece; faltar
// prende a última linha atrás da barra.
export const folgaDeRolagem = (margemDeBaixo) =>
  Math.max(espacoDaBarra(margemDeBaixo, false), espacoDaBarra(margemDeBaixo, true)) + 24;

// A ordem é a mesma da barra do site. `tela` é o id que o goTo() do app usa.
export const ABAS = [
  { tela: 'dashboard', icone: 'map', rotulo: 'Viagens' },
  { tela: 'explore', icone: 'search', rotulo: 'Explorar' },
  { tela: 'friends', icone: 'users', rotulo: 'Amigos' },
  { tela: 'profile', icone: 'user', rotulo: 'Perfil' },
];

// A BARRA DO REDESENHO (18/11): Você · Hotspots · + · Explorar · Listas, a
// mesma ordem e os mesmos ícones da barraNova() do site. Amigos e Perfil
// saíram da barra (Amigos é o ícone no topo da Você; Perfil é o rosto). O "+"
// não é aba: 'mais' pede ao site a folha de adicionar. Só entra quando o site
// diz que tem essas telas (prop `nova`); senão valem as quatro de antes.
// Desde 08/12 o "+" sai da fileira e vira o botão redondo à direita da pílula;
// a ordem das quatro abas é a desta lista.
export const ABAS_NOVAS = [
  { tela: 'dashboard', icone: 'user', rotulo: 'Você' },
  { tela: 'hotspots', icone: 'fire', rotulo: 'Hotspots' },
  { tela: 'mais', icone: 'plus', rotulo: 'Adicionar', mais: true },
  { tela: 'explore', icone: 'search', rotulo: 'Explorar' },
  { tela: 'listas', icone: 'grade', rotulo: 'Listas' },
];
const ABAS_DA_PILULA = ABAS_NOVAS.filter((a) => !a.mais);
const ABA_MAIS = ABAS_NOVAS.find((a) => a.mais);
// A que sobra na barra curta, no círculo da esquerda: a casa do app.
const ABA_VOCE = ABAS_NOVAS[0];
const TEXTO_DO_SPOTAI = 'Pergunte ao SpotAI';

// pontos: { friends: true } acende o ponto verde no ícone (08/10: pedido de
// amizade esperando — o Felipe nunca soube do pedido da Roberta, porque o
// ponto só existia dentro da aba Amigos).
// curta + aoAbrirSpotAI (08/12): só valem na barra nova. Quem decide `curta`
// é a casca (rolou E o site tem SpotAI); aqui é só o desenho.
export default function BarraDeAbas({ ativa, aoTocar, margemDeBaixo, pontos, nova, curta, aoAbrirSpotAI }) {
  const folga = margemDeBaixo || 0;
  // Dois componentes, e não um `if` no meio de um só: a flutuante tem estado
  // de animação, e hook não pode aparecer e sumir conforme a prop.
  return nova ? (
    <BarraFlutuante ativa={ativa} aoTocar={aoTocar} folga={folga} pontos={pontos} curta={!!curta} aoAbrirSpotAI={aoAbrirSpotAI} />
  ) : (
    <BarraFixa ativa={ativa} aoTocar={aoTocar} folga={folga} pontos={pontos} />
  );
}

// O esmaecido: o fundo do app subindo de transparente a quase cheio, pra o
// conteúdo que passa atrás da barra não brigar com ela. Feito com o gradiente
// do react-native-svg, que já está no app por causa dos ícones e do mapa —
// expo-linear-gradient não está instalado e não vale uma biblioteca nativa
// (que pediria build) por causa de um véu.
function Esmaecido({ altura }) {
  return (
    <View style={[estilo.esmaecido, { height: altura }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="esmaecidoDaBarra" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={BASE} stopOpacity={0} />
            <Stop offset="0.5" stopColor={BASE} stopOpacity={ESMAECIDO_NO_MEIO} />
            <Stop offset="1" stopColor={BASE} stopOpacity={ESMAECIDO_NO_FIM} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#esmaecidoDaBarra)" />
      </Svg>
    </View>
  );
}

// Ícone com o ponto de aviso no canto: o mesmo nos quatro da pílula e no
// círculo da Você da barra curta.
function IconeDaAba({ aba, acesa, comPonto }) {
  return (
    <View>
      <Icone nome={aba.icone} cor={acesa ? INK : INK2} tamanho={FLU_ICONE} />
      {comPonto ? <View style={estilo.ponto} /> : null}
    </View>
  );
}

// A BARRA FLUTUANTE. Duas camadas no mesmo lugar — a pílula das abas e a do
// SpotAI — e o "+" fixo à direita, que não participa da troca. As duas ficam
// montadas o tempo todo: a escondida tem opacidade 0, não recebe toque e some
// do leitor de tela. Montar e desmontar a cada rolagem custaria um salto.
//
// Sem BlurView aqui, de propósito: a camada muda de opacidade na troca, e o
// desfoque do iOS quebra quando o pai dele está semitransparente. O fundo a
// 92% já segura a leitura sozinho.
function BarraFlutuante({ ativa, aoTocar, folga, pontos, curta, aoAbrirSpotAI }) {
  // 0 = barra normal, 1 = "Pergunte ao SpotAI". Guardado em estado (e não em
  // ref) porque é lido no desenho.
  const [troca] = useState(() => new Animated.Value(curta ? 1 : 0));
  useEffect(() => {
    const anim = Animated.timing(troca, {
      toValue: curta ? 1 : 0,
      duration: TROCA_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [curta, troca]);

  const saindo = {
    opacity: troca.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [{ translateY: troca.interpolate({ inputRange: [0, 1], outputRange: [0, TROCA_DESLOCA] }) }],
  };
  const chegando = {
    opacity: troca,
    transform: [{ translateY: troca.interpolate({ inputRange: [0, 1], outputRange: [TROCA_DESLOCA, 0] }) }],
  };
  const temPonto = (tela) => !!(pontos && pontos[tela]);

  return (
    <View style={estilo.ancora} pointerEvents="box-none">
      <Esmaecido altura={espacoDaBarra(folga, true) + ESMAECIDO_ACIMA} />
      <View style={[estilo.flutuante, { marginBottom: folga + FLU_FOLGA }]} pointerEvents="box-none">
        <View style={estilo.fluMeio} pointerEvents="box-none">
          {/* camada 1: as quatro abas */}
          <Animated.View
            style={[StyleSheet.absoluteFill, saindo]}
            pointerEvents={curta ? 'none' : 'auto'}
            accessibilityElementsHidden={curta}
            importantForAccessibility={curta ? 'no-hide-descendants' : 'auto'}
          >
            <View style={[estilo.fluVidro, estilo.fluPilula]}>
              {ABAS_DA_PILULA.map((a) => {
                const sel = a.tela === ativa;
                return (
                  <Pressable
                    key={a.tela}
                    onPress={() => aoTocar(a.tela)}
                    style={({ pressed }) => [estilo.fluItem, pressed && estilo.itemPressionado]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: sel }}
                    accessibilityLabel={t(a.rotulo)}
                  >
                    {/* A aba ativa é o fundo em pílula + o ícone claro. */}
                    <View style={[estilo.fluMarca, sel && estilo.fluMarcaAtiva]}>
                      <IconeDaAba aba={a} acesa={sel} comPonto={temPonto(a.tela)} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
          {/* camada 2: Você num círculo + a pílula do SpotAI */}
          <Animated.View
            style={[StyleSheet.absoluteFill, estilo.fluCurta, chegando]}
            pointerEvents={curta ? 'auto' : 'none'}
            accessibilityElementsHidden={!curta}
            importantForAccessibility={curta ? 'auto' : 'no-hide-descendants'}
          >
            <Pressable
              onPress={() => aoTocar(ABA_VOCE.tela)}
              style={({ pressed }) => [estilo.fluVidro, estilo.fluCirculo, pressed && estilo.itemPressionado]}
              accessibilityRole="button"
              accessibilityLabel={t(ABA_VOCE.rotulo)}
            >
              <IconeDaAba aba={ABA_VOCE} acesa={ABA_VOCE.tela === ativa} comPonto={temPonto(ABA_VOCE.tela)} />
            </Pressable>
            <Pressable
              onPress={aoAbrirSpotAI}
              style={({ pressed }) => [estilo.fluVidro, estilo.fluSpotAI, pressed && estilo.itemPressionado]}
              accessibilityRole="button"
              accessibilityLabel={t(TEXTO_DO_SPOTAI)}
            >
              <MarcaDoSpotAI />
              <Text style={estilo.fluSpotAITxt} numberOfLines={1}>{t(TEXTO_DO_SPOTAI)}</Text>
            </Pressable>
          </Animated.View>
        </View>
        <Pressable
          onPress={() => aoTocar(ABA_MAIS.tela)}
          style={({ pressed }) => [estilo.fluMais, pressed && estilo.itemPressionado]}
          accessibilityRole="button"
          accessibilityLabel={t(ABA_MAIS.rotulo)}
        >
          <Icone nome={ABA_MAIS.icone} cor={ON_GREEN} />
        </Pressable>
      </View>
    </View>
  );
}

// A barra de antes: quatro abas, de borda a borda. Só aparece com o site que
// ainda não manda `barraNova`.
function BarraFixa({ ativa, aoTocar, folga, pontos }) {
  return (
    <View style={estilo.ancora} pointerEvents="box-none">
      <View style={[estilo.barra, { height: ALTURA_DA_BARRA + folga, paddingBottom: folga }]}>
        {/* O site usa backdrop-filter; aqui o equivalente é o BlurView. No
            Android o blur é caro e irregular, então lá vai fundo sólido —
            mesma decisão do @supports que o CSS já tem.
            A camada de cor vem DEPOIS do desfoque: o BlurView é um filho que
            pinta por cima do fundo do pai, então um backgroundColor na barra
            ficaria embaixo dele e não teria efeito nenhum. */}
        {Platform.OS === 'ios' ? (
          <>
            <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(7,32,25,0.85)' }]} />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: BASE }]} />
        )}
        <View style={estilo.linha}>
          {ABAS.map((a) => {
            const sel = a.tela === ativa;
            return (
              <Pressable
                key={a.tela}
                onPress={() => aoTocar(a.tela)}
                style={({ pressed }) => [estilo.item, pressed && estilo.itemPressionado]}
                accessibilityRole="tab"
                accessibilityState={{ selected: sel }}
                accessibilityLabel={t(a.rotulo)}
                // Alvo de toque de 44pt é o mínimo da Apple; o rótulo sozinho
                // não chega lá.
                hitSlop={4}
              >
                <View>
                  <Icone nome={a.icone} cor={sel ? GREEN : INK3} />
                  {pontos && pontos[a.tela] ? <View style={estilo.ponto} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

// A CÁPSULA FLUTUANTE SAIU, igual ao site. Ela era pastilha escura descolada
// do rodapé, com borda e sombra — a forma de barra que mais denuncia app
// gerado, e o que sobrou de mais gritante dentro do app claro. Agora a barra é
// o próprio rodapé: mesma cor da base, encostada embaixo, de ponta a ponta,
// sem borda e sem sombra. O que a separa do conteúdo é o desfoque.
//
// 08/12: isso vale pra BarraFixa. A flutuante VOLTOU na barra nova, por
// desenho aprovado pelo Lucas (os estilos `flu*` lá embaixo) — sem sombra, e
// com uma borda que é quase só um brilho na beirada.
const estilo = StyleSheet.create({
  ancora: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  barra: {
    // width: min(430px, 100%) do CSS
    width: '100%',
    maxWidth: 430,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  linha: { flexDirection: 'row', alignItems: 'center' },

  // ── a barra flutuante ──
  esmaecido: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  flutuante: {
    width: '100%',
    maxWidth: 430,
    height: FLU_ALTURA,
    paddingHorizontal: FLU_MARGEM,
    flexDirection: 'row',
    gap: FLU_VAO,
  },
  // O espaço que as duas camadas dividem; o "+" fica fora dele.
  fluMeio: { flex: 1, height: FLU_ALTURA },
  // O "vidro" escuro: o mesmo na pílula das abas, no círculo da Você e na
  // pílula do SpotAI.
  fluVidro: {
    height: FLU_ALTURA,
    borderRadius: FLU_ALTURA / 2,
    backgroundColor: FLU_FUNDO,
    borderWidth: 1,
    borderColor: FLU_BORDA,
  },
  fluPilula: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: FLU_RESPIRO },
  fluItem: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  // 62 de largura no desenho; em tela estreita (320) as quatro não cabem com
  // 62 cada, então a largura cede e a altura fica.
  fluMarca: {
    width: '100%',
    maxWidth: FLU_ATIVA_LARGURA,
    height: FLU_ATIVA_ALTURA,
    borderRadius: FLU_ATIVA_ALTURA / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fluMarcaAtiva: { backgroundColor: FLU_FUNDO_DA_ATIVA },
  fluCurta: { flexDirection: 'row', gap: FLU_VAO },
  fluCirculo: { width: FLU_ALTURA, alignItems: 'center', justifyContent: 'center' },
  fluSpotAI: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 },
  // Família por peso (cores.js): fontWeight não vale com fonte carregada.
  fluSpotAITxt: { flex: 1, minWidth: 0, fontFamily: NEGRITO, fontSize: 15, color: INK },
  fluMais: {
    width: FLU_ALTURA,
    height: FLU_ALTURA,
    borderRadius: FLU_ALTURA / 2,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },

  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  itemPressionado: { opacity: 0.6 },
  // O mesmo ponto do botão Atividade (TelaAmigos), no canto do ícone.
  ponto: { position: 'absolute', top: -1, right: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: GREEN },
  // Sem nome embaixo do ícone (redesenho 06/11, o Lucas): o nome fica só pra
  // leitura de tela (accessibilityLabel).
});
