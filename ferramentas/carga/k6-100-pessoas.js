// Teste de carga (20/12/2026): 100 pessoas usando o Spot AO MESMO TEMPO.
//
// O que cada "pessoa" faz, em volta, com pausa de gente entre as telas:
//   1. abre o app: a página e os pedaços (app/*.js, css, vendor) só na 1ª vez,
//      como o cache do iPhone; toda vez, /api/versao;
//   2. carrega a aba Você: perfil, viagens, spots, cidades marcadas;
//   3. abre os amigos: follows → perfis → viagens e spots deles (o Planejar/
//      Explorar faz isso), e os comentários de alguns spots.
// São as mesmas consultas do index.html (dbGet/dbGetTodas), na mesma forma.
//
// O que fica DE FORA de propósito, porque custa dinheiro ou suja o banco:
//   foto (place-photo, foto, city-photo), busca do Google (lugar, places),
//   IA (busca-ia, spotai), Instagram (find-instagram), clima, e qualquer
//   escrita. Só leitura. O teste não gasta cota paga nem cria nada.
//
// Rodar (precisa do k6: winget install GrafanaLabs.k6):
//   k6 run ferramentas/carga/k6-100-pessoas.js
// Com uma conta logada (recomendado: senão o RLS devolve listas vazias e o
// banco trabalha menos do que de verdade):
//   $env:SPOT_TOKEN="<access_token>"; k6 run ferramentas/carga/k6-100-pessoas.js
//   O token: no app aberto no navegador, localStorage
//   "sb-hkbynilmpsfamsqochnk-auth-token" → access_token. Vale 1 hora.
//   Use conta de teste/demo: as 100 pessoas leem a mesma conta.
// Outras opções:
//   PESSOAS=20        → quantas ao mesmo tempo (padrão 100)
//   MINUTOS=3         → quanto tempo segurando o pico (padrão 3)
//   SPOT_SITE=http://localhost:8935  → contra o servidor local (ensaio)
//
// Leitura do resultado: os "thresholds" no fim saem ✓ ou ✗. Tudo ✓ = aguentou.
// k6 sai com código 99 quando algum ✗.

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import encoding from 'k6/encoding';
import { Rate, Trend } from 'k6/metrics';

const SITE = (__ENV.SPOT_SITE || 'https://meuspot.app').replace(/\/$/, '');
const SB = 'https://hkbynilmpsfamsqochnk.supabase.co';
// Anon key: pública por desenho (está no index.html); quem protege é o RLS.
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrYnluaWxtcHNmYW1zcW9jaG5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzOTk5MzMsImV4cCI6MjEwOTk3NTkzM30.63EpS9BjqpzocGbdD8uJ_BXiQd5kFawgdzI4KbCW_Lg';
const TOKEN = __ENV.SPOT_TOKEN || '';
const PESSOAS = parseInt(__ENV.PESSOAS || '100', 10);
const MINUTOS = parseFloat(__ENV.MINUTOS || '3');
const LOCAL = /localhost|127\.0\.0\.1/.test(SITE);

const abriuOApp = new Trend('tempo_abrir_app', true);
const carregouVoce = new Trend('tempo_aba_voce', true);
const carregouAmigos = new Trend('tempo_amigos', true);
const deuErro = new Rate('erros_do_app');

export const options = {
  scenarios: {
    uso: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: Math.ceil(PESSOAS / 5) },
        { duration: '1m', target: PESSOAS },
        { duration: MINUTOS + 'm', target: PESSOAS },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    // Menos de 1% das chamadas falhando.
    http_req_failed: ['rate<0.01'],
    erros_do_app: ['rate<0.01'],
    // 95% das chamadas respondem em menos de 1,5 s (site e banco à parte).
    'http_req_duration{parte:site}': ['p(95)<1500'],
    'http_req_duration{parte:banco}': ['p(95)<1500'],
    // Tela inteira (várias chamadas juntas) em menos de 3 s pra 95%.
    tempo_abrir_app: ['p(95)<3000'],
    tempo_aba_voce: ['p(95)<3000'],
    tempo_amigos: ['p(95)<3000'],
  },
  userAgent: 'spot-teste-de-carga/1.0 (k6)',
};

// Uma vez, antes das pessoas: lê os pedaços que a página pede hoje (nada de
// lista fixa: se app/ ganhar arquivo novo, o teste já baixa).
export function setup() {
  const r = http.get(SITE + '/', { tags: { parte: 'site' } });
  if (r.status !== 200) throw new Error('o site não abriu: ' + r.status);
  const pedacos = [];
  const re = /(?:src|href)="(\/(?:app|vendor|i18n)\/[^"]+\.(?:js|css)[^"]*)"/g;
  let m;
  while ((m = re.exec(r.body))) pedacos.push(m[1]);
  let uid = '';
  if (TOKEN) {
    try {
      uid = JSON.parse(encoding.b64decode(TOKEN.split('.')[1], 'rawurl', 's')).sub || '';
    } catch (e) { throw new Error('SPOT_TOKEN não parece um token do Supabase'); }
  }
  console.log(`site ${SITE} · ${pedacos.length} pedaços · ${uid ? 'logado' : 'SEM login (listas vazias pelo RLS)'} · ${PESSOAS} pessoas`);
  return { pedacos, uid };
}

const cabecalhoBanco = {
  apikey: ANON,
  Authorization: 'Bearer ' + (TOKEN || ANON),
};

function banco(tabela, consulta, nome) {
  const r = http.get(`${SB}/rest/v1/${tabela}?${consulta}`, {
    headers: cabecalhoBanco,
    tags: { parte: 'banco', name: nome || tabela },
  });
  const ok = check(r, { [`banco ${nome || tabela} 200`]: (x) => x.status === 200 });
  deuErro.add(!ok);
  if (!ok) return [];
  try { return r.json() || []; } catch (e) { return []; }
}

// Cada pessoa (VU) tem a sua cópia deste módulo: vale como o cache do aparelho.
let jaAbriu = false;

function pausa(min, max) { sleep(min + Math.random() * (max - min)); }

export default function (dados) {
  const uid = dados.uid;

  group('abrir o app', () => {
    const t0 = Date.now();
    // Como no iPhone: o site (~2 MB) baixa na 1ª vez e fica no aparelho (sw.js);
    // ao voltar pro app, só /api/versao pergunta se mudou. Sem isso, o teste
    // de 500 pessoas mediu a internet de quem roda (20/12: teto de ~30 MB/s).
    const pedidos = [];
    if (!jaAbriu) {
      pedidos.push(['GET', SITE + '/', null, { tags: { parte: 'site', name: 'index' } }]);
      dados.pedacos.forEach((p) => pedidos.push(['GET', SITE + p, null, { tags: { parte: 'site', name: 'pedaco' } }]));
      jaAbriu = true;
    }
    if (!LOCAL) pedidos.push(['GET', SITE + '/api/versao', null, { tags: { parte: 'site', name: 'versao' } }]);
    // O navegador baixa em paralelo; o batch imita isso.
    const rs = http.batch(pedidos);
    rs.forEach((r) => deuErro.add(!check(r, { 'site 200': (x) => x.status === 200 })));
    abriuOApp.add(Date.now() - t0);
  });
  pausa(2, 5);

  // Sem login não há "minha" conta: o app nem faz estas consultas.
  if (!uid) {
    banco('profiles', 'select=id&limit=1', 'profiles-anon');
    pausa(3, 8);
    return;
  }

  let amigos = [];
  group('aba Você', () => {
    const t0 = Date.now();
    banco('profiles', 'id=eq.' + uid, 'perfil');
    banco('trips', 'user_id=eq.' + uid + '&order=created_at.desc', 'minhas-viagens');
    banco('spots', 'user_id=eq.' + uid + '&order=created_at.asc,id.asc&limit=1000', 'meus-spots');
    banco('cidades_visitadas', 'user_id=eq.' + uid, 'cidades-marcadas');
    banco('bloqueios', 'bloqueador_id=eq.' + uid + '&select=bloqueado_id', 'bloqueios');
    const fs = banco('follows', 'status=eq.accepted&or=(follower_id.eq.' + uid + ',following_id.eq.' + uid + ')&select=follower_id,following_id', 'amizades');
    amigos = [...new Set(fs.map((f) => (f.follower_id === uid ? f.following_id : f.follower_id)))].filter(Boolean);
    carregouVoce.add(Date.now() - t0);
  });
  pausa(3, 8);

  group('amigos (Planejar/Explorar)', () => {
    const t0 = Date.now();
    if (amigos.length) {
      const lista = amigos.join(',');
      banco('profiles', 'id=in.(' + lista + ')&select=id,display_name,username,avatar_url', 'perfis-amigos');
      banco('trips', 'user_id=in.(' + lista + ')&select=id,name,destinations&order=id.asc&limit=1000', 'viagens-amigos');
      const spots = banco('spots', 'user_id=in.(' + lista + ')&status=in.(been,want)'
        + '&select=id,user_id,trip_id,name,category,city,lat,lng,status,my_rating,created_at,fui_em&order=id.asc&limit=1000', 'spots-amigos');
      const alguns = spots.slice(0, 5).map((s) => s.id);
      if (alguns.length) banco('spot_comments', 'spot_id=in.(' + alguns.join(',') + ')&order=created_at.asc', 'comentarios');
    }
    carregouAmigos.add(Date.now() - t0);
  });
  pausa(5, 12);
}
