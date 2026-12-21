// AS RUAS DA CIDADE, DENTRO DO MAPA DA VOCÊ (20/12).
//
// O Lucas: aproximar o mapa-múndi "não traz o nível de detalhe que eu havia
// imaginado" → escolheu "Ruas, com build". O mapa-múndi é desenho nosso e
// para no país; daqui pra baixo é o Apple Maps (react-native-maps, sem chave
// e sem custo por vista), escuro, sem ponto de interesse, só rua e água.
//
// Entra de dois jeitos (MapaMundi.js): tocar no nome de uma cidade, ou
// continuar a pinça depois do zoom máximo em cima dela. Sai pinçando pra
// fora (mais de SAIDA vezes a área de abertura).
//
// Os spots de Fui aparecem pelo NOME, sem ponto (o Lucas recusou ponto no mapa
// duas vezes), com a mesma regra dos nomes das cidades: nenhum em cima do
// outro, o de nota maior escolhe lugar primeiro (rotulos.js). Tocar no nome
// abre a ficha do spot no site (acao 'spot').
//
// BIBLIOTECA NATIVA: só existe a partir da build que a trouxer (versão 1.0.5).
// O mesmo JS vai por EAS Update pra quem está na 1.0.4, então o módulo só é
// carregado (require no meio do código, não import no topo) quando o
// aparelho tem a versão certa — `temMapaDeRuas`.

import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { BASE, INK, NEGRITO } from './cores';
import { regiaoDaCidade, nomesDosSpots } from './rotulos';

const SAIDA = 4; // pinçou pra fora mais de SAIDA vezes a abertura: volta pro mundo

const VERSAO_COM_RUAS = [1, 0, 5];
function versaoMinima(v, min) {
  const p = String(v || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < min.length; i++) {
    if ((p[i] || 0) !== min[i]) return (p[i] || 0) > min[i];
  }
  return true;
}
// runtimeVersion é a do APARELHO (a build instalada), não a do update.
export const temMapaDeRuas = Updates.runtimeVersion
  ? versaoMinima(Updates.runtimeVersion, VERSAO_COM_RUAS)
  : __DEV__;

// Carregado uma vez, e só no aparelho que tem a biblioteca.
function carregarMapa() {
  if (!temMapaDeRuas) return null;
  try { return require('react-native-maps').default } catch { return null }
}
const Mapa = carregarMapa();

export default function MapaDeRuas({ cidade, spots, aoSair, aoTocarSpot }) {
  const abertura = React.useMemo(() => regiaoDaCidade(cidade, spots), [cidade, spots]);
  const [caixa, setCaixa] = React.useState(null);
  const [regiao, setRegiao] = React.useState(abertura);
  const [mexendo, setMexendo] = React.useState(false);
  const [entrada] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  }, [entrada]);
  const nomes = React.useMemo(() => (mexendo ? [] : nomesDosSpots(spots, regiao, caixa)), [spots, regiao, caixa, mexendo]);
  const saiu = React.useRef(false);
  const sair = React.useCallback(() => {
    if (saiu.current) return; saiu.current = true;
    Animated.timing(entrada, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => aoSair && aoSair());
  }, [entrada, aoSair]);

  if (!Mapa) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity: entrada, transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}
      onLayout={(e) => setCaixa({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <Mapa
        style={StyleSheet.absoluteFill}
        initialRegion={abertura}
        userInterfaceStyle="dark"
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsCompass={false}
        showsScale={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        onRegionChange={() => { if (!mexendo) setMexendo(true) }}
        onRegionChangeComplete={(r) => {
          setMexendo(false);
          setRegiao(r);
          if (r.latitudeDelta > abertura.latitudeDelta * SAIDA) sair();
        }}
      />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {nomes.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => aoTocarSpot && aoTocarSpot(r.id)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={r.n}
            style={{ position: 'absolute', left: r.lx, top: r.ly }}
          >
            <Text numberOfLines={1} allowFontScaling={false} style={[est.nome, { width: r.w + 6 }]}>{r.n}</Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

// Mesmo corpo dos nomes das cidades, ao contrário: creme com halo do fundo,
// porque aqui embaixo é o mapa escuro.
const est = StyleSheet.create({
  nome: { fontFamily: NEGRITO, fontSize: 11, lineHeight: 15, color: INK, textShadowColor: BASE, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } },
});
