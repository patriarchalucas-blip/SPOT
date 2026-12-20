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
    cat:'food',lugares:[],lugar:null,nota:'',localOk:false,ocupado:false,soCidade:false,salvo:null,paisesGravados:{}});
  onbDesenhar();
  showOv('ov-onb');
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
  const naBarra=n===6?2:n;
  const barra='<div class="onb-barra">'+(IMP.ligado?[1,2,3,4,5]:[1,2,4,5]).map(i=>'<i'+(i<=naBarra?' class="on"':'')+'></i>').join('')+'</div>';
  // A cidade não tem "Pular" (obrigatória) e a última tela não tem o que pular.
  const pular=((n>=2&&n<=4)||n===6)?'<button class="onb-pular" onclick="onbPular()">Pular</button>':'';
  return voltar+barra+pular;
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
    corpo.innerHTML='<h1 class="onb-titulo">Onde você mora</h1>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbCidade" type="text" placeholder="Buscar cidade" autocomplete="off" oninput="onbBuscarCidade(this.value)"></label>'
      +'<div id="onbCidadeRes"></div>';
    const c=document.getElementById('onbCidade');if(c&&ONB.busca)c.value=ONB.busca;
    onbListarCidades();
    pe.innerHTML='<button class="onb-btn" id="onbSeguir" onclick="onbSalvarCidade()"'+(ONB.cidade?'':' disabled')+'>'+(ONB.soCidade?'Salvar':'Continuar')+'</button>';
  }else if(n===2){
    corpo.innerHTML='<h1 class="onb-titulo">Onde você já esteve</h1>'
      +'<div class="onb-mapa-card"><div class="onb-mapa" id="onbMapa"></div><div class="onb-mapa-n" id="onbMapaN"></div></div>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbPais" type="text" placeholder="Buscar país" autocomplete="off" oninput="onbListarPaises(this.value)"></label>'
      +'<div id="onbPaises"></div>';
    onbListarPaises('');
    onbPintarMapa([...ONB.paises]);
    onbPePaises();
  }else if(n===6){
    // 9f: o mesmo miolo da folha "Onde você já foi?", em tela cheia. A folha
    // fica vazia enquanto isso: os dois usam os mesmos ids.
    const f=document.getElementById('cvFolha');if(f)f.innerHTML='';
    cvZerar('onb','');
    corpo.innerHTML='<h1 class="onb-titulo">Cidades</h1>'
      +cvCampoHTML()+'<div class="cv-sel" id="cvSel"></div><div class="cv-lista" id="cvLista"></div>';
    pe.innerHTML='<button class="onb-btn" id="cvSalvar" onclick="cvSalvar()">Continuar</button>';
    cvPintar();
  }else if(n===3){
    corpo.innerHTML='<h1 class="onb-titulo">Lugares anotados</h1>'
      +'<textarea id="onbImportar" class="imp-campo onb-importar" maxlength="'+IMP_MAX+'" placeholder="lisboa: taberna da rua das flores, pasteis de belem (amei!!)&#10;porto - majestic café" oninput="ONB.textoImportar=this.value;document.getElementById(\'onbSeguirImp\').textContent=this.value.trim()?\'Encontrar os lugares\':\'Continuar\'"></textarea>';
    const t=document.getElementById('onbImportar');if(t&&ONB.textoImportar)t.value=ONB.textoImportar;
    pe.innerHTML='<button class="onb-btn" id="onbSeguirImp" onclick="onbSeguirImportar()">'+(String(ONB.textoImportar||'').trim()?'Encontrar os lugares':'Continuar')+'</button>';
  }else if(n===4){
    corpo.innerHTML='<h1 class="onb-titulo">Amigos</h1>'
      +'<button class="onb-btn" id="onbConvite" onclick="onbConvidar()">'+icon('share')+'Compartilhar convite</button>'
      +'<div class="onb-rotulo">Já está no Spot?</div>'
      +'<label class="onb-campo">'+icon('search')+'<input id="onbPessoa" type="text" placeholder="Buscar pelo nome ou @" autocomplete="off" autocapitalize="off" oninput="buscarPessoas(this.value,\'onbPessoas\',\'onbPessoa\')"></label>'
      +'<div id="onbPessoas"></div>';
    pe.innerHTML='<button class="onb-btn" onclick="onbIr(5)">Continuar</button>';
  }else{
    const nome=String((S.profile&&S.profile.display_name)||'').trim().split(/\s+/)[0]||'';
    // 11b (07/10, Claude Design): mapa, anel "do mundo" e até 4 continentes.
    const nomes=visitedCountryNames();
    const titulo='<h1 class="onb-titulo onbf-titulo">Seu mapa'+(nome?', '+esc(nome):'')+'</h1>';
    corpo.innerHTML='<div class="onb-mapa onb-mapa-sangra onbf-mapa" id="onbMapa"></div>'
      +(nomes.length
        ?'<div class="onbf-topo">'+anelDoOnboarding(nomes.length)
          +'<div class="onbf-txt">'+titulo+'<div class="onbf-n">'+nomes.length+' de '+PAISES_NO_MUNDO+' países</div></div></div>'
          +'<div class="onbf-cont">'+continentesDoOnboarding(nomes).map((c,i)=>
            '<div class="onbf-linha" style="--i:'+i+'"><span>'+esc(c.nome)+'</span><span>'+c.n+' de '+c.t+'</span></div>').join('')+'</div>'
        :titulo+'<p class="onb-sub">Marque países quando quiser, em Viagens.</p>')
      +'<div id="onbLocal"></div>';
    pe.innerHTML='<button class="onb-btn" onclick="onbTerminar()">Começar a usar</button>';
    onbPintarMapa(nomes);
    animarAnelDoOnboarding(nomes.length);
    onbTalvezPedirLocal();
  }
  hydrateIcons(corpo);hydrateIcons(topo);hydrateIcons(pe);
}

// ── tela final (11b) ──
// Totais por continente sobre os 195 (o mesmo mundo do anel). A lista de
// países do app tem território (Porto Rico, Aruba), então N é limitado a T.
const CONTINENTES_195={'África':54,'Ásia':48,'Europa':44,'América do Norte':23,'América do Sul':12,'Oceania':14};
function continentesDoOnboarding(nomes){
  const n={};
  nomes.forEach(p=>{const r=regionFor(p);if(CONTINENTES_195[r])n[r]=(n[r]||0)+1});
  return Object.keys(n).map(k=>({nome:k,t:CONTINENTES_195[k],n:Math.min(n[k],CONTINENTES_195[k])}))
    .sort((a,b)=>b.n-a.n||b.n/b.t-a.n/a.t).slice(0,4);
}
const ONBF_R=54,ONBF_VOLTA=2*Math.PI*54;
function fatiaDoMundo(paises){
  const f=Math.min(1,(Number(paises)||0)/PAISES_NO_MUNDO);
  return paises>0?Math.max(f,0.025):0;   // 1 país ainda aparece no anel
}
function anelDoOnboarding(paises){
  return '<div class="onbf-anel"><svg viewBox="0 0 120 120" aria-hidden="true">'
    +'<circle cx="60" cy="60" r="'+ONBF_R+'" fill="none" stroke="rgba(245,245,243,.14)" stroke-width="12"/>'
    +'<circle id="onbfArco" cx="60" cy="60" r="'+ONBF_R+'" fill="none" stroke="var(--green)" stroke-width="12" stroke-linecap="round"'
    +' transform="rotate(-90 60 60)" stroke-dasharray="'+(ONBF_VOLTA*fatiaDoMundo(paises))+' '+ONBF_VOLTA+'"/></svg>'
    +'<div class="onbf-pct"><b id="onbfPct">'+(percentualDoMundo(paises)||'0%')+'</b><span>do mundo</span></div></div>';
}
// Uma vez, 700 ms: o arco sai do zero e o número conta junto. Sem animação
// com "Reduzir movimento" (o CSS cuida dos continentes).
function animarAnelDoOnboarding(paises){
  const arco=document.getElementById('onbfArco'),pct=document.getElementById('onbfPct');
  if(!arco||!pct||!paises)return;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const fim=fatiaDoMundo(paises),t0=performance.now();
  const passo=agora=>{
    const k=Math.min(1,(agora-t0)/700),e=1-Math.pow(1-k,3);
    arco.setAttribute('stroke-dasharray',(ONBF_VOLTA*fim*e)+' '+ONBF_VOLTA);
    pct.textContent=percentualDoMundo(Math.max(1,Math.round(paises*e)))||'0%';
    if(k<1)requestAnimationFrame(passo);else pct.textContent=percentualDoMundo(paises);
  };
  arco.setAttribute('stroke-dasharray','0 '+ONBF_VOLTA);
  requestAnimationFrame(passo);
}

// 13/10 (o Lucas): a lista colada começa a ser lida NO TOQUE em "Encontrar os
// lugares", atrás do cadastro, e não no "Começar a usar" — antes a pessoa
// terminava o cadastro e ainda caía na tela de "Lendo suas notas". Agora, no
// fim, a revisão já está pronta (ou quase). Voltou e mudou o texto: lê de novo.
function onbSeguirImportar(){
  const t=String(ONB.textoImportar||'').trim();
  if(IMP.ligado&&t!==(ONB.impIniciado||'')){
    if(ONB.impIniciado)IMP.cancelado=true;
    ONB.impIniciado=t;
    if(t){impAbrir(t);impEncontrar()}else goTo('dashboard');
  }
  onbIr(4);
}
function onbPular(){
  if(ONB.passo===2)return onbIr(3);
  if(ONB.passo===6){cvTeclado(false);return onbIr(3)}
  if(ONB.passo===3){ONB.textoImportar='';return onbSeguirImportar()}
  if(ONB.passo===4)return onbIr(5);
}

// ── o mapa ──
// O mesmo desenho do Início (gerarPathsMundo), sem zoom nem toque: aqui ele
// é o retorno de cada país marcado, não um lugar pra navegar.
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
function onbCidadePeloGps(){
  const meta=document.getElementById('onbGpsMeta');
  if(!navigator.geolocation){if(meta)meta.textContent='Este aparelho não informa a localização';return}
  if(meta)meta.textContent='Procurando...';
  navigator.geolocation.getCurrentPosition(async function(pos){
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
  },function(){
    if(meta)meta.textContent='Sem acesso à localização. Busca pelo nome.';
  },{timeout:12000,maximumAge:600000});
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
  onbPePaises();
}
function onbPePaises(){
  const n=ONB.paises.size;
  onbContar(n);
  const pe=document.getElementById('onbPe');
  if(pe)pe.innerHTML='<button class="onb-btn" id="onbSeguir" onclick="onbSalvarPaises()">'
    +(n?'Continuar · '+n+(n===1?' país':' países'):'Continuar')+'</button>';
}
async function onbSalvarPaises(){
  if(ONB.ocupado)return;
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
  if(!nomes.length)return onbIr(onbTemCidades()?6:3);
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
  onbIr(onbTemCidades()?6:3);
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

// ── 5 · pronto ──
// A localização é pedida AQUI, no fim e com o motivo — não no primeiro
// segundo, sem contexto, que é quando a pessoa nega por reflexo. Se ela já
// deu no passo da cidade, ou já tinha dado antes, o cartão nem aparece.
async function onbTalvezPedirLocal(){
  if(ONB.localOk||!podePedirLocal())return;
  // No app: se a casca já devolve posição, a permissão está dada.
  if(naCasca()&&await posicaoSemPerguntar())return;
  try{
    if(!naCasca()&&navigator.permissions&&navigator.permissions.query){
      const st=await navigator.permissions.query({name:'geolocation'});
      if(st&&st.state==='granted')return;
    }
  }catch(e){}
  const cx=document.getElementById('onbLocal'),pe=document.getElementById('onbPe');
  if(!cx||!pe||ONB.passo!==5)return;
  cx.innerHTML='<div class="onb-cartao"><span class="l-ic">'+icon('send')+'</span><div class="l-txt">'
    +'<div class="l-nome">Mostrar lugares perto de você</div>'
    +'<div class="l-meta">Pra achar seus "quero ir" quando estiver na rua e ver o que seus amigos marcaram por perto.</div></div></div>';
  pe.innerHTML='<button class="onb-btn" onclick="onbPedirLocal()">Permitir localização</button>'
    +'<button class="onb-link" onclick="onbTerminar()">Agora não</button>';
  hydrateIcons(cx);
}
function onbPedirLocal(){
  // A resposta, sim ou não, só decide se o "perto de você" funciona depois:
  // o cadastro termina do mesmo jeito.
  pedirLocalComToque().then(()=>onbTerminar(),()=>onbTerminar());
}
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

