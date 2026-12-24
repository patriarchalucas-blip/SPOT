// A CASCA NO CHROME: a aba Você (TelaViagens.js) e a barra (BarraDeAbas.js) de
// verdade, o MESMO arquivo que vai pro iPhone, desenhadas pelo
// react-native-web por cima do site, do jeito que o App.js empilha.
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StyleSheet, View } from 'react-native';
import TelaViagens from '@casca/TelaViagens';
import BarraDeAbas from '@casca/BarraDeAbas';
import { MARGENS } from 'react-native-safe-area-context';

function Casca() {
  const [e, setE] = useState({ aba: '', comAbas: false, barraNova: false, spotai: false, curta: false, dados: null });
  useEffect(() => {
    const receber = (txt) => {
      let m; try { m = JSON.parse(txt); } catch (x) { return; }
      (window.__mensagens = window.__mensagens || []).push(m.tipo);
      // As mesmas três mensagens que o App.js escuta pra decidir o que desenha.
      if (m.tipo === 'tela') setE((a) => ({ ...a, aba: typeof m.aba === 'string' ? m.aba : a.aba, comAbas: !!m.comAbas, barraNova: !!m.barraNova, spotai: !!m.spotai, curta: false }));
      else if (m.tipo === 'barra') setE((a) => ({ ...a, curta: !!m.curta }));
      else if (m.tipo === 'viagens' && m.pronto !== false) setE((a) => ({ ...a, dados: m.dados }));
    };
    (window.__fila || []).forEach(receber);
    window.__daCasca = receber;
  }, []);
  window.__estado = { aba: e.aba, comAbas: e.comAbas, temDados: !!e.dados };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {e.comAbas && e.aba === 'dashboard' && e.dados ? (
        <View style={StyleSheet.absoluteFill}>
          <TelaViagens dados={e.dados} ocupado={false} acao={() => {}} visivel />
        </View>
      ) : null}
      {e.comAbas ? (
        <BarraDeAbas ativa={e.aba} aoTocar={() => {}} margemDeBaixo={MARGENS.bottom} pontos={{}}
          nova={e.barraNova} curta={e.barraNova && e.spotai && e.curta} aoAbrirSpotAI={() => {}} />
      ) : null}
    </View>
  );
}
createRoot(document.getElementById('casca')).render(<Casca />);
