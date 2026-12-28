// O MAPA DO EXPLORAR (EXM / exm*): mapa de borda a borda, pinos, folha, prévia,
// filtros e a busca que roda sozinha ao mover o mapa. Saiu do index.html em
// 24/12/2026, junto com a leva 2 (ver "Dívida técnica" no CLAUDE.md). Só
// definições; o index.html carrega antes do script principal. Ficaram lá: o
// EXM_LIGADO (roda na carga), a busca em si (runExplore, EXPLORE) e o CSS.
// Rodar aqui, sem o Google: node ferramentas/explorar-mapa.mjs
// ═══ EXPLORAR NO MAPA — v3 (handoff "explorar-mapa-v3", 23/10) ═══
//
// Uma tela só: o mapa ocupa tudo, um campo flutua em cima (com o localizar
// dentro) e uma folha puxável mora embaixo. Regra do desenho: NADA APARECE
// ANTES DE SER PRECISO.
//
// LEVA 2 (24/12, o Lucas: "o mapa está muito poluído"; opção A da prancha
// claude.ai/artifact/C1U2XC1j78GqKfrpB9aTkc): mapa VERDE, da cor do app; abriu
// = mapa + campo + as três categorias + o botão de filtros, e a folha fechada
// (tocar num pino sobe a prévia). O botão "Lista" vira a tela em lista e volta
// como "Mapa" (28/12, ver exmMostrarLista). Pino = só a
// foto (anel creme se alguém foi); nada em cima de nada; nome escrito no mapa
// só onde cabe; do Google, só as primeiras sugestões da tela, em ponto pequeno.
// As regras estão em exmPinos.
//
// O que vem de onde:
// · Amigos: TODOS os spots deles de uma vez (plnSpotsDeles, 2 min de cache,
//   banco do Spot, de graça) — arrastar pra qualquer lugar mostra os pinos
//   deles sem busca nenhuma. Pino = foto do lugar, anel creme se alguém foi.
// · Os seus: S.trips, com o anel do seu status (pedido do Lucas, 23/10).
// · Google: pontos pequenos, de uma busca guardada por área. O que dispara busca
//   paga, e SÓ isso: abrir a aba (uma leva, ~500 m arredondados, 24 h no
//   servidor), escolher uma sugestão, "Buscar aqui" e trocar categoria ou
//   cozinha. Digitar, mover, puxar, deslizar, tocar em pino e ligar filtro: zero.
// · Foto de PINO: só a que o spot já tem salva. Nunca se busca foto pra
//   desenhar pino (foto é o maior gasto do Google, 12/10).
//
const EXM={mapa:null,camada:null,pinos:[],itens:[],todos:[],filtros:{amigos:false,quero:false,aberto:false},
  parada:'peek',lista:false,sel:-1,selIt:null,selChave:null,areaChave:'',amigosEnquadrados:-1,agendado:false,montado:false,
  pessoaMexeu:false,deles:null,mapaBaixo:0,chavePinos:''};
const EXM_CAT={food:'Comer',hotel:'Ficar',experience:'Fazer'};
// 24/12: fechada, a folha some (peek = 0) e o mapa vai até embaixo.
const EXM_PEEK=0;

function exmMontar(){
  if(EXM.montado)return;EXM.montado=true;
  biaConferir();
  document.body.classList.add('exm');
  const tela=document.getElementById('explore');
  const campo=document.getElementById('exploreCitySearch');
  // O campo do topo é o MESMO input de antes (as sugestões, o Enter e o
  // pacote da casca continuam ligados nele); só muda de lugar e de roupa.
  const fld=document.querySelector('#explore .search-field');
  const palco=document.createElement('div');
  palco.className='exm-palco';palco.id='exmPalco';
  palco.innerHTML='<div class="exm-mapa" id="exmMapa"></div><div class="exm-veu" id="exmVeu"></div>'
    +'<div class="exm-tela" id="exmTela"></div><div class="exm-tampa" id="exmTampa"></div>'
    +'<div class="exm-recado" id="exmRecado"></div><div class="exm-baixo" id="exmBaixo"><button class="exm-listabt" id="exmListaBt" onclick="exmAlternarLista()">'+icon('lista')+'<span>Lista</span></button></div>'
    +'<div class="exm-topo" id="exmTopo"><div class="exm-chips" id="exmChips"></div></div>'
    +'<div class="exm-folha" id="exmFolha"><div class="exm-pega" id="exmPega"><div class="exm-alca"></div></div>'
    +'<div class="exm-corpo" id="exmCorpo"></div></div>';
  tela.insertBefore(palco,document.querySelector('#explore .bottom-nav'));
  const topo=document.getElementById('exmTopo');
  topo.insertBefore(fld,topo.firstChild);
  // Localizar mora DENTRO do campo, à direita; o ✕ de antes vira "cancelar".
  const loc=document.createElement('button');
  loc.className='exm-loc';loc.setAttribute('aria-label','Voltar pra minha localização');
  loc.innerHTML=icon('send');loc.onmousedown=e=>e.preventDefault();loc.onclick=exmRecentralizar;
  fld.appendChild(loc);
  const x=fld.querySelector('.ex-limpar');
  if(x){x.removeAttribute('onclick');x.onmousedown=e=>e.preventDefault();x.onclick=exmCancelarBusca;x.setAttribute('aria-label','Cancelar busca')}
  if(campo){
    // Tocar no campo: ele vira busca vazia, com as Recentes; o nome de antes
    // volta se a pessoa cancelar.
    campo.addEventListener('focus',()=>{EXM.textoAntes=campo.value;tela.classList.add('exm-buscando');campo.value='';sugerirLugar('')});
    campo.addEventListener('blur',()=>setTimeout(()=>{tela.classList.remove('exm-buscando');exmAgendar()},200));
  }
  exmArrastar();
  document.getElementById('exmTela').addEventListener('scroll',function(){
    const c=this;if(EXM.lista&&c.scrollTop+c.clientHeight>c.scrollHeight-300&&!EXPLORE.fim&&!EXPLORE.carregandoMais&&!EXPLORE.modoPais)maisDoExplorar();
  },{passive:true});
  // Prévia por cima da lista: tocar na lista (apagada atrás) fecha a prévia, como tocar no mapa.
  document.getElementById('exmTela').addEventListener('click',ev=>{if(EXM.sel>=0){ev.stopPropagation();ev.preventDefault();exmFecharPrevia()}},true);
  window.addEventListener('resize',()=>{exmIrPara(EXM.parada,true);exmMedirTela()});
  window.addEventListener('online',exmAgendar);window.addEventListener('offline',exmAgendar);
  exmCarregarDeles();
}
// ✕ ou tocar no mapa: volta ao que estava, sem buscar nada.
function exmCancelarBusca(){
  const c=document.getElementById('exploreCitySearch');
  if(c){c.value=EXM.textoAntes!=null?EXM.textoAntes:c.value;c.blur()}
  fecharSugestoes();
}
function exmCarregarDeles(){
  if(!S.user)return;
  plnSpotsDeles().then(l=>{EXM.deles=l||[];SUG_DELES=EXM.deles;exmAgendar()}).catch(()=>{EXM.deles=EXM.deles||[]});
}

// ── folha: fechada · prévia (a altura do conteúdo) · aviso de cota ──
// (até 28/12 a lista também morava nela, em 'media' e 'cheia'; hoje é a tela
// exmTela, e a folha sobe por cima dela.)
// A folha termina em cima da barra de abas. No site a barra é a da página;
// no app ela é NATIVA, por cima da página, com 56 + a folga da barrinha do
// iPhone — e a página não recebe essa folga (sem viewport-fit=cover o env()
// dá 0). A casca nova pode dizer (window.cascaMargemDeBaixo); até lá, iPhone
// com entalhe (margem de cima > 30) tem 34 embaixo, e sem entalhe, 0.
function exmMedirBarra(){
  const n=document.querySelector('#explore .bottom-nav'),p=document.getElementById('exmPalco');
  if(!p)return;
  if(naCasca()){
    const baixo=typeof window.cascaMargemDeBaixo==='number'?window.cascaMargemDeBaixo:((screen.height-window.innerHeight)>30?34:0);
    p.style.marginBottom=(56+baixo)+'px';
  }else if(n&&n.offsetHeight)p.style.marginBottom=n.offsetHeight+'px';
}
function exmAlturaDoPalco(){const p=document.getElementById('exmPalco');return p?p.clientHeight:600}
function exmTopoDoCampo(){const t=document.getElementById('exmTopo');return t?t.offsetTop+t.offsetHeight:110}
function exmTopoDa(parada){
  const H=exmAlturaDoPalco();
  if(parada==='previa'){const corpo=document.getElementById('exmCorpo'),c=corpo&&corpo.firstElementChild;
    return Math.max(exmTopoDoCampo()+60,H-((c?c.offsetHeight:300)+34))}
  if(parada==='aviso'){const corpo=document.getElementById('exmCorpo'),c=corpo&&corpo.firstElementChild;
    return Math.max(0,H-Math.max(240,(c?c.offsetHeight:200)+34))}
  return Math.max(0,H-EXM_PEEK);
}
function exmIrPara(parada,semAnimar){
  if(parada!=='previa'&&parada!=='aviso')parada='peek';
  EXM.parada=parada;exmMedirBarra();
  const f=document.getElementById('exmFolha');if(!f)return;
  const t=exmTopoDa(parada);
  f.style.transition=semAnimar?'none':'transform .25s ease,opacity .2s ease';
  f.style.transform='translateY('+t+'px)';
  document.getElementById('explore').classList.toggle('exm-fechada',parada==='peek');
  // O mapa termina onde a folha começa (até a altura da prévia): o logo e os
  // dados do Google ficam sempre à vista (termos), e "centrar o pino" centra
  // no pedaço do mapa que aparece.
  exmAjustarMapa(exmAlturaDoPalco()-t);
}
function exmAjustarMapa(baixo){
  const el=document.getElementById('exmMapa');if(!el)return;
  baixo=Math.max(0,Math.round(baixo));
  if(baixo===EXM.mapaBaixo)return;
  const d=baixo-EXM.mapaBaixo,m=EXM.mapa,proj=EXM.camada&&EXM.camada.getProjection&&EXM.camada.getProjection();
  // Encolher o mapa por baixo move o centro dele pra cima: reposiciona o
  // centro pra o que está na tela não pular.
  let alvo=null;
  if(m&&proj&&el.clientHeight){try{alvo=proj.fromContainerPixelToLatLng(new google.maps.Point(el.clientWidth/2,el.clientHeight/2-d/2))}catch(e){}}
  EXM.mapaBaixo=baixo;el.style.bottom=baixo+'px';
  if(alvo)m.setCenter(alvo);
}
// A folha INTEIRA arrasta, não só a alça (o Lucas, 23/10: "dá muita
// impressão de ser rolável e não é"). Com a prévia: puxar pra baixo fecha,
// pra cima abre a ficha. Movimento curto é toque, não arrasto.
function exmArrastar(){
  const f=document.getElementById('exmFolha');
  let y0=null,x0=0,t0=0,arrastando=false,id=null,deAlca=false;
  f.addEventListener('click',ev=>{if(Date.now()<(f._semCliqueAte||0)){ev.stopPropagation();ev.preventDefault()}},{capture:true});
  f.addEventListener('pointerdown',e=>{
    deAlca=!!e.target.closest('#exmPega');
    y0=e.clientY;x0=e.clientX;t0=exmTopoDa(EXM.parada);arrastando=false;id=e.pointerId;
  });
  f.addEventListener('pointermove',e=>{
    if(y0==null||e.pointerId!==id)return;
    const d=e.clientY-y0;
    if(!arrastando){
      if(Math.abs(d)<8||Math.abs(e.clientX-x0)>Math.abs(d))return;
      arrastando=true;f.style.transition='none';try{f.setPointerCapture(id)}catch(x){}
    }
    const t=Math.max(exmTopoDoCampo()+60,Math.min(exmAlturaDoPalco()-EXM_PEEK,t0+d));
    f.style.transform='translateY('+t+'px)';
  });
  const soltar=e=>{
    if(y0==null||e.pointerId!==id)return;
    const d=e.clientY-y0,era=arrastando;y0=null;arrastando=false;
    if(!era){
      // Toque na alça fecha a prévia; no resto, o toque segue pro botão.
      if(deAlca&&Math.abs(d)<6&&EXM.sel>=0)exmFecharPrevia();
      return;
    }
    // Arrastou: o "click" que o mouse manda junto não pode abrir nada. Só o
    // que chega logo depois — no dedo esse click nem vem, e um bloqueio "até o
    // próximo click" comia o toque seguinte, qualquer um (23/10).
    f._semCliqueAte=Date.now()+350;
    if(EXM.sel>=0&&d>40){exmFecharPrevia();return}
    if(EXM.sel>=0&&d<-60){exmIrPara('previa');exmAbrirFicha(EXM.sel);return}
    exmIrPara(EXM.parada);
  };
  f.addEventListener('pointerup',soltar);f.addEventListener('pointercancel',soltar);
}

// ── os itens ──
function exmAberto(oh){const r=estaAbertoAgora(oh);return r?!!r.aberto:null}
function exmDistKm(a,b){
  if(!a||!b||a.lat==null||b.lat==null)return null;
  const R=6371,r=x=>x*Math.PI/180,dLa=r(b.lat-a.lat),dLo=r(b.lng-a.lng);
  const h=Math.sin(dLa/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLo/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));
}
function exmNaArea(lat,lng){
  const r=EXPLORE.area&&EXPLORE.area.rectangle;if(!r||lat==null)return false;
  return lat>=r.low.latitude&&lat<=r.high.latitude&&lng>=r.low.longitude&&lng<=r.high.longitude;
}
function exmNomes(l){const n=l.map(x=>String(x).split(' ')[0]);return n.length<=3?n.join(', ').replace(/, ([^,]*)$/,' e $1'):n.slice(0,2).join(', ')+' e mais '+(n.length-2)}
// Os spots de TODOS os amigos (Planejar) + os da busca da área (que trazem
// a posição que o servidor acabou de achar pra spot antigo), num lugar só:
// o mesmo restaurante salvo por vários amigos vira UM grupo.
let EXM_GRUPOS={assin:-1,deles:null,area:null,grupos:[]};
function exmGruposDosAmigos(){
  const area=[];(AMIGOS_AREA.lugares||[]).forEach(g=>(g.spots||[]).forEach(s=>area.push(s)));
  const deles=EXM.deles||[];
  const assin=area.filter(s=>s.lat!=null).length;
  if(EXM_GRUPOS.deles===deles&&EXM_GRUPOS.area===AMIGOS_AREA&&assin===EXM_GRUPOS.assin)return EXM_GRUPOS.grupos;
  const porId={};
  deles.forEach(s=>{porId[s.id]=s});
  area.forEach(s=>{const v=porId[s.id];if(!v||(v.lat==null&&s.lat!=null))porId[s.id]=v?Object.assign(v,{lat:s.lat,lng:s.lng}):s});
  const perfisArea={};(AMIGOS_AREA.lugares||[]).forEach(g=>Object.assign(perfisArea,g.perfis||{}));
  // Mesmo nome a até 150 m = o mesmo lugar (23/10: a posição de um vinha do
  // Google e a do outro do servidor, e o arredondamento fazia dois pinos um
  // em cima do outro). Sem posição, o mesmo nome na mesma cidade.
  const por={},cent={},porNome=new Map();let nK=0;
  Object.values(porId).forEach(s=>{if(!s||estaBloqueado(s.user_id))return;
    const nm=normName(s.name),la=s.lat!=null?Number(s.lat):null,lo=s.lng!=null?Number(s.lng):null;
    let k=null;
    for(const kk of (porNome.get(nm)||[])){const c=cent[kk];
      if(la!=null&&c.lat!=null?exmDistKm({lat:la,lng:lo},c)<0.15:mesmoLugar(cityOf(s),c.cidade)){k=kk;break}}
    if(!k){k='k'+(nK++);cent[k]={nm,lat:la,lng:lo,cidade:cityOf(s)};if(!porNome.has(nm))porNome.set(nm,[]);porNome.get(nm).push(k)}
    else if(cent[k].lat==null&&la!=null){cent[k].lat=la;cent[k].lng=lo}
    (por[k]=por[k]||[]).push(s)});
  const grupos=Object.values(por).map(g=>{
    const perfis={};g.forEach(s=>{perfis[s.user_id]=plnPerfil(s.user_id)||perfisArea[s.user_id]||{}});
    const foram=[...new Set(g.filter(s=>s.status==='been'||s.status==='skip').map(s=>s.user_id))];
    const querem=[...new Set(g.filter(s=>s.status==='want').map(s=>s.user_id))].filter(u=>!foram.includes(u));
    const notas=g.filter(s=>s.status==='been'&&Number(s.my_rating)>0).map(s=>Number(s.my_rating));
    const media=notas.length?notas.reduce((a,b)=>a+b,0)/notas.length:0;
    const capa=g.slice().sort((a,b)=>(b.status==='been')-(a.status==='been')||(Number(b.my_rating)||0)-(Number(a.my_rating)||0))[0];
    return{spots:g,capa,foto:(g.find(s=>s.photo_url)||{}).photo_url||'',foram,querem,media,categoria:capa.category,
      nomesForam:foram.map(u=>friendName(perfis[u])),nomesQuerem:querem.map(u=>friendName(perfis[u])),perfis};
  });
  EXM_GRUPOS={assin,deles,area:AMIGOS_AREA,grupos};
  return grupos;
}
// A frase de um amigo na prévia: quem escreveu alguma coisa e deu a maior
// nota; ninguém escreveu, a maior nota sem frase.
function exmFraseDoGrupo(g){
  const foi=g.spots.filter(s=>s.status==='been'||s.status==='skip');
  const ord=l=>l.slice().sort((a,b)=>(Number(b.my_rating)||0)-(Number(a.my_rating)||0));
  const com=ord(foi.filter(s=>(s.my_review||s.my_note)))[0]||ord(foi.filter(s=>Number(s.my_rating)>0))[0];
  if(!com)return null;
  return{texto:com.my_review||com.my_note||'',nota:Number(com.my_rating)||0,uid:com.user_id,
    quem:String(friendName(g.perfis[com.user_id])||'').split(' ')[0]};
}
// País recém-buscado: todas as categorias juntas, nenhuma acesa.
function exmPaisInteiro(){return !!(EXPLORE.modoPais&&EXM.paisTodas)}
function exmNoPais(s){
  const l=EXPLORE.lugar;if(!l||!l.ehPais)return true;
  if(s.lat!=null&&exmNaArea(Number(s.lat),Number(s.lng)))return true;
  return !!(s._pais&&mesmoLugar(s._pais,l.nome));
}
function exmMontarTudo(){
  const itens=[],cat=EXPLORE.cat,todas=exmPaisInteiro();
  exmGruposDosAmigos().forEach(g=>{
    if(!todas&&g.categoria&&g.categoria!==cat)return;
    if(EXPLORE.modoPais&&!exmNoPais(g.capa))return;
    const c=g.capa;
    itens.push({tipo:'amigo',g,nome:c.name||'',lat:c.lat!=null?Number(c.lat):null,lng:c.lng!=null?Number(c.lng):null,
      foto:g.foto,nota:g.media||0,notaGoogle:Number(c.rating_google)||0,foram:g.foram.length,querem:g.querem.length,
      cidade:cityOf(c)||'',tipoG:c.tipo||'',aberto:exmAberto(c.opening_hours),gIdx:null,
      autor:c.photo_author||''});
  });
  // Os seus spots, com o anel do seu status. Lugar que também é de amigo
  // fica UM pino (o do amigo), com o seu status por cima.
  allSpotsFlat().forEach(s=>{
    if((!todas&&s.category!==cat)||s.lat==null||s.lng==null||ehSoACidade(s))return;
    const la=Number(s.lat),lo=Number(s.lng);
    const par=itens.find(it=>it.tipo==='amigo'&&mesmoLugar(it.nome,s.name)&&(it.lat==null||exmDistKm(it,{lat:la,lng:lo})<0.25));
    if(par){par.meu=s;return}
    if(EXPLORE.modoPais&&!exmNoPais(s))return;
    itens.push({tipo:'meu',s,meu:s,nome:s.name,lat:la,lng:lo,foto:s.photo_url||s._fotoVista||'',
      nota:Number(s.my_rating)||0,notaGoogle:Number(s.rating_google)||0,foram:0,querem:0,cidade:cityOf(s)||'',
      tipoG:s.tipo||'',aberto:exmAberto(s.opening_hours),autor:s.photo_author||''});
  });
  (EXPLORE.items||[]).forEach((p,idx)=>{
    const par=itens.find(it=>it.tipo!=='google'&&mesmoLugar(it.nome,p.name)&&(
      (it.lat!=null&&p.lat!=null)?exmDistKm(it,p)<0.25:(!it.cidade||!p.city||mesmoLugar(it.cidade,p.city))));
    if(par){par.gIdx=idx;if(!par.notaGoogle&&Number(p.rating))par.notaGoogle=Number(p.rating);if(!par.foto){par.foto=p.photo_url;par.autor=(p.photo_author&&p.photo_author.nome)||''}
      if(par.aberto==null)par.aberto=exmAberto(p.opening_hours);if(par.lat==null){par.lat=p.lat;par.lng=p.lng}return}
    itens.push({tipo:'google',idx,nome:p.name||'',lat:p.lat,lng:p.lng,foto:p.photo_url,nota:0,notaGoogle:Number(p.rating)||0,
      foram:0,querem:0,cidade:p.city||'',tipoG:p.tipo||'',aberto:exmAberto(p.opening_hours),
      autor:(p.photo_author&&p.photo_author.nome)||''});
  });
  EXM.todosSemFiltro=itens;
  let l=itens;
  if(EXM.filtros.amigos)l=l.filter(it=>it.tipo==='amigo');
  if(EXM.filtros.quero)l=l.filter(it=>(it.meu&&it.meu.status==='want')||(!it.meu&&statusNaMinhaLista({name:it.nome,city:it.cidade})==='Quero ir'));
  // Spot de amigo e o seu não trazem horário: sumiam todos no "Aberto agora".
  // Sai só o que se SABE que está fechado; o do Google sem horário também sai (12/12).
  if(EXM.filtros.aberto)l=l.filter(it=>it.aberto===true||(it.aberto==null&&it.tipo!=='google'));
  const ordem={amigo:0,meu:1,google:2};
  l.sort((a,b)=>ordem[a.tipo]-ordem[b.tipo]||b.foram-a.foram||b.querem-a.querem
    ||((b.nota||b.notaGoogle)-(a.nota||a.notaGoogle))||String(a.nome).localeCompare(String(b.nome),'pt-BR'));
  return l;
}
// O que a folha mostra é o que está NA TELA do mapa (país inteiro: tudo).
// A vista é a que a PESSOA escolheu (arrastou, deu zoom) ou a que a busca
// enquadrou — não a de cada pan que o próprio app faz. Antes, deslizar os
// cards movia o mapa, a lista era refeita com o que ficou na tela, o card
// trocava de lugar e o mapa andava de novo: um vai-e-volta sem fim (23/10).
function exmNaTela(l){
  if(!EXM.mapa||EXPLORE.modoPais)return l;
  const b=EXM.vista||EXM.mapa.getBounds();if(!b)return l;
  return l.filter(it=>it.lat!=null&&b.contains({lat:it.lat,lng:it.lng}));
}

// ── desenho ──
function exmAgendar(){
  if(!EXM_LIGADO||EXM.agendado)return;
  EXM.agendado=true;
  requestAnimationFrame(()=>{EXM.agendado=false;try{exmDesenhar()}catch(e){console.error('exm',e)}});
}
function exmNotaTxt(n){return n?esc(fmtRating(n))+'<i>★</i>':''}
function exmEhFotoDoGoogle(u){return /place-photo|\/api\/foto\?|googleusercontent|places\.googleapis/.test(String(u||''))}
// Crédito da foto junto da foto (termos do Google). Foto sua, sem crédito.
function exmCredito(it){
  if(!it.foto||!exmEhFotoDoGoogle(it.foto))return '';
  return '<span class="exm-cred">Foto: '+esc(it.autor||'Google')+'</span>';
}
function exmTipoDoItem(it){
  const t=it.tipoG?rotuloDoTipo({tipo:it.tipoG}):'';
  return t||(EXPLORE.cat==='food'&&EXPLORE.cozinha?cozinhaAtual().rotulo:catLabel(EXPLORE.cat));
}
function exmAvatar(uid,perfis,classe){
  const p=(perfis&&perfis[uid])||plnPerfil(uid)||{};
  const f=safeUrl(p.avatar_url||fotoDaPessoa(uid));
  const nome=friendName(p)||'?';
  const dp=/^[0-9a-f-]{36}$/i.test(String(uid||''))?' data-perfil="'+uid+'"':'';
  return f?'<span class="'+classe+'"'+dp+' style="background-image:'+cssUrl(f)+'"></span>':'<span class="'+classe+'"'+dp+'>'+esc(nome.charAt(0).toUpperCase())+'</span>';
}
function exmQuemDoItem(it){
  if(it.tipo==='amigo'){
    const g=it.g;
    if(g.nomesForam.length)return exmNomes(g.nomesForam)+(g.nomesForam.length===1?' foi':' foram');
    return exmNomes(g.nomesQuerem)+(g.nomesQuerem.length===1?' quer ir':' querem ir');
  }
  if(it.tipo==='meu')return it.s.status==='want'?'Na sua lista Quero ir':'Você foi';
  return exmTipoDoItem(it);
}
function exmAvsDoItem(it,classe,max){
  if(it.tipo!=='amigo')return '';
  return it.g.foram.concat(it.g.querem).slice(0,max).map(u=>exmAvatar(u,it.g.perfis,classe)).join('');
}
// Foto de card: a salva; quebrou, a atual do lugar (com o teto da sessão).
function exmFotoFalhou(img,i){
  const it=EXM.itens[i];
  if(!it||img.dataset.tentou){img.remove();return}
  img.dataset.tentou='1';
  const alvo=it.g?it.g.capa:(it.s||{name:it.nome,city:it.cidade});
  fotoParaVerComTeto(alvo).then(u=>{if(u&&img.isConnected&&u!==it.foto){it.foto=u;if(it.g)it.g.foto=u;if(it.s)it.s._fotoVista=u;
    img.src=safeUrl(fotoNaLargura(u,480))}else if(img.isConnected)img.remove()});
}
function exmFotoImg(it,i,larg){
  const f=it.foto?safeUrl(fotoNaLargura(semChaveDoPlaces(it.foto),larg)):'';
  return f?'<img src="'+escUrl(f)+'" alt="" loading="lazy" decoding="async" onerror="exmFotoFalhou(this,'+i+')">':'';
}
// A frase do peek: quem tem spot por aqui, ou o que há.
function exmFrase(l){
  if(!navigator.onLine)return{av:'',txt:'Sem conexão',sub:'Mostrando o que já estava salvo'};
  if(EXPLORE.modoPais){
    const cid=new Set(l.filter(it=>it.tipo==='amigo').map(it=>normName(it.cidade)).filter(Boolean)).size;
    return{av:'',txt:cid?'Toque numa cidade para ver sugestões':'Nenhum amigo marcou nada aqui ainda',sub:''};
  }
  const amigos=[],perf={};
  l.filter(it=>it.tipo==='amigo').forEach(it=>it.g.foram.concat(it.g.querem).forEach(u=>{if(!amigos.includes(u)){amigos.push(u);perf[u]=it.g.perfis[u]}}));
  if(amigos.length){
    const n=l.filter(it=>it.tipo==='amigo').length;
    return{av:'',txt:n+(n===1?' spot de amigo por aqui':' spots de amigos por aqui'),sub:'Toque pra ver',calmo:true};
  }
  if(EXPLORE_ESTADO==='buscando')return{av:'',txt:'Procurando por aqui…'};
  if(EXPLORE_ESTADO==='erro'&&!EXPLORE.cota)return{av:'',txt:'Não deu pra buscar agora',tentar:true};
  const g=l.filter(it=>it.tipo==='google').length,m=l.filter(it=>it.tipo==='meu').length;
  if(g)return{av:'',txt:g+(g===1?' spot bem avaliado':' spots bem avaliados')+' por aqui',calmo:true};
  if(m)return{av:'',txt:'Você tem '+m+(m===1?' spot':' spots')+' por aqui',calmo:true};
  if(!EXPLORE.city&&!window.__spotAqui)return{av:'',txt:'Comece por uma cidade'};
  // 22/12: com filtro ligado, o vazio é dele, não do mapa.
  if(EXM.filtros&&(EXM.filtros.amigos||EXM.filtros.quero||EXM.filtros.aberto))return{av:'',txt:'Nada com esses filtros',sub:'Tire um pra ver mais'};
  // Diz POR QUE não veio nada (12/12): a busca sozinha não roda longe demais
  // nem depois do teto da visita, e a pessoa ficava sem saber.
  const z=(EXM.mapa&&EXM.mapa.getZoom&&EXM.mapa.getZoom())||0;
  if(z&&z<13)return{av:'',txt:'Aproxime o mapa pra ver sugestões'};
  if(EXM_BUSCAS_SOZINHAS>=25)return{av:'',txt:'Busque pelo campo pra ver mais'};
  return{av:'',txt:'Nada por aqui ainda · amplie o mapa'};
}
function exmDesenhar(){
  if(!EXM_LIGADO||!EXM.montado)return;
  EXM.todos=exmMontarTudo();
  EXM.itens=exmNaTela(EXM.todos);
  if(EXM.sel>=0&&EXM.selChave){
    let j=EXM.itens.findIndex(x=>x.nome+'|'+x.lat===EXM.selChave);
    if(j<0){j=EXM.todos.findIndex(x=>x.nome+'|'+x.lat===EXM.selChave);if(j>=0){EXM.itens.push(EXM.todos[j]);j=EXM.itens.length-1}}
    if(j<0&&EXM.selIt){EXM.itens.push(EXM.selIt);j=EXM.itens.length-1}
    EXM.sel=j;
  }
  exmPintarCampo();exmPintarChips();exmPintarRecado();exmPintarLista();
  const corpo=document.getElementById('exmCorpo');
  const it=EXM.itens[EXM.sel];
  const f=EXM.filtros;
  const chave=[EXM.parada,EXM.sel>=0&&it?it.nome+it.lat:'',EXM.itens.map(x=>x.nome+':'+x.lat+':'+x.foram+':'+x.querem+':'+(x.meu?x.meu.status:'')+':'+(x.foto?1:0)).join('|'),
    f.amigos,f.quero,f.aberto,EXPLORE.cat,EXPLORE.cozinha,EXPLORE_ESTADO,!!EXPLORE.cota,navigator.onLine,!!EXPLORE.carregandoMais,!!EXPLORE.fim,!!EXPLORE.modoPais,!!EXM.paisTodas].join('#');
  if(chave===EXM.chaveFolha&&corpo.firstElementChild){exmPinos();return}
  EXM.chaveFolha=chave;
  if(EXM.sel>=0&&it){corpo.innerHTML=exmPrevia(it,EXM.sel);hydrateIcons(corpo)}
  else if(EXPLORE.cota&&EXPLORE_ESTADO==='erro'){corpo.innerHTML=exmAvisoDeCota();if(EXM.parada!=='aviso')requestAnimationFrame(()=>exmIrPara('aviso'))}
  else corpo.innerHTML='';
  exmPinos();
}
// Folha fechada (24/12): o mapa fala por si. Só sobe um recado quando há o
// que dizer (procurando, sem conexão, aproxime o mapa, nada com esses filtros).
function exmPintarRecado(){
  const r=document.getElementById('exmRecado');if(!r)return;
  const bx=document.getElementById('exmBaixo');if(bx)bx.style.display=EXPLORE.modoPais?'none':'';
  let h='';
  if(EXM.parada==='peek'&&EXM.sel<0&&!EXM.lista){
    const fr=exmFrase(EXM.itens);
    if(!fr.calmo){
      const acao=(!navigator.onLine||fr.tentar)?'<button class="exm-peek-acao" onclick="exmTentarDeNovo()">Tentar de novo</button>'
        :(fr.txt==='Comece por uma cidade'&&exmPodePedirLocal()?'<button class="exm-peek-acao" onclick="exmPedirLocal()">Permitir</button>':'');
      h='<div class="exm-peek-txt"><b>'+esc(fr.txt)+'</b>'+(fr.sub?'<span>'+esc(fr.sub)+'</span>':'')+'</div>'+acao;
    }
  }
  if(r._h!==h){r._h=h;r.innerHTML=h}
  r.classList.toggle('on',!!h);
}
// ── a lista (28/12, opção C da prancha claude.ai/artifact/3Zz9JsyJYS7YXJgaX7GrtY) ──
// O Lucas: "o lista não está funcionando bem, ele traz localização, deveria
// ter uma dinâmica melhor". Era uma folha pela metade com o nome do lugar no
// título, "Restaurante · São Paulo" em cada sugestão e sem rolar. Agora o botão
// Lista vira a TELA em lista (e o mesmo botão vira Mapa): foto grande com o que
// o amigo disse, o + salva em Quero ir na própria linha. A lista deixou de ser
// parada da folha: a folha ficou só pra prévia e pro aviso de cota, e sobe por
// cima da lista. O que entra é o que o mapa mostrava (EXM.vista), com busca ou
// sem; pegou mais de um bairro, separa por bairro.
function exmMedirTela(){
  const t=document.getElementById('exmTela'),c=document.getElementById('exmTampa');if(!t||!c)return;
  const y=exmTopoDoCampo();
  c.style.height=(y+10)+'px';t.style.paddingTop=(y+18)+'px';
}
function exmMostrarLista(sim){
  sim=!!sim;
  if(!!EXM.lista===sim)return;
  EXM.lista=sim;EXM.sel=-1;EXM.selIt=null;EXM.selChave=null;
  // Lista que o PAÍS abriu sozinho fecha ao sair do país; a que a pessoa abriu, fica.
  EXM.listaDoPais=sim&&!!EXPLORE.modoPais;
  EXM.salvosAqui=null;EXM.ordemSug=null;EXM.chaveLista=null;
  document.getElementById('explore').classList.toggle('exm-lista',sim);
  const b=document.getElementById('exmListaBt');
  if(b){b.innerHTML=icon(sim?'map':'lista')+'<span>'+(sim?'Mapa':'Lista')+'</span>';hydrateIcons(b)}
  if(EXM.parada!=='peek')exmIrPara('peek');
  if(sim){exmMedirTela();const t=document.getElementById('exmTela');if(t)t.scrollTop=0}
  exmDesenhar();
}
function exmAlternarLista(){exmMostrarLista(!EXM.lista)}
function exmAbrirLista(){exmMostrarLista(true)}
// De longe o Google não manda sugestão (só do zoom de bairro pra perto, 13+).
function exmLongeDemais(){const z=(EXM.mapa&&EXM.mapa.getZoom&&EXM.mapa.getZoom())||0;return z>0&&z<13}
function exmBairroDoItem(it){
  const a=it.tipo==='amigo'?it.g.capa.address:it.tipo==='meu'?it.s.address:((EXPLORE.items||[])[it.idx]||{}).address;
  return bairroDoEndereco(a)||'';
}
// Sugestão salva pelo + continua onde estava, com o ✓ (senão a linha pulava
// pra "Seus spots" debaixo do dedo).
function exmSalvoAgora(it){return !!(EXM.salvosAqui&&EXM.salvosAqui.has(normName(it.nome)))}
function exmBotaoDaLinha(it,i){
  if(exmSalvoAgora(it))return '<span class="exm-ja agora">'+icon('check')+'</span>';
  if(it.meu||statusNaMinhaLista({name:it.nome,city:it.cidade}))return '<span class="exm-ja">'+icon('check')+'</span>';
  return '<button class="exm-maisbt" onclick="event.stopPropagation();exmSalvarNaLinha('+i+',this)" aria-label="Salvar em Quero ir">'+icon('plus')+'</button>';
}
function exmCartao(it,i){
  const fr=exmFraseDoGrupo(it.g);
  return '<div class="exm-cartao" onclick="exmSelecionar('+i+')">'
    +'<div class="exm-cartao-foto" style="background-image:'+destGradient(it.nome)+'">'+exmFotoImg(it,i,640)+exmCredito(it)+exmBotaoDaLinha(it,i)+'</div>'
    +'<div class="exm-cartao-tit"><b>'+esc(it.nome)+'</b>'+(it.nota?'<span>'+esc(fmtRating(it.nota))+'★</span>':'')+'</div>'
    +'<div class="exm-meta exm-meta2"><span class="exm-avs18">'+exmAvsDoItem(it,'exm-av18',3)+'</span><span>'+esc(exmQuemDoItem(it))+'</span></div>'
    +(fr&&fr.texto?'<div class="exm-dito">“'+esc(String(fr.texto).slice(0,140))+'”</div>':'')+'</div>';
}
function exmLinhaDaLista(it,i){
  const nota=it.tipo==='google'?it.notaGoogle:it.nota;
  return '<div class="exm-linha" onclick="exmSelecionar('+i+')">'
    +'<div class="exm-foto" style="background-image:'+destGradient(it.nome)+'">'+exmFotoImg(it,i,160)+'</div>'
    +'<div class="exm-txt"><div class="exm-nome">'+esc(it.nome)+'</div><div class="exm-meta exm-meta2">'
    +(it.tipo==='amigo'?'<span class="exm-avs18">'+exmAvsDoItem(it,'exm-av18',3)+'</span>':'')
    +'<span>'+esc(exmQuemDoItem(it)+(nota?' · '+fmtRating(nota)+'★':''))+'</span></div></div>'
    +exmBotaoDaLinha(it,i)+'</div>';
}
// Em foto grande: lugar onde amigo FOI e que tem foto; quem escreveu alguma
// coisa vem antes. Poucos (a lista de longe não pode virar uma fila de fotos).
function exmDestaques(l,max){
  const dito=it=>{const f=exmFraseDoGrupo(it.g);return f&&f.texto?1:0};
  return l.filter(it=>it.tipo==='amigo'&&it.foram>0&&it.foto).sort((a,b)=>dito(b)-dito(a)).slice(0,max);
}
function exmListaHTML(){
  const l=EXM.itens,pos=new Map(l.map((it,i)=>[it,i]));
  const lin=it=>exmLinhaDaLista(it,pos.get(it)),car=it=>exmCartao(it,pos.get(it));
  if(!l.length){const fr=exmFrase(l);return '<p class="exm-nada">'+esc(fr.txt)+'</p>'+((!navigator.onLine||fr.tentar)?'<button class="btn-primario exm-tentar" onclick="exmTentarDeNovo()">Tentar de novo</button>':'')}
  const pais=!!EXPLORE.modoPais;
  const recem=it=>it.tipo==='meu'&&it.gIdx!=null&&exmSalvoAgora(it);
  const sug=pais?[]:l.filter(it=>it.tipo==='google'||recem(it));
  // As sugestões ficam na ordem em que a pessoa viu: o que chega depois entra no fim.
  if(EXM.ordemSug){const o=EXM.ordemSug,p=it=>o.has(it.nome)?o.get(it.nome):1e9;sug.sort((a,b)=>p(a)-p(b))}
  EXM.ordemSug=new Map(sug.map((it,i)=>[it.nome,i]));
  const nossos=l.filter(it=>it.tipo!=='google'&&!recem(it));
  // País: os spots dos amigos por CIDADE (04/12). Cidade: por BAIRRO, quando a
  // tela pega mais de um. Quem tem mais spots de amigos vem primeiro.
  const por=new Map();
  nossos.forEach(it=>{
    if(pais&&it.tipo!=='amigo')return;
    const nome=pais?(it.cidade||''):exmBairroDoItem(it),k=normName(nome);
    if(!por.has(k))por.set(k,{nome,l:[]});por.get(k).l.push(it)});
  const meus=nossos.filter(it=>it.tipo==='meu');
  let h='';
  if(por.size>1||(pais&&por.size)){
    const am=g=>g.l.filter(it=>it.tipo==='amigo').length;
    h+=[...por.values()].sort((a,b)=>(!a.nome)-(!b.nome)||am(b)-am(a)||b.l.length-a.l.length||String(a.nome).localeCompare(String(b.nome),'pt-BR'))
      .map(g=>{const d=exmDestaques(g.l,2);
        return '<h3 class="exm-rotb">'+esc(g.nome||'Outros lugares')+'</h3>'+d.map(car).join('')+g.l.filter(it=>!d.includes(it)).map(lin).join('')}).join('');
    if(pais&&meus.length)h+='<div class="exm-rot">Seus spots</div>'+meus.map(lin).join('');
  }else{
    const am=nossos.filter(it=>it.tipo==='amigo'),d=exmDestaques(am,6);
    h+=d.map(car).join('')+am.filter(it=>!d.includes(it)).map(lin).join('');
    if(meus.length)h+='<div class="exm-rot">Seus spots</div>'+meus.map(lin).join('');
  }
  if(pais){if(!por.size)h+='<p class="exm-nada">Nenhum amigo marcou nada aqui ainda</p>';return h}
  if(sug.length)h+='<div class="exm-rot">Sugestões</div>'+sug.map(lin).join('');
  if(EXPLORE.carregandoMais)h+='<div class="exm-esq"></div><div class="exm-esq"></div><div class="exm-mais">Carregando mais…</div>';
  else if(!sug.length&&exmLongeDemais())h+='<p class="exm-nada exm-nada2">Aproxime o mapa pra ver sugestões</p>';
  else if(EXPLORE.fim)h+='<div class="exm-fim"><b>Isso é tudo por aqui.</b><span>Amplie o mapa para ver mais.</span></div>';
  if((EXPLORE.items||[]).length)h+='<div class="search-powered" style="justify-content:center;padding:18px 0 8px"><span>Lugares e fotos via</span><strong>Google</strong></div>';
  return h;
}
function exmPintarLista(){
  const t=document.getElementById('exmTela');if(!t||!EXM.lista)return;
  exmMedirTela();
  const f=EXM.filtros;
  const chave=[EXM.itens.map(x=>x.tipo+':'+x.nome+':'+x.lat+':'+x.foram+':'+x.querem+':'+(x.meu?x.meu.status:'')+':'+(x.foto?1:0)).join('|'),
    f.amigos,f.quero,f.aberto,EXPLORE.cat,EXPLORE.cozinha,EXPLORE_ESTADO,navigator.onLine,!!EXPLORE.carregandoMais,!!EXPLORE.fim,!!EXPLORE.modoPais,!!EXM.paisTodas,
    exmLongeDemais(),EXM.salvosAqui?[...EXM.salvosAqui].join():''].join('#');
  if(chave===EXM.chaveLista&&t.firstElementChild)return;
  EXM.chaveLista=chave;
  t.innerHTML=exmListaHTML();hydrateIcons(t);
}
// O + da linha: Quero ir num toque, sem sair da lista. Fui e nota, na prévia.
async function exmSalvarNaLinha(i,b){
  const it=EXM.itens[i];
  if(!it||(b&&b.disabled))return;
  if(b){b.disabled=true;b.classList.add('indo')}
  const k=normName(it.nome);
  (EXM.salvosAqui=EXM.salvosAqui||new Set()).add(k);
  const data=await salvarDoExplorar(exmIndiceParaSalvar(it),'want',true,it.nome);
  if(!data){
    if(EXM.salvosAqui)EXM.salvosAqui.delete(k);
    if(b&&b.isConnected){b.disabled=false;b.classList.remove('indo')}
    exmAgendar();return;
  }
  exmDesenhar();
  mostrarFaixaDesfazer('Salvo em Quero ir',()=>{if(EXM.salvosAqui)EXM.salvosAqui.delete(k);exmDesfazerSalvo(data)},4000);
}
function exmMesQueVem(){
  const d=new Date();d.setMonth(d.getMonth()+1,1);
  return ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][d.getMonth()];
}
// Limite de buscas: o mapa continua com os amigos; nunca "Nada encontrado".
// O teto pode ser o da pessoa (1.500/mês) ou o do app inteiro — a frase não
// põe a culpa em quem não estourou nada.
function exmAvisoDeCota(){
  const dela=EXPLORE.cota&&EXPLORE.cota.escopo==='user';
  return '<div class="exm-aviso"><h3>As sugestões voltam em '+esc(exmMesQueVem())+'</h3><p>'
    +(dela?'Você usou as buscas do mês.':'O Spot usou as buscas do mês.')+' Os spots dos seus amigos continuam no mapa.</p>'
    +'<button class="exm-btn" onclick="exmVerSoAmigos()">Ver spots de amigos</button></div>';
}
function exmVerSoAmigos(){EXPLORE.cota=null;EXM.filtros.amigos=true;exmIrPara('peek');if(EXM.lista)exmDesenhar();else exmMostrarLista(true)}
function exmTentarDeNovo(){if(EXPLORE.city)runExplore(EXPLORE.rotulo,EXPLORE.lugar||undefined);else{EXPLORE_ABRIU=false;loadExplore()}}

// ── topo (24/12, leva 2): as três categorias numa pílula, a um toque, e um
// botão de filtros. Eram seis chips que nem cabiam na largura (23/11); Amigos
// e Cozinha foram pra folha de filtros.
function exmPintarChips(){
  const box=document.getElementById('exmChips');if(!box)return;
  const c=EXPLORE.cat,f=EXM.filtros,todas=exmPaisInteiro();
  let h='<span class="exm-cats">'+['food','hotel','experience'].map(id=>'<button class="'+(id===c&&!todas?'on':'')+'" onclick="exmTrocarCat(\''+id+'\')">'+esc(catLabel(id))+'</button>').join('')+'</span>';
  // Amigos, Quero ir, Aberto agora e Cozinha moram nos filtros; o ponto diz que há algum ligado.
  const ligados=f.amigos||f.quero||f.aberto||(c==='food'&&!todas&&!!EXPLORE.cozinha);
  h+='<button class="exm-filtro'+(ligados?' on':'')+'" onclick="exmAbrirFiltros(true)" aria-label="Filtros">'+icon('filtros')+'</button>';
  // País (08/12): Spots | Mapa em pílula, antes das categorias. "Spots" e não
  // "Lista", pra não repetir o nome da aba Listas (o Lucas).
  if(EXPLORE.modoPais){
    const sp=!!EXM.lista;
    h='<span class="exm-sub2"><button class="'+(sp?'on':'')+'" onclick="exmPaisVista(\'spots\')">Spots</button>'
      +'<button class="'+(sp?'':'on')+'" onclick="exmPaisVista(\'mapa\')">Mapa</button></span>'+h;
  }
  box.classList.toggle('pais',!!EXPLORE.modoPais);
  if(box._h!==h){box._h=h;box.innerHTML=h}
}

function exmPaisVista(v){exmMostrarLista(v==='spots')}
// ── o campo do topo ──
function exmPintarCampo(){
  // campoFixo: escolheu uma sugestão e a busca ainda não leu o campo.
  const c=document.getElementById('exploreCitySearch');if(!c||document.activeElement===c||EXM.campoFixo)return;
  const l=EXPLORE.lugar;
  let nome=l&&l.tipo==='mapa'?'Nesta área':l&&l.tipo!=='ponto'?(l.nome||EXPLORE.city):EXPLORE.city;
  c.value=nome||'';
  const fld=c.closest('.search-field');
  if(fld){
    let s=fld.querySelector('.exm-sub');
    const n=EXPLORE.modoPais?new Set(EXM.todos.filter(it=>it.tipo==='amigo').map(it=>normName(it.cidade)).filter(Boolean)).size:0;
    const sub=EXPLORE.modoPais&&n?n+(n===1?' cidade com spots de amigos':' cidades com spots de amigos'):'';
    if(sub&&!s){s=document.createElement('span');s.className='exm-sub';fld.appendChild(s)}
    if(s)s.textContent=sub;
    fld.classList.toggle('com-sub',!!sub);
  }
}

// ── prévia (N6) ──
function exmPrevia(it,i){
  const meu=it.meu||meuSpotIgual(it.nome,it.cidade,{lat:it.lat,lng:it.lng});
  const nota=it.nota||it.notaGoogle;
  let amigo='';
  if(it.tipo==='amigo'){
    const fr=exmFraseDoGrupo(it.g);
    if(fr)amigo='<div class="exm-pv-amigo">'+exmAvatar(fr.uid,it.g.perfis,'exm-av32')+'<p><b>'+esc(fr.quem)
      +(fr.nota?' deu '+esc(fmtRating(fr.nota))+'★':'')+'</b>'+(fr.texto?' · “'+esc(fr.texto)+'”':'')+'</p></div>';
    const outros=it.g.nomesForam.filter(n=>!fr||String(n).split(' ')[0]!==fr.quem);
    const linha=[outros.length?exmNomes(outros)+(fr?' também':'')+(outros.length===1?' foi':' foram'):'',
      it.g.nomesQuerem.length?exmNomes(it.g.nomesQuerem)+(it.g.nomesQuerem.length===1?' quer ir':' querem ir'):''].filter(Boolean).join(' · ');
    if(linha)amigo+='<div class="exm-pv-mais">'+esc(linha)+'</div>';
  }
  const sub=it.tipo==='google'&&EXPLORE.items[it.idx]?(EXPLORE.items[it.idx].address||'').split(',').slice(0,2).join(','):[exmTipoDoItem(it),exmBairroDoItem(it)||it.cidade].filter(Boolean).join(' · ');
  const acao=meu
    ?'<div class="exm-pv-ja"><span>Você marcou '+esc({been:'Fui',skip:'Não recomendo'}[meu.status]||'Quero ir')+(Number(meu.my_rating)>0?' · '+esc(fmtRating(meu.my_rating))+'★':'')+'</span>'
      +'<button class="exm-btn exm-btn2" onclick="exmAbrirFicha('+i+')">Abrir ficha</button></div>'
    :'<div class="exm-seg2"><button id="exmStWant" class="on" onclick="exmEscolher(\'want\')">Quero ir</button><button id="exmStBeen" onclick="exmEscolher(\'been\')">Fui</button></div>'
      +'<button class="exm-btn exm-salvar" id="exmSalvar" onclick="exmSalvar('+i+')">Salvar</button>';
  return '<div class="exm-previa"><button class="exm-pv-fechar" onclick="exmFecharPrevia()" aria-label="Fechar">'+icon('close')+'</button><div class="exm-pv-topo" onclick="exmAbrirFicha('+i+')"><div class="exm-pv-foto-w"><div class="exm-pv-foto" style="background-image:'+destGradient(it.nome)+'">'+exmFotoImg(it,i,200)+'</div>'
    +(it.foto&&exmEhFotoDoGoogle(it.foto)?'<span class="exm-pv-cred">Foto: '+esc(it.autor||'Google')+'</span>':'')+'</div>'
    +'<div class="exm-pv-txt"><h3>'+esc(it.nome)+'</h3><div class="exm-pv-sub">'+esc(sub)+'</div>'
    +'<div class="exm-pv-nota">'+(nota?exmNotaTxt(nota)+'<span class="exm-pv-sep">·</span>':'')+'<span class="exm-pv-ver">Ver detalhes ›</span></div></div></div>'
    +amigo+acao+'</div>';
}
let EXM_ESCOLHA='want';
function exmEscolher(s){EXM_ESCOLHA=s;['Want','Been'].forEach(k=>{const b=document.getElementById('exmSt'+k);if(b)b.classList.toggle('on',('exmSt'+k)===(s==='want'?'exmStWant':'exmStBeen'))})}
function exmSelecionar(i){
  // Faixa "Salvo… Desfazer" por cima do Salvar da próxima prévia engolia o toque (23/11).
  esconderFaixaDesfazer();
  // O escolhido é guardado pelo LUGAR, não pela posição: a lista muda a cada arrasto.
  EXM.selIt=EXM.itens[i];EXM.selChave=EXM.selIt?EXM.selIt.nome+'|'+EXM.selIt.lat:null;
  EXM.sel=i;EXM_ESCOLHA='want';
  // Da lista, o mapa está coberto: fica onde a pessoa deixou.
  exmDesenhar();requestAnimationFrame(()=>{exmIrPara('previa');const it=EXM.itens[EXM.sel];
    if(EXM.mapa&&it&&it.lat!=null&&!EXM.lista)EXM.mapa.panTo({lat:it.lat,lng:it.lng})});
}
function exmSelecionarItem(it){
  esconderFaixaDesfazer();
  // O app vai mover o mapa até o lugar: conta como "mexeu", senão o
  // enquadramento puxava o mapa de volta pra busca anterior (estresse 23/11).
  EXM.pessoaMexeu=true;EXM.vistaDaPessoa=true;
  let i=EXM.itens.findIndex(x=>x.nome===it.nome&&x.lat===it.lat);
  if(i<0){EXM.itens.push(it);i=EXM.itens.length-1}
  exmSelecionar(i);
}
function exmFecharPrevia(){
  EXM.sel=-1;EXM.selIt=null;EXM.selChave=null;
  exmIrPara('peek');exmDesenhar();
}
function exmAbrirFicha(i){
  const it=EXM.itens[i];if(!it)return;
  if(it.meu)return openPlace(it.meu.id,'explore');
  if(it.tipo==='amigo'){
    const c=it.g.capa;
    if(it.foto&&!c.photo_url&&!c._fotoVista)c._fotoVista=it.foto;
    abrirFichaDoSpotDeAmigo(c);telaAntesDaFicha='explore';return;
  }
  if(it.tipo==='google')return abrirPreviaDoExplorar(it.idx);
}
// Spot de amigo sem par no Google vira um "avulso" (o mesmo da ficha do
// amigo), com quem indicou: salva com from_user_id.
function exmIndiceParaSalvar(it){
  if(it.tipo==='google')return it.idx;
  if(it.gIdx!=null)return it.gIdx;
  const s=it.g.capa;
  EXPLORE.avulso={name:s.name||'',address:s.address||'',city:cityOf(s)||s.city||'',
    country:s._pais||paisDoEndereco(s.address||'')||'',subcat:s.subcategory||'',phone:s.phone||'',
    photo_url:fotoQueViaja(it.foto)||fotoQueViaja(s.photo_url),photo_author:{nome:s.photo_author||'',url:s.photo_author_url||''},
    rating:Number(s.rating_google)>0?String(s.rating_google):'',website_url:s.website_url||'',maps_url:s.maps_url||'',
    lat:it.lat,lng:it.lng,price_level:s.price_level!=null?s.price_level:null,from_user_id:s.user_id||null,
    tipo:s.tipo||'',_cat:s.category||EXPLORE.cat};
  return 'avulso';
}
async function exmSalvar(i){
  const it=EXM.itens[i],b=document.getElementById('exmSalvar');
  if(!it||(b&&b.disabled))return;
  if(b){b.disabled=true;b.textContent='Salvando…'}
  const status=EXM_ESCOLHA;
  const data=await salvarDoExplorar(exmIndiceParaSalvar(it),status,true,it.nome);
  if(!data){if(b&&b.isConnected){b.disabled=false;b.textContent='Salvar'}return}
  // Fecha a prévia, o pino ganha o anel do seu status, e a faixa verde com
  // Desfazer por 4 s (desenho v3).
  exmFecharPrevia();
  mostrarFaixaDesfazer(status==='been'?'Salvo em Fui':'Salvo em Quero ir',()=>exmDesfazerSalvo(data),4000);
}
async function exmDesfazerSalvo(sp){
  if(!sp||!sp.id)return;
  if(sp._jaExistia){toast('Já estava nos seus spots','Nada foi apagado.','check');return}
  const{error}=await dbDelete('spots',sp.id);
  if(error){toast('Não deu pra desfazer','Confere a conexão e tenta de novo.','alert');return}
  const t=(S.trips||[]).find(x=>(x._spots||[]).some(s=>s.id===sp.id))||(S.trips||[]).find(x=>x.id===sp.trip_id);
  (S.trips||[]).forEach(x=>{if(x._spots)x._spots=x._spots.filter(s=>s.id!==sp.id)});
  // Pelo id do spot: a recarga de depois de salvar troca os objetos de S.trips.
  await desfazerViagemCriadaAgora(t||{id:sp.trip_id});
  try{atualizarPlacar()}catch(e){}
  exmAgendar();
  Promise.resolve(loadDashboard()).catch(()=>{});
}

// ── seletor e filtros (2B): uma folha só ──
function exmAbrirFiltros(nasChaves){
  const c=EXPLORE.cat,f=EXM.filtros;
  const ck=on=>'<span class="exf-ck'+(on?' on':'')+'">'+(on?icon('check'):'')+'</span>';
  // A categoria fica no topo; aqui, o resto (24/12: Amigos e Cozinha vieram dos chips).
  document.getElementById('exfCorpo').innerHTML=''
    +'<div class="exf-rot" id="exfSo">Só</div>'
    +[['amigos','Dos amigos'],['quero','Quero ir'],['aberto','Aberto agora']].map(([k,r])=>'<button class="exf-chave" onclick="exmFiltro(\''+k+'\')"><span>'+esc(r)+'</span>'+ck(f[k])+'</button>').join('')
    +(c==='food'&&!exmPaisInteiro()?'<div class="exf-rot">Cozinha</div><button class="exf-chave" onclick="closeOv(\'ov-exfiltros\');abrirCozinhas()"><span>'+esc(cozinhaAtual().rotulo)+'</span><i>▾</i></button>':'');
  hydrateIcons(document.getElementById('exfCorpo'));
  showOv('ov-exfiltros');
  if(nasChaves)requestAnimationFrame(()=>{const s=document.getElementById('exfSo');if(s)s.scrollIntoView({block:'start'})});
}

function exmFiltro(k){EXM.filtros[k]=!EXM.filtros[k];EXM.sel=-1;exmAbrirFiltros(false);exmDesenhar()}
function exmTrocarCat(id){
  closeOv('ov-exfiltros');
  // País com tudo junto: o toque numa categoria (mesmo a que já era a de
  // antes) passa a filtrar; tocar de novo na acesa volta a mostrar tudo.
  if(EXPLORE.modoPais){
    EXM.paisTodas=!EXM.paisTodas&&id===EXPLORE.cat;
    EXM.sel=-1;EXPLORE.cozinha='';setExploreCat(id);return;
  }
  if(id===EXPLORE.cat)return;
  EXPLORE.cozinha='';setExploreCat(id);
}

// ── arrastou o mapa: as sugestões de lá vêm SOZINHAS ──
// O botão "Buscar aqui" saiu (25/10, o Lucas: "não vi utilidade, ainda não
// entendi"). Parou o mapa num lugar novo, as sugestões dali chegam, como no
// Explorar antigo. Travas de custo (cada busca do Google é paga): espera a
// pessoa parar de mexer (900 ms); só quando ela SAIU da área já buscada (o
// centro da tela fora dela, ou afastou tanto que ela virou um pedaço pequeno
// da tela); só do zoom de bairro pra perto (13+); retângulo arredondado numa
// grade, que o servidor guarda 24 h (vistas vizinhas não pagam de novo); no
// máximo 25 por abertura do app. Nunca com a prévia aberta.
let EXM_BUSCA_SOZINHA=null,EXM_BUSCAS_SOZINHAS=0;
function exmTalvezBuscarAqui(){
  clearTimeout(EXM_BUSCA_SOZINHA);
  if(!EXM.pessoaMexeu||!EXM.mapa)return;
  EXM_BUSCA_SOZINHA=setTimeout(()=>{
    const m=EXM.mapa,b=m.getBounds();if(!b||EXM.sel>=0||EXPLORE.modoPais)return;
    if((m.getZoom()||0)<13||EXM_BUSCAS_SOZINHAS>=25)return;
    const ne=b.getNorthEast(),sw=b.getSouthWest(),c=b.getCenter();
    const r=EXPLORE.area&&EXPLORE.area.rectangle;
    if(r){
      const fora=c.lat()<r.low.latitude||c.lat()>r.high.latitude||c.lng()<r.low.longitude||c.lng()>r.high.longitude;
      const aTela=(ne.lat()-sw.lat())*(ne.lng()-sw.lng()),aBusca=(r.high.latitude-r.low.latitude)*(r.high.longitude-r.low.longitude);
      // Dentro da área já buscada, busca de novo quando a pessoa APROXIMOU bem
      // (12/12: dentro de Lisboa, Alfama nunca buscava; a cidade traz só 20) ou
      // afastou. Mais ou menos do tamanho da tela: o que já veio serve.
      if(!fora&&aBusca>=aTela*0.35&&aBusca<=aTela*4)return;
    }
    EXM_BUSCAS_SOZINHAS++;EXM.pessoaMexeu=false;
    // Grade FIXA por nível de zoom (25/11): o quadro é o do ponto da grade
    // mais perto do centro, do tamanho da tela. Antes as bordas seguiam a tela
    // de cada um, e duas pessoas no mesmo bairro quase nunca caíam no mesmo
    // retângulo — a busca guardada não servia pra ninguém.
    const lado=Math.max(ne.lat()-sw.lat(),ne.lng()-sw.lng());
    const passo=Math.max(Math.pow(2,-8),Math.pow(2,Math.round(Math.log2(lado/2))));
    const rect=areaEmGrade(c.lat(),c.lng(),passo);
    const rr=rect.rectangle;
    // O mesmo quadro que já está na tela: nada a buscar (não gasta a vez).
    if([rr.low.latitude,rr.low.longitude,rr.high.latitude,rr.high.longitude].join(',')===EXM.areaChave){EXM_BUSCAS_SOZINHAS--;return}
    // A chave é a do retângulo buscado: o mapa não re-enquadra (a pessoa escolheu a vista).
    EXM.areaChave=[rr.low.latitude,rr.low.longitude,rr.high.latitude,rr.high.longitude].join(',');
    EXM.amigosEnquadrados=-1;EXM.buscaSozinha=true;
    const campo=document.getElementById('exploreCitySearch');if(campo&&!campo.value.trim())campo.value='Nesta área';
    const cidade=(EXPLORE.lugar&&EXPLORE.lugar.cidade)||EXPLORE.city||'';
    // Por trás: as sugestões de antes ficam até as novas chegarem (sem piscar).
    runExplore('Nesta área',{nome:'Nesta área',tipo:'mapa',cidade,pais:'',area:rect},{silencioso:true,sozinha:true})
      .finally(()=>{EXM.buscaSozinha=false});
  },900);
}

// ── mapa ──
async function exmPrepararMapa(){
  if(EXM.mapa||EXM.preparando)return EXM.mapa;
  EXM.preparando=true;
  try{
    const chave=await chaveDoMapa();if(!chave)return null;
    await carregarMapaJS(chave);if(!window.google||!google.maps)return null;
    const semLugar=!window.__spotAqui&&!EXPLORE.city;
    EXM.mapa=new google.maps.Map(document.getElementById('exmMapa'),{
      styles:ESTILO_DO_EXPLORAR,disableDefaultUI:true,keyboardShortcuts:false,gestureHandling:'greedy',clickableIcons:false,
      center:semLugar?{lat:15,lng:-20}:{lat:-23.55,lng:-46.63},zoom:semLugar?2:12,backgroundColor:'#0B2A21'});
    EXM.camada=exmCriarCamada();EXM.camada.setMap(EXM.mapa);
    EXM.mapa.addListener('click',()=>{
      // O toque no pino não pode fechar a prévia que ele acabou de abrir.
      if(Date.now()-(EXM.tocouPino||0)<600)return;
      const c=document.getElementById('exploreCitySearch');
      if(c&&document.activeElement===c){exmCancelarBusca();return}
      if(EXM.sel>=0)exmFecharPrevia();
    });
    EXM.mapa.addListener('idle',()=>{
      if(EXM.gesto||EXM.renovarVista||!EXM.vista){EXM.vista=EXM.mapa.getBounds();EXM.gesto=false;EXM.renovarVista=false}
      exmAgendar();exmTalvezBuscarAqui()});
    // Só o gesto da pessoa conta: o enquadramento que o próprio app faz
    // (fitBounds, panTo do pino) não oferece busca nova.
    EXM.mapa.addListener('dragstart',()=>{EXM.pessoaMexeu=true;EXM.gesto=true;EXM.vistaDaPessoa=true});
    document.getElementById('exmMapa').addEventListener('wheel',()=>{EXM.pessoaMexeu=true;EXM.gesto=true;EXM.vistaDaPessoa=true},{passive:true});
    document.getElementById('exmMapa').addEventListener('touchstart',e=>{if(e.touches.length>1){EXM.pessoaMexeu=true;EXM.gesto=true;EXM.vistaDaPessoa=true}},{passive:true});
    exmIrPara(EXM.parada,true);
    exmDesenhar();
    return EXM.mapa;
  }catch(e){return null}finally{EXM.preparando=false}
}
// Os pinos são HTML (foto redonda, anel, avatares), numa camada só por cima
// do mapa — o Marker do Google só desenha símbolo.
function exmCriarCamada(){
  class Camada extends google.maps.OverlayView{
    onAdd(){this.el=document.createElement('div');this.el.className='exm-camada';this.getPanes().overlayMouseTarget.appendChild(this.el);
      google.maps.OverlayView.preventMapHitsAndGesturesFrom(this.el)}
    draw(){const p=this.getProjection();if(!p||!this.el)return;
      (EXM.pinos||[]).forEach(x=>{const q=p.fromLatLngToDivPixel(new google.maps.LatLng(x.lat,x.lng));if(q){x.el.style.left=q.x+'px';x.el.style.top=q.y+'px'}})}
    onRemove(){this.el&&this.el.remove()}
  }
  return new Camada();
}
// Foto de pino que falhou (o link do Google vence): busca a ATUAL do lugar,
// pelo mesmo caminho com teto do card — antes o card consertava e o pino
// ficava com a inicial, com a foto bem ali embaixo (23/10).
const EXM_PINO_IT=new Map(),EXM_FOTO_CONSERTO=new Set();
// A foto pode terminar de carregar com o pino já redesenhado (fora da tela):
// sem pai, não há o que marcar (erro do registro, 23–25/10).
function exmPinoFalhou(img,k){
  const box=img.parentNode;if(!box)return;box.classList.add('sem');img.remove();
  const it=EXM_PINO_IT.get(k);if(!it)return;
  const ck=normName(it.nome)+'|'+it.lat;if(EXM_FOTO_CONSERTO.has(ck))return;
  EXM_FOTO_CONSERTO.add(ck);
  const alvo=it.g?it.g.capa:(it.s||{name:it.nome,city:it.cidade});
  fotoParaVerComTeto(alvo).then(u=>{if(!u||u===it.foto)return;it.foto=u;if(it.g)it.g.foto=u;if(it.s)it.s._fotoVista=u;exmAgendar()});
}
function exmPinoHTML(it,escolhido,id,comNome){
  const foi=it.foram>0||(it.meu&&it.meu.status!=='want');
  const ini=esc(String(it.nome||'?').trim().charAt(0).toUpperCase());
  const f=it.foto?safeUrl(fotoNaLargura(semChaveDoPlaces(it.foto),160)):'';
  // Carregando: disco claro; chegou, a foto; quebrou, a inicial. Nada busca foto aqui.
  EXM_PINO_IT.set(id,it);
  // id é 'p' + número (exmIdDoPino): seguro dentro do onerror.
  const foto=f?'<img src="'+escUrl(f)+'" alt="" loading="lazy" decoding="async" onload="if(this.parentNode)this.parentNode.classList.add(\'ok\')" onerror="exmPinoFalhou(this,\''+id+'\')">':'';
  // Uma coisa só por pino (24/12): a foto. Anel creme = alguém foi. Quem foi
  // aparece ao tocar; o nome, só quando cabe sem encostar em nada.
  return '<div class="exm-pin'+(foi?' foi':'')+(escolhido?' sel':'')+'"><div class="exm-pin-f'+(f?'':' sem')+'">'+foto+'<span>'+ini+'</span></div>'
    +(escolhido?'<span class="exm-pin-nome">'+esc(exmCurto(it.nome))+'</span>':comNome?'<span class="exm-escrito b">'+esc(exmCurto(it.nome))+'</span>':'')+'</div>';
}
// Largura do texto na tela e caixas ocupadas: é assim que um nome sabe se cabe.
let EXM_MEDE=null,EXM_FONTE='';
function exmLarg(txt,px,peso){
  if(!EXM_MEDE){EXM_MEDE=document.createElement('canvas').getContext('2d');EXM_FONTE=getComputedStyle(document.body).fontFamily||'sans-serif'}
  EXM_MEDE.font=peso+' '+px+'px '+EXM_FONTE;
  return EXM_MEDE.measureText(txt).width;
}
function exmBate(b,l){return l.some(o=>b.x<o.x+o.w&&b.x+b.w>o.x&&b.y<o.y+o.h&&b.y+b.h>o.y)}
function exmCx(p,r){return{x:p.x-r,y:p.y-r,w:r*2,h:r*2}}
function exmCurto(n){n=String(n||'');return n.length>22?n.slice(0,21)+'…':n}

// Agrupa por proximidade de tela (~60 px) abaixo do zoom 14; país inteiro,
// por cidade, com o nome dela.
function exmAgrupar(l,zoom,proj){
  if(EXPLORE.modoPais){
    const por={};
    l.forEach(it=>{const k=normName(it.cidade)||'?';(por[k]=por[k]||[]).push(it)});
    return Object.values(por).map(g=>{const comPos=g.filter(x=>x.lat!=null);if(!comPos.length)return null;
      return{itens:g,lat:comPos.reduce((a,x)=>a+x.lat,0)/comPos.length,lng:comPos.reduce((a,x)=>a+x.lng,0)/comPos.length,cidade:g[0].cidade}}).filter(Boolean);
  }
  if(zoom>=14||!proj)return l.filter(it=>it.lat!=null).map(it=>({itens:[it],lat:it.lat,lng:it.lng}));
  const gs=[];
  l.forEach(it=>{
    if(it.lat==null)return;
    const p=proj.fromLatLngToDivPixel(new google.maps.LatLng(it.lat,it.lng));if(!p)return;
    const g=gs.find(x=>Math.hypot(x.px-p.x,x.py-p.y)<60);
    if(g){g.itens.push(it)}else gs.push({itens:[it],px:p.x,py:p.y,lat:it.lat,lng:it.lng});
  });
  return gs;
}
// Os pinos NÃO são recriados a cada parada do mapa (23/10, o Lucas: "as
// fotos estão oscilando", "clico no spot e não acontece nada"): cada pino tem
// um id fixo; só troca o elemento quando o desenho dele muda. Recriar fazia a
// foto recarregar (o disco cinza piscando) e o toque cair num elemento que já
// tinha sido trocado.
// O toque é lido do próprio dedo (pointerdown/pointerup): no iPhone o mapa do
// Google segura o gesto e o "click" nem sempre chega.
const EXM_PINO_ID=new Map();
function exmIdDoPino(k){if(!EXM_PINO_ID.has(k))EXM_PINO_ID.set(k,EXM_PINO_ID.size+1);return EXM_PINO_ID.get(k)}
function exmNovoPino(cam){
  const el=document.createElement('div');el.className='exm-pos';
  let p=null;
  el.addEventListener('pointerdown',e=>{p={x:e.clientX,y:e.clientY,t:Date.now()}});
  el.addEventListener('pointerup',e=>{
    if(!p)return;const ok=Math.hypot(e.clientX-p.x,e.clientY-p.y)<12&&Date.now()-p.t<700;p=null;
    if(!ok)return;e.stopPropagation();EXM.tocouPino=Date.now();el._ultimo=Date.now();if(el._fn)el._fn();
  });
  // Mouse e leitor de tela: o click, sem repetir o toque que acabou de rodar.
  el.addEventListener('click',e=>{e.stopPropagation();if(Date.now()-(el._ultimo||0)<800)return;EXM.tocouPino=Date.now();if(el._fn)el._fn()});
  cam.el.appendChild(el);
  return el;
}
function exmPinos(){
  const m=EXM.mapa,cam=EXM.camada;if(!m||!cam||!cam.el)return;
  const proj=cam.getProjection();if(!proj)return;
  const zoom=Math.round(m.getZoom()||12),perto=zoom>=14;
  const sel=EXM.itens[EXM.sel]||null;
  const ehSel=it=>!!sel&&sel.nome===it.nome&&sel.lat===it.lat;
  // SÓ O QUE ESTÁ NA TELA (12/12): desenhava os spots dos amigos do MUNDO
  // inteiro, cada um com a sua foto, e cada parada do mapa reposicionava todos
  // — é o que travava. Agora entra o que está na vista com meia tela de folga
  // pra cada lado (arrastar um pouco já encontra o pino pronto) e o escolhido.
  // País inteiro continua com tudo: ali o pino é a cidade.
  let naVista=()=>true,vista=null;
  if(!EXPLORE.modoPais){try{const v=m.getBounds();if(v){vista=v;
    const ne=v.getNorthEast(),sw=v.getSouthWest(),dl=(ne.lat()-sw.lat())*.5;let w=ne.lng()-sw.lng();if(w<0)w+=360;
    if(w<180){const larga=new google.maps.LatLngBounds({lat:Math.max(-85,sw.lat()-dl),lng:sw.lng()-w*.5},{lat:Math.min(85,ne.lat()+dl),lng:ne.lng()+w*.5});
      naVista=it=>ehSel(it)||(it.lat!=null&&larga.contains({lat:it.lat,lng:it.lng}))}
  }}catch(e){}}
  // MAPA LIMPO (24/12, o Lucas: "muito poluído"). Três regras:
  // 1. nada em cima de nada: os lugares entram do mais forte pro mais fraco
  //    (mais amigos foram primeiro); quem cai colado num que já tem foto vira
  //    um ponto, e a foto dele volta ao aproximar ou tocar;
  // 2. nome só onde cabe: cada foto, ponto e nome ocupa uma caixa (ocup), e um
  //    nome novo só entra se a caixa dele não encosta em nenhuma;
  // 3. sugestão do Google: só as primeiras da busca que estão na tela, em
  //    ponto pequeno. As outras ficam na lista.
  const px=it=>proj.fromLatLngToDivPixel(new google.maps.LatLng(it.lat,it.lng));
  const foiDe=it=>it.foram>0||(it.meu&&it.meu.status!=='want');
  const peso=it=>it.foram*10+it.querem*3+(it.meu?6:0);
  const nossos=EXM.todos.filter(it=>it.tipo!=='google'&&naVista(it)).sort((a,b)=>peso(b)-peso(a));
  const quer=[],ocup=[],fotos=[];
  if(window.__spotAqui){const q=px(window.__spotAqui);if(q)ocup.push(exmCx(q,14))}
  // O escolhido é sempre foto, mesmo de longe (antes sumia dentro do grupo).
  const escolhido=EXPLORE.modoPais?null:nossos.find(it=>ehSel(it)&&it.lat!=null);
  if(escolhido){const q=px(escolhido);if(q){fotos.push({it:escolhido,q,s:true});ocup.push({x:q.x-70,y:q.y-32,w:140,h:92})}}
  exmAgrupar(nossos.filter(it=>it!==escolhido),zoom,proj).forEach(g=>{
    if(g.itens.length===1&&!EXPLORE.modoPais){
      const it=g.itens[0],q=px(it);if(!q)return;
      if(fotos.some(o=>Math.hypot(o.q.x-q.x,o.q.y-q.y)<50)){
        quer.push({id:'m'+exmIdDoPino('p|'+it.nome+'|'+it.lat),html:'<div class="exm-mini'+(foiDe(it)?' foi':'')+'"></div>',lat:it.lat,lng:it.lng,z:60,fn:()=>exmSelecionarItem(it)});
        ocup.push(exmCx(q,9));return}
      fotos.push({it,q,s:false});ocup.push(exmCx(q,foiDe(it)?24:21));return}
    const q=proj.fromLatLngToDivPixel(new google.maps.LatLng(g.lat,g.lng));if(q)ocup.push(exmCx(q,20));
    quer.push({id:'c'+exmIdDoPino('c|'+g.itens.map(x=>x.nome+x.lat).sort().join(',')),
      html:'<div class="exm-grupo"><b>'+g.itens.length+'</b>'+(EXPLORE.modoPais&&g.cidade?'<span>'+esc(g.cidade)+'</span>':'')+'</div>',lat:g.lat,lng:g.lng,z:500,fn:()=>exmAbrirGrupo(g)});
  });
  fotos.forEach(f=>{
    const it=f.it,id='p'+exmIdDoPino('p|'+it.nome+'|'+it.lat);let comNome=false;
    if(perto&&!f.s){const w=exmLarg(exmCurto(it.nome),12,600)+4,b={x:f.q.x-w/2,y:f.q.y+(foiDe(it)?21:18)+5,w,h:16};
      if(!exmBate(b,ocup)){ocup.push(b);comNome=true}}
    quer.push({id,html:exmPinoHTML(it,f.s,id,comNome),lat:it.lat,lng:it.lng,z:f.s?1000:100+it.foram*10+it.querem,fn:()=>exmSelecionarItem(it)});
  });
  if(zoom>=11&&!EXPLORE.modoPais){
    let n=0;const teto=perto?8:10;
    EXM.todos.filter(it=>it.tipo==='google'&&it.lat!=null).sort((a,b)=>(ehSel(b)-ehSel(a))||a.idx-b.idx).forEach(it=>{
      const s=ehSel(it);
      if(!s&&(!vista||!vista.contains({lat:it.lat,lng:it.lng})))return;
      const q=px(it);if(!q)return;
      const id='g'+exmIdDoPino('g|'+it.nome+'|'+it.lat),fn=()=>exmSelecionarItem(it);
      if(s){quer.push({id,html:'<div class="exm-sug"><div class="exm-dot sel"></div><span class="exm-pin-nome">'+esc(exmCurto(it.nome))+'</span></div>',lat:it.lat,lng:it.lng,z:900,fn});return}
      if(n>=teto||exmBate(exmCx(q,12),ocup))return;
      n++;ocup.push(exmCx(q,6));
      let nome='';
      if(perto){
        const nota=it.notaGoogle?' ★'+fmtRating(it.notaGoogle):'',w=exmLarg(exmCurto(it.nome)+nota,12,500)+4;
        const lado=[['d',{x:q.x+9,y:q.y-8,w,h:16}],['e',{x:q.x-9-w,y:q.y-8,w,h:16}],['b',{x:q.x-w/2,y:q.y+8,w,h:16}],['c',{x:q.x-w/2,y:q.y-24,w,h:16}]].find(x=>!exmBate(x[1],ocup));
        if(lado){ocup.push(lado[1]);nome='<span class="exm-escrito fraco '+lado[0]+'">'+esc(exmCurto(it.nome))+(nota?' <i>'+esc(nota.trim())+'</i>':'')+'</span>'}
      }
      quer.push({id,html:'<div class="exm-sug"><div class="exm-dot"></div>'+nome+'</div>',lat:it.lat,lng:it.lng,z:1,fn});
    });
  }
  if(window.__spotAqui)quer.push({id:'eu',html:'<div class="exm-eu"></div>',lat:window.__spotAqui.lat,lng:window.__spotAqui.lng,z:50,fn:null});
  // Reconcilia: mantém o elemento que já está certo, troca só o que mudou.
  const antes=EXM.pinoEls||new Map(),agora=new Map();
  quer.forEach(q=>{
    let x=antes.get(q.id);
    if(!x)x={el:exmNovoPino(cam),html:''};
    if(x.html!==q.html){x.el.innerHTML=q.html;x.html=q.html}
    x.el.style.zIndex=q.z;x.el._fn=q.fn;x.lat=q.lat;x.lng=q.lng;
    agora.set(q.id,x);
  });
  antes.forEach((x,id)=>{if(!agora.has(id))x.el.remove()});
  EXM.pinoEls=agora;
  EXM.pinos=[...agora.values()];
  cam.draw();
  // Amigos E sugestões do Google (23/11): só com os amigos, as sugestões ficavam fora da tela.
  exmEnquadrar(EXM.todos.filter(it=>!(it.tipo==='google'&&EXPLORE.modoPais)));
}

// País: entrar na cidade (aí sim a busca paga). Grupo: aproxima até abrir.
function exmAbrirGrupo(g){
  if(EXPLORE.modoPais&&g.cidade){
    const c=document.getElementById('exploreCitySearch');if(c)c.value=g.cidade;
    return runExplore('');
  }
  EXM.renovarVista=true;
  const b=new google.maps.LatLngBounds();g.itens.forEach(it=>{if(it.lat!=null)b.extend({lat:it.lat,lng:it.lng})});
  const ne=b.getNorthEast(),sw=b.getSouthWest();
  if(exmDistKm({lat:sw.lat(),lng:sw.lng()},{lat:ne.lat(),lng:ne.lng()})<0.3){EXM.mapa.setCenter(b.getCenter());EXM.mapa.setZoom(Math.max(15,(EXM.mapa.getZoom()||12)+2))}
  else EXM.mapa.fitBounds(b,{top:120,left:40,right:40,bottom:40});
}
// Enquadra a área da busca UMA vez por busca (arrastar depois não é desfeito).
function exmEnquadrar(nossos){
  const m=EXM.mapa,r=EXPLORE.area&&EXPLORE.area.rectangle;if(!m)return;
  if(!r){
    // Busca sem lugar achado (12/12): o mapa ficava onde estava e a folha
    // dizia "Nada por aqui" com os resultados fora da tela. Enquadra as
    // sugestões do Google (não os amigos: são do mundo inteiro), uma vez por busca.
    const sug=nossos.filter(it=>it.tipo==='google'&&it.lat!=null&&it.lng!=null);
    const chave='sem|'+EXPLORE_REQ;
    if(!sug.length||EXM.areaChave===chave)return;
    EXM.areaChave=chave;EXM.renovarVista=true;
    const b=new google.maps.LatLngBounds();sug.forEach(it=>b.extend({lat:it.lat,lng:it.lng}));
    if(sug.length===1){m.setCenter({lat:sug[0].lat,lng:sug[0].lng});m.setZoom(15)}
    else m.fitBounds(b,{top:exmTopoDoCampo()+16,left:20,right:20,bottom:20});
    return;
  }
  const chave=[r.low.latitude,r.low.longitude,r.high.latitude,r.high.longitude].join(',');
  const folga=Math.max(r.high.latitude-r.low.latitude,r.high.longitude-r.low.longitude)*0.25;
  const naArea=it=>it.lat>=r.low.latitude-folga&&it.lat<=r.high.latitude+folga&&it.lng>=r.low.longitude-folga&&it.lng<=r.high.longitude+folga;
  // Tudo que tem lugar dentro da área: amigos E sugestões. Enquadrar só os
  // amigos deixava as sugestões do Google fora da tela (estresse 23/11).
  const comPos=nossos.filter(it=>it.lat!=null&&it.lng!=null&&naArea(it));
  const grande=EXPLORE.lugar&&EXPLORE.lugar.tipo==='area';
  // Mesma busca: re-enquadra só quando (a) as sugestões do Google chegam e
  // ainda não tinham sido enquadradas (os amigos costumam chegar antes), ou
  // (b) nada do resultado está à vista (trocou pra Hospedagem e os hotéis
  // ficam fora) — e só se a pessoa não mexeu no mapa desde a busca, senão o
  // mapa voltaria sozinho no meio do arrasto.
  const temGoogle=comPos.some(it=>it.tipo==='google');
  if(chave===EXM.areaChave){
    let fora=false;
    try{const v=m.getBounds();fora=!!(!EXM.vistaDaPessoa&&EXPLORE_ESTADO!=='buscando'&&v&&comPos.length&&!comPos.some(it=>v.contains({lat:it.lat,lng:it.lng})))}catch(e){}
    const chegouGoogle=temGoogle&&!EXM.googleEnquadrado&&!EXM.vistaDaPessoa;
    const chegaramAmigos=grande&&comPos.length&&EXM.amigosEnquadrados<=0;
    if(!(chegouGoogle||chegaramAmigos||fora))return;
  }else{EXM.googleEnquadrado=false;EXM.vistaDaPessoa=false}
  if(temGoogle)EXM.googleEnquadrado=true;
  EXM.areaChave=chave;EXM.amigosEnquadrados=comPos.length;EXM.renovarVista=true;
  let b=new google.maps.LatLngBounds({lat:r.low.latitude,lng:r.low.longitude},{lat:r.high.latitude,lng:r.high.longitude});
  // Cidade grande ou país: onde estão os spots (amigos e sugestões), não o território inteiro.
  if(comPos.length&&grande&&!EXPLORE.modoPais){b=new google.maps.LatLngBounds();comPos.forEach(it=>b.extend({lat:it.lat,lng:it.lng}))}
  if(comPos.length===1&&grande&&!EXPLORE.modoPais){m.setCenter({lat:comPos[0].lat,lng:comPos[0].lng});m.setZoom(14)}
  else m.fitBounds(b,{top:exmTopoDoCampo()+16,left:20,right:20,bottom:20});
}
async function exmRecentralizar(){
  EXM.pessoaMexeu=true;EXM.vistaDaPessoa=true;
  let a=window.__spotAqui;
  if(!a){a=await posicaoSemPerguntar();if(a)window.__spotAqui=a}
  if(!a){toast('Sem localização','Libere a localização pra ver o que tem perto de você.','alert');return}
  EXM.renovarVista=true;
  if(EXM.mapa){EXM.mapa.panTo(a);EXM.mapa.setZoom(15)}
  exmAgendar();
}
// "Permitir" só aparece pra quem pode ser perguntado de verdade: no app, a
// casca ainda não sabe pedir (proxima-build.md); no navegador, só no estado
// "ainda não respondeu". Recusou uma vez, não pergunta de novo.
let EXM_LOCAL_PROMPT=false;
function exmPodePedirLocal(){return EXM_LOCAL_PROMPT&&podePedirLocal()}
function exmConferirLocal(){
  // No app não há como saber se já foi perguntado: o botão aparece com a casca que pergunta.
  if(naCasca()){EXM_LOCAL_PROMPT=!!window.cascaPedeLocal&&!window.__spotAqui;return}
  try{if(navigator.permissions&&navigator.permissions.query)navigator.permissions.query({name:'geolocation'})
    .then(st=>{EXM_LOCAL_PROMPT=!!st&&st.state==='prompt';exmAgendar()}).catch(()=>{})}catch(e){}
}
async function exmPedirLocal(){
  const aq=await pedirLocalComToque();
  if(aq){window.__spotAqui=aq;try{localStorage.removeItem(AQUI_GUARDADO)}catch(e){}EXM_LOCAL_PROMPT=false;EXPLORE_ABRIU=false;exmAbrirInicial()}
  else{EXM_LOCAL_PROMPT=false;exmAgendar()}
}
// Abrir: com a sua localização, a leva de ~1,4 km em volta de você (centro
// numa grade fixa de ~1 km, guardada 7 dias no servidor); sem ela, a sua cidade; sem
// as duas, o mapa-múndi e "Para onde?".
async function exmAbrirInicial(){
  exmConferirLocal();
  const op={guardar:true,silencioso:restaurarUltimoExplorar()};
  const antes=exploreMarca();
  const cidade=await cidadeOndeEstou();
  if(exploreMexeu(antes))return;
  const a=window.__spotAqui;
  // 24/12 (o Lucas: "o mapa sem essa barra inferior"): abre no MAPA, folha
  // fechada. O "onde" que a folha dizia em 18/11 agora está escrito no mapa.
  exmIrPara('peek',true);
  if(a&&cidade){
    const campo=document.getElementById('exploreCitySearch');if(campo)campo.value=cidade;
    // Grade fixa de ~1 km (25/11): quem abre no mesmo pedaço da cidade cai na
    // MESMA área e na mesma busca guardada. Era um quadrado de 500 m em volta
    // de cada pessoa: cada quarteirão pagava a sua.
    return runExplore('Perto de você',{nome:'Perto de você',tipo:'ponto',cidade,pais:'',area:areaEmGrade(a.lat,a.lng,0.01)},op);
  }
  const casa=(S.profile&&S.profile.home_city)||'';
  if(casa)return exploreEm(casa,'Sua cidade · '+casa,op);
  exmDesenhar();
}
// Busca nova: a prévia fecha e os pontos do Google voltam (quem estava com a
// lista aberta continua nela, do começo).
function exmDepoisDeBuscar(sozinha){
  if(!EXM_LIGADO)return;
  // Busca sozinha (arrastou o mapa) não mexe na folha nem fecha nada.
  if(sozinha){EXM.pessoaMexeu=false;return}
  EXM.salvosAqui=null;EXM.ordemSug=null;
  EXM.sel=-1;EXM.selIt=null;EXM.pessoaMexeu=false;EXPLORE.cota=null;
  {const c=document.getElementById('exploreCitySearch');if(c&&document.activeElement===c)c.blur()}
  // País com spots de amigos: a LISTA primeiro, o mapa a um toque (04/12, o
  // Lucas: "seria interessante uma visualização em lista antes").
  // Sempre em Spots, mesmo antes de os spots dos amigos chegarem (08/12: abria
  // no mapa quando a busca era mais rápida que eles). Sem amigo lá, a lista diz isso.
  const listaDoPais=exmPaisInteiro();
  if(EXM.parada==='previa')exmIrPara('peek');
  if(listaDoPais)exmMostrarLista(true);
  else if(EXM.listaDoPais)exmMostrarLista(false);
  {const t=document.getElementById('exmTela');if(t)t.scrollTop=0}
  exmPrepararMapa();
  exmCarregarDeles();
}


// O Explorar é pra se achar na cidade (07/10, pedido do Lucas: "popular as
// ruas"): nome de rua e de bairro aparecem, a rua se destaca do fundo e as
// grandes ficam um tom mais marcadas. Pontos de interesse do Google seguem
// fora — os pinos são os nossos. Desde 24/12 o mapa é VERDE, da cor do app
// (--map-bg): o claro era o único pedaço claro do app e apagava o destaque
// creme. Rua e nome de rua ficam um tom acima do fundo, pra não brigar com
// os nomes dos lugares.
const ESTILO_DO_EXPLORAR=[
  {elementType:'labels.icon',stylers:[{visibility:'off'}]},
  {elementType:'labels.text.fill',stylers:[{color:'#668679'}]},
  {elementType:'labels.text.stroke',stylers:[{color:'#0B2A21'},{weight:2}]},
  {featureType:'poi',stylers:[{visibility:'off'}]},
  {featureType:'transit',stylers:[{visibility:'off'}]},
  {featureType:'administrative',elementType:'geometry',stylers:[{visibility:'off'}]},
  {featureType:'landscape',elementType:'geometry',stylers:[{color:'#0B2A21'}]},
  {featureType:'water',elementType:'geometry',stylers:[{color:'#061A14'}]},
  {featureType:'road',elementType:'geometry',stylers:[{color:'#10352A'}]},
  {featureType:'road.arterial',elementType:'geometry',stylers:[{color:'#154032'}]},
  {featureType:'road.highway',elementType:'geometry',stylers:[{color:'#18483A'}]},
  {featureType:'road',elementType:'labels.text.fill',stylers:[{color:'#5B7A6E'}]},
  {featureType:'road',elementType:'labels.text.stroke',stylers:[{color:'#0B2A21'},{weight:3}]},
  {featureType:'administrative.locality',elementType:'labels.text.fill',stylers:[{color:'#7C968B'}]}
];
