// PRIMEIRO ACESSO (saiu do index.html em 20/12/2026, junto com o desenho D).
// Só define: nada aqui roda na carga.

// ═══ PRIMEIRO ACESSO ═══
//
// Desenho "Spot Onboarding" (25/09/2026): uma pergunta por tela, barra de
// progresso no topo, botão sempre no mesmo lugar. Seis telas:
//
//   0 boas-vindas · 1 cidade · 2 países · 3 um lugar · 4 amigos · 5 pronto
//
// SÓ A CIDADE É OBRIGATÓRIA — decisão do Lucas, 25/09. Ela é o que abre o
// Explorar cheio no primeiro dia. O resto tem "Pular": cadastro que trava na
// terceira pergunta é o motivo clássico de alguém desistir antes de ver o app.
//
// Cada tela GRAVA quando a pessoa segue, não no fim: quem fechar o app no
// meio não perde o que já respondeu. E como a cidade é a primeira coisa
// gravada, fechar depois dela não reabre o cadastro (talvezAbrirBoasVindas
// olha home_city).
//
// O QUE O DESENHO PEDIA E FICOU DIFERENTE, de propósito:
//  · "Compras" não é categoria — é subcategoria de Experiência (23/09).
//  · "Mais marcados" no topo dos países não existe: sairia de uma contagem
//    de todos os usuários, que o RLS não deixa ler, ou de uma lista fixa
//    minha. Fica o país onde mora em primeiro e o resto por continente.
//  · A frase "seus lugares daqui ficam separados das viagens" descrevia algo
//    que o app não faz. O subtítulo diz o que a cidade faz de verdade.
//  · "% do mundo" usa o mesmo texto do mapa-múndi, pra não haver dois jeitos
//    de contar a mesma coisa.
const ONB={passo:0,cidade:null,cidades:[],paises:new Set(),busca:'',
  cat:'food',lugares:[],lugar:null,nota:'',localOk:false,ocupado:false,soCidade:false};
let onbBuscaTO=null,onbReq=0;

// "Onde moro" em Configurações: a mesma tela da cidade do primeiro acesso,
// sozinha — sem barra de progresso, e salvar fecha em vez de seguir.
function abrirCidadeDeCasa(){
  Object.assign(ONB,{passo:1,soCidade:true,cidade:null,cidades:[],busca:'',ocupado:false});
  onbDesenhar();
  showOv('ov-onb');
}
function fecharCidadeDeCasa(){ONB.soCidade=false;closeOv('ov-onb')}

async function talvezAbrirBoasVindas(){
  if(!S.user)return;
  let p={};
  try{p=await fetchOwnProfile()}catch(e){return}
  // 06/10: carga que falhou não é conta nova — sem perfil ou sem viagens do
  // banco, o primeiro acesso abria pra quem já usa o app.
  if(!S.profile||CARGA_FALHOU_SEM_DADOS)return;
  // Só no primeiro acesso: quem terminou, já respondeu a cidade ou já usou
  // o app não vê mais. onboarding_done mora na conta de login (metadados do
  // Supabase Auth), sem coluna nova e sem migração.
  if(S.user.user_metadata&&S.user.user_metadata.onboarding_done)return;
  if(p.home_city)return;
  if((S.trips||[]).length)return;
  Object.assign(ONB,{passo:1,cidade:null,cidades:[],paises:new Set(),busca:'',
    cat:'food',lugares:[],lugar:null,nota:'',localOk:false,ocupado:false,soCidade:false,salvo:null,paisesGravados:{},
    pedrasVistas:null,vendoLista:false,casaFocada:null});
  onbDesenhar();
  showOv('ov-onb');
  onbAbertura();
}

// O passo 3 era "Qual lugar você indicaria pra qualquer amigo?" e saiu (o
// Lucas, 01/10). No lugar dele entrou "Colar uma lista": cole as notas do
// celular e, no fim do cadastro, o Spot mostra os lugares encontrados pra
// conferir. Sem a IA ligada no servidor, o passo é pulado nos dois sentidos.
// 9f (06/10): "E as cidades?" é o passo 6, entre Países (2) e Colar (3) — o
// número novo não renumera os outros. Só existe com 1+ país marcado.
function onbTemCidades(){return CV_LIGADO&&ONB.paises.size>0}
function onbIr(n){if(n===3&&!IMP.ligado)n=(ONB.passo>3&&ONB.passo!==6)?(onbTemCidades()?6:2):4;ONB.passo=n;ONB.ocupado=false;onbDesenhar();
  const c=document.getElementById('onbCorpo');if(c)c.scrollTop=0}

// ── a trilha (desenho D, 20/12/2026) ──
// O logo é o fio do cadastro: as 10 pedras do S vão acendendo conforme a
// pessoa responde (o progresso) e, no fim, a pilha cai e o brilho acende.
// Mesmo desenho da abertura do app (mobile/Abertura.js), no quadro de 1024.
// Prancha aprovada: claude.ai/artifact/UBjjHJAVHhaAiGzN39K2sR (o D).
const ONB_TRILHA=[[283,797,60,55],[430,822,55,50],[571,792,54,47],[674,720,51,44],[624,620,49,43],
  [500,569,51,45],[375,513,51,44],[368,410,49,41],[474,341,46,40],[585,302,40,33]];
const ONB_PILHA=[[745,302,95,34],[742,230,66,28],[743,170,38,24]];
const ONB_BRILHO='M13 0c1.6 8.4 4.6 11.4 13 13-8.4 1.6-11.4 4.6-13 13-1.6-8.4-4.6-11.4-13-13 8.4-1.6 11.4-4.6 13-13Z';
function onbMenosMovimento(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}}
// Os passos que esta pessoa vai ver, na ordem: Cidades só com país marcado,
// Colar só com a IA ligada no servidor.
function onbSequencia(){return [1,2].concat(onbTemCidades()?[6]:[],IMP.ligado?[3]:[],[4])}
function onbPedrasAcesas(){
  if(ONB.passo===5)return 10;
  const seq=onbSequencia(),i=seq.indexOf(ONB.passo);
  return i<0?0:Math.round(10*i/seq.length);
}
// acesas: quantas pedras do S. novasDe: a partir de qual elas entram pulando
// (as que acenderam agora). pilha/cai/brilho: o fim.
function onbTrilhaSVG(acesas,o){
  o=o||{};
  const novasDe=o.novasDe==null?acesas:o.novasDe;
  const el=(p,cls,i)=>'<ellipse class="'+cls+'" style="--i:'+i+'" cx="'+p[0]+'" cy="'+p[1]+'" rx="'+p[2]+'" ry="'+p[3]+'"/>';
  let h='<svg class="onb-trilha" viewBox="200 130 660 760" aria-hidden="true">';
  ONB_TRILHA.forEach((p,i)=>{h+=el(p,'onb-pd',0);if(i<acesas)h+=el(p,'onb-pd on'+(i>=novasDe?' nova':''),Math.max(0,i-novasDe))});
  ONB_PILHA.forEach((p,i)=>{h+=el(p,'onb-pd',0);if(o.pilha)h+=el(p,'onb-pd on'+(o.cai?' cai':''),i)});
  if(o.brilho)h+='<g transform="translate(812 64) scale(2.4)"><path class="onb-brilho" d="'+ONB_BRILHO+'"/></g>';
  return h+'</svg>';
}

// ── abertura: o logo se monta e diz oi ──
// Só no primeiro acesso de verdade (não no "Onde moro" das Configurações).
// Some sozinha em 2,6 s ou no toque. Com "Reduzir movimento", não aparece.
function onbPrimeiroNome(){return String((S.profile&&S.profile.display_name)||'').trim().split(/\s+/)[0]||''}
function onbAbertura(){
  const ov=document.getElementById('ov-onb');
  if(onbMenosMovimento()||!ov||document.getElementById('onbAbre'))return;
  const nome=onbPrimeiroNome();
  ov.insertAdjacentHTML('beforeend','<div class="onb-abre" id="onbAbre" onclick="onbFecharAbertura()">'
    +'<div class="onb-abre-marca">'+onbTrilhaSVG(10,{novasDe:0,pilha:true,cai:true,brilho:true})+'</div>'
    +'<div class="onb-abre-spot">SPOT</div>'+(nome?'<div class="onb-abre-oi">Oi, '+esc(nome)+'</div>':'')+'</div>');
  clearTimeout(ONB.abreTO);
  ONB.abreTO=setTimeout(onbFecharAbertura,2600);
}
function onbFecharAbertura(){
  clearTimeout(ONB.abreTO);
  const a=document.getElementById('onbAbre');
  if(!a||a.classList.contains('sai'))return;
  a.classList.add('sai');
  setTimeout(()=>a.remove(),500);
}

function onbTopo(){
  const n=ONB.passo;
  if(!n)return'';
  if(ONB.soCidade)return '<button class="onb-voltar" onclick="fecharCidadeDeCasa()" aria-label="Voltar">'+icon('back')+'</button>';
  const antes=n===6?2:(n===3&&onbTemCidades())?6:n-1;
  // A boas-vindas saiu (redesenho 06/11: o login já faz esse papel), então a
  // cidade, que é o 1º passo, não tem pra onde voltar.
  const voltar=((n<5&&n>1)||n===6)
    ?'<button class="onb-voltar" onclick="onbIr('+antes+')" aria-label="Voltar">'+icon('back')+'</button>'
    :'<span class="onb-voltar"></span>';
  // Só as pedras que acenderam AGORA pulam; voltar um passo não anima nada.
  const ac=onbPedrasAcesas(),de=ONB.pedrasVistas==null?ac:Math.min(ONB.pedrasVistas,ac);
  ONB.pedrasVistas=ac;
  const fio='<div class="onb-fio" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="10" aria-valuenow="'+ac+'">'+onbTrilhaSVG(ac,{novasDe:de})+'</div>';
  // A cidade não tem "Pular" (obrigatória) e a última tela não tem o que pular.
  const pular=((n>=2&&n<=4)||n===6)?'<button class="onb-pular" onclick="onbPular()">Pular</button>':'<span class="onb-pular"></span>';
  return voltar+fio+pular;
}

function onbDesenhar(){
  const topo=document.getElementById('onbTopo'),corpo=document.getElementById('onbCorpo'),pe=document.getElementById('onbPe');
  if(!topo||!corpo||!pe)return;
  topo.innerHTML=onbTopo();
  // Boas-vindas e pronto abrem com o mapa encostado no topo: sem barra.
  topo.style.display=(ONB.passo===0||ONB.passo===5)?'none':'';
  const n=ONB.passo;
  if(n===0){
    corpo.innerHTML='<div class="onb-mapa onb-mapa-sangra" id="onbMapa"></div>'
      +'<svg class="onb-marca" viewBox="3 77 273 76" height="30" role="img" aria-label="Spot"><text x="0" y="150" font-family="Cinzel" font-weight="500" font-size="100" letter-spacing="6" fill="#F2EDE3">SPOT</text></svg>'
      +'<h1 class="onb-titulo">Os lugares que valem a viagem.</h1>'
      +'<p class="onb-sub">Guarde onde você foi, o que quer conhecer e veja as dicas de quem você confia. Vamos montar seu mapa: leva um minuto.</p>';
    pe.innerHTML='<button class="onb-btn" onclick="onbIr(1)">Começar</button>';
    onbPintarMapa([]);
  }else if(n===1){
    // D: escolheu a cidade, o país dela acende no mapa e o mapa chega perto.
    corpo.innerHTML='<h1 class="onb-titulo">Onde você mora</h1>'
      +'<p class="onb-sub onb-sub-curta">Aparece no seu perfil pros amigos.</p>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbCidade" type="text" placeholder="Buscar cidade" autocomplete="off" oninput="onbBuscarCidade(this.value)"></label>'
      +'<div id="onbCidadeRes"></div>'
      +'<div class="onb-mapa onb-mapa-largo onb-mapa-casa" id="onbMapa"></div>';
    const c=document.getElementById('onbCidade');if(c&&ONB.busca)c.value=ONB.busca;
    ONB.casaFocada=null;
    onbListarCidades();
    pe.innerHTML='<button class="onb-btn" id="onbSeguir" onclick="onbSalvarCidade()"'+(ONB.cidade?'':' disabled')+'>'+(ONB.soCidade?'Salvar':'Continuar')+'</button>';
    onbPintarMapa([]).then(()=>onbFocarCasa());
  }else if(n===2){
    corpo.innerHTML='<h1 class="onb-titulo">Onde você já esteve</h1><p class="onb-sub onb-sub-curta">Toque no mapa ou busque.</p>'
      +'<div class="onb-mapa onb-mapa-largo onb-mapa-toque" id="onbMapa" onclick="onbTocarMapa(event)"></div>'
      +'<div class="onb-mapa-n" id="onbMapaN"></div>'
      +'<div class="onb-escolhidos" id="onbEscolhidos"></div>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbPais" type="text" placeholder="Buscar país" autocomplete="off" oninput="onbListarPaises(this.value)"></label>'
      +'<div id="onbPaises"></div>';
    onbListarPaises('');
    onbPintarMapa([...ONB.paises]);
    onbPePaises();
  }else if(n===6){
    // 9f: o mesmo miolo da folha "Onde você já foi?", em tela cheia. A folha
    // fica vazia enquanto isso: os dois usam os mesmos ids. D: em cima, o
    // mapa chega perto dos países marcados.
    const f=document.getElementById('cvFolha');if(f)f.innerHTML='';
    cvZerar('onb','');
    corpo.innerHTML='<h1 class="onb-titulo">Cidades</h1><p class="onb-sub onb-sub-curta">Dos países que você marcou.</p>'
      +'<div class="onb-mapa onb-mapa-largo onb-mapa-cid" id="onbMapa"></div>'
      +cvCampoHTML()+'<div class="cv-sel" id="cvSel"></div><div class="cv-lista" id="cvLista"></div>';
    pe.innerHTML='<button class="onb-btn" id="cvSalvar" onclick="cvSalvar()">Continuar</button>';
    cvPintar();
    const marcados=[...ONB.paises];
    onbPintarMapa(marcados).then(()=>{
      const el=document.getElementById('onbMapa');if(!el||ONB.passo!==6)return;
      onbEnquadrar(el,marcados.map(geoFor).filter(Boolean),false);
    });
  }else if(n===3){
    // D: a lista colada vira spot na frente da pessoa — a leitura começa no
    // toque e os lugares vão aparecendo aqui mesmo, um a um.
    corpo.innerHTML='<h1 class="onb-titulo">Lugares anotados</h1>'
      +'<p class="onb-sub onb-sub-curta">Cole a lista do Notas ou do WhatsApp: a gente acha cada lugar e você confere antes de salvar.</p>';
    if(ONB.vendoLista&&ONB.impIniciado){
      corpo.innerHTML+='<div class="onb-chegando" id="onbChegando"></div><div class="onb-cheg-info" id="onbChegInfo"></div>'
        +'<button class="onb-link onb-link-esq" onclick="onbEditarLista()">Editar a lista</button>';
      pe.innerHTML='<button class="onb-btn" onclick="onbIr(4)">Continuar</button>';
      onbPintarChegados();
    }else{
      corpo.innerHTML+='<textarea id="onbImportar" class="imp-campo onb-importar" maxlength="'+IMP_MAX+'" placeholder="lisboa: taberna da rua das flores, pasteis de belem (amei!!)&#10;porto - majestic café" oninput="ONB.textoImportar=this.value;document.getElementById(\'onbSeguirImp\').textContent=this.value.trim()?\'Encontrar os lugares\':\'Continuar\'"></textarea>';
      const t=document.getElementById('onbImportar');if(t&&ONB.textoImportar)t.value=ONB.textoImportar;
      pe.innerHTML='<button class="onb-btn" id="onbSeguirImp" onclick="onbSeguirImportar()">'+(String(ONB.textoImportar||'').trim()?'Encontrar os lugares':'Continuar')+'</button>';
    }
  }else if(n===4){
    corpo.innerHTML='<h1 class="onb-titulo">Amigos</h1>'
      +'<button class="onb-btn" id="onbConvite" onclick="onbConvidar()">'+icon('share')+'Compartilhar convite</button>'
      +'<div class="onb-rotulo">Já está no Spot?</div>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbPessoa" type="text" placeholder="Buscar pelo nome ou @" autocomplete="off" autocapitalize="off" oninput="buscarPessoas(this.value,\'onbPessoas\',\'onbPessoa\')"></label>'
      +'<div id="onbPessoas"></div>';
    pe.innerHTML='<button class="onb-btn" onclick="onbIr(5)">Continuar</button>';
  }else{
    // D (20/12): o logo inteiro — as últimas pedras, a pilha caindo, o brilho
    // — em cima do mapa dela, que respira nos países marcados. Saíram o anel
    // "do mundo", os continentes e o pedido de localização (que o app já faz
    // na hora certa, ao abrir o Explorar).
    const nome=onbPrimeiroNome();
    const nomes=visitedCountryNames();
    try{contarPlacar()}catch(e){}
    const P=typeof PLACAR!=='undefined'&&PLACAR?PLACAR:{};
    const plural=(v,um,varios)=>v+' '+(v===1?um:varios);
    const partes=[];
    if(P.paises)partes.push(plural(P.paises,'país','países'));
    if(P.cidades)partes.push(plural(P.cidades,'cidade','cidades'));
    if(P.spots)partes.push(plural(P.spots,'spot','spots'));
    const de=ONB.pedrasVistas==null?0:ONB.pedrasVistas;
    ONB.pedrasVistas=10;
    corpo.innerHTML='<div class="onbf-marca">'+onbTrilhaSVG(10,{novasDe:de,pilha:true,cai:true,brilho:true})+'</div>'
      +'<div class="onb-mapa onb-mapa-largo onbf-mapa" id="onbMapa"></div>'
      +'<h1 class="onb-titulo onbf-titulo">Seu mapa está pronto'+(nome?', '+esc(nome):'')+'!</h1>'
      +'<p class="onb-sub">'+(partes.length?partes.map(p=>'<span>'+p+'</span>').join(' · '):'Marque países quando quiser, na Você.')+'</p>';
    pe.innerHTML='<button class="onb-btn" onclick="onbTerminar()">Começar</button>';
    onbPintarMapa(nomes).then(()=>onbMapaVivo(nomes));
  }
  hydrateIcons(corpo);hydrateIcons(topo);hydrateIcons(pe);
}

// 13/10 (o Lucas): a lista colada começa a ser lida NO TOQUE em "Encontrar os
// lugares", atrás do cadastro, e não no "Começar a usar". D (20/12): e a
// pessoa VÊ a leitura — fica no passo, os lugares chegam um a um, e ela segue
// quando quiser (a leitura continua por trás; a revisão sai no fim, como antes).
// Voltou e mudou o texto: lê de novo.
function onbSeguirImportar(){
  const t=String(ONB.textoImportar||'').trim();
  if(IMP.ligado&&t&&t===(ONB.impIniciado||'')){ONB.vendoLista=true;onbDesenhar();return}
  if(IMP.ligado&&t!==(ONB.impIniciado||'')){
    if(ONB.impIniciado)IMP.cancelado=true;
    ONB.impIniciado=t;
    if(t){impAbrir(t);impEncontrar();ONB.vendoLista=true;onbDesenhar();return}
    goTo('dashboard');
  }
  onbIr(4);
}
function onbEditarLista(){ONB.vendoLista=false;onbDesenhar();const t=document.getElementById('onbImportar');if(t)t.focus()}
// Chamado pelo importador a cada passo (impPintar, impPintarProcurando).
// Só os lugares novos entram (pulando); os que já estão ficam parados.
function onbPintarChegados(){
  if(ONB.passo!==3||!ONB.vendoLista)return;
  const box=document.getElementById('onbChegando'),info=document.getElementById('onbChegInfo');
  if(!box||!info)return;
  const et=IMP.etapa;
  if(et==='lendo'){
    if(box.dataset.modo!=='lendo'){
      box.dataset.modo='lendo';
      const linhas=String(ONB.impIniciado||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,6);
      box.innerHTML=linhas.map((l,i)=>'<div class="onb-linha-crua" style="--i:'+i+'">'+esc(l)+'</div>').join('');
    }
    info.textContent='Lendo suas notas…';
    return;
  }
  if(box.dataset.modo!=='lista'){box.dataset.modo='lista';box.innerHTML=''}
  const itens=IMP.itens||[];
  for(let i=box.children.length;i<itens.length;i++){
    const p=itens[i].p,c=itens[i].c;
    const foto=p.photo_thumb?'<img src="'+escUrl(p.photo_thumb)+'" alt="" loading="lazy" onerror="this.remove()">':catIcon(p._cat||'food');
    box.insertAdjacentHTML('beforeend','<div class="onb-spot"><span class="onb-spot-foto">'+foto+'</span>'
      +'<div class="l-txt"><div class="l-nome">'+esc(p.name)+'</div><div class="l-meta">'+esc(p.city||c.cidade||'')+'</div></div>'
      +'<span class="onb-spot-st">'+(itens[i].dup?'Já salvo':itens[i].status==='been'?'Fui':'Quero ir')+'</span></div>');
  }
  hydrateIcons(box);
  const n=itens.length;
  // Um pedaço por <span>: o tradutor (i18n/motor.js) casa cada um sozinho.
  const achados='<span>'+n+(n===1?' lugar achado':' lugares achados')+'</span>';
  if(et==='procurando')info.innerHTML=achados+' · <span>'+Number(IMP.feitos)+' de '+Number(IMP.total)+' lidos</span>';
  else if(et==='revisar'||et==='salvando'||et==='pronto')info.innerHTML=n?achados+'. <span>Você confere tudo no fim.</span>':'Não achei os lugares no mapa. Você confere no fim.';
  else if(et==='vazio')info.textContent='Não achei nenhum lugar nesse texto.';
  else info.textContent='Não deu pra ler agora. Edite a lista e tente de novo.';
}
function onbPular(){
  // 21/12: "Pular" com países marcados jogava fora a marcação (até a de casa).
  if(ONB.passo===2){if(ONB.paises&&ONB.paises.size){ONB.pulando=true;return onbSalvarPaises()}return onbIr(3)}
  if(ONB.passo===6){cvTeclado(false);return onbIr(3)}
  if(ONB.passo===3){ONB.textoImportar='';ONB.vendoLista=false;return onbSeguirImportar()}
  if(ONB.passo===4)return onbIr(5);
}

// ── o mapa ──
// O mesmo desenho do Início (gerarPathsMundo). D (20/12): ele chega perto do
// que a pessoa escolheu (a casa, os países das cidades), acende o país com
// uma onda e, nos Países, dá pra tocar nele.
async function onbPintarMapa(nomes){
  const el=document.getElementById('onbMapa');
  if(!el)return;
  if(!await carregarGeoMundo())return;
  try{await carregarD3Geo()}catch(e){}
  // Na tela dos países a lista pode ter mudado enquanto a geometria
  // carregava: pinta o que está marcado AGORA, não o que estava na chamada.
  if(ONB.passo===2)nomes=[...ONB.paises];
  const geo=new Set(nomes.map(geoFor).filter(Boolean));
  const{paths,vb}=gerarPathsMundo(geo);
  const alto=Math.round(vb.h*0.845);
  if(document.getElementById('onbMapa')!==el)return;
  el.innerHTML='<svg viewBox="'+vb.x+' '+vb.y+' '+vb.w+' '+alto+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+paths+'</svg>';
}
function onbContar(n){
  const el=document.getElementById('onbMapaN');
  if(el)el.textContent=n?n+' de '+PAISES_NO_MUNDO+' países · '+percentualDoMundo(n)+' do mundo':'Nenhum país ainda';
}
// O retângulo do pedaço PRINCIPAL de um país (o maior polígono): a França
// tem a Guiana, os EUA têm o Alasca, e enquadrar tudo afastava demais.
function onbCaixaDoPais(path){
  let melhor=null;
  String(path.getAttribute('d')||'').split('M').forEach(parte=>{
    const n=parte.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g);if(!n||n.length<4)return;
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(let i=0;i+1<n.length;i+=2){const x=+n[i],y=+n[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    const a=(x1-x0)*(y1-y0);
    if(!melhor||a>melhor.a)melhor={x0,y0,x1,y1,a};
  });
  return melhor;
}
function onbPathDoGeo(el,geo){
  return [...el.querySelectorAll('path[data-geo]')].find(p=>p.getAttribute('data-geo')===geo)||null;
}
// Leva o viewBox até os países (com folga e no formato da caixa do mapa).
// animar: desliza em 0,7 s; sem isso (ou com "Reduzir movimento"), pula.
function onbEnquadrar(el,geos,animar){
  const svg=el&&el.querySelector('svg');if(!svg||!geos.length)return;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  geos.forEach(g=>{const p=onbPathDoGeo(el,g);const c=p&&onbCaixaDoPais(p);if(!c)return;
    x0=Math.min(x0,c.x0);y0=Math.min(y0,c.y0);x1=Math.max(x1,c.x1);y1=Math.max(y1,c.y1)});
  if(x1<x0)return;
  const r=el.getBoundingClientRect(),razao=r.width&&r.height?r.width/r.height:2.2;
  let w=Math.max(x1-x0,70)*1.5,h=Math.max(y1-y0,30)*1.5;
  if(w/h<razao)w=h*razao;else h=w/razao;
  const cx=(x0+x1)/2,cy=(y0+y1)/2;
  const fim=[cx-w/2,cy-h/2,w,h];
  const ini=(svg.getAttribute('viewBox')||'').split(/\s+/).map(Number);
  svg.setAttribute('preserveAspectRatio','xMidYMid slice');
  if(!animar||onbMenosMovimento()||ini.length!==4){svg.setAttribute('viewBox',fim.join(' '));return}
  const t0=performance.now();
  const passo=agora=>{
    if(!svg.isConnected)return;
    const k=Math.min(1,(agora-t0)/700),e=1-Math.pow(1-k,3);
    svg.setAttribute('viewBox',ini.map((v,i)=>v+(fim[i]-v)*e).join(' '));
    if(k<1)requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
// Uma onda que sai do centro do país e some (acendeu).
function onbOnda(el,geo,atraso){
  if(onbMenosMovimento())return;
  const svg=el&&el.querySelector('svg'),p=svg&&onbPathDoGeo(el,geo),c=p&&onbCaixaDoPais(p);if(!c)return;
  const vb=(svg.getAttribute('viewBox')||'0 0 800 355').split(/\s+/).map(Number);
  const o=document.createElementNS('http://www.w3.org/2000/svg','circle');
  o.setAttribute('cx',(c.x0+c.x1)/2);o.setAttribute('cy',(c.y0+c.y1)/2);o.setAttribute('r',Math.max(vb[2]*0.018,2));
  o.setAttribute('class','onb-onda');if(atraso)o.style.animationDelay=atraso+'ms';
  svg.appendChild(o);setTimeout(()=>o.remove(),1500+(atraso||0));
}
// 1 · a casa: o país da cidade escolhida acende e o mapa chega perto.
function onbFocarCasa(){
  const el=document.getElementById('onbMapa');
  if(!el||ONB.passo!==1)return;
  const c=ONB.cidade,chave=c?(c.nome+'|'+(c.pais||'')):'';
  if(chave===ONB.casaFocada)return;
  const geo=c&&c.pais&&geoFor(c.pais);
  if(!geo){ONB.casaFocada=chave;el.classList.remove('on');return}
  if(!el.querySelector('svg'))return;           // o mapa ainda vem; ele chama de novo
  ONB.casaFocada=chave;
  el.classList.add('on');
  el.querySelectorAll('path.visited').forEach(p=>p.classList.remove('visited'));
  const p=onbPathDoGeo(el,geo);if(!p)return;
  p.classList.add('visited');
  onbEnquadrar(el,[geo],true);
  setTimeout(()=>onbOnda(el,geo),500);
  setTimeout(()=>{try{el.scrollIntoView({block:'nearest',behavior:onbMenosMovimento()?'auto':'smooth'})}catch(e){}},80);
}
// 2 · tocar no mapa marca o país, igual a tocar na lista.
function onbTocarMapa(ev){
  const p=ev.target&&ev.target.closest&&ev.target.closest('path[data-geo]');if(!p)return;
  const geo=p.getAttribute('data-geo');
  const i=COUNTRIES.findIndex(c=>geoFor(c.name)===geo);
  if(i>=0)onbMarcarPais(i);
}
function onbPintarEscolhidos(){
  const el=document.getElementById('onbEscolhidos');if(!el)return;
  const l=[...ONB.paises];
  el.innerHTML=l.map(n=>{const i=COUNTRIES.findIndex(c=>c.name===n);return i<0?'':'<button class="onb-chip on" onclick="onbMarcarPais('+i+')" aria-label="Tirar '+esc(n)+'">'+esc(n)+'</button>'}).join('');
  el.style.display=l.length?'':'none';
}
// Fim: os países marcados respiram (a mesma ideia do mapa "vivo" da Você).
function onbMapaVivo(nomes){
  const el=document.getElementById('onbMapa');
  if(!el||ONB.passo!==5||onbMenosMovimento())return;
  const svg=el.querySelector('svg');if(!svg)return;
  nomes.map(geoFor).filter(Boolean).slice(0,14).forEach((g,i)=>{
    const p=onbPathDoGeo(el,g),c=p&&onbCaixaDoPais(p);if(!c)return;
    const o=document.createElementNS('http://www.w3.org/2000/svg','circle');
    o.setAttribute('cx',(c.x0+c.x1)/2);o.setAttribute('cy',(c.y0+c.y1)/2);o.setAttribute('r',7);
    o.setAttribute('class','onb-respira');o.style.animationDelay=(1400+i*450)+'ms';
    svg.appendChild(o);
  });
}

// ── 1 · cidade ──
function onbBuscarCidade(v){
  clearTimeout(onbBuscaTO);
  ONB.busca=String(v||'');
  const t=ONB.busca.trim();
  ONB.oferecerTexto=false;
  if(t.length<3){ONB.cidades=[];onbListarCidades(t.length?'Digite pelo menos 3 letras':'');return}
  onbListarCidades('Buscando...');
  // Mesma espera das outras buscas: o Places cobra por requisição.
  onbBuscaTO=setTimeout(async function(){
    const meu=++onbReq;
    // A busca mora em buscarCidades (06/10): a folha "Onde você já foi?" usa
    // a mesma, sem duplicar a regra.
    const r=await buscarCidades(t,()=>meu===onbReq);
    if(!r||meu!==onbReq)return;
    ONB.cidades=r.cidades;
    // Falha do servidor ≠ cidade que não existe (06/10): as duas diziam
    // "Nenhuma cidade encontrada", e a cidade é obrigatória — sem busca, a
    // pessoa não passava daqui. Agora as duas oferecem "Usar “<texto>”".
    ONB.oferecerTexto=!ONB.cidades.length;
    onbListarCidades(ONB.cidades.length?'':r.falhou
      ?'Não deu pra buscar agora. Você pode usar o nome como escreveu.'
      :'Nenhuma cidade encontrada. Confere o nome, ou use como escreveu.');
  },320);
}

// A cidade como a pessoa escreveu, quando a busca não ajuda. "Lisboa,
// Portugal" separa o país; sem país reconhecível, vai só o nome (home_country
// fica como estava — onbSalvarCidade só grava país quando há).
function onbUsarTexto(){
  const t=String(ONB.busca||'').trim();if(t.length<2)return;
  const partes=t.split(',').map(p=>p.trim()).filter(Boolean);
  const ult=partes.length>1?normalizeCountry(partes[partes.length-1]):'';
  const pais=ult&&COUNTRIES.some(c=>c.name===ult)?ult:'';
  const nome=pais?partes.slice(0,-1).join(', '):t;
  ONB.cidade={nome,pais,onde:pais,_texto:true};
  onbListarCidades('');
  const b=document.getElementById('onbSeguir');if(b)b.disabled=false;
}
function onbCidadeDoPlace(pl){
  const nome=(pl.displayName&&pl.displayName.text)||'';
  const pais=countryFromComponents(pl.addressComponents)||paisDoEndereco(pl.formattedAddress||'');
  const onde=String(pl.formattedAddress||'').replace(/^.*?,\s*/,'');
  return{nome,pais,onde:onde||pais,place_id:pl.id||null};
}
function onbListarCidades(dica){
  const cx=document.getElementById('onbCidadeRes');
  if(!cx)return;
  const escolhida=ONB.cidade;
  // "Usar minha localização" fica sempre no topo: é o caminho sem digitar.
  let h='<div class="onb-linha" onclick="onbCidadePeloGps()"><span class="l-ic">'+icon('send')+'</span>'
    +'<div class="l-txt"><div class="l-nome">Usar minha localização</div><div class="l-meta" id="onbGpsMeta">Acha a sua cidade pelo GPS</div></div></div>';
  if(escolhida&&!ONB.cidades.some(c=>c.nome===escolhida.nome&&c.pais===escolhida.pais)){
    h+=onbLinhaCidade(escolhida,-1,true);
  }
  h+=ONB.cidades.map((c,i)=>onbLinhaCidade(c,i,!!escolhida&&c.nome===escolhida.nome&&c.pais===escolhida.pais)).join('');
  if(dica)h+='<div class="busca-dica">'+esc(dica)+'</div>';
  // Busca sem resultado ou fora do ar: o texto digitado vira a cidade.
  const t=String(ONB.busca||'').trim();
  if(ONB.oferecerTexto&&t.length>=3&&!(escolhida&&escolhida._texto)){
    h+='<div class="onb-linha" onclick="onbUsarTexto()"><span class="l-ic">'+icon('pin')+'</span>'
      +'<div class="l-txt"><div class="l-nome">Usar “'+esc(t)+'”</div><div class="l-meta">Do jeito que você escreveu</div></div></div>';
  }
  cx.innerHTML=h;
  hydrateIcons(cx);
  onbFocarCasa();
}
// O índice vai no onclick, nunca o nome: nome de cidade tem apóstrofo.
function onbLinhaCidade(c,i,on){
  return '<div class="onb-linha'+(on?' on':'')+'"'+(i>=0?' onclick="onbEscolherCidade('+i+')"':'')+'>'
    +'<span class="l-ic">'+(c.pais?flagHTML(c.pais):icon('pin'))+'</span>'
    +'<div class="l-txt"><div class="l-nome">'+esc(c.nome)+'</div>'+(c.onde?'<div class="l-meta">'+esc(c.onde)+'</div>':'')+'</div>'
    +(on?'<span class="onb-check">'+icon('check')+'</span>':'')+'</div>';
}
function onbEscolherCidade(i){
  const c=ONB.cidades[i];if(!c)return;
  ONB.cidade=c;
  onbListarCidades('');
  const b=document.getElementById('onbSeguir');if(b)b.disabled=false;
}
// No app quem pergunta é a casca (permissão do APP, que o iPhone lembra);
// pelo navigator.geolocation o WKWebView pergunta de novo a cada abertura.
// pedirLocalComToque (index.html) escolhe o caminho certo.
function onbCidadePeloGps(){
  const meta=document.getElementById('onbGpsMeta');
  if(!podePedirLocal()){if(meta)meta.textContent='Este aparelho não informa a localização';return}
  if(meta)meta.textContent='Procurando...';
  pedirLocalComToque().then(async function(c){
    if(!c){if(meta)meta.textContent='Sem acesso à localização. Busca pelo nome.';return}
    const pos={coords:{latitude:c.lat,longitude:c.lng}};
    ONB.localOk=true;
    try{
      // Cidade = a localidade que CONTÉM o ponto. Raio grande porque o centro
      // da cidade pode estar a quilômetros de quem mora na borda dela.
      const r=await googlePlaces('searchNearby',{
        headers:{'X-Goog-FieldMask':'places.displayName,places.formattedAddress,places.addressComponents'},
        body:JSON.stringify({includedTypes:['locality'],maxResultCount:1,languageCode:'pt-BR',rankPreference:'DISTANCE',
          locationRestriction:{circle:{center:{latitude:pos.coords.latitude,longitude:pos.coords.longitude},radius:20000}}})
      });
      const d=await r.json();
      const pl=d&&d.places&&d.places[0];
      if(!pl){if(meta)meta.textContent='Não achei a cidade daqui. Busca pelo nome.';return}
      ONB.cidade=onbCidadeDoPlace(pl);
      onbListarCidades('');
      const b=document.getElementById('onbSeguir');if(b)b.disabled=false;
    }catch(e){if(meta)meta.textContent='Não deu agora. Busca pelo nome.'}
  });
}
async function onbSalvarCidade(){
  const c=ONB.cidade;if(!c||ONB.ocupado)return;
  ONB.ocupado=true;
  const b=document.getElementById('onbSeguir');if(b){b.disabled=true;b.textContent='Salvando...'}
  const campos={home_city:c.nome};
  if(c.pais)campos.home_country=c.pais;
  const antesDeTudo=(S.profile&&S.profile.home_city)||'';
  // Trocar de cidade: a casa antiga deixa de ser casa ANTES de o perfil mudar.
  // Na ordem inversa, uma falha no meio deixava o perfil na cidade nova e a
  // linha de casa ainda na velha — e a velha virava a casa da nova.
  if(ONB.soCidade){
    const casaVelha=(S.trips||[]).find(ehCasa);
    // 22/12: trocava calado, e os spots da casa antiga viravam viagem sem volta.
    if(casaVelha&&antesDeTudo&&!mesmoLugar(antesDeTudo,c.nome)&&(casaVelha._spots||[]).length
      &&!await confirmar('Mudar de '+antesDeTudo+' pra '+c.nome+'?','Seus spots de '+antesDeTudo+' viram uma viagem pra lá. Os de '+c.nome+' passam a ser da sua casa.','Mudar',true)){
      ONB.ocupado=false;if(b){b.disabled=false;b.textContent='Continuar'}return;
    }
    if(casaVelha&&antesDeTudo&&!mesmoLugar(antesDeTudo,c.nome)&&!await desfazerCasa(casaVelha)){
      ONB.ocupado=false;
      if(b){b.disabled=false;b.textContent='Continuar'}
      toast('Não salvou','Confere a conexão e tenta de novo.','alert');
      return;
    }
  }
  const{error}=await dbUpdate('profiles',S.user.id,campos);
  ONB.ocupado=false;
  if(error){
    if(b){b.disabled=false;b.textContent='Continuar'}
    toast('Não salvou','Confere a conexão e tenta de novo.','alert');
    return;
  }
  S.profile=Object.assign(S.profile||{},campos);
  if(ONB.soCidade){
    // Mudou de cidade: os spots da casa antiga não somem — voltaram a ser
    // viagem lá em cima, e a próxima cidade começa a própria seção.
    FOTO_DE_CASA='';
    fecharCidadeDeCasa();
    loadProfile();loadDashboard();
    toast('Pronto',c.nome+' agora é onde você mora.','pin');
    return;
  }
  // O país onde mora já vem marcado na tela seguinte.
  if(c.pais)ONB.paises.add(c.pais);
  onbIr(2);
}

// ── 2 · países ──
function onbListarPaises(filtro){
  const cx=document.getElementById('onbPaises');
  if(!cx)return;
  const semAcento=x=>String(x||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  const alvo=semAcento(filtro);
  const casa=ONB.cidade&&ONB.cidade.pais;
  const EN=window.IDIOMA==='en',visto=c=>EN?(nomeComumEmIngles(c.name)||c.name):c.name;
  const lista=COUNTRIES.filter(c=>!alvo||semAcento(c.name).includes(alvo)||(EN&&semAcento(visto(c)).includes(alvo)));
  if(EN)lista.sort((a,b)=>visto(a).localeCompare(visto(b),'en'));
  if(!lista.length){cx.innerHTML='<div class="busca-dica">Nenhum país encontrado</div>';return}
  const linha=c=>{
    const on=ONB.paises.has(c.name);
    return '<div class="onb-linha'+(on?' on':'')+'" onclick="onbMarcarPais('+COUNTRIES.indexOf(c)+')">'
      +'<span class="l-ic">'+flagHTML(c.name)+'</span>'
      +'<div class="l-txt"><div class="l-nome">'+esc(c.name)+'</div>'+(c.name===casa?'<div class="l-meta">onde você mora</div>':'')+'</div>'
      +'<span class="onb-check">'+icon('check')+'</span></div>';
  };
  let h='';
  const primeiro=!alvo&&casa?lista.find(c=>c.name===casa):null;
  if(primeiro)h+=linha(primeiro);
  h+=agrupadoPorContinente(lista.filter(c=>c!==primeiro)).map(([regiao,paises])=>
    '<div class="onb-grupo">'+esc(regiao)+'</div>'+paises.map(linha).join('')).join('');
  cx.innerHTML=h;
  hydrateIcons(cx);
}
function onbMarcarPais(i){
  const c=COUNTRIES[i];if(!c)return;
  if(ONB.paises.has(c.name))ONB.paises.delete(c.name);else ONB.paises.add(c.name);
  onbListarPaises((document.getElementById('onbPais')||{}).value||'');
  // Pinta só o país tocado, sem redesenhar o mundo a cada toque.
  const geo=geoFor(c.name);
  if(geo)document.querySelectorAll('#onbMapa path').forEach(p=>{
    if(p.getAttribute('data-geo')===geo)p.classList.toggle('visited',ONB.paises.has(c.name));
  });
  if(geo&&ONB.paises.has(c.name))onbOnda(document.getElementById('onbMapa'),geo);
  onbPePaises();
}
function onbPePaises(){
  const n=ONB.paises.size;
  onbContar(n);
  onbPintarEscolhidos();
  const pe=document.getElementById('onbPe');
  if(pe)pe.innerHTML='<button class="onb-btn" id="onbSeguir" onclick="onbSalvarPaises()">'
    +(n?'Continuar · '+n+(n===1?' país':' países'):'Continuar')+'</button>';
}
async function onbSalvarPaises(){
  if(ONB.ocupado)return;
  const pulando=!!ONB.pulando;ONB.pulando=false;
  // Voltou e desmarcou um país que ESTE primeiro acesso já tinha gravado: sai.
  // Só os daqui — país marcado antes, por outro caminho, não é mexido.
  ONB.paisesGravados=ONB.paisesGravados||{};
  for(const nome of Object.keys(ONB.paisesGravados)){
    if(ONB.paises.has(nome))continue;
    const id=ONB.paisesGravados[nome];
    const{error}=await dbDelete('trips',id);
    if(error){toast('Não salvou','Confere a conexão e tenta de novo.','alert');return}
    S.trips=S.trips.filter(t=>t.id!==id);
    delete ONB.paisesGravados[nome];
  }
  const jaTem=new Set(visitedCountryNames());
  const nomes=[...ONB.paises].filter(n=>!jaTem.has(n));
  // Marcou país: o passo opcional das cidades (9f) vem antes do Colar.
  if(!nomes.length)return onbIr(!pulando&&onbTemCidades()?6:3);
  ONB.ocupado=true;
  const b=document.getElementById('onbSeguir');if(b){b.disabled=true;b.textContent='Marcando...'}
  // Mesma linha escondida do "marcar país visitado": um POST só pra todos.
  const{data,error}=await dbInsertMany('trips',nomes.map(name=>
    ({user_id:S.user.id,name,destinations:[name],dates:'__quickvisit__',status:'done'})));
  ONB.ocupado=false;
  if(error||!data){
    if(b)b.disabled=false;onbPePaises();
    toast('Não marcou','Confere a conexão e tenta de novo.','alert');
    return;
  }
  data.forEach(t=>{t._spots=[];S.trips.unshift(t);ONB.paisesGravados[t.name]=t.id});
  onbIr(!pulando&&onbTemCidades()?6:3);
}

// ── 3 · um lugar ──
function onbDesenharLugar(){
  const corpo=document.getElementById('onbCorpo'),pe=document.getElementById('onbPe');
  const cats=[['food','Gastronomia'],['hotel','Hospedagem'],['experience','Experiência']];
  let h='<h1 class="onb-titulo">Qual lugar você indicaria pra qualquer amigo?</h1>'
    +'<p class="onb-sub">Um restaurante, um bar, um hotel, um passeio. Só um, por enquanto.</p>';
  const l=ONB.lugar;
  if(!l){
    h+='<label class="onb-campo">'+icon('search')+'<input id="onbLugarBusca" type="text" placeholder="Buscar lugar" autocomplete="off" oninput="onbBuscarLugar(this.value)"></label>'
      +'<div class="onb-chips">'+cats.map(([k,r])=>'<button class="onb-chip'+(ONB.cat===k?' on':'')+'" onclick="onbCategoria(\''+k+'\')">'+r+'</button>').join('')+'</div>'
      +'<div id="onbLugares"></div>';
  }else{
    const foto=safeUrl(fotoUrl(l.photo_thumb||l.photo_url||''));
    h+='<div class="onb-lugar">'
      +(foto?'<div class="onb-lugar-foto" style="background-image:'+cssUrl(foto)+'"></div>':'<div class="onb-lugar-foto">'+catIcon(ONB.cat)+'</div>')
      +'<div class="l-txt"><div class="l-nome">'+esc(l.name)+'</div><div class="l-meta">'+esc(l.city||l.address||'')+'</div></div></div>'
      +'<textarea class="onb-nota" id="onbNota" rows="3" maxlength="280" placeholder="O que você diria pra um amigo? Ex: pede o prato da casa, vale a fila." oninput="ONB.nota=this.value"></textarea>'
      +'<button class="onb-link" onclick="ONB.lugar=null;onbDesenharLugar()">Trocar de lugar</button>';
  }
  corpo.innerHTML=h;
  const nt=document.getElementById('onbNota');if(nt)nt.value=ONB.nota;
  pe.innerHTML='<button class="onb-btn" id="onbSeguir" onclick="onbSalvarLugar()"'+(l?'':' disabled')+'>Continuar</button>';
  hydrateIcons(corpo);
}
function onbCategoria(k){
  ONB.cat=k;
  const v=(document.getElementById('onbLugarBusca')||{}).value||'';
  onbDesenharLugar();
  const b=document.getElementById('onbLugarBusca');if(b)b.value=v;
  if(v.trim().length>=3)onbBuscarLugar(v);
}
function onbBuscarLugar(v){
  clearTimeout(onbBuscaTO);
  const cx=document.getElementById('onbLugares');if(!cx)return;
  const t=String(v||'').trim();
  if(t.length<3){ONB.lugares=[];cx.innerHTML=t.length?'<div class="busca-dica">Digite pelo menos 3 letras</div>':'';return}
  cx.innerHTML='<div class="busca-dica">Buscando...</div>';
  // Só nome e endereço enquanto digita; a ficha inteira só do escolhido
  // (ver "POR QUE A BUSCA PEDE POUCO").
  onbBuscaTO=setTimeout(async function(){
    const meu=++onbReq;
    try{
      // A busca barata primeiro (11/11); vazia ou com falha, a de texto.
      let d={places:await buscarSpotsPeloNome(t,null)};
      if(meu!==onbReq)return;
      if(!d.places||!d.places.length){
        const r=await googlePlaces('searchText',{
          headers:{'X-Goog-FieldMask':CAMPOS_DA_LISTA},
          body:JSON.stringify({textQuery:t,languageCode:'pt-BR',maxResultCount:6})
        });
        d=await r.json();
      }
      if(meu!==onbReq)return;
      ONB.lugares=((d&&d.places)||[]).map(p=>{const a=p.formattedAddress||'';
        return{id:p.id||'',name:(p.displayName&&p.displayName.text)||'',address:a,meta:a,city:extractCityFromAddr(a)}});
      const c=document.getElementById('onbLugares');if(!c)return;
      c.innerHTML=ONB.lugares.length?ONB.lugares.map((p,i)=>
        '<div class="onb-linha" onclick="onbEscolherLugar('+i+')"><span class="l-ic">'+catIcon(ONB.cat)+'</span>'
        +'<div class="l-txt"><div class="l-nome">'+esc(p.name)+'</div><div class="l-meta">'+esc(p.address)+'</div></div></div>').join('')
        :'<div class="busca-dica">Nenhum resultado</div>';
    }catch(e){if(meu===onbReq){const c=document.getElementById('onbLugares');if(c)c.innerHTML='<div class="busca-dica">Não deu pra buscar agora.</div>'}}
  },450);
}
async function onbEscolherLugar(i){
  const base=ONB.lugares[i];if(!base)return;
  const el=document.querySelectorAll('#onbLugares .onb-linha')[i];if(el)el.style.opacity='.5';
  ONB.lugar=await fichaDoLugar(base,ONB.cat);
  onbDesenharLugar();
}
async function onbSalvarLugar(){
  const p=ONB.lugar;if(!p||ONB.ocupado)return;
  const nota=String(ONB.nota||'').trim();
  // Mesmo filtro da ficha: a frase vai ser lida pelos amigos.
  if(textoBarrado(nota)){avisarConteudoBarrado();return}
  ONB.ocupado=true;
  const b=document.getElementById('onbSeguir');if(b){b.disabled=true;b.textContent='Salvando...'}
  const volta=()=>{ONB.ocupado=false;if(b){b.disabled=false;b.textContent='Continuar'}};
  // Voltou do passo 4 e tocou Continuar de novo com o MESMO lugar: já está
  // salvo. Antes gravava outra vez. Só a frase pode ter mudado.
  if(ONB.salvo&&ONB.salvo.lugar===p){
    if(nota!==ONB.salvo.nota){
      const{error}=await dbUpdate('spots',ONB.salvo.id,{my_review:nota||null});
      if(error){volta();toast('Não salvou','Confere a conexão e tenta de novo.','alert');return}
      const sp=allSpotsFlat().find(x=>x.id===ONB.salvo.id);if(sp)sp.my_review=nota||null;
      ONB.salvo.nota=nota;
    }
    ONB.ocupado=false;
    onbIr(4);
    return;
  }
  const data=await salvarSpotDireto(p,ONB.cat,'been',nota);
  if(data==='sem_pais'){volta();toast('Não salvou','Não achei o país desse lugar. Tenta outro ou pula.','alert');return}
  if(!data){volta();toast('Não salvou','Confere a conexão e tenta de novo.','alert');return}
  spotPrioritario=data.id;
  ONB.salvo={lugar:p,id:data.id,nota};
  onbIr(4);
}


// ── 4 · amigos ──
function onbConvidar(){return convidarAmigo()}

// Marca na conta de login que o cadastro acabou. Falhar aqui não trava
// nada: a cidade gravada já impede o cadastro de reabrir.
async function marcarCadastroFeito(){
  try{
    const tk=await ensureToken();if(!tk)return;
    const r=await fetch(SB_URL+'/auth/v1/user',{method:'PUT',
      headers:{apikey:SB_KEY,Authorization:'Bearer '+tk,'Content-Type':'application/json'},
      body:JSON.stringify({data:{onboarding_done:true}})});
    if(r.ok&&S.user){S.user.user_metadata=Object.assign({},S.user.user_metadata,{onboarding_done:true})}
  }catch(e){}
}

function onbTerminar(){
  const colado=String(ONB.textoImportar||'').trim(),jaLendo=!!ONB.impIniciado;
  ONB.textoImportar='';ONB.impIniciado='';
  // Já lendo desde o passo da lista: a tela de importar está por baixo.
  if(colado&&IMP.ligado&&!jaLendo)setTimeout(()=>{impAbrir(colado);impEncontrar()},400);
  marcarCadastroFeito();
  // Como o Spot funciona (09/10): logo depois do primeiro acesso, uma vez. O
  // pedido de notificação do iPhone espera o tutorial fechar — por cima dele,
  // a pessoa recusava sem ler. Quem colou uma lista vai direto pra ela.
  // 04/12: o tour apontava as abas da barra antiga (Amigos, Perfil). No lugar,
  // cada aba se explica na primeira vez que abre; aqui, a Você.
  const tutorial=!(colado&&IMP.ligado)&&!tutorialJaVisto();
  if(tutorial){
    try{localStorage.setItem(chaveDoTutorial(),'1')}catch(e){}
    TUT_PEDIR_PUSH=true;setTimeout(()=>{if(telaAtual()!=='dashboard')goTo('dashboard');if(!explicarAba('dashboard')){TUT_PEDIR_PUSH=false;falarComACasca({tipo:'pedir-push'})}},350);
  }
  else falarComACasca({tipo:'pedir-push'});
  closeOv('ov-onb');
  renderTrips();populateTripOpts();
  try{loadDashboard()}catch(e){}
  carregarGeoMundo().catch(()=>false).then(()=>renderMiniMapa()).catch(()=>{});
}

