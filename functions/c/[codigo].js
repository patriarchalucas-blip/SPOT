// Cloudflare Pages Function — a página que o WhatsApp lê.
//
// POR QUE ESTA PEÇA EXISTE
//
// O link de convite é `/?c=<codigo>`, e quem cola isso numa conversa vê um
// retângulo genérico: "Spot — seus lugares, sua voz", a mesma imagem de
// sempre. O convite é de UMA pessoa, com UM acervo, e nada disso aparecia.
//
// A prévia (Open Graph) é lida por um ROBÔ, não por um navegador: o WhatsApp
// busca o endereço, lê as etiquetas do <head> e vai embora. Ele não executa
// JavaScript — então nada que o index.html monte na tela chega até ele. A
// única forma de ter prévia por convite é o SERVIDOR devolver HTML já pronto,
// que é o que acontece aqui.
//
// Quem abre no navegador cai em /?c=<codigo> e segue o fluxo normal.
//
// De onde vêm os dados: `invite_preview` (migração 022), a mesma função que a
// página do convite usa. Ela é `security definer` e devolve só nome, avatar,
// três contagens e até três fotos — quem recebe a mensagem vê o mesmo que
// veria abrindo o link.

import { gravarKV } from '../api/_kv.js';
import { chaveDaConexao, ehRobo, TTL_CONVITE_CONEXAO } from '../api/_convite-conexao.js';

const SB_URL = 'https://hkbynilmpsfamsqochnk.supabase.co';
const SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrYnluaWxtcHNmYW1zcW9jaG5rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzOTk5MzMsImV4cCI6MjEwOTk3NTkzM30.63EpS9BjqpzocGbdD8uJ_BXiQd5kFawgdzI4KbCW_Lg';

// O texto vai pra dentro de um atributo HTML. Sem escapar, um nome com aspas
// fecha o atributo e o resto da etiqueta vira marcação — e nome é texto que
// outra pessoa escolheu.
function esc(t) {
  return String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Só http(s) e só do host do Google/Supabase: a URL vem do banco, mas é a
// única coisa aqui que vira endereço de imagem, e `javascript:` num og:image
// não faz nada — o cuidado é contra redirecionar a prévia pra outro lugar.
function fotoSegura(u) {
  try {
    const url = new URL(String(u || ''));
    if (url.protocol !== 'https:') return '';
    const ok = /(^|\.)googleapis\.com$|(^|\.)googleusercontent\.com$|(^|\.)supabase\.co$|(^|\.)unsplash\.com$/;
    return ok.test(url.hostname) ? url.toString() : '';
  } catch (e) { return '' }
}

export async function onRequestGet(context) {
  const { params, request, env } = context;
  const codigo = String(params.codigo || '').slice(0, 64);
  const origem = new URL(request.url).origin;
  const destino = origem + '/?c=' + encodeURIComponent(codigo);

  let p = null;
  if (/^[A-Za-z0-9_-]{4,64}$/.test(codigo)) {
    try {
      const r = await fetch(SB_URL + '/rest/v1/rpc/invite_preview', {
        method: 'POST',
        headers: { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON, 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: codigo })
      });
      if (r.ok) {
        const d = await r.json();
        if (Array.isArray(d) && d.length) p = d[0];
      }
    } catch (e) { /* sem prévia personalizada: cai no texto genérico */ }
  }

  // Convite que se perdia na instalação (08/10): anota que esta conexão abriu
  // este convite, pra conta nova que entrar por ela receber a pergunta.
  // Só convite que existe e só gente (não o robô da prévia).
  if (p && !ehRobo(request)) {
    const chave = await chaveDaConexao(request);
    if (chave && typeof context.waitUntil === 'function') context.waitUntil(gravarKV(env, chave, codigo, TTL_CONVITE_CONEXAO));
  }

  const nome = (p && (p.display_name || (p.username ? '@' + p.username : ''))) || '';
  const n = p ? Number(p.lugares) || 0 : 0;
  const nc = p ? Number(p.cidades) || 0 : 0;
  // Inglês (13/10): pela língua de quem pede a página (o robô da prévia manda a
  // do celular de quem colou o link). Sem cabeçalho, português como antes.
  const lingua = String(request.headers.get('Accept-Language') || '').trim();
  const en = !!lingua && !/^pt/i.test(lingua);
  const titulo = en ? (nome ? nome + ' invited you to Spot' : 'Invite to Spot') : (nome ? (nome + ' te convidou pro Spot') : 'Convite pro Spot');
  // 07/10: "2 spots em 1 cidade, cada um com a nota de quem foi" não
  // convidava ninguém. Diz o que a pessoa ganha e onde baixar.
  const primeiro = nome ? nome.replace(/^@/, '').split(/\s+/)[0] : '';
  const descricao = en
    ? (n && primeiro ? ('See the ' + (n === 1 ? 'place' : n + ' places') + ' ' + primeiro + ' has been, with a rating for each, and keep your own. Free on iPhone.') : 'See the spots your friends recommend and keep your own. Free on iPhone.')
    : n && primeiro
    ? ('Veja ' + (n === 1 ? 'o lugar' : 'os ' + n + ' lugares') + ' onde ' + primeiro + ' já foi, com a nota de cada um, e guarde os seus. Grátis no iPhone.')
    : 'Veja os spots que seus amigos recomendam e guarde os seus. Grátis no iPhone.';
  // A foto de um lugar da pessoa, quando houver — é o que faz a prévia
  // parecer o convite dela e não um cartaz do app.
  const fotoDele = p && Array.isArray(p.fotos) && fotoSegura(p.fotos[0]);
  const foto = fotoDele || (origem + '/compartilhar-v3.png');
  // O WhatsApp monta a prévia no celular de quem envia e, sem o tamanho da
  // imagem, às vezes desiste da foto (07/10: o convite do pai do Lucas chegou
  // só com texto). A imagem padrão tem tamanho conhecido.
  const tamanho = fotoDele ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/png">';
  // og:url é ESTA página: apontar pra /?c= fazia o robô ler a tela do app.
  const aqui = origem + '/c/' + encodeURIComponent(codigo);

  const html = '<!DOCTYPE html><html lang="' + (en ? 'en' : 'pt-BR') + '"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(titulo) + '</title>'
    + '<meta name="description" content="' + esc(descricao) + '">'
    + '<meta property="og:type" content="website">'
    + '<meta property="og:site_name" content="Spot">'
    + '<meta property="og:title" content="' + esc(titulo) + '">'
    + '<meta property="og:description" content="' + esc(descricao) + '">'
    + '<meta property="og:image" content="' + esc(foto) + '">' + tamanho
    + '<meta property="og:url" content="' + esc(aqui) + '">'
    + '<meta name="twitter:card" content="summary_large_image">'
    + '<meta name="twitter:title" content="' + esc(titulo) + '">'
    + '<meta name="twitter:description" content="' + esc(descricao) + '">'
    + '<meta name="twitter:image" content="' + esc(foto) + '">'
    // Quem chegou com navegador segue pro app. O robô não executa nada disso
    // e fica só com as etiquetas — que é o ponto.
    + '<meta http-equiv="refresh" content="0;url=' + esc(destino) + '">'
    + '<link rel="canonical" href="' + esc(aqui) + '">'
    + '</head><body style="font-family:system-ui;background:#F5F5F3;color:#111;padding:40px">'
    + '<p>' + esc(titulo) + '</p>'
    + '<p><a href="' + esc(destino) + '">' + (en ? 'Open the invite' : 'Abrir o convite') + '</a></p>'
    + '<script>location.replace(' + JSON.stringify(destino) + ')<\/script>'
    + '</body></html>';

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Curto: o acervo da pessoa muda, e prévia velha diz número errado.
      'Cache-Control': 'public, max-age=600',
      // a mesma página sai em duas línguas: cache separado por língua
      Vary: 'Accept-Language'
    }
  });
}
