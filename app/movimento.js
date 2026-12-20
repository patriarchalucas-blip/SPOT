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
    clearTimeout(t);t=setTimeout(()=>{t=0;b.classList.remove('segurando');b.classList.add('segurou');aoConfirmar()},movQuieto()?450:SEGURAR_MS);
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

function movimentoLigar(){
  document.addEventListener('click',segAntesDoToque,true);
  document.addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('.star-btn'))movToqueEstrela=Date.now()},true);
  document.addEventListener('load',revelarFoto,true);
}
