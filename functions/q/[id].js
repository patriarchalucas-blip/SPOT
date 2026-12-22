// Cloudflare Pages Function — a página do QUIZ DA SEXTA: meuspot.app/q/<data>
// (08/12/2026). Desenho: _local/newsletter/quiz.html, aprovado pelo Lucas.
//
// A newsletter manda cada alternativa como link /q/<data>?r=<n>. Quem toca
// cai aqui: a página registra o voto (/api/quiz) e mostra a resposta, a
// explicação e quantos por cento foram em cada alternativa. Sem ?r, mostra a
// pergunta pra responder. Abre no navegador (como /l/ e /c/): não precisa do
// app nem de conta.
//
// A resposta certa NÃO vai no HTML: só chega depois do voto, pela API.

import { perguntaAberta, perguntaDoTeste, semResposta } from '../api/quiz.js';
import { PERGUNTAS } from '../api/_quiz-perguntas.js';
import { esc } from '../api/_newsletter.js';

const LOJA = 'https://apps.apple.com/app/id6814856044';

export function paginaDoQuiz(p, proxima) {
  const dados = JSON.stringify(semResposta(p)).replace(/</g, '\\u003c');
  const titulo = 'Quiz da sexta · Spot';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(titulo) + '</title>'
    + '<meta name="description" content="' + esc(p.pergunta) + '">'
    + '<meta property="og:title" content="' + esc(p.pergunta) + '"><meta property="og:description" content="O quiz da sexta do Spot. Toque pra responder.">'
    + '<meta property="og:image" content="https://meuspot.app/compartilhar-v3.png"><meta name="robots" content="noindex">'
    + '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..700&display=swap" rel="stylesheet">'
    + '<style>'
    + ':root{--base:#072019;--surface:#1A312A;--ink:#F5F5F3;--ink2:#9BA4A0;--ink3:#61716C;--creme:#F2EDE3;--no-creme:#0C1714}'
    + '*{box-sizing:border-box;margin:0;padding:0}[hidden]{display:none!important}html,body{background:var(--base)}'
    + 'body{font-family:Archivo,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}'
    + '.f{max-width:440px;margin:0 auto;padding:22px 20px 40px}'
    + '.topo{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--ink2)}.topo img{width:32px;height:32px;border-radius:8px}'
    + '.rot{margin-top:36px;font-size:13px;font-weight:600;color:var(--ink2)}'
    + 'h1{margin-top:6px;font-size:32px;line-height:1.02;font-weight:700;font-stretch:68%}'
    + '.ops{margin-top:20px;display:flex;flex-direction:column;gap:8px}'
    + '.op{display:flex;align-items:center;gap:14px;width:100%;min-height:56px;padding:10px 16px;border:0;border-radius:14px;background:var(--surface);color:var(--ink);font:600 15px/1.3 Archivo,system-ui,sans-serif;text-align:left;cursor:pointer}'
    + '.op .l{flex:none;width:26px;height:26px;border-radius:99px;box-shadow:inset 0 0 0 1.5px rgba(245,245,243,.35);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--ink2)}'
    + '.op:active{scale:.98}.op[disabled]{cursor:default}'
    + '.ver{margin-top:28px;font-size:13px;font-weight:600;color:var(--creme)}'
    + 'h2{margin-top:4px;font-size:34px;line-height:.98;font-weight:700;font-stretch:68%}'
    + '.txt{margin-top:10px;font-size:15px;line-height:1.55;color:#D9DEDB}.txt b{color:var(--ink)}'
    + '.bs{margin-top:20px;display:flex;flex-direction:column;gap:12px}'
    + '.b .ln{display:flex;justify-content:space-between;gap:12px;font-size:14px}.b .ln span:last-child{color:var(--ink2);font-variant-numeric:tabular-nums}'
    + '.b .tr{margin-top:6px;height:6px;border-radius:99px;background:var(--surface);overflow:hidden}.b .tr i{display:block;height:100%;border-radius:99px;background:var(--ink3);transition:width .6s}'
    + '.b.c .ln span:first-child{font-weight:700;color:var(--creme)}.b.c .tr i{background:var(--creme)}'
    + '.vc{font-weight:400;color:var(--ink2)}'
    + '.tot{margin-top:14px;font-size:13px;color:var(--ink2)}'
    + '.fts{margin-top:20px;padding-top:16px;box-shadow:inset 0 1px 0 rgba(245,245,243,.08);font-size:12px;line-height:1.7;color:var(--ink3)}.fts a{color:var(--ink2)}'
    + '.prox{margin-top:22px;font-size:13px;color:var(--ink2)}.prox b{display:block;color:var(--ink);font-weight:600}'
    + '.app{margin-top:32px;border-radius:20px;background:var(--creme);color:var(--no-creme);padding:22px 20px}.app p{font-size:15px;line-height:1.5;color:#33413C}'
    + '.app b{display:block;font-size:22px;line-height:1.05;font-stretch:68%;color:var(--no-creme);margin-bottom:6px}'
    + '.app a{margin-top:14px;display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:99px;background:var(--no-creme);color:var(--creme);font-size:15px;font-weight:700;text-decoration:none}'
    + '.erro{margin-top:16px;font-size:14px;color:var(--ink2)}'
    + '</style></head><body><div class="f">'
    + '<div class="topo"><a id="voltar" href="/" hidden style="color:var(--ink2);text-decoration:none;font-size:15px;font-weight:600">← Spot</a><img id="logo" src="/icon-180.png" alt="Spot"><span>Quiz da sexta</span></div>'
    + '<p class="rot">' + esc(p.formato) + '</p><h1>' + esc(p.pergunta) + '</h1>'
    + '<div class="ops" id="ops"></div><div id="res"></div>'
    // 09/12, o Lucas: "veio muito poluído a resposta". Depois de responder
    // fica só o resultado; fonte vira um link pequeno e o resto sai.
    + '</div><script>(function(){'
    + 'var P=' + dados + ';'
    + 'function e(t){return String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}'
    + 'function neg(t){return e(t).replace(/\\*\\*(.+?)\\*\\*/g,"<b>$1</b>")}'
    + 'function quem(){var q="";try{q=localStorage.getItem("spot_quiz_quem")||""}catch(x){}if(!/^[a-z0-9]{16,40}$/.test(q)){q="";var c="abcdefghijklmnopqrstuvwxyz0123456789";for(var i=0;i<24;i++)q+=c[Math.floor(Math.random()*36)];try{localStorage.setItem("spot_quiz_quem",q)}catch(x){}}return q}'
    + 'var ops=document.getElementById("ops"),res=document.getElementById("res");'
    + 'P.opcoes.forEach(function(o,i){var b=document.createElement("button");b.className="op";b.innerHTML="<span class=\\"l\\">"+String.fromCharCode(65+i)+"</span><span>"+e(o)+"</span>";b.onclick=function(){votar(i)};ops.appendChild(b)});'
    + 'var foi=false;'
    // Responder é NO APP (o Lucas, 09/12: "pra pessoa responder, ela precisa
    // baixar o app"). Dentro da casca vota; no navegador, o toque leva pro app
    // (spot://q/...) ou pra loja. Em localhost vota, pros testes.
    // Android (22/12): não há app pra abrir nem loja; vota aqui mesmo.
    + 'var NOAPP=!!window.ReactNativeWebView||/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname)||/Android/i.test(navigator.userAgent);'
    + 'var qs=new URLSearchParams(location.search),tst=qs.get("teste")||"";'
    + 'if(NOAPP&&window.ReactNativeWebView){document.getElementById("voltar").hidden=false;document.getElementById("logo").hidden=true}'
    // No navegador: anota a conexão, e o app abre este quiz na 1ª entrada
    // depois de instalar (functions/api/convite-conexao.js, tipo 'news').
    + 'if(!NOAPP){var rr=parseInt(qs.get("r")||"",10);try{fetch("/api/convite-conexao",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({destino:"/q/"+P.id+(rr>=1&&rr<=4?"?r="+rr:"")})})}catch(x){}}'
    + 'function praApp(i){ops.hidden=true;var a="spot://q/"+P.id+"?r="+(i+1)+(tst?"&teste="+encodeURIComponent(tst):"");'
    + 'res.innerHTML="<p class=\\"ver\\">Responde no app.</p><h2>A resposta e quanta gente acertou estão no Spot.</h2>'
    + '<div class=\\"app\\"><a href=\\""+e(a)+"\\">Abrir no Spot</a> <a href=\\"' + LOJA + '\\" style=\\"background:transparent;color:var(--no-creme);box-shadow:inset 0 0 0 1.5px var(--no-creme)\\">Baixar o Spot</a></div>"}'
    + 'function votar(i){if(!NOAPP){praApp(i);return}if(foi)return;foi=true;[].forEach.call(ops.children,function(b){b.disabled=true});'
    + 'fetch("/api/quiz",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:P.id,opcao:i,quem:quem(),teste:new URLSearchParams(location.search).get("teste")||undefined})}).then(function(r){return r.json()}).then(mostrar).catch(function(){foi=false;[].forEach.call(ops.children,function(b){b.disabled=false});res.innerHTML="<p class=\\"erro\\">Não deu pra registrar agora. Toca de novo.</p>"})}'
    + 'function mostrar(d){if(!d||d.certa==null){res.innerHTML="<p class=\\"erro\\">Esta pergunta ainda não abriu.</p>";return}'
    + 'ops.hidden=true;var ordem=P.opcoes.map(function(o,i){return i}).sort(function(a,b){return d.por[b]-d.por[a]});'
    + 'var h="<p class=\\"ver\\">"+(d.acertou?"Acertou.":"Quase.")+"</p><h2>"+e(d.titulo)+"</h2><p class=\\"txt\\">"+neg(d.texto)+"</p><div class=\\"bs\\">";'
    + 'ordem.forEach(function(i){h+="<div class=\\"b"+(i===d.certa?" c":"")+"\\"><div class=\\"ln\\"><span>"+e(P.opcoes[i].split(" · ")[0])+"</span><span>"+d.por[i]+"%</span></div><div class=\\"tr\\"><i style=\\"width:0\\" data-w=\\""+d.por[i]+"\\"></i></div></div>"});'
    + 'h+="</div><p class=\\"tot\\">"+(d.total<=1?"Você foi a primeira pessoa a responder.":d.total+" pessoas responderam")+(d.fontes&&d.fontes[0]?" · <a href=\\""+e(d.fontes[0][1])+"\\" rel=\\"noopener\\" target=\\"_blank\\" style=\\"color:inherit\\">fonte</a>":"")+"</p>";'
    + 'res.innerHTML=h;'
    + 'setTimeout(function(){[].forEach.call(res.querySelectorAll("[data-w]"),function(x){x.style.width=x.getAttribute("data-w")+"%"})},50)}'
    + 'var r=parseInt(new URLSearchParams(location.search).get("r")||"",10);if(r>=1&&r<=P.opcoes.length)votar(r-1);'
    + '})()</script></body></html>';
}

export function paginaFechada(existe = true) {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Quiz da sexta · Spot</title><meta name="robots" content="noindex"></head>'
    + '<body style="margin:0;background:#072019;color:#F5F5F3;font-family:system-ui,sans-serif"><div style="max-width:440px;margin:0 auto;padding:60px 20px">'
    + '<p style="font-size:24px;font-weight:700">' + (existe ? 'Esta pergunta ainda não saiu.' : 'Não achei essa pergunta.') + '</p><p style="margin-top:10px;color:#9BA4A0;line-height:1.5">O quiz sai toda sexta às 8h, junto com os Hotspots. Volta na sexta.</p></div></body></html>';
}

export async function onRequestGet(context) {
  const id = String(context.params.id || '').slice(0, 10);
  let p = perguntaAberta(id, Date.now());
  const h = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' };
  // Link do e-mail de teste do dono: abre antes da sexta, sem cache.
  if (!p) {
    const teste = new URL(context.request.url).searchParams.get('teste');
    if (teste) { p = await perguntaDoTeste(context.env || {}, id, teste); h['Cache-Control'] = 'no-store' }
  }
  if (!p) return new Response(paginaFechada(!!perguntaAberta(id, Date.now() + 400 * 864e5)), { status: 404, headers: h });
  const proxima = PERGUNTAS.find((x) => x.id > p.id) || null;
  return new Response(paginaDoQuiz(p, proxima), { headers: h });
}
