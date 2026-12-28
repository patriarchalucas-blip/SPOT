// ── MOVIMENTO (20/12/2026) ──
// As 6 animações que o Lucas escolheu vendo a prancha
// (claude.ai/artifact/ATx6AsQ3B2wcyPBVPxNMtK): aba deslizante, menu que nasce
// do +, botão vira progresso, botão elástico, segurar pra apagar, carregar e
// revelar. Aqui só se DEFINE; quem liga é movimentoLigar(), no script
// principal. O CSS está em app/movimento.css.
//
// Tudo respeita "Reduzir movimento" do iPhone: com ele ligado, cada peça vai
// direto pro estado final.
function movQuieto(){return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}

// ── 1 · ABA DESLIZANTE ──
// O app tem uns 15 seletores (Fui | Quero ir, Suas | Compartilhadas, as
// categorias da cidade, as abas da Atividade...), cada um com classe e marca
// próprias. Em vez de mexer em cada um, um ouvinte só: o toque num botão de um
// grupo que tem exatamente UM aceso faz uma "luz" (cópia do fundo ou do
// sublinhado do aceso) correr do aceso antigo até o novo. Quem desenha o
// grupo continua desenhando igual; muitos redesenham tudo no toque, então o
// grupo é achado de novo depois, pelo lugar na tela.
const SEG_ACESO='.on,.active,.sel-want,.sel-been,.sel-skip,[aria-pressed="true"],[aria-selected="true"]';
function segBotoes(c){return Array.prototype.filter.call(c.children,e=>e.tagName==='BUTTON')}
function segAceso(c){const a=segBotoes(c).filter(e=>e.matches(SEG_ACESO));return a.length===1?a[0]:null}
function segAntesDoToque(e){
  if(movQuieto())return;
  const b=e.target&&e.target.closest&&e.target.closest('button');
  const c=b&&b.parentElement;
  if(!c||segBotoes(c).length<2)return;
  const velho=segAceso(c);
  if(!velho||velho===b)return;
  const cr=c.getBoundingClientRect(),vr=velho.getBoundingClientRect();
  const marca={c:c,classe:c.className,cr:cr,vr:vr,indice:segBotoes(c).indexOf(b)};
  let tentativas=0;
  const tenta=()=>{if(!segVoar(marca)&&++tentativas<4)requestAnimationFrame(tenta)};
  setTimeout(()=>requestAnimationFrame(tenta),0);
}
function segAchar(m){
  if(m.c.isConnected)return m.c;
  // Redesenhado: o grupo novo é o de mesma classe no mesmo lugar da tela.
  const sel=String(m.classe||'').trim().split(/\s+/).filter(Boolean).map(x=>'.'+CSS.escape(x)).join('');
  if(!sel)return null;
  return Array.prototype.find.call(document.querySelectorAll(sel),el=>{
    const r=el.getBoundingClientRect();
    return Math.abs(r.top-m.cr.top)<4&&Math.abs(r.left-m.cr.left)<4;
  })||null;
}
function segVoar(m){
  const c=segAchar(m);if(!c)return false;
  const novo=segAceso(c);
  if(!novo||segBotoes(c).indexOf(novo)!==m.indice)return false;
  const cs=getComputedStyle(novo);
  const temFundo=!/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor);
  const temSombra=cs.boxShadow&&cs.boxShadow!=='none';
  if(!temFundo&&!temSombra)return true; // só a cor do texto muda: nada pra correr
  const cr=c.getBoundingClientRect(),nr=novo.getBoundingClientRect();
  // O grupo pode ter mudado de lugar no redesenho (ex.: a tela subiu): a
  // origem vai junto, relativa ao grupo.
  const dx=cr.left-m.cr.left,dy=cr.top-m.cr.top;
  const base=(r)=>({left:(r.left-cr.left-c.clientLeft+c.scrollLeft)+'px',top:(r.top-cr.top-c.clientTop+c.scrollTop)+'px',width:r.width+'px',height:r.height+'px'});
  const de=base({left:m.vr.left+dx,top:m.vr.top+dy,width:m.vr.width,height:m.vr.height}),ate=base(nr);
  if(de.left===ate.left&&de.top===ate.top)return true;
  const luz=document.createElement('span');
  luz.className='seg-luz';luz.setAttribute('aria-hidden','true');
  luz.style.cssText='left:'+ate.left+';top:'+ate.top+';width:'+ate.width+';height:'+ate.height+';background:'+cs.backgroundColor+';border-radius:'+cs.borderRadius+';box-shadow:'+cs.boxShadow;
  const estatico=getComputedStyle(c).position==='static';
  if(estatico)c.style.position='relative';
  c.classList.add('seg-voo');novo.classList.add('seg-chega');
  c.appendChild(luz);
  let feito=false;
  const fim=()=>{if(feito)return;feito=true;luz.remove();novo.classList.remove('seg-chega');c.classList.remove('seg-voo');if(estatico)c.style.position=''};
  // Garantia: a aba nunca fica sem a marca, mesmo se a animação não terminar.
  setTimeout(fim,600);
  try{
    const a=luz.animate([de,ate],{duration:420,easing:'cubic-bezier(.34,1.3,.5,1)'});
    a.onfinish=fim;a.oncancel=fim;
  }catch(err){fim()}
  return true;
}

// ── 2 · MENU QUE NASCE DO + ──
// A folha Adicionar, aberta pelo + da barra nativa, cresce do canto onde o +
// está (a casca esconde a barra quando a folha abre). Só o CSS
// (#ov-adicionar.do-mais); aqui, a marca de onde veio.
function folhaAdicionarDoMais(sim){
  const ov=document.getElementById('ov-adicionar');
  if(ov)ov.classList.toggle('do-mais',!!sim);
}

// ── 3 · BOTÃO VIRA PROGRESSO ──
// progressoNoBotao(b,'enche'): o fundo do botão enche devagar enquanto grava
// (para em 90%, porque não sabemos quanto falta). 'feito': completa, mostra
// "✓ Salvo" e espera um instante pra pessoa ver. Sem fase: volta ao normal.
function progressoNoBotao(b,fase){
  if(!b)return Promise.resolve();
  if(!fase){b.classList.remove('bt-prog','bt-feito');return Promise.resolve()}
  b.classList.add('bt-prog');
  if(fase==='enche'){b.classList.remove('bt-feito');return Promise.resolve()}
  b.classList.add('bt-feito');
  b.innerHTML=icon('check')+'<span>Salvo</span>';
  return new Promise(r=>setTimeout(r,movQuieto()?0:420));
}

// ── 4 · BOTÃO ELÁSTICO (estrelas) ──
// O botão que afunda e volta com mola é só CSS. Aqui, a nota: as estrelas que
// acendem por um toque enchem em onda, uma depois da outra. Só depois de um
// toque numa estrela: abrir a ficha e pintar a nota salva não anima.
let movToqueEstrela=0;
function estrelasEmOnda(botoes,acesasAntes){
  botoes.forEach(b=>{if(!b.classList.contains('lit')&&!b.classList.contains('meia'))b.classList.remove('st-onda')});
  if(movQuieto()||Date.now()-movToqueEstrela>800)return;
  let k=0;
  botoes.forEach((b,i)=>{
    if(!b.classList.contains('lit')&&!b.classList.contains('meia'))return;
    if(acesasAntes[i])return;
    b.classList.remove('st-onda');void b.offsetWidth;
    b.style.animationDelay=(k++*45)+'ms';
    b.classList.add('st-onda');
  });
}

// ── 5 · SEGURAR PRA CONFIRMAR ──
// O botão de ação sem volta da folha de pergunta (Excluir spot, Apagar
// comentário, Sair...) só confirma SEGURANDO: o fundo enche em 0,8 s; soltou
// antes, volta. Um toque rápido troca o rótulo por "Segure pra confirmar". Teclado
// (Enter/Espaço) confirma direto.
const SEGURAR_MS=800;
// Confirmou segurando: o dedo ainda está na tela, a folha fecha e a tela de
// trás é redesenhada. O clique do soltar caía no que apareceu embaixo do dedo
// (segurar "Apagar" abria a ficha de um spot). Esse clique é engolido: vale
// até o dedo sair (mais um instante) e no máximo 3 s.
function engolirProximoClique(){
  let fim=0;
  const engole=e=>{e.stopPropagation();e.preventDefault()};
  const tira=()=>{clearTimeout(fim);document.removeEventListener('click',engole,true);
    ['pointerup','pointercancel'].forEach(n=>window.removeEventListener(n,soltou,true))};
  const soltou=()=>{clearTimeout(fim);fim=setTimeout(tira,350)};
  document.addEventListener('click',engole,true);
  ['pointerup','pointercancel'].forEach(n=>window.addEventListener(n,soltou,true));
  fim=setTimeout(tira,3000);
}
function prepararSegurar(b,aoConfirmar){
  if(!b)return;
  const rotulo=b.querySelector('.sg-rot');
  const original=rotulo?rotulo.textContent:'';
  let t=0,inicio=0,dica=0;
  const solta=()=>{
    if(!t)return;
    clearTimeout(t);t=0;b.classList.remove('segurando');
    if(Date.now()-inicio<300&&rotulo){
      rotulo.textContent='Segure pra confirmar';
      clearTimeout(dica);dica=setTimeout(()=>{rotulo.textContent=original},1800);
    }
  };
  b.addEventListener('pointerdown',e=>{
    if(e.button>0)return;
    try{b.setPointerCapture(e.pointerId)}catch(err){}
    inicio=Date.now();b.classList.add('segurando');
    clearTimeout(t);t=setTimeout(()=>{t=0;b.classList.remove('segurando');b.classList.add('segurou');engolirProximoClique();aoConfirmar()},movQuieto()?450:SEGURAR_MS);
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,solta));
  b.addEventListener('contextmenu',e=>e.preventDefault());
  // Clique de teclado (detail 0) confirma; o do dedo já foi tratado acima.
  b.addEventListener('click',e=>{if(e.detail===0)aoConfirmar()});
}

// ── 6 · CARREGAR E REVELAR ──
// A silhueta ganha um brilho que passa (CSS). E a foto de lugar, na primeira
// vez que chega nesta sessão, entra desfocada e fica nítida. Redesenho da
// mesma tela não repete: a foto já vista entra pronta.
const FOTOS_REVELADAS=new Set();
const FOTO_DE_LUGAR=/\/api\/(place-photo|foto|city-photo)|googleusercontent|unsplash|supabase\.co\/storage/;
function revelarFoto(e){
  const img=e.target;
  if(!img||img.tagName!=='IMG'||movQuieto())return;
  const src=img.currentSrc||img.src||'';
  if(!FOTO_DE_LUGAR.test(src)||FOTOS_REVELADAS.has(src))return;
  FOTOS_REVELADAS.add(src);
  if(img.clientWidth<80||img.closest('.exm-pin,[class*="pino"]'))return;
  img.classList.remove('foto-revela');void img.offsetWidth;img.classList.add('foto-revela');
  setTimeout(()=>img.classList.remove('foto-revela'),900);
}

// ── 7 · ÍCONE QUE TROCA COM DESFOQUE (21/12) ──
// Tocou num botão de ícone (o + do SpotAI, o coração da curtida, o Quero ir da
// ficha) e o ícone mudou: o novo nasce do desfoque em vez de trocar seco.
// Vale pra qualquer botão de ícone, sem mexer em quem desenha: guarda como o
// botão estava no toque e olha por 1,5 s se ele (ou o que nasceu no lugar,
// quando a tela redesenha) mudou. Abrir uma tela não anima: só depois de um toque.
let icToque=null;
function icAntesDoToque(e){
  const b=e.target&&e.target.closest&&e.target.closest('button');
  if(!b||movQuieto()||!(b.querySelector('svg')||b.hasAttribute('data-ic'))||b.offsetWidth>120)return;
  const svg=b.querySelector('svg');
  icToque={el:b,chave:b.getAttribute('onclick')||'',html:svg?svg.outerHTML:'',aceso:b.matches(SEG_ACESO),x:e.clientX,y:e.clientY};
}
function icDepoisDoToque(e){
  const t=icToque;icToque=null;
  if(!t||!e.target||!t.el.contains(e.target))return;
  let n=0;
  const olhar=()=>{
    let b=t.el.isConnected?t.el:null;
    if(!b&&t.chave)b=Array.prototype.find.call(document.querySelectorAll('button[onclick]'),x=>x.getAttribute('onclick')===t.chave)||null;
    let alvo=null;
    if(b){
      const s=b.querySelector('svg');
      if((s?s.outerHTML:'')!==t.html||b.matches(SEG_ACESO)!==t.aceso)alvo=s||b;
    }else{
      // Sumiu e nasceu outra coisa no lugar (o + do SpotAI vira o selo 'Quero ir').
      const no=document.elementFromPoint(t.x,t.y);
      if(no&&no!==document.body&&no.offsetWidth<=160)alvo=no;
    }
    if(alvo){alvo.classList.remove('ic-troca');void alvo.getBoundingClientRect();alvo.classList.add('ic-troca');setTimeout(()=>alvo.classList.remove('ic-troca'),400);return}
    if(++n<30)setTimeout(olhar,50);
  };
  setTimeout(olhar,0);
}

// ── 8 · REVELAR A PARTIR DO TOQUE (21/12) ──
// Entrar numa cidade, numa lista ou numa ficha a partir de um toque: a tela
// nova abre num círculo que nasce do ponto tocado. Volta e troca de aba
// seguem como antes. Olha o data-mov que o goTo() põe no body.
const REVELA_TELAS={city:1,list:1,lista:1,place:1,trip:1,friendCity:1};
let movUltimoToque={x:0,y:0,t:0};
function revelarDoToque(){
  const b=document.body;
  if(b.dataset.mov!=='ida'||movQuieto()||Date.now()-movUltimoToque.t>900)return;
  const tela=document.querySelector('.screen.active');
  if(!tela||!REVELA_TELAS[tela.id])return;
  b.style.setProperty('--rx',movUltimoToque.x+'px');
  b.style.setProperty('--ry',(movUltimoToque.y+window.scrollY)+'px');
  b.dataset.revela='1';
  clearTimeout(revelarDoToque.t);revelarDoToque.t=setTimeout(()=>{delete b.dataset.revela},520);
}

// ── 9 · FUNDO QUE AFUNDA (21/12) ──
// Folha aberta (html.tem-janela, que o avisarSeTemJanela já marca): a tela de
// trás encolhe um pouco, como as folhas do iPhone. Só CSS; aqui, o ponto da
// tela em volta do qual ela encolhe (o meio do que está à vista).
function palcoMarcarCentro(){
  if(!document.documentElement.classList.contains('tem-janela'))
    document.documentElement.style.setProperty('--palco-y',(window.scrollY+window.innerHeight/2)+'px');
}

function movimentoLigar(){
  document.addEventListener('click',segAntesDoToque,true);
  document.addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('.star-btn'))movToqueEstrela=Date.now()},true);
  document.addEventListener('load',revelarFoto,true);
  document.addEventListener('pointerdown',e=>{movUltimoToque={x:e.clientX,y:e.clientY,t:Date.now()};palcoMarcarCentro();icAntesDoToque(e)},true);
  document.addEventListener('click',icDepoisDoToque,true);
  try{new MutationObserver(revelarDoToque).observe(document.body,{attributes:true,attributeFilter:['data-mov']})}catch(e){}
}
