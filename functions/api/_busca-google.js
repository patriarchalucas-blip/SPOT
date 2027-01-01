import { lerKV, gravarKV, contarUso } from './_kv.js';
import { avisarDono } from './_aviso-dono.js';

// O TETO DA BUSCA DE TEXTO DO GOOGLE, UM SÓ PRO APP INTEIRO (31/12/2026).
//
// É a chamada mais cara: US$ 35 por mil na faixa com nota e horário, 1.000
// grátis por mês. O Explorar tinha teto (places.js), mas o SpotAI buscava por
// fora, sem contar aqui. Quem busca com esses campos passa por esta porta.
//
// 15.000 → 2.500 (o Lucas, 31/12, antes da divulgação): o pior mês fica em
// ~US$ 50. Subir é trocar este número, sabendo o preço.
//
// De fora, de propósito: posicao.js e o robô dos Hotspots pedem campos da
// faixa mais barata (5.000 grátis) e têm o próprio teto.
export const CAP_BUSCAS = 2500;

const mesAtual = () => new Date().toISOString().slice(0, 7);
const quantas = async (env, mes) => parseInt((await lerKV(env, 'places_count_' + mes)) || '0', 10) || 0;

export async function buscasAcabaram(env) {
  return (await quantas(env, mesAtual())) >= CAP_BUSCAS;
}

// true = pode buscar (e já contou). `depois`: o waitUntil da rota, pro aviso
// no celular não atrasar a resposta.
export async function podeBuscar(env, depois) {
  const mes = mesAtual();
  const usado = await quantas(env, mes);
  if (usado >= CAP_BUSCAS) return false;
  await contarUso(env, 'places_count_' + mes, usado, 1, 60 * 60 * 24 * 40);
  for (const pct of [50, 80, 100]) {
    if (usado + 1 < Math.ceil(CAP_BUSCAS * pct / 100)) break;
    const k = 'places_aviso_' + mes + '_' + pct;
    if (await lerKV(env, k)) continue;
    // Sem conseguir marcar, não avisa: senão seria um aviso por busca.
    if (!await gravarKV(env, k, '1', 60 * 60 * 24 * 40)) continue;
    const aviso = avisarDono(env, 'Busca do Google: ' + pct + '% da cota do mês',
      (usado + 1) + ' de ' + CAP_BUSCAS + ' em ' + mes + '. ' + (pct >= 100 ? 'Explorar e SpotAI pararam — suba CAP_BUSCAS em _busca-google.js.' : 'Se precisar, suba o teto antes de acabar.'), 'cota')
      .catch(() => {});
    if (depois) depois(aviso); else await aviso;
  }
  return true;
}
