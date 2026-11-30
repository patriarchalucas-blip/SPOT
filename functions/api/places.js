import { quemEsta, podeGastar } from './_auth.js';
import { contarUso, lerKV, gravarKV } from './_kv.js';
import { avisarDono } from './_aviso-dono.js';

// Cloudflare Pages Function — busca de lugares, via Google Places (New).
//
// POR QUE ISSO EXISTE
// A chave do Places estava no index.html e funcionava a partir de qualquer
// site, sem restrição. Diferente do Unsplash (que só tem cota), o Places
// COBRA POR REQUISIÇÃO no cartão do dono da conta — e Text Search é a chamada
// cara do catálogo. Com 6 amigos ninguém procura; aberto ao público, chave de
// Maps exposta é alvo conhecido, e a fatura é de quem paga a conta.
//
// NÃO É UM PROXY ABERTO. Se fosse só repassar o corpo que o navegador manda,
// a chave estaria escondida e o problema continuaria igual: qualquer um
// chamaria /api/places com o que quisesse. Por isso aqui:
//   - só duas operações existem (searchText e searchNearby);
//   - cada campo do corpo é copiado por nome, com limite — o que não está na
//     lista não chega ao Google;
//   - a FieldMask é filtrada contra os campos que o app realmente usa (pedir
//     campo a mais no Places sobe o preço da requisição).
//
// CACHE. Duas pessoas buscando "restaurantes em Split" custavam duas
// requisições. Agora a segunda sai do KV, de graça. É o que mais derruba a
// conta num app onde todo mundo procura os mesmos lugares.
//
// searchNearby NÃO é cacheado de propósito: a chave de cache teria que conter
// a coordenada de quem chamou, e localização de usuário não vai pro KV.

// OS TETOS, RECALIBRADOS EM 23/09/2026 CONTRA O PREÇO DE VERDADE.
//
// Text Search é a chamada mais cara do catálogo: US$ 32 por MIL, com 5.000
// grátis por mês no projeto inteiro. O teto global era 20.000 — ou seja, se
// tudo o mais falhasse, ele deixava passar 15.000 chamadas pagas, US$ 480.
// Um freio que só age depois de meio salário não é freio.
//
// Agora o teto global é a própria borda do gratuito: passou de 5.000, para.
// Quem quiser ir além muda este número de propósito, sabendo o preço.
//
// 30/11 (preparando a divulgação): com 5.000 o app inteiro parava em horas
// com 10 mil pessoas. 15.000 = no pior mês US$ 320 além do grátis, e o aviso
// no celular em 50/80/100% continua. Desde 11/11 o Adicionar spot usa o
// Autocomplete (lugar.js), então isto aqui é quase só o Explorar.
const CAP_MENSAL = 15000;
// Por pessoa: 1.500 cabia quando eram 3 pessoas; com muitas, uma só não pode
// levar um décimo do mês. 600 é o que o Lucas usou em duas semanas TESTANDO.
// Conta com menos de 48 h tem um terço disso (podeGastar, _auth.js).
const CAP_USUARIO = 600;
const TTL_BUSCA = 60 * 60 * 24 * 7;
// A 1ª página do Explorar (06/10). Mais curto que a busca solta: é a lista
// que muda com a nota, e é a que mais se repete. 24 h desde o Explorar v3
// (23/10): a abertura da aba é uma leva guardada por área, que não refaz
// sozinha. "Aberto agora" é calculado no app, pelo horário que veio junto.
// 7 dias desde 25/11 (preparação pra divulgação): a mesma área é a mesma pra
// todo mundo, e cada dia a mais é uma busca paga a menos por área. Nota e
// horário mudam devagar; "aberto agora" sai do horário, no app.
const TTL_PAGINA_1 = 60 * 60 * 24 * 7;
// Páginas 2 e 3 (rolar a lista). Antes nunca eram guardadas: cada pessoa que
// rolava pagava as suas. Agora quem paga guarda pra quem vem depois, e o
// marcador "cacheN" (nosso, não do Google) leva o próximo à página guardada.
const MARCADOR_DO_CACHE = /^cache([23])$/;

// Campos que o app usa hoje. Pedir além disso custa mais caro por requisição,
// então o que não está aqui é descartado em vez de repassado.
export const CAMPOS_OK = new Set([
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.addressComponents',
  'places.location', 'places.photos', 'places.rating', 'places.userRatingCount',
  'places.websiteUri', 'places.googleMapsUri', 'places.types', 'places.primaryType',
  'places.nationalPhoneNumber',
  // O retângulo do lugar no mapa. O Explorar busca por rua/bairro/cidade
  // (26/09): primeiro descobre ONDE é o que foi digitado, depois procura
  // restaurante dentro dessa área.
  'places.viewport',
  // A linha de serviço da ficha ("Aberto · fecha às 23h · $$"). Vêm na MESMA
  // busca que já roda ao adicionar um lugar — pedir não custa chamada nova, e
  // o resultado é guardado no spot em vez de consultado a cada abertura.
  'places.regularOpeningHours', 'places.priceLevel',
  // Não é campo de lugar: é o marcador da próxima página. Pedir ele não
  // muda o preço da chamada.
  'nextPageToken'
]);

const OPS = {
  searchText: 'https://places.googleapis.com/v1/places:searchText',
  searchNearby: 'https://places.googleapis.com/v1/places:searchNearby'
};

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try { body = await request.json() } catch (e) { return json({ error: 'bad_request' }, 400) }

  // Validação de entrada ANTES de qualquer outra coisa. A checagem da env var
  // ficava aqui em cima e engolia as recusas: sem a chave configurada, um
  // pedido malformado voltava 200 {configured:false} e não dava pra testar
  // nenhuma das defesas antes de a chave existir.
  const op = String(body.op || '');
  if (!OPS[op]) return json({ error: 'op_invalida' }, 400);

  const mascara = filtrarMascara(body.fields);
  if (!mascara) return json({ error: 'sem_campos' }, 400);

  const payload = op === 'searchText' ? montarTexto(body) : montarPerto(body);
  if (!payload) return json({ error: 'parametros_invalidos' }, 400);

  const kv = env.SPOT_KV;
  // CACHE DA 1ª PÁGINA (06/10). Antes só a busca sem pageSize entrava — e o
  // Explorar SEMPRE manda pageSize:20, então a busca principal do app nunca
  // saía do cache: cada pessoa abrindo "restaurantes em Lisboa" pagava a sua.
  // Agora a página 1 (sem pageToken) entra, por 6 h. A chave é o corpo já
  // limpo por montarTexto (texto, tipo, área, pageSize, idioma) + a máscara:
  // nada de quem pediu. As páginas seguintes (com token) seguem sem cache.
  //
  // O nextPageToken NÃO vai pra cópia guardada: a documentação do Places
  // (New) não diz quanto tempo o token vale, e um token vencido faria a
  // página 2 voltar erro. Quem pega a página 1 do cache recebe só ela; o app
  // trata "sem token" como fim da consulta e segue pra fila de cozinhas
  // vizinhas (filaDoExplorar). Quem paga a busca recebe o token, como antes.
  //
  // PÁGINAS 2 E 3 (25/11): a chave da página N é a da página 1 + "_pN". O app
  // diz qual página pede (`pagina`); sem isso, pedido com marcador do Google
  // segue sem cache, como antes. O marcador "cacheN" é nosso: aponta pra
  // página já guardada, e nunca vai pro Google.
  const doCache = payload.pageToken ? MARCADOR_DO_CACHE.exec(payload.pageToken) : null;
  const paginaPedida = doCache ? Number(doCache[1])
    : !payload.pageToken ? 1
    : (Number(body.pagina) === 2 || Number(body.pagina) === 3) ? Number(body.pagina) : 0;
  const cacheavel = op === 'searchText' && kv && paginaPedida > 0;
  let base = null, chave = null;
  if (cacheavel) {
    base = 'places_' + (await hash(op + '|' + mascara + '|' + JSON.stringify(semMarcador(payload))));
    chave = paginaPedida === 1 ? base : base + '_p' + paginaPedida;
    try {
      const guardado = await kv.get(chave);
      // Cache liberado sem login: responder daqui não gasta nada e não expõe
      // nada — é resultado público do Google, não dado de ninguém.
      if (guardado) {
        const g = JSON.parse(guardado);
        if (payload.pageSize && paginaPedida < 3 && await kv.get(base + '_p' + (paginaPedida + 1))) {
          g.nextPageToken = 'cache' + (paginaPedida + 1);
        }
        return json(g);
      }
    } catch (e) { /* KV fora do ar: segue e consulta */ }
  }
  // Marcador nosso sem página guardada (venceu): é o fim desta consulta, e o
  // app segue pra próxima da fila. Nunca manda "cacheN" pro Google.
  if (doCache) return json({ places: [] });

  // Daqui pra baixo custa dinheiro de verdade — só pra quem está logado.
  const quem = await quemEsta(request, env);
  // Sem uid não há teto por pessoa (06/10): o "deixa passar" do _auth.js
  // pra Supabase fora do ar virava gasto pago sem dono. Aqui, recusa.
  if (!quem.permitir || !quem.uid) return json({ places: [], unauthorized: true }, 401);
  if (!env.GOOGLE_PLACES_KEY) return json({ places: [], configured: false });
  // ORÇAMENTO SEPARADO PRO PREENCHIMENTO DE COORDENADA.
  //
  // Ele roda em segundo plano e não é pedido de ninguém — mas gastava do
  // mesmo bolso da busca. Resultado: quem testou bastante ficou sem BUSCAR
  // porque o preenchimento tinha consumido a cota, e vice-versa. Duas
  // necessidades diferentes, dois tetos.
  //
  // O cliente escolhe o bolso, e isso é seguro porque os DOIS são limitados:
  // o pior caso é alguém gastar 1.500 + 200 em vez de 1.500.
  const fundo = body.uso === 'coordenada' ? 'coord' : 'places';
  const tetoDoFundo = fundo === 'coord' ? 200 : CAP_USUARIO;
  if (!await podeGastar(env, fundo, quem.uid, 1, tetoDoFundo, 3)) {
    return json({ places: [], capped: true, scope: 'user', fundo });
  }

  if (kv) {
    const mes = new Date().toISOString().slice(0, 7);
    const contador = 'places_count_' + mes;
    try {
      const usado = parseInt((await kv.get(contador)) || '0', 10);
      if (usado >= CAP_MENSAL) return json({ places: [], capped: true, scope: 'global' });
      // Por amostragem (06/10, como lugar.js): gravava a cada busca, e
      // gravação no KV grátis tem teto de mil por dia.
      await contarUso(env, contador, usado, 1, 60 * 60 * 24 * 40);
      // Aviso no celular do Lucas em 50/80/100% (11/10, auditoria): era a cota
      // mais cara e a única sem aviso — estourada, o Explorar e a busca de
      // spot param pra todo mundo.
      for (const pct of [50, 80, 100]) {
        const marca = Math.ceil(CAP_MENSAL * pct / 100);
        if (usado + 1 < marca) break;
        const k = 'places_aviso_' + mes + '_' + pct;
        if (await lerKV(env, k)) continue;
        await gravarKV(env, k, '1', 60 * 60 * 24 * 40);
        if (typeof context !== 'undefined' && context.waitUntil) context.waitUntil(avisarDono(env, 'Busca do Google: ' + pct + '% da cota do mês',
          (usado + 1) + ' de ' + CAP_MENSAL + ' em ' + mes + '. ' + (pct >= 100 ? 'Busca de spot e Explorar pararam — suba CAP_MENSAL em places.js.' : 'Se precisar, suba o teto antes de acabar.'), 'cota'));
      }
    } catch (e) { /* contador indisponível não bloqueia o usuário */ }
  }

  let r;
  try {
    r = await fetch(OPS[op], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY,
        'X-Goog-FieldMask': mascara
      },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    return json({ places: [], erro_rede: true }); // sem cachear: não é resposta do Google
  }

  let dados;
  try { dados = await r.json() } catch (e) { return json({ places: [] }) }
  if (!r.ok) {
    // Erro do Google não vai cru pro navegador: a mensagem dele às vezes cita
    // o projeto e a chave. O status basta pro app decidir o que fazer.
    return json({ places: [], erro: true, status: r.status });
  }

  const saida = { places: Array.isArray(dados.places) ? dados.places : [] };
  if (typeof dados.nextPageToken === 'string' && dados.nextPageToken) saida.nextPageToken = dados.nextPageToken;
  if (cacheavel && chave) {
    const guardar = payload.pageSize ? { places: saida.places } : saida;
    try { await kv.put(chave, JSON.stringify(guardar), { expirationTtl: payload.pageSize ? TTL_PAGINA_1 : TTL_BUSCA }) } catch (e) {}
  }
  return json(saida);
}

// O corpo sem o marcador de página: é o que identifica a consulta.
export function semMarcador(p) {
  const c = Object.assign({}, p);
  delete c.pageToken;
  return c;
}

// ── validação de entrada ─────────────────────────────────────────────────────
// Cada campo é copiado por nome e com teto. O que o navegador mandar além
// disso não existe daqui pra frente.

export function montarTexto(b) {
  const q = String(b.textQuery || '').trim().slice(0, 200);
  if (!q) return null;
  const p = { textQuery: q, maxResultCount: limitar(b.maxResultCount, 1, 20, 10) };
  if (b.languageCode) p.languageCode = String(b.languageCode).slice(0, 10);
  if (b.includedType) p.includedType = String(b.includedType).slice(0, 40);
  if (b.strictTypeFiltering === true) p.strictTypeFiltering = true;
  // Área da busca do Explorar: o retângulo do lugar que a PESSOA DIGITOU (uma
  // rua, um bairro), nunca a posição dela — por isso pode entrar no cache.
  // Só números dentro do mundo passam.
  const ret = b.locationRestriction && b.locationRestriction.rectangle;
  if (ret) {
    const lat = (v) => Number.isFinite(v) && Math.abs(v) <= 90;
    const lng = (v) => Number.isFinite(v) && Math.abs(v) <= 180;
    const lo = ret.low || {}, hi = ret.high || {};
    const la1 = Number(lo.latitude), ln1 = Number(lo.longitude), la2 = Number(hi.latitude), ln2 = Number(hi.longitude);
    if (!lat(la1) || !lng(ln1) || !lat(la2) || !lng(ln2) || la1 > la2) return null;
    p.locationRestriction = { rectangle: { low: { latitude: la1, longitude: ln1 }, high: { latitude: la2, longitude: ln2 } } };
  }
  // PREFERÊNCIA DE ÁREA (01/10, 'procurei um barzinho e não aparece'): a
  // busca do Adicionar spot diz onde procurar — o centro da viagem/cidade
  // aberta. Arredondado a ~0,1° (uns 10 km) aqui também: posição exata de
  // ninguém entra no cache, e a mesma cidade reaproveita a mesma busca.
  const bias = b.locationBias && b.locationBias.circle;
  if (bias && bias.center && !p.locationRestriction) {
    const la = Math.round(Number(bias.center.latitude) * 10) / 10, ln = Math.round(Number(bias.center.longitude) * 10) / 10;
    if (Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180) {
      p.locationBias = { circle: { center: { latitude: la, longitude: ln }, radius: limitar(bias.radius, 1000, 50000, 30000) } };
    }
  }
  // PAGINAÇÃO (Explorar, 25/09): rolagem contínua de 20 em 20. O Google
  // pagina por pageSize + pageToken, e entrega no máximo 60 por busca.
  // O token é opaco, mas é nosso pra validar: só letras, números, - e _.
  if (b.pageSize != null) {
    p.pageSize = limitar(b.pageSize, 1, 20, 20);
    delete p.maxResultCount;
  }
  if (b.pageToken != null) {
    const t = String(b.pageToken);
    if (!/^[A-Za-z0-9_-]{1,2000}$/.test(t)) return null;
    p.pageToken = t;
    if (!p.pageSize) { p.pageSize = 20; delete p.maxResultCount }
  }
  return p;
}

export function montarPerto(b) {
  const tipos = Array.isArray(b.includedTypes)
    ? b.includedTypes.slice(0, 10).map(t => String(t).slice(0, 40)) : [];
  if (!tipos.length) return null;
  const c = b.locationRestriction && b.locationRestriction.circle;
  const lat = Number(c && c.center && c.center.latitude);
  const lng = Number(c && c.center && c.center.longitude);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const p = {
    includedTypes: tipos,
    maxResultCount: limitar(b.maxResultCount, 1, 20, 10),
    locationRestriction: {
      circle: { center: { latitude: lat, longitude: lng }, radius: limitar(c.radius, 1, 50000, 500) }
    }
  };
  if (b.languageCode) p.languageCode = String(b.languageCode).slice(0, 10);
  // "Qual cidade é esta?" quer a MAIS PERTO, não a mais popular (11/10): em
  // Osasco o padrão (POPULARITY) respondia São Paulo.
  if (b.rankPreference === 'DISTANCE' || b.rankPreference === 'POPULARITY') p.rankPreference = b.rankPreference;
  return p;
}

export function filtrarMascara(campos) {
  const lista = String(campos || '').split(',').map(s => s.trim()).filter(s => CAMPOS_OK.has(s));
  return lista.length ? [...new Set(lista)].join(',') : null;
}

export function limitar(v, min, max, padrao) {
  const n = Number(v);
  if (!isFinite(n)) return padrao;
  return Math.min(max, Math.max(min, Math.round(n)));
}

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
