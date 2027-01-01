import { lerKV, gravarKV } from './_kv.js';
import { avisarDono } from './_aviso-dono.js';
// Cloudflare Pages Function — foto de um estabelecimento, via Google Places.
//
// A URL de foto do Places carrega a chave no próprio endereço
// (.../media?maxWidthPx=400&key=XXX). Como essa URL ia parar no `src` de um
// <img> — e ainda por cima era gravada em spots.photo_url no banco — a chave
// ficava à vista de qualquer um que abrisse o inspetor. Aqui ela fica no
// servidor e o navegador só vê /api/place-photo?ref=...
//
// COMO FUNCIONA: o Places responde a /media com um 302 para o CDN do Google
// (lh3.googleusercontent.com), e ESSE endereço não tem chave nenhuma. Então a
// function pede o 302 sem segui-lo, lê o destino e reencaminha o navegador
// pra lá. A imagem vem direto do CDN, sem passar bytes por aqui.
//
// LIMITE QUE EU NÃO CONSIGO FECHAR, e é melhor estar escrito: <img src> não
// manda cabeçalho de Authorization, então esta rota NÃO pode exigir login como
// a /api/places exige. O que existe no lugar:
//   - o `ref` tem formato fixo e só se consegue um válido fazendo uma busca,
//     que é autenticada;
//   - o destino resolvido fica no KV, então repetir a mesma foto custa zero —
//     é o que tira o volume normal do app de cima da API paga;
//   - Origin/Referer de fora do site é recusado (barra hotlink casual, não
//     alguém determinado — cabeçalho se falsifica);
//   - teto mensal global como freio final.

// O endereço do CDN termina num sufixo de tamanho (=s4800-w800) que dá pra
// reescrever à vontade: o mesmo endereço serve qualquer largura, e com -rw
// serve WebP (medido: 94 KB contra 136 KB na mesma foto). Por isso o que fica
// guardado é o endereço SEM sufixo, uma entrada por foto.
//
// Antes era uma entrada por foto E por largura, e trocar de tamanho custava
// uma ida ao Google inteira — medido entre 1,3 e 2,9 SEGUNDOS, enquanto uma
// foto já conhecida sai em 0,08. Era isso que fazia a lista parecer travada.
// 31/12 (o Lucas, antes da divulgação): 60.000 → 8.000 fotos NOVAS no mês
// (foto repetida sai da memória, de graça). US$ 7 por mil, 1.000 grátis: pior
// mês ~US$ 50; aviso no celular em 50/80/100%.
const CAP_MENSAL = 8000;
// E o freio que faltava sem login: fotos novas por CONEXÃO por dia. Alto de
// propósito — operadora de celular põe centenas de pessoas atrás do mesmo IP —
// e só conta foto que vai ao Google; quem usa normal nunca chega perto.
const POR_IP_DIA = 1000;
// 30 dias (era 7, 05/10): cada vez que a memória vence, a 1ª abertura da
// foto volta a esperar 1,3–2,9 s pelo Google. Se um link morrer antes, o app
// percebe o erro da imagem e busca a foto de novo (onSpotPhotoError).
const TTL_OK = 60 * 60 * 24 * 30;
const TTL_FALHA = 60 * 10;

// O id da foto que o Google devolve hoje tem ~436 caracteres (medido no
// Botanikafé). O limite anterior era 300, e isso recusava com 400 TODA foto
// real antes de chegar em qualquer outra checagem — foi o que apagou as fotos
// de restaurante do app inteiro quando o cliente passou a usar este proxy.
// 1000 dá folga pra o Google crescer o id sem voltar a quebrar aqui.
export const REF_OK = /^places\/[A-Za-z0-9_-]{1,120}\/photos\/[A-Za-z0-9_-]{1,1000}$/;

// MEMÓRIA POR LUGAR, NÃO POR CÓDIGO (12/10/2026). O código da foto (`ref`) vem
// de cada busca, e o Google avisa que ele vence e não pode ser guardado — a
// mesma foto pode chegar com códigos diferentes em buscas diferentes
// (Explorar, ficha, "perto de você", importar). Guardando só pelo código, cada
// código novo é uma ida PAGA ao Google pela mesma foto. Em 1–12/10 todo o
// gasto do Google (R$ 109) foi de foto, com pouquíssimos usuários.
// O app manda junto `s` = largura×altura da foto original + um resumo do
// autor, que o Google entrega com cada foto e não muda entre buscas. Com o id
// do lugar (que está no próprio ref), isso identifica a foto; o código só é
// usado pra baixar quando ela ainda não está guardada. Se dois retratos do
// mesmo autor no mesmo lugar tiverem o mesmo tamanho, aparece um no lugar do
// outro — mesma pessoa, mesmo lugar, crédito certo.
export const ID_OK = /^\d{1,5}x\d{1,5}(\.[a-z0-9]{1,12})?$/;
// O mesmo cálculo do app (idDaFoto no index.html), pra quem monta o endereço
// aqui no servidor (city-photo.js).
export function idDaFoto(ph) {
  if (!ph || !(ph.widthPx > 0) || !(ph.heightPx > 0)) return '';
  const a0 = (ph.authorAttributions || [])[0] || {};
  const a = String(a0.uri || a0.displayName || '');
  let h = 5381; for (let i = 0; i < a.length; i++) h = ((h * 33) ^ a.charCodeAt(i)) >>> 0;
  return Math.round(ph.widthPx) + 'x' + Math.round(ph.heightPx) + (a ? '.' + h.toString(36) : '');
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // MEDIÇÃO (10/11/2026): de onde vem o gasto de foto. Só números somados,
  // sem lugar nem pessoa — por isso aberta.
  if (url.searchParams.get('medicao') === '1') return json(await lerMedicao(env));

  const ref = url.searchParams.get('ref') || '';
  if (!REF_OK.test(ref)) return vazio(400);

  let largura = parseInt(url.searchParams.get('w') || '400', 10);
  if (!isFinite(largura)) largura = 400;
  largura = Math.min(1600, Math.max(100, largura));

  // Só o próprio site. Chamada sem Origin nem Referer (um <img> de outra aba,
  // por exemplo) passa — recusar isso quebraria caso legítimo.
  const origem = request.headers.get('Origin') || request.headers.get('Referer') || '';
  // Origem EXATA: "começa com meuspot.app" deixava passar
  // "https://meuspot.app.site-falso.com".
  if (origem) {
    let o = '';
    try { o = new URL(origem).origin } catch (e) {}
    if (o !== url.origin) return vazio(403);
  }

  if (!env.GOOGLE_PLACES_KEY) return vazio(404);

  // WebP só pra quem disser que aceita. Quem não disser recebe JPEG, que é
  // exatamente o que recebia antes — ninguém fica sem foto por causa disto.
  const webp = (request.headers.get('Accept') || '').indexOf('image/webp') >= 0;

  const kv = env.SPOT_KV;
  const chave = 'placephoto2_' + (await hash(ref));
  const id = url.searchParams.get('s') || '';
  const chaveFixa = ID_OK.test(id) ? 'placephoto3_' + (await hash(ref.split('/')[1] + '|' + id)) : '';

  // A CACHE DA BORDA vem antes do KV de propósito. Ler e gravar nela não tem
  // limite diário; o KV do plano grátis para de aceitar GRAVAÇÃO depois de mil
  // por dia, e parou de verdade — no dia em que trocar o formato da chave
  // obrigou a refazer todas as entradas de uma vez.
  //
  // A chave da borda carrega o tamanho e o formato, porque a mesma foto sai
  // diferente em cada um. É um endereço inventado, que nunca é servido: serve
  // só de etiqueta.
  const borda = caches.default;
  // '/_foto2/' (11/11): a borda guardava redirecionamento pra link do Google
  // já vencido; trocar a etiqueta faz toda foto passar uma vez pela
  // conferência do KV abaixo.
  const etiqueta = new Request(
    url.origin + '/_foto3/' + (chaveFixa || chave) + '/' + largura + (webp ? '/webp' : '/jpeg')
  );
  // A FALHA mora só na borda (06/10). Gravada no KV, qualquer um sem login
  // inventando refs no formato certo gastava uma gravação do KV grátis (mil
  // por dia, pro app inteiro) a cada ref. A borda não tem teto de gravação.
  // O 'X' antigo no KV ainda é lido abaixo até vencer (10 min).
  const etiquetaFalha = new Request(url.origin + '/_foto/' + chave + '/falha');
  const ctxMed = { context, env, largura, temS: !!chaveFixa, lugar: ref.split('/')[1], request };
  amostrar(ctxMed, 'pedidos');
  try {
    const naBorda = await borda.match(etiqueta);
    if (naBorda) { amostrar(ctxMed, 'borda'); return naBorda }
    if (await borda.match(etiquetaFalha)) return vazio(404);   // falha conhecida, não retenta agora
  } catch (e) { /* borda fora: segue pro KV */ }

  if (kv) {
    try {
      // A do lugar primeiro; a do código é a de antes (fotos já guardadas e
      // endereços gravados no banco sem o `s`).
      for (const k of chaveFixa ? [chaveFixa, chave] : [chave]) {
        const guardado = await kv.get(k);
        if (guardado === 'X') { if (k === chave) return vazio(404); continue; }  // falha conhecida, não retenta agora
        // O LINK DO GOOGLE VENCE ANTES DOS 30 DIAS (11/11): guardado morto
        // mandava todo mundo pra um 403 do Google até o KV expirar — vários
        // spots sem foto de uma vez. Confere antes de usar (o CDN do Google
        // não cobra); morto, esquece e segue: o próximo da lista ou o Google.
        if (guardado && !(await linkVivo(comTamanho(guardado, 100, false)))) {
          try { await kv.delete(k) } catch (e) {}
          continue;
        }
        if (guardado) { amostrar(ctxMed, k === chaveFixa ? 'kv_lugar' : 'kv_codigo'); return pelaBorda(context, borda, etiqueta, redirecionar(comTamanho(guardado, largura, webp))) }
      }
    } catch (e) { /* KV fora: segue e resolve */ }
  }

  // Freio por conexão (30/11): só aqui, quando a foto vai custar uma ida ao Google.
  if (kv) {
    try {
      const ip = request.headers.get('CF-Connecting-IP') || '';
      if (ip) {
        const kIp = 'placephoto_ip_' + (await hash(ip)) + '_' + new Date().toISOString().slice(0, 10);
        const usadoIp = parseInt((await kv.get(kIp)) || '0', 10);
        if (usadoIp >= POR_IP_DIA) return vazio(429);
        if (Math.random() < 0.25) await kv.put(kIp, String(usadoIp + 4), { expirationTtl: 60 * 60 * 26 });
      }
    } catch (e) { /* KV com problema não tira foto de ninguém */ }
  }

  if (kv) {
    const mes = new Date().toISOString().slice(0, 7);
    const contador = 'placephoto_count_' + mes;
    try {
      const usado = parseInt((await kv.get(contador)) || '0', 10);
      if (usado >= CAP_MENSAL) return vazio(429);
      // Ler custa barato, gravar é o que é escasso: conta de dez em dez,
      // sorteando. O teto continua valendo, com erro de dez pra mais ou menos
      // num teto de oito mil.
      if (Math.random() < 0.1) {
        await kv.put(contador, String(usado + 10), { expirationTtl: 60 * 60 * 24 * 40 });
        // Aviso no celular do Lucas ao cruzar 50/80/100% do teto do mês —
        // o teto de fotos nunca pode ser surpresa.
        for (const pct of [50, 80, 100]) {
          const marca = Math.ceil(CAP_MENSAL * pct / 100);
          if (usado < marca && usado + 10 >= marca) {
            const k = 'placephoto_aviso_' + mes + '_' + pct;
            if (await lerKV(env, k)) continue;
            await gravarKV(env, k, '1', 60 * 60 * 24 * 40);
            context.waitUntil(avisarDono(env, 'Fotos: ' + pct + '% da cota do mês',
              (usado + 10) + ' de ' + CAP_MENSAL + ' fotos novas em ' + mes + '. '
              + (pct >= 100 ? 'Fotos novas pararam — suba CAP_MENSAL em place-photo.js.' : 'Se precisar, suba o teto antes de acabar.'), 'cota'));
          }
        }
      }
    } catch (e) {}
  }

  let r;
  try {
    r = await fetch(
      // Pede grande de propósito: o que interessa desta resposta é o endereço
      // do CDN, e o tamanho a gente decide depois, sem gastar outra chamada.
      'https://places.googleapis.com/v1/' + ref + '/media?maxWidthPx=1600' +
      '&key=' + env.GOOGLE_PLACES_KEY,
      { redirect: 'manual' }   // o 302 é o que a gente quer, não a imagem
    );
  } catch (e) {
    return vazio(502); // rede falhou: não guarda falha, não é resposta do Google
  }
  // Cada ida ao Google é o que o Google cobra: conta uma por uma.
  context.waitUntil(contarGoogle(ctxMed, r.status));

  let destino = r.headers.get('Location') || '';
  // O CÓDIGO DA FOTO VENCEU (11/11): o Google troca esses códigos e o que
  // ficou gravado no spot morre — 97 de 161 spots do Lucas sem foto. O lugar
  // continua o mesmo (está no próprio ref): pede a foto ATUAL dele, uma vez, e
  // guarda por lugar. Vale pra todo mundo e toda tela, nativa inclusive.
  // E às vezes o Google ACEITA o código velho mas manda pra um link que já
  // nasce morto (403 no CDN) — 11 de 586 spots em 11/11. Confere também.
  let nasceuMorto = false;
  if (destino && !(await linkVivo(comTamanho(semTamanho(destino), 100, false)))) { destino = ''; nasceuMorto = true }
  if (!destino && (nasceuMorto || r.status === 400 || r.status === 404)) {
    destino = await fotoAtualDoLugar(context, env, ref.split('/')[1]) || '';
  }
  if (!destino || !/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(destino)) {
    // Só "a foto não existe" (400/404) é guardado como falha. Cota esgotada
    // (429), chave recusada (403) ou Google fora (5xx) é passageiro: gravar 'X'
    // fazia uma recusa de cota virar foto sumida (27/09, fotos pararam de
    // aparecer depois que o teto diário do Google estourou).
    if (r.status === 400 || r.status === 404) {
      try { context.waitUntil(borda.put(etiquetaFalha, new Response('X', { headers: { 'Cache-Control': 'public, max-age=' + TTL_FALHA } }))) } catch (e) {}
      return vazio(404);
    }
    return vazio(503);
  }

  const base = semTamanho(destino);
  if (kv) { try { await kv.put(chaveFixa || chave, base, { expirationTtl: TTL_OK }) } catch (e) {} }
  return pelaBorda(context, borda, etiqueta, redirecionar(comTamanho(base, largura, webp)));
}

// Guarda na borda sem fazer ninguém esperar por isso, e devolve a resposta
// original. Se a borda recusar, a foto sai igual — só sem o atalho.
function pelaBorda(context, borda, etiqueta, resposta) {
  try { context.waitUntil(borda.put(etiqueta, resposta.clone())) } catch (e) {}
  return resposta;
}

// O sufixo de tamanho vem depois do ÚLTIMO '=' do endereço. Se um dia vier
// sem sufixo nenhum, guarda o endereço inteiro e o de baixo só acrescenta.
function semTamanho(u) {
  const i = u.lastIndexOf('=');
  const j = u.lastIndexOf('/');
  return i > j ? u.slice(0, i) : u;
}

// A foto de agora de um lugar: o endereço do CDN da 1ª foto que o Google
// devolve pra ele. Guardada por lugar (30 dias, conferida antes de usar); 'X'
// = o lugar não tem foto (1 dia, pra não perguntar de novo a cada abertura).
export async function fotoAtualDoLugar(context, env, lugar, buscar = fetch) {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(lugar || '')) return '';
  const kv = env.SPOT_KV, k = 'fotolugar_' + lugar;
  if (kv) {
    try {
      const g = await kv.get(k);
      if (g === 'X') return '';
      if (g && await linkVivo(g + '=w100', buscar)) return g + '=s1600';
    } catch (e) {}
  }
  let nome = '';
  try {
    const d = await buscar('https://places.googleapis.com/v1/places/' + lugar + '?key=' + env.GOOGLE_PLACES_KEY,
      { headers: { 'X-Goog-FieldMask': 'photos' } });
    if (!d.ok) return '';   // cota, chave, Google fora: passageiro, não marca
    const j = await d.json();
    nome = ((j.photos || [])[0] || {}).name || '';
  } catch (e) { return '' }
  if (!nome || !REF_OK.test(nome)) {
    if (kv) { try { await kv.put(k, 'X', { expirationTtl: 60 * 60 * 24 }) } catch (e) {} }
    return '';
  }
  let m;
  try { m = await buscar('https://places.googleapis.com/v1/' + nome + '/media?maxWidthPx=1600&key=' + env.GOOGLE_PLACES_KEY, { redirect: 'manual' }) }
  catch (e) { return '' }
  const destino = m.headers.get('Location') || '';
  if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(destino)) return '';
  if (!(await linkVivo(semTamanho(destino) + '=w100', buscar))) return '';
  if (kv) { try { await kv.put(k, semTamanho(destino), { expirationTtl: TTL_OK }) } catch (e) {} }
  return destino;
}

// Só "não existe/proibido" conta como morto. Rede falhando ou o Google lento
// não podem apagar foto boa (aí ela fica como estava).
export async function linkVivo(u, buscar = fetch) {
  try {
    const r = await buscar(u, { method: 'HEAD' });
    return !(r.status === 403 || r.status === 404 || r.status === 410);
  } catch (e) { return true }
}

function comTamanho(base, largura, webp) {
  return base + '=w' + largura + (webp ? '-rw' : '');
}

function redirecionar(destino) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: destino,
      // O navegador guarda o redirecionamento, então rolar a lista de novo
      // nem chega a bater aqui.
      // 1 h, não 6 (11/11): se o link do Google vencer, o celular não fica
      // preso nele a tarde inteira.
      'Cache-Control': 'public, max-age=3600',
      // A resposta muda conforme o Accept (WebP ou JPEG): sem isto um cache
      // no meio do caminho entregaria WebP pra quem não aceita.
      Vary: 'Accept'
    }
  });
}

function vazio(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

// ─────────────────────────── medição ───────────────────────────
// Um resumo por dia no KV (fotomed_<dia>), aproximado: duas fotos ao mesmo
// tempo podem perder uma conta. Pedidos e acertos de memória são contados por
// amostra (1 em 10, já multiplicado); as idas ao Google, todas.
//   pedidos/borda/kv_lugar/kv_codigo — quantas vezes o app pediu foto e quantas
//     a memória respondeu (da borda, pela foto do lugar, pelo código antigo)
//   google — idas pagas; sem_s — endereço sem o `s` (gravado antes de 12/10
//     ou montado por alguma tela que não manda), que não usa a memória por lugar
//   repetido — lugar que já tinha ido ao Google nos últimos 35 dias (a memória
//     deveria ter evitado)
//   larg — largura pedida (lista 220–240, ficha 800, capa 1200+), pra saber a tela
//   destino — <img> (image) ou checagem por script (empty)
//   pagina — de onde a foto foi pedida (/, /l/, /c/)
function hoje() { return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10) }
function faixa(w) { return w <= 260 ? 'ate260' : w <= 500 ? 'ate500' : w <= 900 ? 'ate900' : 'maior' }
function paginaDe(request) {
  try { const r = new URL(request.headers.get('Referer') || ''); return r.pathname.startsWith('/l/') ? '/l/' : r.pathname.startsWith('/c/') ? '/c/' : r.pathname === '/' ? '/' : 'outra' } catch (e) { return 'sem' }
}
async function somar(env, mexer) {
  const kv = env.SPOT_KV; if (!kv) return;
  const k = 'fotomed_' + hoje();
  try {
    const d = JSON.parse((await kv.get(k)) || '{}');
    mexer(d);
    await kv.put(k, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 60 });
  } catch (e) {}
}
const mais = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1) };
function amostrar(m, campo) {
  if (Math.random() >= 0.1) return;
  try { m.context.waitUntil(somar(m.env, (d) => mais(d, campo, 10))) } catch (e) {}
}
async function contarGoogle(m, status) {
  const kv = m.env.SPOT_KV;
  let repetido = false;
  if (kv) {
    const kl = 'fotomed_l_' + (await hash(m.lugar));
    try { repetido = !!(await kv.get(kl)); await kv.put(kl, '1', { expirationTtl: 60 * 60 * 24 * 35 }) } catch (e) {}
  }
  const destino = m.request.headers.get('Sec-Fetch-Dest') || 'sem';
  const pagina = paginaDe(m.request);
  await somar(m.env, (d) => {
    mais(d, 'google');
    if (!m.temS) mais(d, 'sem_s');
    if (repetido) mais(d, 'repetido');
    if (status >= 400) mais(d, 'google_falhou');
    d.larg = d.larg || {}; mais(d.larg, faixa(m.largura));
    d.destino = d.destino || {}; mais(d.destino, destino);
    d.pagina = d.pagina || {}; mais(d.pagina, pagina);
  });
}
async function lerMedicao(env) {
  const kv = env.SPOT_KV; if (!kv) return { erro: 'sem_kv' };
  const dias = [];
  for (let i = 0; i < 21; i++) {
    const dia = new Date(Date.now() - 3 * 3600 * 1000 - i * 86400000).toISOString().slice(0, 10);
    const v = await kv.get('fotomed_' + dia);
    if (v) { try { dias.push(Object.assign({ dia }, JSON.parse(v))) } catch (e) {} }
  }
  const mes = new Date().toISOString().slice(0, 7);
  const ant = new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 7);
  return { dias, contador_do_mes: { [mes]: Number(await kv.get('placephoto_count_' + mes)) || 0, [ant]: Number(await kv.get('placephoto_count_' + ant)) || 0 } };
}
function json(o) {
  return new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
