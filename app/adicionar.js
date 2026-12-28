// ═══ ADICIONAR SPOT ═══ (separado do index.html em 14/12/2026)
// Escolher o lugar, a folha de adicionar (Quero ir | Fui, nota, sua foto)
// e o salvar. Só define funções e variáveis: quem chama é o script principal.
async function pickPlace(p){
  // Fluxo do + : a viagem ainda nao existe neste ponto e sai do lugar.
  if(!S.addTrip){
    const viagem=await viagemParaOLugar(p,true);
    if(!viagem){
      // Nem o endereco diz o pais: ai nao da pra decidir sem chutar.
      S.explorePick=p;S.explorePickCat=S.addCat;S.explorePickStatus=null;
      closeOv('ov-search');
      abrirEscolhaDeViagem();
      return;
    }
    S.addTrip=viagem;S.addTripAuto=true;
    // Viagem recem-decidida a partir do proprio lugar: nao ha pais pra
    // conferir contra, os dois vem da mesma fonte.
    S.selPlace=p;resetNoteSheet();nextOv('ov-search','ov-note');
    return;
  }
  S.addTripAuto=false;
  // ── Sanity check: does the place's country match the trip's country? ──
  // So faz sentido comparar pais com pais. Viagem pode se chamar pela cidade
  // ("Paris"), e ai a comparacao contra "França" acusava troca de pais que
  // nao existe — era o alerta pulando no meio de adicionar lugar de amigo.
  const tripCountry=(S.addTrip&&S.addTrip.destinations&&S.addTrip.destinations[0])||S.addTrip?.name||'';
  const viagemEhPais=COUNTRIES.some(c=>c.name===tripCountry);
  if(p.country&&tripCountry&&viagemEhPais&&p.country!==tripCountry){
    S.pendingPlace=p;
    showCountryMismatch(p.country,tripCountry);
    return;
  }
  S.selPlace=p;resetNoteSheet();nextOv('ov-search','ov-note');
}
// ── Country mismatch handling ──
function showCountryMismatch(placeCountry,tripCountry){
  document.getElementById('cmText').innerHTML=`Esse lugar fica em <strong>${esc(placeCountry)}</strong>, e não em <strong>${esc(tripCountry)}</strong>.`;
  // Does a trip for the correct country already exist?
  const existing=S.trips.find(t=>!ehCasa(t)&&((t.destinations&&t.destinations[0])||t.name)===placeCountry);
  const btn=document.getElementById('cmMoveBtn');
  if(existing){
    btn.textContent='Adicionar em '+placeCountry;
    btn.onclick=()=>moveToCorrectCountry(existing,false);
  }else{
    btn.textContent='Criar viagem de '+placeCountry;
    btn.onclick=()=>moveToCorrectCountry(null,true);
  }
  closeOv('ov-search');
  setTimeout(()=>{document.getElementById('ov-mismatch').classList.add('show');avisarSeTemJanela()},220);
}
async function moveToCorrectCountry(existingTrip,createNew){
  const p=S.pendingPlace;if(!p)return;
  let trip=existingTrip;
  if(createNew){
    if(!viagensCarregadas())return;
    const country=p.country;
    const{data,error}=await dbInsert('trips',Object.assign({user_id:S.user.id,name:country,destinations:[country],dates:'',status:'planning'},privadaSeMontando()));
    if(error||!data){toast('Erro ao criar viagem','');return}
    data._spots=[];S.trips.unshift(data);trip=data;marcarViagemNova(data);
  }
  // Set the add target to the correct trip and proceed to note
  S.addTrip=trip;S.selPlace=p;S.pendingPlace=null;
  resetNoteSheet();
  closeOv('ov-mismatch');
  setTimeout(()=>{document.getElementById('ov-note').classList.add('show');avisarSeTemJanela()},220);
}
function keepInThisTripAnyway(){
  // user insists — keep place in current trip
  const p=S.pendingPlace;if(!p)return;
  S.selPlace=p;S.pendingPlace=null;
  resetNoteSheet();
  closeOv('ov-mismatch');
  setTimeout(()=>{document.getElementById('ov-note').classList.add('show');avisarSeTemJanela()},220);
}
let addStatus='want',addRating=0;
function setSpotStatus(s){
  addStatus=s;
  document.getElementById('stWant').classList.toggle('active',s==='want');
  {const seg=document.getElementById('adStatus');if(seg)seg.dataset.v=s}
  document.getElementById('stBeen').classList.toggle('active',s==='been');
  // Show rating only when "já fui"
  document.getElementById('ratingRow').style.display=(s==='been')?'block':'none';
  atualizarBotaoSalvar();
}
function setAddRating(base,ev){
  const v=notaDoToque(base,ev);
  addRating=(addRating===v?0:v);
  pintarEstrelas('#addStars',addRating);
  atualizarBotaoSalvar();
}
// O botao diz POR QUE nao dá pra salvar, em vez de so ficar apagado. Botao
// desabilitado sem explicacao e a forma mais rapida de fazer alguem achar que
// o app travou — que e exatamente o que aconteceu com o "Criando...".
function atualizarBotaoSalvar(){
  // 19/10 (o Lucas): Fui NÃO exige nota na hora. "Estava com a namorada,
  // lembrei de marcar o restaurante antes de acabar; adiciono como fui e
  // avalio depois." A nota é opcional aqui e entra pela ficha quando quiser.
  ['saveSpotBtn','saveAndAddBtn'].forEach(id=>{
    const b=document.getElementById(id);
    if(!b)return;
    b.style.opacity='';
    b.style.pointerEvents='';
  });
  const b=document.getElementById('saveSpotBtn');
  if(b)b.textContent='Salvar spot';
}
// Subcategoria escolhida na ficha de adicionar. Começa no palpite vindo dos
// types do Places (o usuário só confirma) e '' quando o Google não deu pista.
let addSubcat='';
function renderSubcatChips(){
  const box=document.getElementById('subcatChips');
  box.innerHTML=EXP_SUBCATS.map(s=>
    `<button class="subcat-chip${temSubcat(addSubcat,s.key)?' on':''}" onclick="pickAddSubcat('${s.key}')">${icon(s.ic)} ${esc(s.label)}</button>`
  ).join('');
}
// Tocar na que já está marcada desmarca — subcategoria é opcional.
// Alterna DENTRO da seleção: marcar um não desmarca os outros.
function pickAddSubcat(k){
  const atuais=subcatsDe(addSubcat);
  addSubcat=subcatsPara(atuais.includes(k)?atuais.filter(x=>x!==k):atuais.concat(k));
  renderSubcatChips();
}
function pintarCatDaNota(){
  addSubcat=subcatsPara((S.addCat==='experience'&&S.selPlace&&S.selPlace.subcat)||'');
  // 14/12: categoria e subcategoria saíram da folha (ficam com o Google e
  // mudam na ficha). O palpite de subcategoria continua indo junto pro banco.
  document.getElementById('subcatRow').style.display='none';
}
function escolherCatDaNota(id){
  if(!id||id===S.addCat)return;
  S.addCat=id;S.addCatTrocada=true;pintarCatDaNota();
}
function trocarCatDaNota(){escolherCatDaNota(S.addCat==='food'?'hotel':'food')}
// ═══ SUA FOTO NO SPOT (28/09) ═══
// "Quero colocar a foto do prato." Opcional, na mesma folha da nota — vale
// pro + e pro check-in, que caem aqui. A foto só sobe quando a pessoa salva:
// desistir no meio não deixa arquivo órfão no armazenamento.
let NOTA_FOTO=null;
function onNoteFotoChosen(input){
  const file=input.files&&input.files[0];if(!file)return;
  input.value='';
  openCropper(file,'spot',cortada=>{
    NOTA_FOTO=cortada;
    // A sua entra na frente das do Google: é ela que vira a capa do spot.
    pintarFotosDaFolha([URL.createObjectURL(cortada)].concat(fotosDoLugarEscolhido(S.selPlace)));
    document.getElementById('noteFotoBtn').textContent='Trocar sua foto';
  });
}
// ═══ CABEÇA DA FOLHA (14/12/2026) ═══
// As fotos do lugar no topo, pra pessoa ter certeza de que é esse antes de
// salvar ("rodar as fotos pra identificar se é esse mesmo"). A capa do spot
// continua sendo a primeira do Google, ou a sua se ela puser.
// Custo: foto do Google é o maior gasto. Só a primeira carrega ao abrir; as
// outras, quando a pessoa arrasta. Quem não arrasta custa o mesmo que antes.
const FOTOS_NA_FOLHA=5;
// Os endereços das fotos de um lugar do Google, no mesmo formato da capa
// (placePhotoUrl). Montar o endereço não custa nada: só baixar a foto custa.
function fotosDoGoogle(g){
  return((g&&g.photos)||[]).slice(0,FOTOS_NA_FOLHA).map(ph=>placePhotoUrl({photos:[ph]},800)).filter(Boolean);
}
// Bairro do lugar, pelo que o Google diz (nunca adivinhado do texto).
function bairroDosComponentes(comps){
  const de=t=>((comps||[]).find(c=>(c.types||[]).includes(t))||{}).longText||'';
  return de('neighborhood')||de('sublocality_level_1')||de('sublocality')||'';
}
function fotosDoLugarEscolhido(p){
  if(!p)return[];
  const lista=(Array.isArray(p.fotos)&&p.fotos.length?p.fotos:[p.photo_url]).filter(Boolean);
  return[...new Set(lista)].slice(0,FOTOS_NA_FOLHA);
}
// Bairro e cidade: "Pinheiros, São Paulo". Sem bairro, só a cidade; sem as
// duas, o endereço que veio (melhor que nada pra reconhecer o lugar).
function ondeFicaOLugar(p){
  const partes=[p.bairro,p.city].filter(Boolean).filter((x,i,a)=>a.findIndex(y=>normName(y)===normName(x))===i);
  return partes.length?partes.join(', '):(p.meta||p.address||'');
}
function preencherCabecaDaFolha(p){
  document.getElementById('selName').textContent=p.name||'';
  document.getElementById('selMeta').textContent=ondeFicaOLugar(p);
  pintarFotosDaFolha(fotosDoLugarEscolhido(p));
}
function pintarFotosDaFolha(urls){
  const box=document.getElementById('adFotos'),trilho=document.getElementById('adTrilho'),pontos=document.getElementById('adPontos');
  if(!box||!trilho)return;
  box.classList.remove('pronta');
  box.classList.toggle('vazia',!urls.length);
  trilho.innerHTML='';pontos.innerHTML='';
  trilho.scrollLeft=0;
  urls.forEach((u,i)=>{
    const img=document.createElement('img');
    img.alt='';img.decoding='async';img.dataset.src=u;
    img.addEventListener('load',()=>{img.classList.add('ok');if(img===trilho.firstElementChild)box.classList.add('pronta')});
    // Foto morta sai do carrossel em vez de deixar um quadro vazio.
    img.addEventListener('error',()=>{img.remove();arrumarPontosDaFolha()});
    trilho.appendChild(img);
  });
  arrumarPontosDaFolha();
  carregarFotoDaFolha(0);
}
function carregarFotoDaFolha(i){
  const img=document.getElementById('adTrilho').children[i];
  if(img&&!img.src&&img.dataset.src)img.src=img.dataset.src;
}
function arrumarPontosDaFolha(){
  const box=document.getElementById('adFotos'),trilho=document.getElementById('adTrilho'),pontos=document.getElementById('adPontos');
  const n=trilho.children.length;
  if(!n){box.classList.add('vazia');pontos.innerHTML='';return}
  pontos.innerHTML=n>1?'<i></i>'.repeat(n):'';
  marcarPontoDaFolha();
}
function marcarPontoDaFolha(){
  const trilho=document.getElementById('adTrilho');
  const i=Math.round(trilho.scrollLeft/(trilho.clientWidth||1));
  document.querySelectorAll('#adPontos i').forEach((x,j)=>x.classList.toggle('on',j===i));
  return i;
}
// Ligado uma vez, no primeiro uso: arrastou = carrega a da vez e a próxima.
function ouvirCarrosselDaFolha(){
  const trilho=document.getElementById('adTrilho');
  if(!trilho||trilho.dataset.ouvindo)return;
  trilho.dataset.ouvindo='1';
  trilho.addEventListener('scroll',()=>{const i=marcarPontoDaFolha();carregarFotoDaFolha(i);carregarFotoDaFolha(i+1)},{passive:true});
}
function resetNoteSheet(){
  ouvirCarrosselDaFolha();
  S.addCatTrocada=false;
  addStatus='want';addRating=0;
  NOTA_FOTO=null;
  {const b=document.getElementById('noteFotoBtn');if(b)b.textContent='Sua foto'}
  preencherCabecaDaFolha(S.selPlace||{});
  // A fileira tem que apagar junto: sem isto a nota do spot anterior fica
  // acesa na folha do proximo.
  pintarEstrelas('#addStars',0);
  setTimeout(atualizarBotaoSalvar,0);
  pintarCatDaNota();
  document.getElementById('stWant').classList.add('active');
  document.getElementById('stBeen').classList.remove('active');
  {const seg=document.getElementById('adStatus');if(seg)seg.dataset.v='want'}
  document.getElementById('ratingRow').style.display='none';
  const nf=document.getElementById('noteField');nf.value='';nf.classList.remove('error');
  // 06/10: lugar que já é Fui abre a folha já em Fui, com a nota dele —
  // abrir em Quero ir convidava a rebaixar sem querer.
  const ja=S.selPlace&&meuSpotIgual(S.selPlace.name,S.selPlace.city||'');
  if(ja&&ja.status==='been'){
    setSpotStatus('been');
    addRating=Number(ja.my_rating)||0;pintarEstrelas('#addStars',addRating);atualizarBotaoSalvar();
  }
}
// ═══ CRITERIO DE CIDADE ═══
// A cidade e o MUNICIPIO: a menor unidade administrativa que o Google
// reconhece. locality -> adm2 -> adm1, e mais nada.
//
// Aqui existia uma regra que juntava os distritos de Toquio: se a divisao do
// lugar batia com a cidade da viagem, o distrito virava a cidade. Ela morreu,
// por dois motivos.
//
// O primeiro: nao ha sinal que a sustente. Testei quatro caminhos pra separar
// "Shibuya e bairro de Toquio" de "Braganca e cidade vizinha de Sao Paulo":
// os types do Google (identicos nos dois), perguntar se a divisao e uma
// locality (Toquio e Seul nao sao), a presenca de adm2, e conter o ponto no
// viewport da cidade maior. O geometrico chegou perto e falhou — o viewport e
// uma CAIXA retangular, entao Guarulhos cai dentro da de Sao Paulo e Hakone
// dentro da de Toquio, a 80 km. Nenhum separa os dois casos, porque a
// diferenca nao e estrutural: e cultural.
//
// O segundo, que decide: juntar e que estava errado. Quem mora em Toquio diz
// "vou em Shibuya", e se queixaria de ver os 23 distritos virarem um nome so
// pelo mesmo motivo que a queixa sobre Braganca virar Sao Paulo.
//
// O que se perde e "Toquio" como nome de cidade. O que se ganha e a mesma
// regra valendo no Brasil, no Japao e na Turquia, sem lugar privilegiado. E o
// contexto nao some: a VIAGEM continua sendo Toquio, com os distritos dentro.
async function resolverCidadeDoSpot(p,trip){
  // Salvar o spot nao pode depender do Google responder: o prazo devolve o
  // nome cru e a gravacao segue.
  const bruto=p.city||'';
  return comPrazo(canonizarCidade(bruto,p.country||''),3000,bruto);
}async function saveSpot(addAnother){
  // Fui sem nota pode (19/10): a avaliação vem depois, pela ficha. A nota não
  // trava mais o salvar.
  const note=document.getElementById('noteField').value.trim(); // optional now
  // Mesmo filtro do comentário: a nota vai ser lida pelos amigos.
  if(textoBarrado(note)){avisarConteudoBarrado();return}
  // 06/10: com a carga de viagens falhando, o spot não tem viagem certa onde cair.
  if(!viagensCarregadas())return;
  const btn=document.getElementById('saveSpotBtn'),btn2=document.getElementById('saveAndAddBtn');
  btn.disabled=true;btn2.disabled=true;
  (addAnother?btn2:btn).textContent='Salvando...';
  progressoNoBotao(addAnother?btn2:btn,'enche'); // o botão vira a barra de progresso (20/12)
  const p=S.selPlace;
  // 06/10: viagem deduzida do lugar (não escolhida) decide de novo com o
  // status final — Fui não cai na próxima viagem, Quero ir prefere ela.
  if(S.addTrip&&S.addTripAuto&&!S.addTrip.__pendente&&!ehCasa(S.addTrip)){
    const pais=p.country||paisDoEndereco(p.address||p.meta||'')||(S.addTrip.destinations||[])[0]||'';
    const melhor=await garantirViagem(p.city||'',pais,true,addStatus);
    if(melhor)S.addTrip=melhor;
  }
  if(S.addTrip&&S.addTrip.__pendente){
    const criada=await garantirViagem(S.addTrip.cidade,S.addTrip.pais,false,addStatus);
    if(!criada){
      toast('Não salvou','Confere a conexão e tenta de novo.','alert');
      progressoNoBotao(btn);progressoNoBotao(btn2);btn.textContent='Salvar spot';btn2.textContent='Salvar e adicionar outro';btn.disabled=false;btn2.disabled=false;
      return;
    }
    S.addTrip=criada;
  }
  // Lugar da cidade onde mora vai SEMPRE pra "Onde você mora", venha de onde
  // vier: adicionado de dentro da viagem "Brasil", do Explorar, de um amigo.
  // Cada entrada decidia a viagem do seu jeito, e São Paulo ficava metade em
  // cada lugar (28/09).
  // E o contrário: da tela de casa (ou de um "adicionar outro" depois dela),
  // o Rio não entra na linha escondida de São Paulo — vai pra viagem dele.
  // S.addTrip não muda: o próximo "adicionar outro" decide de novo.
  let t=S.addTrip,foiPraCasa=false;
  if(t&&!ehCasa(t)&&ehDaCasa(p.city,p.country||(t.destinations&&t.destinations[0])||'')){
    const casa=await viagemDeCasa(p.country||'');
    if(casa){t=casa;foiPraCasa=true}
  }else if(t&&ehCasa(t)&&p.city&&!ehDaCasa(p.city,p.country||'')){
    const outra=await garantirViagem(p.city,p.country||'');
    if(outra&&!ehCasa(outra))t=outra;
  }
  // Canoniza antes de gravar: o banco passa a guardar um nome só por cidade,
  // e todo o resto do app (cards, contagem, foto) enxerga esse nome.
  const cidade=await resolverCidadeDoSpot(p,t);
  // O texto vai pro campo do status, a mesma regra da ficha (campoDaFicha):
  // "Já fui" com texto gravava em my_note e aparecia como "Antes de ir".
  const rec={user_id:S.user.id,trip_id:t.id,name:p.name,category:S.addCat,my_note:addStatus==='want'?note:'',city:cidade,address:p.address||'',photo_url:p.photo_url||'',place_type:catLabel(S.addCat),rating_google:p.rating_google||'',status:addStatus,website_url:p.website_url||'',maps_url:p.maps_url||''};
  // Só faz sentido em experiência — nas outras categorias a coluna fica nula
  if(S.addCat==='experience'&&subcatsDe(addSubcat).length)rec.subcategory=subcatsPara(addSubcat);
  // O tipo do Google (029): é o que monta "O melhor de cada tipo".
  {const tp=tipoDoGoogle(p.primaryType,p.types);if(tp)rec.tipo=tp}
  if(p.phone)rec.phone=p.phone;
  if(addStatus!=='want'&&note)rec.my_review=note;
  // Coordenada (023). Vai junto dos outros opcionais: se a migração ainda não
  // rodou, o insert retenta sem ela e o spot é salvo do mesmo jeito.
  if(p.lat!=null&&p.lng!=null){rec.lat=p.lat;rec.lng=p.lng}
  // Origem da dica e linha de serviço (024), mesma regra dos opcionais.
  if(p.from_user_id)rec.from_user_id=p.from_user_id;
  if(p.price_level!=null)rec.price_level=p.price_level;
  if(p.opening_hours)rec.opening_hours=p.opening_hours;
  // Credito do autor da foto (exigencia do Google). Vai como coluna
  // opcional: se a migracao 017 ainda nao rodou, o insert retenta sem ele.
  // Foto da própria pessoa passa na frente da do Google, e sem o crédito
  // do Google (a foto não é de ninguém de lá). Se o envio falhar, o spot
  // salva com a foto do Google — perder a foto é melhor que perder o spot.
  let fotoPropria='';
  if(NOTA_FOTO){
    try{fotoPropria=await uploadToStorage(NOTA_FOTO,'spot')||''}catch(e){fotoPropria=''}
    if(fotoPropria)rec.photo_url=fotoPropria;
    else toast('Foto não enviada','O spot foi salvo com a foto do Google.','alert');
  }
  if(!fotoPropria&&p.photo_author&&p.photo_author.nome){
    rec.photo_author=p.photo_author.nome;
    if(p.photo_author.url)rec.photo_author_url=p.photo_author.url;
  }
  // Nota opcional: sem estrela, grava null (não 0, que parecia nota péssima) —
  // mesma convenção da ficha (rateStar). A pessoa avalia depois.
  if(addStatus==='been')rec.my_rating=addRating>0?addRating:null;
  // UM spot por lugar (feedback da Chu, 01/10): Alexanderplatz salvo três
  // vezes, e "Quero ir" + "Fui" do mesmo lugar viravam dois registros. Se o
  // lugar já está na lista, ATUALIZA o que existe — status, nota, frase —
  // em vez de criar outro.
  const existente=meuSpotIgual(p.name,cidade,{lat:p.lat,lng:p.lng,address:p.address});
  let data=null,error=null,atualizou=false;
  if(existente){
    // 06/10: re-salvar como Quero ir um lugar que já é Fui/Não recomendo não
    // rebaixa — só acrescenta a frase. Subir de Quero ir pra Fui continua.
    const rebaixaria=addStatus==='want'&&(existente.status==='been'||existente.status==='skip');
    const patch=rebaixaria?{}:{status:addStatus};
    // Só grava a nota quando a pessoa de fato deu uma aqui — sem estrela não
    // apaga a que o lugar já tinha (ela pode estar só promovendo pra Fui).
    if(addStatus==='been'){if(addRating>0)patch.my_rating=addRating;if(note)patch.my_review=note}
    else if(note)patch[rebaixaria?'my_review':'my_note']=note;
    if(fotoPropria)patch.photo_url=fotoPropria;
    const r=Object.keys(patch).length?await dbUpdate('spots',existente.id,patch):null;
    if(r&&r.error)error=r.error;
    else{Object.assign(existente,patch);data=existente;atualizou=true}
  }else ({data,error}=await dbInsert('spots',rec));
  // A coluna subcategory vem da migração 009. Se ela ainda não foi rodada, o
  // Postgres recusa o insert INTEIRO por causa de uma coluna desconhecida — e
  // o spot não seria salvo. Retenta sem ela: perder a subcategoria é bem
  // melhor que perder o spot. Mesmo espírito da cascata do createTrip.
  // Colunas que vêm de migração: se ela ainda não rodou, o Postgres recusa o
  // insert INTEIRO por causa de uma coluna desconhecida e o spot não seria
  // salvo. Retenta sem os opcionais — perder o campo é melhor que perder o spot.
  // Só quando o banco disse "coluna desconhecida" (09/10): retentar em falha de
  // rede duplicava o spot quando o 1º insert tinha entrado e só a resposta se
  // perdeu — e a cópia vinha sem coordenada nem tipo.
  const colunaDesconhecida=error&&error!==ERRO_REDE&&/42703|PGRST204/.test(String(error.code||'')+' '+String(error.message||''));
  if(!atualizou&&!existente&&colunaDesconhecida&&(rec.subcategory||rec.phone||rec.photo_author||rec.lat!=null
             ||rec.from_user_id||rec.price_level!=null||rec.opening_hours)){
    console.warn('insert sem colunas opcionais (migração 009/010/023/024 ainda não rodou?)');
    delete rec.subcategory;delete rec.phone;delete rec.photo_author;delete rec.photo_author_url;
    delete rec.lat;delete rec.lng;
    delete rec.from_user_id;delete rec.price_level;delete rec.opening_hours;delete rec.tipo;
    ({data,error}=await dbInsert('spots',rec));
  }
  if(!error&&data){
    // ✓ Salvo no próprio botão, um instante antes de a folha fechar.
    await progressoNoBotao(addAnother?btn2:btn,'feito');
    if(!atualizou){if(!t._spots)t._spots=[];t._spots.push(data)}
    // spot_fotos (a foto da nota entra no carrossel) vai POR TRÁS: não precisa
    // dela pra confirmar, e falhar não desfaz o spot. A foto já está em
    // rec.photo_url, então o spot aparece com ela mesmo sem esta linha.
    if(fotoPropria&&data.id){
      dbInsert('spot_fotos',{spot_id:data.id,url:fotoPropria}).then(()=>FOTOS_SUAS.delete(data.id)).catch(()=>{});
    }
    // O backfill de Instagram/foto deste spot é o primeiro quando o loadDashboard rodar.
    spotPrioritario=data.id;
    if(addAnother){
      if(atualizou)toast('Já estava na sua lista','Agora em '+({been:'Fui',want:'Quero ir',skip:'Não recomendo'}[data.status||addStatus]||'Quero ir')+' · '+p.name,'check');
      else toast(foiPraCasa?'Salvo em Onde você mora':(t!==S.addTrip?'Salvo em '+t.name:'Spot salvo'),note?`"${p.name} · ${note}"`:p.name,'check');
    }
    if(S.curTrip?.id===t.id){
      S.curTrip._spots=t._spots;
      // O card de cidade na tela da viagem SEMPRE e redesenhado, mesmo escondido.
      renderTripBody();
      if(document.getElementById('city').classList.contains('active')){updateCityHeader();renderCityBody()}
    }
    // ═══ SALVAR INSTANTÂNEO (23/10, trava que o Jezler sentiu) ═══
    // O spot já está gravado e já entrou na lista local (t._spots acima). A
    // confirmação — ficha + faixa verde, ou reabrir a busca — acontece JÁ,
    // sem esperar o loadDashboard (que rebusca TUDO do banco em Oregon, 1-2s).
    // O loadDashboard roda POR TRÁS, só pra reconciliar e disparar os backfills.
    if(lsEsperaNovo()){
      closeOv('ov-note');
      lsEntrouNovo(data).then(()=>{if(addAnother&&telaAtual()==='lista')lsAbrirPor()});
    }else if(addAnother){
      // Mesma viagem e categoria — só reabre a busca (colar lista, um a um).
      closeOv('ov-note');
      S.addCat=null;
      setTimeout(()=>{
        resetSearchSheet();
        document.getElementById('ov-search').classList.add('show');avisarSeTemJanela();
      },220);
    }else{
      closeOv('ov-note');
      // Depois de "Salvar spot": a ficha do spot salvo com a faixa verde.
      const tela=document.querySelector('.screen.active');
      let origem=tela&&['city','profile','explore','list','dashboard','hotspots'].includes(tela.id)?tela.id:'trip';
      if(tela&&(tela.id==='listas'||tela.id==='lista')){telaAntesDaFicha=tela.id;origem='amigo'}
      if(tela&&['friends','friend','atividade','friendCity'].includes(tela.id)){telaAntesDaFicha=tela.id;origem='amigo'}
      const salvo=(S.trips||[]).reduce((a,v)=>a||(v._spots||[]).find(x=>x.id===data.id),null)||data;
      openPlace(salvo.id,origem);
      mostrarFaixaSalvo(salvo.status||addStatus,salvo);
      // 10c: 1º spot com Fui num país → "passou por outras cidades?"
      cvTalvezPerguntar(salvo);
    }
    // Recarga por trás: o loadDashboard troca S.trips por objetos novos, então
    // reconcilia a viagem aberta pra ela não ficar apontando pro objeto velho.
    Promise.resolve(loadDashboard()).then(()=>{
      if(S.curTrip){
        const novo=S.trips.find(x=>x.id===S.curTrip.id);
        if(novo&&novo!==S.curTrip){S.curTrip=novo;
          try{renderTripBody()}catch(e){}
          if(document.getElementById('city').classList.contains('active')){try{updateCityHeader();renderCityBody()}catch(e){}}}
      }
    }).catch(()=>{});
  }else{await desfazerViagemCriadaAgora(t);toast('Não salvou',textoDaFalhaAoSalvar(null),'alert')} // 06/10: era a mensagem crua do banco
  progressoNoBotao(btn);progressoNoBotao(btn2);btn.textContent='Salvar spot';btn2.textContent='Salvar e adicionar outro';btn.disabled=false;btn2.disabled=false;
}
