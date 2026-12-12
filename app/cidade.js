// Tela da CIDADE (S.curCity dentro de S.curTrip): Fui | Quero ir, categorias,
// a lista e o + desta cidade. Saiu do index.html em 12/12/2026 (ver "Dívida
// técnica" no CLAUDE.md). Só definições; o index.html carrega antes do script
// principal. O compartilhar e a lista pública continuam no index.html.
// ═══ TELA DA CIDADE (dedicada, aberta ao tocar num card acima) ═══
let curCityCat='';
let curCitySubcat=''; // '' = todas
// Chips de filtro só existem se houver o que filtrar: com zero experiência
// classificada eles seriam cinco botões que não fazem nada.
function renderCitySubcatFilter(){
  const box=document.getElementById('citySubcatFilter');
  const t=S.curTrip;
  if(!t||!S.curCity||curCityCat!=='experience'){box.style.display='none';box.innerHTML='';return}
  const daCidade=spotsDaViagem(t).filter(s=>cityOf(s)===S.curCity&&s.category==='experience');
  const presentes=EXP_SUBCATS.filter(sc=>daCidade.some(s=>temSubcat(s.subcategory,sc.key)));
  if(!presentes.length){box.style.display='none';box.innerHTML='';return}
  box.style.display='flex';
  const semClas=daCidade.some(s=>!subcatsDe(s.subcategory).length);
  box.innerHTML=`<button class="subcat-chip${curCitySubcat===''?' on':''}" onclick="setCitySubcat('')">Todas ${daCidade.length}</button>`
    +presentes.map(sc=>{
      const n=daCidade.filter(s=>temSubcat(s.subcategory,sc.key)).length;
      return `<button class="subcat-chip${curCitySubcat===sc.key?' on':''}" onclick="setCitySubcat('${sc.key}')">${icon(sc.ic)} ${esc(sc.label)} ${n}</button>`;
    }).join('')
    +(semClas?`<button class="subcat-chip${curCitySubcat==='__sem__'?' on':''}" onclick="setCitySubcat('__sem__')">Sem tipo ${daCidade.filter(s=>!subcatsDe(s.subcategory).length).length}</button>`:'');
}
function setCitySubcat(k){curCitySubcat=(curCitySubcat===k?'':k);renderCitySubcatFilter();renderCityBody()}
// Trocar de categoria muda a lista inteira, entao o filtro de situacao e
// recontado (pode nem fazer sentido na categoria nova).
// Cidades da viagem na ordem em que os cards foram desenhados. O card manda o
// índice; o nome sai daqui, nunca do HTML.
let TRIP_CITY_ORDER=[];
function openCityFromTrip(i){const c=TRIP_CITY_ORDER[i];if(c!=null)openCityScreen(c)}
// Tirar a cidade vazia e limpar o campo que a criou. Nao existe cidade vazia
// que nao seja essa: as outras nascem dos proprios lugares e somem sozinhas
// quando o ultimo lugar sai.
async function removerCidadeDaViagem(i,ev){
  if(ev){ev.stopPropagation();ev.preventDefault()}
  const c=TRIP_CITY_ORDER[i];
  const t=S.curTrip;
  if(c==null||!t)return;
  const temLugar=spotsDaViagem(t).some(sp=>cityOf(sp)===c);
  if(temLugar)return;
  if(!await confirmar('Tirar '+c+' desta viagem?','','Tirar da viagem'))return;
  const{error}=await dbUpdate('trips',t.id,{initial_city:null});
  if(error){toast('Erro','Nao consegui tirar agora. Tenta de novo.');return}
  t.initial_city=null;
  const naLista=(S.trips||[]).find(x=>x.id===t.id);
  if(naLista)naLista.initial_city=null;
  renderTripBody();
  toast(c+' saiu da viagem','','trash');
}
function updateCityHeader(){
  const t=S.curTrip;if(!t||!S.curCity)return;
  const spots=spotsDaViagem(t).filter(s=>cityOf(s)===S.curCity);
  document.getElementById('cityMeta').textContent=spots.length+(spots.length===1?' spot':' spots');
  document.getElementById('cityCnt-food').textContent=spots.filter(s=>s.category==='food').length;
  document.getElementById('cityCnt-hotel').textContent=spots.filter(s=>s.category==='hotel').length;
  document.getElementById('cityCnt-experience').textContent=spots.filter(s=>s.category==='experience').length;
}
// Pra onde o voltar da tela da cidade leva: a viagem, ou a aba Viagens quando
// a cidade foi aberta direto pelo card "Onde você mora" (11/10).
let CIDADE_VOLTA='trip';
function voltarDaMinhaCidade(){
  const v=CIDADE_VOLTA;CIDADE_VOLTA='trip';
  if(v==='dashboard'){goTo('dashboard');loadDashboard();return}
  if(v&&v!=='trip'&&document.getElementById(v)){goTo(v);return}
  goTo('trip');
}
function openCityScreen(city){
  CIDADE_VOLTA='trip';   // quem abre pela casa troca DEPOIS desta chamada
  S.curCity=city;curCityCat='';
  document.querySelectorAll('#city .cat-tab').forEach(t=>t.classList.remove('active'));
  document.querySelector('#city .cat-tab').classList.add('active');
  const t=S.curTrip;
  document.getElementById('cityLabel').innerHTML=flagsHTML(t.destinations);
  document.getElementById('cityName').textContent=city;
  updateCityHeader();
  curCitySubcat='';curCityStatus=STATUS_POR_CIDADE[chaveDoStatus()]||'';renderCitySubcatFilter();renderCityStatusFilter();
  const heroEl=document.getElementById('cityHeroImg');
  heroEl.style.backgroundImage=destGradient(city);
  limparCredito('cityFotoCredito');
  fetchCityPhoto(city,paisDaViagem(S.curTrip)).then(url=>{if(url&&S.curCity===city){heroEl.style.backgroundImage=cssUrl(url);pintarCreditoCidade('cityFotoCredito',url)}});
  renderCityBody();
  // Planejar com amigos só no Perfil e no perfil do amigo (13/10, o Lucas: botão demais).
  {const pe=document.getElementById('cityPlanejar');if(pe)pe.innerHTML=''}
  // Cidade sem nenhum spot nao tem o que mandar: o botao some em vez de
  // existir pra avisar que nao funciona.
  const sh=document.getElementById('cityShareBtn');
  if(sh)sh.style.display=textoDaCidadePraCompartilhar()?'':'none';
  goTo('city');
}

// As abas antigas (#city .cat-tab) seguem no HTML, escondidas; quem chamava
// por elas cai na fileira nova.
function switchCityCat(cat){setCityCat(cat)}
// FILTRO POR SITUACAO. "Quero ir" e a pergunta que a pessoa faz quando esta
// escolhendo onde ir hoje; "Ja fui" e a que ela faz quando quer lembrar. A
// lista misturava as duas e obrigava a ler item por item.
//
// So aparece quando ha os dois tipos na lista: com tudo do mesmo jeito, o
// filtro seria tres botoes que nao mudam nada.
// 0 = todos, 1 = quero ir, 2 = ja fui. Numero em vez de texto porque o
// rotulo vai dentro de um onclick, e ali aspas so dao trabalho.
const SITUACOES = ['', 'want', 'been'];
const ROTULO_SITUACAO = ['Todos', 'Quero ir', 'Fui'];
let curCityStatus = 0;
// O filtro fica guardado POR CIDADE enquanto o app está aberto (desenho 5b)
// e volta pra "Todos" ao abrir o app de novo.
const STATUS_POR_CIDADE = {};
function chaveDoStatus(){ return ((S.curTrip && S.curTrip.id) || '') + '|' + (S.curCity || '') }
function setCityStatus(i){
  curCityStatus = i;
  STATUS_POR_CIDADE[chaveDoStatus()] = i;
  renderCityStatusFilter();
  renderCityBody();
}
function abrirStatusDaCidade(){
  const lista = spotsDaCidade();
  const quero = lista.filter(sp => sp.status !== 'been').length;
  const fui = lista.filter(sp => sp.status === 'been').length;
  abrirFolhaDeEscolha([{id:'0',rotulo:'Todos',n:lista.length},{id:'1',rotulo:'Quero ir',n:quero},{id:'2',rotulo:'Fui',n:fui}],
    String(curCityStatus), id => setCityStatus(Number(id)));
}
function spotsDaCidade(){
  const t = S.curTrip;
  if(!t || !S.curCity) return [];
  return spotsDaViagem(t).filter(sp => cityOf(sp) === S.curCity);
}
// CATEGORIA DA CIDADE (12/12/2026). O redesenho de 06/11 escondeu as abas
// Gastronomia/Hospedagem/Experiência e a cidade virou uma lista só; o Lucas
// sentiu falta. Voltaram como uma fileira embaixo de Fui | Quero ir, só com
// as categorias que a cidade tem, e só quando tem mais de uma. '' = Tudo.
const CID_CATS=['food','hotel','experience'];
function catsDaCidade(){
  const l=spotsDaCidade();
  return CID_CATS.filter(c=>l.some(sp=>catSegura(sp.category)===c));
}
function spotsDaCidadeNaCat(){
  const l=spotsDaCidade();
  return curCityCat?l.filter(sp=>catSegura(sp.category)===curCityCat):l;
}
function setCityCat(c){
  curCityCat=CID_CATS.includes(c)?c:'';curCitySubcat='';
  renderCityStatusFilter();renderCityBody();
}
// FUI | QUERO IR (desenho c2, 05/10): segmentado com contagem, sempre que a
// categoria tem spot. Abre em Fui; se a categoria só tem Quero ir, abre em
// Quero ir; lembra a última escolha por cidade enquanto o app está aberto.
// "Não recomendo" é um jeito de ter ido: entra em Fui.
// Status nulo (spot antigo) também é Fui, igual viagemConta e o RLS (06/10).
function foiNoSpot(sp){return sp.status!=='want'}
function renderCityStatusFilter(){
  const box = document.getElementById('cityStatusFilter');
  if(!box) return;
  const cats = catsDaCidade();
  if(curCityCat && !cats.includes(curCityCat)) curCityCat = '';
  const lista = spotsDaCidadeNaCat();
  const fui = lista.filter(foiNoSpot).length;
  const quero = lista.length - fui;
  if(!lista.length){ box.style.display='none'; box.innerHTML=''; return }
  // Escolha automática SÓ quando a pessoa ainda não tocou (11/10): com um
  // Fui e nenhum Quero ir, tocar em "Quero ir" voltava sozinho pra "Fui" —
  // o filtro "não mudava nada". Tocou, vale o toque (a lista diz que está vazia).
  const escolhido=STATUS_POR_CIDADE[chaveDoStatus()];
  if(escolhido==='been'||escolhido==='want')curCityStatus=escolhido;
  else{
    if(curCityStatus!=='been'&&curCityStatus!=='want')curCityStatus=fui?'been':'want';
    if(curCityStatus==='been'&&!fui)curCityStatus='want';
    if(curCityStatus==='want'&&!quero)curCityStatus='been';
  }
  box.className = 'cid-seg'; box.style.cssText = '';
  // Redesenho 06/11 (quadro Cidade): duas pílulas e o + no fim da linha.
  box.innerHTML = '<div class="cid-pilulas">'
    +'<button class="pil'+(curCityStatus==='been'?' on':'')+'" onclick="setCityStatus(\'been\')">Fui<i>'+fui+'</i></button>'
    +'<button class="pil'+(curCityStatus==='want'?' on':'')+'" onclick="setCityStatus(\'want\')">Quero ir<i>'+quero+'</i></button>'
    +'<button class="pil-mais" onclick="addSpotToCurrentCity()" aria-label="Adicionar spot">'+icon('plus')+'</button></div>'
    +(cats.length>1?'<div class="cid-cats">'+[''].concat(cats).map(c=>
      '<button class="cid-cat'+(curCityCat===c?' on':'')+'" onclick="setCityCat(\''+c+'\')">'+(c?catLabel(c):'Tudo')+'</button>').join('')+'</div>':'');
}
// Spot sem foto na tela da cidade: busca a foto atual do lugar na hora e
// grava (healSpotPhoto). Antes só um preenchimento em segundo plano tentava,
// 6 por vez e de novo só depois de 3 dias — o Lucas via ícone no lugar da
// foto (05/10). Até 8 por tela, uma vez por spot nesta sessão.
const FOTO_NA_CIDADE_TENTADA=new Set();
// Quatro ao mesmo tempo, e cada foto entra na SUA linha assim que chega — sem
// esperar as outras nem redesenhar a lista (um de cada vez, com o redesenho
// no fim, eram 8 a 15 s de ícone na tela; o Lucas, 05/10).
function buscarFotosDaCidade(spots){
  const faltam=(spots||[]).filter(x=>x&&!x.photo_url&&!FOTO_NA_CIDADE_TENTADA.has(x.id)).slice(0,8);
  if(!faltam.length)return;
  faltam.forEach(x=>FOTO_NA_CIDADE_TENTADA.add(x.id));
  const fila=faltam.slice();
  const uma=async()=>{
    while(fila.length){
      const x=fila.shift();
      let url=null;
      try{url=await healSpotPhoto(x.id)}catch(e){}
      if(!url)continue;
      const box=document.querySelector('#cityBody [data-foto="'+x.id+'"]');
      if(box)box.innerHTML='<img src="'+escUrl(fotoNaLargura(url,220))+'" alt="" onerror="this.remove()" decoding="async" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">';
    }
  };
  for(let k=0;k<4;k++)uma();
}
function renderCityBody(){
  const b=document.getElementById('cityBody');
  const t=S.curTrip;if(!t||!S.curCity)return;
  renderCityStatusFilter();
  let spots=spotsDaCidadeNaCat();
  if(curCityStatus==='want')spots=spots.filter(sp=>!foiNoSpot(sp));
  else if(curCityStatus==='been')spots=spots.filter(foiNoSpot);
  if(curCityCat==='experience'&&curCitySubcat){
    spots=curCitySubcat==='__sem__'?spots.filter(s=>!subcatsDe(s.subcategory).length):spots.filter(s=>temSubcat(s.subcategory,curCitySubcat));
  }
  if(!spots.length){
    // Filtro escolhido sem nada (11/10): diz QUAL filtro está vazio.
    const vazioDoFiltro=!curCitySubcat&&spotsDaCidade().length&&(curCityStatus==='want'||curCityStatus==='been');
    const tit=vazioDoFiltro?(curCityStatus==='want'?'Nenhum Quero ir aqui':'Nenhum Fui aqui'):'Nenhum spot aqui';
    b.innerHTML=`<div class="empty-state" style="padding:40px 24px"><div class="ei">${catIcon(curCityCat)}</div><h3>${tit}</h3><p>${curCitySubcat?'Nenhuma experiência desse tipo nesta cidade.':'Toca no + para adicionar'}</p></div>`;return}
  let h='';
  spots.forEach(s=>{
    const bc=s.category==='food'?'bar-food':s.category==='hotel'?'bar-hotel':'bar-experience';
    const dot=s.status==='been'?'dot-been':'dot-want';
    const tag=spotTag(s);
    const thumb=s.photo_url?`<div class="place-thumb"><img src="${escUrl(fotoNaLargura(s.photo_url,220))}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" onerror="onSpotPhotoError(this,'${esc(s.id)}','${catSegura(s.category)}')"></div>`:`<div class="place-thumb" data-foto="${esc(s.id)}">${catIcon(s.category)}</div>`;
    // Desenho 5a: o status sai da direita e vira a 1ª palavra da linha 2,
    // antes da nota. O nome ganha a largura toda.
    const nota=(foiNoSpot(s)?(s.my_review||s.my_note):(s.my_note||s.my_review))||'';
    // Desenho c2: o status sai da linha (o segmentado já diz). Fica a nota e a
    // frase (Fui) ou de quem veio a dica (Quero ir).
    const dica=s.status==='want'&&nomeDeQuemIndicou(s)?'dica de '+nomeDeQuemIndicou(s):'';
    const st=s.status==='skip'?'<span class="st-quero">Não recomendo</span>'
      :(s.status==='been'&&s.my_rating?'<span class="st-fui">'+esc(fmtRating(s.my_rating))+'★</span>':(dica?'<span class="st-fui">'+esc(dica)+'</span>':''));
    const estrelas='';
    // Redesenho 06/11 (quadro Cidade): linha 2 = tipo · dica/frase; a nota
    // vai pra direita, grande e condensada. Não recomendo também na direita.
    const meta=[spotTag(s),dica||nota].filter(Boolean).join(' · ');
    const dir=s.status==='skip'?'<span class="cid-nr">Não recomendo</span>'
      :(s.status==='been'&&s.my_rating?'<span class="cid-nota">'+icon('star')+esc(fmtRating(s.my_rating))+'</span>':'');
    h+=`<div class="cid-row" onclick="openPlace('${esc(s.id)}','city')">${thumb}<div class="cid-txt"><div class="cid-nome">${esc(s.name)}</div>${meta?'<div class="cid-linha">'+esc(meta)+'</div>':''}</div>${dir}</div>`;
  });
  b.innerHTML=h;
  buscarFotosDaCidade(spots);
}
// Dentro da tela da cidade a categoria já é sabida (a aba ativa) — mesma
// lógica de antes, só que agora sem ambiguidade (a tela mostra 1 cidade só).
function addSpotToCurrentCity(){
  S.addTrip=S.curTrip;S.addCat=null;
  resetSearchSheet();
  document.getElementById('ov-search').classList.add('show');avisarSeTemJanela();
}
