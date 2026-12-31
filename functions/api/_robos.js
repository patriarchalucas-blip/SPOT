// OS ROBÔS DO SPOT E O PONTO QUE ELES BATEM (23/12/2026).
//
// Por que existe: de 04 a 18/12 a leitura dos Hotspots rodou toda semana e não
// gravou nada (o limite do KV falha calado), e ninguém soube por 14 dias. O
// Lucas viu um painel "todos os robôs funcionando" e pediu o nosso.
//
// Como funciona: todo robô, ao terminar, chama `registrarRodada` e deixa uma
// linha (quando, deu certo ou não, quanto levou, o que fez). O painel /robos
// (functions/api/robos.js) só lê essas linhas; o relógio confere quem atrasou
// e avisa no celular quando um para e quando volta.
//
// UMA CHAVE POR ROBÔ (`robo_<id>`), de propósito: o KV não tem transação, e
// com tudo numa chave só dois robôs batendo ponto no mesmo minuto apagariam um
// ao outro. Cada robô só escreve na própria chave.
//
// Bater ponto nunca derruba o robô: passa pelo _kv.js, que engole o erro. Se
// a gravação falhar, o robô aparece atrasado no painel, que é a verdade.
import { lerKV, gravarKV } from './_kv.js';

const H = 3600 * 1000, D = 24 * H;
const GUARDAR = 72;              // rodadas no histórico de cada robô
const VALE = 60 * 60 * 24 * 400; // segundos: some sozinho se o robô for aposentado

// A FOLGA cobre o atraso de quem chama. Hoje é o agendamento do GitHub, que
// já atrasou 17 h (10–12/12): com folga menor o painel gritaria à toa. Quando
// o Worker `spot-agendador` estiver publicado, dá pra apertar.
//
// `cada: 0` = robô que só trabalha quando precisa: não tem hora pra atrasar.
// `deFora` = roda fora do Cloudflare e bate ponto por POST assinado.
export const ROBOS = [
  // O relógio: no GitHub o agendamento 'de hora em hora' roda de fato a cada 7–8 h
  // (medido em 24/12: 3 rodadas em 21 h). A folga cobre isso até o spot-agendador
  // ser publicado; aí volta pra 1 h.
  { id: 'relogio', nome: 'Relógio', quando: 'de hora em hora', cada: H, folga: 11 * H,
    faz: 'Confere se cada robô rodou no horário e avisa no celular quando um para.',
    de: ['relogio'], para: ['celular'] },
  { id: 'hotspots-leitura', nome: 'Leitura dos Hotspots', quando: 'quarta às 23h', cada: 7 * D, folga: D,
    faz: 'Lê os vídeos e guias da semana, separa cada lugar e quem indicou, e monta a lista de cada cidade.',
    de: ['relogio', 'fontes'], para: ['celular'] },
  { id: 'hotspots-publicacao', nome: 'Publicação dos Hotspots', quando: 'sexta às 8h', cada: 7 * D, folga: D,
    faz: 'Põe a lista da semana na aba Hotspots.',
    de: ['relogio'], para: ['app'] },
  { id: 'newsletter', nome: 'Newsletter da sexta', quando: 'sexta às 8h', cada: 7 * D, folga: D,
    faz: 'Manda o e-mail de cada cidade, com a história dos lugares e o quiz.',
    de: ['relogio'], para: ['email'] },
  { id: 'newsletter-resto', nome: 'Resto da newsletter', quando: 'todo dia às 9h10', cada: D, folga: 18 * H,
    faz: 'Manda no dia seguinte o que parou no limite diário de e-mail.',
    de: ['relogio'], para: ['email'] },
  { id: 'ronda-fotos', nome: 'Ronda das fotos', quando: 'todo dia às 5h', cada: D, folga: 18 * H, deFora: true,
    faz: 'Abre toda foto do app de madrugada e troca a que venceu.',
    de: ['relogio'], para: ['app'] },
  { id: 'avisos', nome: 'Avisos no celular', quando: 'quando precisa', cada: 0, folga: 0,
    faz: 'Avisa quando uma cota paga passa de 50, 80 e 100%, quando a lista da semana fica pronta e quando um robô para.',
    de: ['app'], para: ['celular'] },
];

export const ORIGENS = {
  relogio: { nome: 'Agenda', sub: 'na hora marcada' },
  fontes: { nome: 'Vídeos e guias', sub: 'YouTube e TikTok' },
  app: { nome: 'O app', sub: 'gente usando' },
};
export const DESTINOS = {
  app: { nome: 'O app', sub: 'Hotspots e fotos' },
  email: { nome: 'E-mail', sub: 'quem assina' },
  celular: { nome: 'Celular', sub: 'avisos pros sócios' },
};

export const roboDe = (id) => ROBOS.find((r) => r.id === id) || null;
const chaveDe = (id) => 'robo_' + id;

// O erro que o robô devolve, em português de gente.
const ERROS = {
  nao_gravou: 'Leu tudo, mas a lista não gravou',
  sem_chave: 'Falta uma chave no servidor',
  sem_chave_resend: 'Falta a chave do e-mail',
  sem_destinatarios: 'Ninguém na lista de e-mail',
  ia_fora: 'A IA não leu a maior parte dos vídeos',
  sem_lista_nova: 'Não havia lista nova: nada publicado, nenhum e-mail',
  sem_lista: 'Não havia lista da semana',
  sem_conta_fonte: 'A conta dos Hotspots não foi achada',
  excecao: 'Parou no meio',
};
export const textoDoErro = (codigo) => ERROS[codigo] || ('Falhou' + (codigo ? ' (' + String(codigo).slice(0, 40) + ')' : ''));

export async function lerRegistro(env, id) {
  try { return JSON.parse((await lerKV(env, chaveDe(id))) || 'null') } catch (e) { return null }
}

export async function lerRegistros(env) {
  const lidos = await Promise.all(ROBOS.map((r) => lerRegistro(env, r.id)));
  return Object.fromEntries(ROBOS.map((r, i) => [r.id, lidos[i]]));
}

// Bate o ponto de um robô.
//   ok, ms, resumo: como foi a rodada (resumo = uma frase, sem dado de ninguém);
//   seNaoHouve: não registra se já houve rodada nesse intervalo (ms). Serve pra
//     chamada repetida que não faz nada (o agendador chama "publicar" três
//     vezes na sexta): a 1ª conta, as outras não enchem o histórico.
export async function registrarRodada(env, id, { ok = true, ms = 0, resumo = '', em = Date.now(), seNaoHouve = 0 } = {}) {
  try {
    if (!roboDe(id)) return false;
    const reg = (await lerRegistro(env, id)) || { hist: [] };
    if (seNaoHouve && reg.ult && em - reg.ult.em < seNaoHouve) return false;
    const dur = Math.max(0, Math.round(Number(ms) || 0));
    reg.ult = { em, ok: !!ok, ms: dur, resumo: String(resumo || '').slice(0, 200) };
    reg.hist = [...(reg.hist || []), [em, ok ? 1 : 0, dur]].slice(-GUARDAR);
    return await gravarKV(env, chaveDe(id), JSON.stringify(reg), VALE);
  } catch (e) { return false }
}

// Roda `fn`, mede e bate o ponto. `resumir(resultado)` devolve
// { ok, resumo, seNaoHouve } ou null pra não registrar (chamada que pulou).
// Se `fn` estourar, registra a falha e deixa o erro seguir.
export async function comRegistro(env, id, fn, resumir) {
  const t0 = Date.now();
  let r;
  try { r = await fn() } catch (e) {
    await registrarRodada(env, id, { ok: false, ms: Date.now() - t0, resumo: textoDoErro('excecao') });
    throw e;
  }
  const como = resumir(r);
  if (como) await registrarRodada(env, id, { ...como, ms: Date.now() - t0 });
  return r;
}

// Como o robô está AGORA. `nasceu` = quando o relógio começou a olhar: robô
// que nunca rodou só vira "parado" depois de ter tido a chance de rodar.
//   ok | falhou (rodou e deu erro) | parado (passou da hora) | novo (ainda não rodou)
export function situacao(robo, reg, agora, nasceu) {
  const u = reg && reg.ult;
  if (!u) {
    if (robo.cada && nasceu && agora - nasceu > robo.cada + robo.folga) return { estado: 'parado', desde: null };
    return { estado: 'novo' };
  }
  if (!u.ok) return { estado: 'falhou', desde: u.em };
  if (robo.cada && agora - u.em > robo.cada + robo.folga) return { estado: 'parado', desde: u.em };
  return { estado: 'ok' };
}

// A assinatura do ponto batido de fora (ronda das fotos, no GitHub): HMAC do
// id e do dia com a chave de serviço, que os dois lados já têm. A chave não
// viaja; a assinatura vale pro dia (UTC) e pro robô.
export const diaUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
export async function assinaturaDoPonto(chave, id, dia) {
  const te = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', te.encode(String(chave)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, te.encode('robo:' + id + ':' + dia));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
