// SpotAI: a busca com IA em conversa (tela cheia, histórico na conta).
// Saiu do index.html em 12/12/2026 sem mudar nada (ver "Dívida técnica" no
// CLAUDE.md). Script clássico: as funções e constantes daqui são globais como
// eram, e o index.html carrega este arquivo ANTES do script principal. Aqui só
// há definições; nada roda ao carregar.
// ═══ BUSCA COM IA (19/11, combinado com o Lucas) ═══
// Um campo só, o do Explorar. Enquanto a pessoa digita, as sugestões de
// sempre (país, cidade, bairro, restaurante pelo nome, spots seus e dos
// amigos) aparecem na hora, sem IA. A IA só entra quando o texto é um PEDIDO
// com condição ("japonês no Itaim até 100", "trilha perto de São Paulo"): aí a
// linha "Buscar com IA" aparece no topo, e o Enter também vai pra ela. Nome de
// lugar ("Japão", "Barbacoa") nunca passa pela IA.
const BIA={novo:false,novoVisto:false,ligado:null,deles:[],turnos:[],hist:null,histOk:null,tela:'',vaiPro:''};
function biaConferir(){
  biaConferirNovo();
  if(BIA.ligado!==null)return;
  BIA.ligado=false;
  fetch('/api/busca-ia').then(r=>r.ok?r.json():null).then(d=>{BIA.ligado=!!(d&&d.ligado);
    // 08/12: com a IA ligada, a barra pode virar "Pergunte ao SpotAI" (site e casca).
    document.body.classList.toggle('tem-spotai',BIA.ligado);if(BIA.ligado)avisarTelaAtual(telaAtual());
    // a resposta chega depois do 1º toque no campo: repinta pra os exemplos aparecerem
    if(BIA.ligado&&document.activeElement===document.getElementById('exploreCitySearch'))pintarSugestoes()}).catch(()=>{});
}
// O SPOTAI QUE CONVERSA (15/12, /api/spotai; pra todos desde 16/12). O
// servidor diz se está ligado; sem ele, segue o /api/busca-ia de antes.
async function biaConferirNovo(){
  if(BIA.novoVisto||!S.user)return;
  BIA.novoVisto=true;
  try{
    const tk=await ensureToken();if(!tk){BIA.novoVisto=false;return}
    const r=await fetch('/api/spotai',{headers:{'Authorization':'Bearer '+tk}});
    const d=r.ok?await r.json():null;
    BIA.novo=!!(d&&d.novo);
  }catch(e){BIA.novoVisto=false}
}
// Pedido com condição: palavra de pedido ou preço. Só ter muitas palavras não
// basta: "Avenida Paulista São Paulo" é lugar.
const BIA_PALAVRAS=/(^|\s)(ate|r\$|reais|perto|pra|para|com|sem|bom|boa|bons|boas|barat\w*|car[oa]s?|melhor\w*|abert[oa]|aberto agora|date|romantic\w*|trabalhar|tranquil\w*|crianca\w*|famil\w*|vegan\w*|vegetarian\w*|domingo|sabado|sexta|noite|almoco|jantar|brunch|cafe da manha|trilha\w*|vista|rooftop|ao ar livre|fazer|onde|que|quero|algum\w*|lugar\w*)(\s|$)/;
function pareceDePedido(t){
  const n=normName(t);
  if(n.length<6)return false;
  const palavras=n.split(/\s+/).filter(Boolean);
  if(palavras.length<2)return false;
  if(/\d/.test(n)&&/(ate|r\$|reais|por pessoa)/.test(n))return true;
  return BIA_PALAVRAS.test(' '+n+' ');
}
function linhaDaIA(){
  const t=(SUG.texto||(document.getElementById('exploreCitySearch')||{}).value||'').trim();
  // 08/12: qualquer texto de 2+ palavras oferece o SpotAI (antes só pedido
  // com condição ou busca vazia, e "Padaria em Montevidéu" não oferecia).
  if(!BIA.ligado||t.split(/\s+/).filter(Boolean).length<2)return '';
  return '<button class="ex-sg bia-sg" onmousedown="event.preventDefault()" onclick="buscarComIA()">'
    +'<span class="ex-sg-foto ex-sg-ic bia-ic">'+icon('spark')+'</span>'
    +'<span class="ex-sg-txt"><b>Perguntar ao SpotAI</b><span>'+esc(t)+'</span></span></button>';
}
// (08/12: os exemplos "Peça do seu jeito" saíram do campo do Explorar. Pedir é
// no SpotAI, que tem as próprias sugestões na abertura — biaSugestoes.)
function aoEnterNoExplorar(){
  const t=((document.getElementById('exploreCitySearch')||{}).value||'').trim();
  if(BIA.ligado&&pareceDePedido(t)){buscarComIA();return}
  fecharSugestoes();runExplore();
}
// ═══ SPOTAI EM CONVERSA (08/12) ═══
// A busca com IA de sempre (/api/busca-ia) como UMA conversa: as perguntas e as
// respostas ficam em ordem, uma embaixo da outra (BIA.turnos), e cada pergunta
// nova leva as anteriores pro servidor, que entende "mais barato" ou "e no
// Itaim?" como continuação. A frase de cada resposta é montada AQUI, com o que
// voltou e com os spots dos amigos que já estão no aparelho: a IA não escreve
// texto nenhum, então não tem como inventar fato.
// Fechar a tela não perde nada: a conversa continua na memória e, a cada
// resposta, é guardada na conta (tabela spotai_conversas, migração 042) — o
// relógio do canto abre as anteriores. Tela cheia, com a barra de pergunta
// embaixo (estrutura do "Pierre AI"): o overlay é a área visível, então com o
// teclado aberto a barra encosta nele. A casca chama abrirSpotAI() pelo nome.
const BIA_MAX_TURNOS=20;      // por conversa (o banco recusa mais que isso)
const BIA_TABELA='spotai_conversas';
function biaAtual(){return BIA.turnos[BIA.turnos.length-1]||null}
function abrirSpotAI(){
  biaConferir();
  BIA.tela=telaAtual();
  showOv('ov-buscaia');
  // Com conversa em andamento, volta pra ela, no fim.
  BIA.vaiPro=BIA.turnos.length?'fim':'';
  biaPintar();
}
// Começa do zero (a de antes já está guardada).
function biaNova(){
  BIA.turnos=[];
  closeOv('ov-biahist');
  {const c=document.getElementById('biaCampo');if(c)c.value=''}
  biaPintar();
}
// Pergunta feita de DENTRO da conversa (barra, sugestão da abertura, continuar).
function biaPerguntar(texto){
  const c=document.getElementById('biaCampo');if(c)c.blur();
  buscarComIA(texto,true);
}
function biaDeNovo(){const u=biaAtual();if(u)buscarComIA(u.q,true)}
async function buscarComIA(texto,continua){
  const campo=document.getElementById('exploreCitySearch');
  const q=String(texto||(campo&&campo.value)||'').trim();if(q.length<3)return;
  fecharSugestoes();if(campo)campo.blur();
  // Vindo do campo do Explorar é conversa nova, aberta daquela aba.
  if(!continua){BIA.turnos=[];BIA.tela=telaAtual()}
  // Pergunta que falhou não fica na conversa: sai pra dar lugar à nova tentativa.
  {const u=biaAtual();if(u&&u.estado!=='pronto')BIA.turnos.pop()}
  if(BIA.turnos.length>=BIA_MAX_TURNOS)BIA.turnos.shift();
  const antes=BIA.turnos.map(x=>x.q).join(' · ').slice(-200);
  const turno={q,estado:'buscando',d:null};
  BIA.turnos.push(turno);
  showOv('ov-buscaia');BIA.vaiPro='ultimo';biaPintar();
  // Os amigos chegando no meio da resposta sendo escrita esperam ela acabar.
  plnSpotsDeles().then(l=>{BIA.deles=l||[];if(turno.estado==='pronto'){if(BIA.anim)BIA.repintar=true;else biaPintar()}}).catch(()=>{});
  const aq=window.__spotAqui||null;
  const cidade=(EXPLORE&&EXPLORE.city)||(S.profile&&S.profile.home_city)||'';
  let d=null,ok=false;
  if(BIA.novo){
    // A conversa vai inteira: o que a pessoa disse, o que o SpotAI respondeu e
    // os lugares que já mostrou (o servidor nunca repete nenhum).
    const conversa=BIA.turnos.slice(0,-1).filter(t=>t.estado==='pronto'&&t.d).slice(-8).map(t=>({q:t.q,texto:t.d.texto||'',pergunta:t.d.tipo==='pergunta',
      ids:(t.d.lugares||[]).map(x=>x.id).filter(Boolean),nomes:(t.d.lugares||[]).map(x=>x.nome).filter(Boolean)}));
    try{
      const tk=await ensureToken();
      const r=await comPrazo(fetch('/api/spotai',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},tk?{'Authorization':'Bearer '+tk}:{}),
        body:JSON.stringify(Object.assign({q,cidade,conversa},aq?{lat:aq.lat,lng:aq.lng}:{}))}),40000);
      d=await r.json().catch(()=>null);ok=r.ok;
      if(d&&d.tipo!=='pergunta'&&!Array.isArray(d.lugares))d.lugares=[];
      if(d&&d.tipo==='pergunta')d.lugares=[];
    }catch(e){}
    if(biaAtual()!==turno)return;
    if(d&&d.capped){turno.estado='teto';turno.teto=d.capped}
    else if(!ok||!d||!d.tipo)turno.estado='erro';
    else{turno.d=d;turno.estado='pronto';turno.anima=true}
    biaPintar();
    if(turno.estado==='pronto')biaGuardar();
    return;
  }
  try{
    const tk=await ensureToken();
    const r=await comPrazo(fetch('/api/busca-ia',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},tk?{'Authorization':'Bearer '+tk}:{}),
      body:JSON.stringify(Object.assign({q,cidade},antes?{antes}:{},aq?{lat:aq.lat,lng:aq.lng}:{}))}),30000);
    d=await r.json().catch(()=>null);ok=r.ok;
  }catch(e){}
  if(biaAtual()!==turno)return;          // a conversa mudou enquanto esperava
  if(d&&d.capped){turno.estado='teto';turno.teto=d.capped}
  else if(!ok||!d||!Array.isArray(d.lugares))turno.estado='erro';
  else{turno.d=d;turno.estado='pronto'}
  biaPintar();
  if(turno.estado==='pronto')biaGuardar();
}
function bairroDoEndereco(e){
  // "R. Tal, 123 - Itaim Bibi, São Paulo - SP, ..." → "Itaim Bibi"
  const m=/ - ([^,]+),/.exec(String(e||''));
  return m?m[1].trim():(cityOf({address:e})||'');
}
function biaPreco(x){
  const s=({'':'R$ ',BRL:'R$ ',USD:'US$ ',EUR:'€ ',GBP:'£ ',JPY:'¥ ',ARS:'AR$ '})[x.moeda||'']||(String(x.moeda).slice(0,3)+' ');
  const r=v=>s+Math.round(v);
  if(x.precoDe&&x.precoAte)return s+Math.round(x.precoDe)+'–'+Math.round(x.precoAte)+' por pessoa';
  if(x.precoDe)return 'A partir de '+r(x.precoDe)+' por pessoa';
  if(x.preco)return '$'.repeat(x.preco);
  return '';
}
// Os spots dos amigos que são este lugar: mesmo nome, e a cidade do spot
// dentro do endereço.
function biaDeles(x){
  return (BIA.deles||[]).filter(s=>mesmoLugar(s.name,x.nome)&&(!x.endereco||!cityOf(s)||normName(x.endereco).includes(normName(cityOf(s)))));
}
// "Ana foi · 5★" / "Rafa quer ir": o que os amigos têm desse lugar.
function biaAmigos(x){
  const la=biaDeles(x);
  if(!la.length)return '';
  const foi=la.filter(s=>s.status!=='want').sort((a,b)=>(Number(b.my_rating)||0)-(Number(a.my_rating)||0));
  if(foi.length){const s=foi[0],n=Number(s.my_rating)>0?' · '+fmtRating(s.my_rating)+'★':'';
    return plnPrimeiro(s.user_id)+(foi.length>1?' e mais '+(foi.length-1):'')+(foi.length>1?' foram':' foi')+n}
  return plnPrimeiro(la[0].user_id)+(la.length>1?' e mais '+(la.length-1):'')+(la.length>1?' querem ir':' quer ir');
}
// A ordem de uma resposta: primeiro onde algum amigo já FOI (na ordem do Google
// entre eles), depois o resto. Cada item leva quem foi.
function biaOrdem(d){
  const l=((d&&d.lugares)||[]).map(x=>({x,foi:biaDeles(x).filter(s=>s.status!=='want')}));
  return l.filter(o=>o.foi.length).concat(l.filter(o=>!o.foi.length));
}
// A frase da resposta. Em pedaços, pra o nome de gente (que é dado) não se
// misturar com o texto que o app em inglês traduz.
function biaFraseHTML(l){
  const n=l.length;
  if(!n)return '<span>Não achei nada com esse pedido. Tenta de outro jeito.</span>';
  let h='<span>'+(n===1?'Achei 1 lugar.':'Achei '+n+' lugares.')+'</span>';
  const com=l.filter(o=>o.foi.length),k=com.length;
  if(!k)return h;
  const quem=[...new Set(com.flatMap(o=>o.foi.map(s=>s.user_id)))];
  const nomes=quem.length===1?esc(plnPrimeiro(quem[0])):quem.length===2?esc(plnPrimeiro(quem[0])+' e '+plnPrimeiro(quem[1])):quem.length+' amigos';
  const um=quem.length===1;
  const resto=n===1?(um?'já foi lá.':'já foram lá.')
    :k===n?(um?'já foi em todos.':'já foram em todos.')
    :k===1?(um?'já foi em um deles, que vem primeiro.':'já foram em um deles, que vem primeiro.')
    :(um?'já foi em '+k+' deles, que vêm primeiro.':'já foram em '+k+' deles, que vêm primeiro.');
  return h+' <b>'+nomes+'</b> <span>'+resto+'</span>';
}
// Uma pergunta com a resposta dela. A ÚLTIMA mostra tudo e oferece como
// continuar; as de cima mostram os três primeiros lugares e "Ver os N".
const BIA_RESUMO=3;
function biaTurnoHTML(t,k,ultimo){
  const resp=m=>'<div class="bia-resp">'+biaPilha()+'<p>'+m+'</p></div>';
  let h='<div class="bia-turno"><div class="bia-eu"><span>'+esc(t.q)+'</span></div>';
  if(t.estado==='buscando')return h+'<div class="bia-resp" role="status" aria-label="Entendendo o pedido…">'+biaLogo('anda')+'</div></div>';
  // 22/12: o teto do app inteiro (capped:'mes') não é culpa de quem pergunta.
  if(t.estado==='teto')return h+resp('<span>'+(t.teto==='mes'?'O SpotAI chegou no limite do mês. A busca normal continua funcionando.':'Você usou todas as buscas com IA deste mês. A busca normal continua funcionando.')+'</span>')+'</div>';
  if(t.estado==='erro')return h+resp('<span>Não deu pra buscar agora. Confere a conexão e tenta de novo.</span>')+'<button class="btn-primario bia-de-novo" onclick="biaDeNovo()">Tentar de novo</button></div>';
  if(t.d&&t.d.tipo)return h+biaConversaHTML(t,k,ultimo)+'</div>';
  const d=t.d||{lugares:[],etiquetas:[]},ordem=biaOrdem(d);
  t.lista=ordem.map(o=>o.x);
  h+=resp(biaFraseHTML(ordem));
  if((d.etiquetas||[]).length)h+='<div class="bia-entendi">'+d.etiquetas.map(e=>esc(e)).join(' · ')+'</div>';
  const inteiro=ultimo||t.aberto||t.lista.length<=BIA_RESUMO;
  h+=(inteiro?t.lista:t.lista.slice(0,BIA_RESUMO)).map((x,i)=>{
    const tipo=(TIPO_ROTULO[x.tipo]||TIPO_EM_PT[x.tipo]||'');
    const meta=[tipo,bairroDoEndereco(x.endereco)].filter(Boolean).join(' · ');
    const preco=[biaPreco(x),x.nota?'★ '+fmtRating(x.nota):''].filter(Boolean).join(' · ');
    const am=biaAmigos(x),meu=meuSpotIgual(x.nome,cidadeDoEndereco(x.endereco||'')),eu=meu?(meu.status==='want'?'Você quer ir':'Você foi'):'';
    return '<button class="bia-linha" onclick="biaAbrir('+k+','+i+')"><span class="bia-foto"'+(x.foto?' style="background-image:'+esc(cssUrl(x.foto))+'"':'')+'></span>'
      +'<span class="bia-tx"><b>'+esc(x.nome)+'</b>'+(meta?'<span>'+esc(meta)+'</span>':'')+(preco?'<span class="bia-preco">'+esc(preco)+'</span>':'')
      +(am||eu?'<i class="bia-am">'+[eu,am].filter(Boolean).map(s=>'<em>'+esc(s)+'</em>').join(' · ')+'</i>':'')+'</span></button>';
  }).join('');
  if(!inteiro)h+='<button class="bia-vermais" onclick="biaVerTodos('+k+')">Ver os '+t.lista.length+'</button>';
  if(ultimo&&t.lista.length){
    // Continuar a conversa: no máximo duas sugestões, e só as que fazem sentido.
    const segue=[];
    if(d.categoria==='food')segue.push('Mais barato');
    if(window.__spotAqui)segue.push('Mais perto de mim');
    const ja=normName(BIA.turnos.map(x=>x.q).join(' '));
    for(let i=segue.length-1;i>=0;i--)if(ja.includes(normName(segue[i])))segue.splice(i,1);
    if(segue.length)h+='<div class="bia-segue">'+segue.map(s=>'<button onclick="biaPerguntar(this.dataset.q)" data-q="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>';
    h+='<p class="bia-pe">Lugares do Google, escolhidos pelo que você pediu.</p>';
  }
  return h+'</div>';
}
function biaVerTodos(k){const t=BIA.turnos[k];if(t){t.aberto=true;biaPintar()}}
function biaPintar(){
  const box=document.getElementById('biaCorpo');if(!box)return;
  const folha=box.closest('.bia-folha'),n=BIA.turnos.length;
  // Só a conversa é repintada: a barra de pergunta é fixa (repintar não apaga
  // o que a pessoa está escrevendo) e a rolagem não sai do lugar quando os
  // spots dos amigos chegam depois da resposta.
  biaParaAnimacao();
  const y=box.scrollTop,vai=BIA.vaiPro;BIA.vaiPro='';
  box.innerHTML=n?BIA.turnos.map((t,k)=>biaTurnoHTML(t,k,k===n-1)).join(''):biaInicioHTML();
  hydrateIcons(box);
  box.classList.toggle('bia-zero',!n);
  if(folha)folha.classList.toggle('em-conversa',!!n);
  biaFundo();
  if(!n){box.scrollTop=0;return}
  // A última pergunta ocupa pelo menos a tela: assim ela consegue subir até o
  // alto quando é feita, como em toda conversa, mesmo com resposta curta.
  const ult=box.lastElementChild,topo=parseFloat(getComputedStyle(box).paddingTop)||0;
  if(ult)ult.style.minHeight=Math.max(0,box.clientHeight-topo)+'px';
  box.scrollTop=vai==='ultimo'&&ult?ult.offsetTop-topo:vai==='fim'?box.scrollHeight:vai==='volta'?(BIA.yVolta||0):y;
  const tu=BIA.turnos[n-1];
  if(tu&&tu.anima&&ult){tu.anima=false;biaAnimar(ult)}
}
// ── Conversas guardadas na conta (migração 042). Fala direto com o banco, sem
// os ajudantes db*, porque aqui "a tabela ainda não existe" é resposta, não
// erro: o SpotAI segue funcionando, só sem histórico (BIA.histOk=false).
async function biaBanco(metodo,consulta,corpo){
  try{
    const r=await sbFetch('/rest/v1/'+BIA_TABELA+(consulta?'?'+consulta:''),Object.assign({method:metodo},corpo?{body:JSON.stringify(corpo)}:{}),
      {'Content-Type':'application/json','Prefer':'return=representation'});
    let dados=null;try{dados=await r.json()}catch(e){}
    if(r.status===404||(dados&&dados.code==='PGRST205'))BIA.histOk=false;
    else if(r.ok)BIA.histOk=true;
    return{ok:r.ok,dados};
  }catch(e){return{ok:false,dados:null}}
}
// Uma gravação por vez, em fila: duas respostas seguidas não criam duas conversas.
// O id fica na PRÓPRIA conversa (30/12): guardado solto, o de uma gravação que
// voltava depois de "Nova conversa" passava pra nova, que regravava a anterior.
function biaGuardar(){const conversa=BIA.turnos;BIA.fila=(BIA.fila||Promise.resolve()).then(()=>biaGuardarJa(conversa)).catch(()=>{})}
async function biaGuardarJa(conversa){
  if(BIA.histOk===false||!S.user)return;
  // A resposta que conversa (15/12) guarda também o texto, o tipo e as opções.
  const turnos=conversa.filter(t=>t.estado==='pronto'&&t.d).map(t=>({q:t.q,d:Object.assign({etiquetas:(t.d.etiquetas||[]).slice(0,4),categoria:t.d.categoria||'food',lugares:(t.d.lugares||[]).slice(0,15)},
    t.d.tipo?{tipo:t.d.tipo,texto:String(t.d.texto||'').slice(0,700),opcoes:(t.d.opcoes||[]).slice(0,4)}:{})}));
  if(!turnos.length)return;
  if(conversa.id){await biaBanco('PATCH','id=eq.'+encodeURIComponent(conversa.id),{turnos})}
  else{
    const r=await biaBanco('POST','',{titulo:turnos[0].q.slice(0,80),turnos});
    const linha=r.ok&&(Array.isArray(r.dados)?r.dados[0]:r.dados);
    if(linha&&linha.id)conversa.id=linha.id;
  }
  BIA.hist=null;
}
// O relógio: "Nova conversa" e as anteriores, da mais recente pra mais antiga.
async function biaAbrirHistorico(){
  const c=document.getElementById('biaCampo');if(c)c.blur();
  showOv('ov-biahist');biaPintarHistorico();
  if(BIA.histOk===false)return;
  const r=await biaBanco('GET','select=id,titulo,updated_at&order=updated_at.desc&limit=40');
  BIA.hist=r.ok&&Array.isArray(r.dados)?r.dados:(BIA.histOk===false?[]:null);
  BIA.histFalhou=!r.ok&&BIA.histOk!==false;
  biaPintarHistorico();
}
function biaPintarHistorico(){
  const box=document.getElementById('biaHistCorpo');if(!box)return;
  let h='<button class="bia-h-linha bia-h-nova" onclick="biaNova()">'+icon('plus')+'<b>Nova conversa</b></button>';
  const l=BIA.hist;
  if(BIA.histFalhou)h+='<p class="bia-h-vazio">Não carregou. Confere a conexão.</p>';
  else if(!l&&BIA.histOk!==false)h+=esqueleto('frase');
  else if(!l||!l.length)h+='<p class="bia-h-vazio">Suas conversas com o SpotAI aparecem aqui.</p>';
  else{
    h+=l.map((c,i)=>'<button class="bia-h-linha'+(c.id===BIA.turnos.id?' atual':'')+'" onclick="biaAbrirConversa('+i+')"><b>'+esc(c.titulo||'Conversa')+'</b><span>'+esc(timeAgo(c.updated_at))+'</span></button>').join('');
    h+='<button class="bia-h-apagar" onclick="biaApagarHistorico()">Apagar histórico</button>';
  }
  box.innerHTML=h;hydrateIcons(box);
}
async function biaAbrirConversa(i){
  const c=(BIA.hist||[])[i];if(!c)return;
  closeOv('ov-biahist');
  if(c.id===BIA.turnos.id&&BIA.turnos.length)return;
  const r=await biaBanco('GET','id=eq.'+encodeURIComponent(c.id)+'&select=id,turnos');
  const linha=r.ok&&Array.isArray(r.dados)&&r.dados[0];
  if(!linha||!Array.isArray(linha.turnos)){toast('Não carregou','Confere a conexão e tenta de novo.');return}
  BIA.turnos=linha.turnos.filter(t=>t&&t.q&&t.d&&Array.isArray(t.d.lugares)).slice(-BIA_MAX_TURNOS).map(t=>({q:String(t.q),estado:'pronto',d:t.d}));
  BIA.turnos.id=linha.id;
  BIA.vaiPro='fim';biaPintar();
  plnSpotsDeles().then(l=>{BIA.deles=l||[];biaPintar()}).catch(()=>{});
}
async function biaApagarHistorico(){
  if(!await confirmar('Apagar histórico?','Todas as suas conversas com o SpotAI saem da sua conta. Não dá pra desfazer.','Apagar'))return;
  const r=await biaBanco('DELETE','user_id=eq.'+encodeURIComponent(S.user.id));
  if(!r.ok){toast('Não apagou','Confere a conexão e tenta de novo.');return}
  BIA.hist=[];BIA.turnos=[];
  biaPintarHistorico();biaPintar();
}
// A abertura: a marca, a pergunta e três sugestões. A do meio é a próxima
// viagem da pessoa, quando ela tem uma; as outras valem pra cidade onde ela
// mora (que o pedido já leva sozinho). Tocar numa já pergunta.
function biaSugestoes(){
  let dest='';
  try{const p=(S.trips||[]).find(t=>viagemPlanejada(t));dest=p?((p.destinations||[])[0]||p.name||''):''}catch(e){}
  return [window.IDIOMA==='en'?'Jantar bom e barato':'Jantar até R$ 100 por pessoa',dest?dest+': o que fazer':'O que fazer num domingo de sol','Bar bom pra date'];
}
// A MARCA DO SPOTAI (08/12, escolhida pelo Lucas entre três): a pilha de pedras
// em que a trilha do logo do Spot termina, com um brilho. A trilha leva até o
// lugar; o SpotAI é o marco no fim dela. Em SVG pra poder animar pedra por
// pedra. Sem o brilho e pequena (biaPilha), assina cada resposta.
const BIA_PILHA=[[60,84,50,17],[60,50,35,14],[62,21,20,11]]; // base, meio, topo
const BIA_BRILHO='M110 2c1.6 8.4 4.6 11.4 13 13-8.4 1.6-11.4 4.6-13 13-1.6-8.4-4.6-11.4-13-13 8.4-1.6 11.4-4.6 13-13Z';
function biaElipses(l){return l.map((p,i)=>'<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="'+p[2]+'" ry="'+p[3]+'" style="--i:'+i+'"/>').join('')}
function biaLogo(cls){
  return '<svg class="bia-logo'+(cls?' '+cls:'')+'" viewBox="0 0 132 104" aria-hidden="true">'+biaElipses(BIA_PILHA)+'<path d="'+BIA_BRILHO+'"/></svg>';
}
function biaPilha(){return '<svg class="bia-pilha" viewBox="8 8 104 94" aria-hidden="true">'+biaElipses(BIA_PILHA)+'</svg>'}
// O fundo pontilhado. Sorteio com semente fixa: o desenho é sempre o mesmo, e
// só é refeito quando o tamanho da tela muda (teclado abrindo, por exemplo).
function biaFundo(){
  const f=document.querySelector('#ov-buscaia .bia-folha');if(!f)return;
  let c=f.querySelector('canvas.bia-fundo');
  if(!c){c=document.createElement('canvas');c.className='bia-fundo';c.setAttribute('aria-hidden','true');f.insertBefore(c,f.firstChild)}
  const w=f.clientWidth,h=f.clientHeight;
  if(!w||!h||(c._w===w&&c._h===h))return;
  c._w=w;c._h=h;
  const d=Math.min(2,window.devicePixelRatio||1);c.width=Math.round(w*d);c.height=Math.round(h*d);
  const x=c.getContext('2d');if(!x)return;x.scale(d,d);
  let s=7;const sorte=()=>{s=(s*16807)%2147483647;return s/2147483647};
  const PASSO=8,LADO=6;
  for(let yy=0;yy<h;yy+=PASSO)for(let xx=0;xx<w;xx+=PASSO){
    // dois brilhos: um largo vindo do alto à direita, outro atrás do logo
    const g=Math.max(0,1-Math.hypot((xx-w*.74)/(w*.95),(yy-h*.02)/(h*.44)))+Math.max(0,1-Math.hypot((xx-w*.5)/(w*.72),(yy-h*.4)/(h*.2)))*.55;
    const v=g*(.25+.75*sorte());
    if(v<.16)continue;
    x.fillStyle='rgba(64,156,110,'+(v>.62?.5:v>.4?.32:.16)+')';
    x.fillRect(xx,yy,LADO,LADO);
  }
}
function biaInicioHTML(){
  BIA.sug=biaSugestoes();
  return '<div class="bia-ola"><span class="bia-marca">'+biaLogo()+'</span><h2>Onde você quer ir?</h2>'
    +'<div class="bia-sugs">'+BIA.sug.map((s,i)=>'<button onclick="biaSugerida('+i+')">'+icon('curva')+'<span>'+esc(s)+'</span>'+icon('vai')+'</button>').join('')+'</div>'
    // 22/12: quem responde é uma IA, e a conversa fica guardada (no relógio).
    +'<p style="margin:20px 0 0;font-size:13px;line-height:1.4;color:var(--ink3);text-align:center">Quem responde é uma IA. As conversas ficam no relógio, lá em cima.</p></div>';
}
function biaSugerida(i){const s=(BIA.sug||[])[i];if(s)biaPerguntar(s)}
function biaEnviar(){
  const c=document.getElementById('biaCampo');if(!c)return;
  const v=c.value.trim();if(v.length<3)return;
  c.value='';biaPerguntar(v);
}
// Abre a prévia da ficha (Quero ir / Fui / Salvar). Voltar devolve a conversa.
function biaAbrir(k,i){
  const x=((BIA.turnos[k]||{}).lista||[])[i];if(!x)return;
  {const b=document.getElementById('biaCorpo');BIA.yVolta=b?b.scrollTop:0}
  closeOv('ov-buscaia');
  const cid=cidadeDoEndereco(x.endereco||'')||'';
  const meu=meuSpotIgual(x.nome,cid);
  if(meu){openPlace(meu.id,'buscaia');return}
  EXPLORE.avulso={name:x.nome,address:x.endereco||'',city:cid,country:paisDoEndereco(x.endereco||'')||'',subcat:'',phone:'',
    photo_url:x.foto||'',photo_author:{nome:'',url:''},rating:x.nota?String(x.nota):'',website_url:x.site||'',maps_url:x.maps||'',
    lat:x.lat,lng:x.lng,price_level:x.preco||null,tipo:x.tipo||'',_cat:x.categoria||'food'};
  abrirPreviaDoExplorar('avulso');
  if(S.curPlace&&S.curPlace._previa)S.placeOrigin='buscaia';
}

// ═══ A RESPOSTA QUE CONVERSA (15/12, desenho "mistura" escolhido em 14/12) ═══
// O texto do SpotAI (com o nome do lugar em negrito), os cards dos lugares
// com o + que salva em Quero ir, e embaixo os seus salvos que combinam. Se o
// SpotAI perguntou, as respostas curtas viram botões (só na última).
// O texto vem da IA: tudo é escapado, e só o **negrito** vira <b>.
function biaTextoHTML(s){
  return esc(String(s||'')).replace(/\*\*([^*]{1,120})\*\*/g,'<b>$1</b>').replace(/\*/g,'');
}
function biaConversaHTML(t,k,ultimo){
  const d=t.d;
  let h='<div class="bia-resp">'+biaPilha()+'<p class="bia-fala">'+biaTextoHTML(d.texto)+'</p></div>';
  if(d.tipo==='pergunta'){
    if(ultimo&&(d.opcoes||[]).length)h+='<div class="bia-opcoes">'+d.opcoes.map(o=>'<button onclick="biaPerguntar(this.dataset.q)" data-q="'+esc(o)+'">'+esc(o)+'</button>').join('')+'</div>';
    return h;
  }
  t.lista=(d.lugares||[]).slice();
  if(t.lista.length)h+='<div class="bia-cards">'+t.lista.map((x,i)=>biaCardHTML(x,k,i)).join('')+'</div>';
  if(ultimo){
    const salvos=biaSalvosQueCombinam(t.lista,d.categoria);
    if(salvos.length)h+='<p class="bia-fala bia-salvos-tit">E você já tem salvos que combinam:</p><div class="bia-salvos">'+salvos.map(s=>biaSalvoHTML(s)).join('')+'</div>';
  }
  return h;
}
function biaCardHTML(x,k,i){
  const tipo=(TIPO_ROTULO[x.tipo]||TIPO_EM_PT[x.tipo]||'');
  const meta=[tipo,bairroDoEndereco(x.endereco)].filter(Boolean).join(' · ');
  const am=biaAmigos(x),meu=meuSpotIgual(x.nome,cidadeDoEndereco(x.endereco||''));
  const selo=meu?(meu.status==='want'?'Quero ir':'Fui'):'';
  return '<div class="bia-card"><button class="bia-card-abre" onclick="biaAbrir('+k+','+i+')"><span class="bia-foto"'+(x.foto?' style="background-image:'+esc(cssUrl(x.foto))+'"':'')+'></span>'
    +'<span class="bia-tx"><b>'+esc(x.nome)+'</b>'+(meta?'<span>'+esc(meta)+'</span>':'')
    +(am?'<i class="bia-am"><em>'+esc(am)+'</em></i>':'')+'</span></button>'
    +(selo?'<span class="bia-selo">'+esc(selo)+'</span>'
      :'<button class="bia-mais" onclick="biaQueroIr('+k+','+i+')" data-ic="plus" aria-label="Salvar em Quero ir"></button>')+'</div>';
}
// Seus salvos que combinam: da mesma cidade e do mesmo tipo do que o SpotAI
// indicou, que você quer ir ou foi e gostou (nota 4+). No máximo dois.
function biaSalvosQueCombinam(lista,categoria){
  if(!lista.length)return [];
  const cidades={};lista.forEach(x=>{const c=normName(cidadeDoEndereco(x.endereco||''));if(c)cidades[c]=(cidades[c]||0)+1});
  const cid=Object.keys(cidades).sort((a,b)=>cidades[b]-cidades[a])[0];
  if(!cid)return [];
  const tipos=new Set(lista.map(x=>x.tipo).filter(Boolean));
  const meus=(typeof allSpotsFlat==='function'?allSpotsFlat():[]).filter(s=>s&&(!S.user||!s.user_id||s.user_id===S.user.id));
  const l=meus.filter(s=>normName(cityOf(s)||'')===cid&&(s.category||'food')===(categoria||'food')&&s.tipo&&tipos.has(s.tipo)
    &&(s.status==='want'||(s.status==='been'&&Number(s.my_rating)>=4))&&!lista.some(x=>mesmoLugar(x.nome,s.name)));
  return l.sort((a,b)=>(b.status==='want')-(a.status==='want')||(Number(b.my_rating)||0)-(Number(a.my_rating)||0)).slice(0,2);
}
function biaSalvoHTML(s){
  const nota=Number(s.my_rating)>0?', nota '+fmtRating(s.my_rating):'';
  const st=s.status==='want'?'Quero ir':'Você foi'+nota;
  const meta=[st,bairroDoEndereco(s.address||'')].filter(Boolean).join(' · ');
  const foto=s.photo_url?safeUrl(s.photo_url):'';
  return '<button class="bia-salvo" onclick="biaAbrirSalvo(this.dataset.id)" data-id="'+esc(s.id)+'"><span class="bia-foto"'+(foto?' style="background-image:'+esc(cssUrl(foto))+'"':'')+'></span>'
    +'<span class="bia-tx"><b>'+esc(s.name||'')+'</b><span>'+esc(meta)+'</span></span></button>';
}
function biaAbrirSalvo(id){
  if(!id)return;
  {const b=document.getElementById('biaCorpo');BIA.yVolta=b?b.scrollTop:0}
  closeOv('ov-buscaia');openPlace(id,'buscaia');
}
// O +: direto pra Quero ir, com Desfazer (o mesmo do Explorar).
async function biaQueroIr(k,i){
  const x=((BIA.turnos[k]||{}).lista||[])[i];if(!x||x._salvando)return;
  x._salvando=true;
  const cid=cidadeDoEndereco(x.endereco||'')||'';
  EXPLORE.avulso={name:x.nome,address:x.endereco||'',city:cid,country:paisDoEndereco(x.endereco||'')||'',subcat:'',phone:'',
    photo_url:x.foto||'',photo_author:{nome:'',url:''},rating:x.nota?String(x.nota):'',website_url:x.site||'',maps_url:x.maps||'',
    lat:x.lat,lng:x.lng,price_level:x.preco||null,tipo:x.tipo||'',_cat:x.categoria||'food'};
  const data=await salvarDoExplorar('avulso','want',true,x.nome);
  x._salvando=false;
  biaPintar();
  if(data)mostrarFaixaDesfazer('Salvo em Quero ir',()=>exmDesfazerSalvo(data).then(()=>biaPintar()),4000);
}

// A RESPOSTA SENDO ESCRITA (16/12, o Lucas: "o chat escreve o texto, o SpotAI
// traz o bloco todo de uma vez"). A resposta já chegou inteira; aqui ela
// aparece palavra por palavra, cada uma acendendo, e depois as opções, os
// cards e os seus salvos entram um a um. Só na resposta que acabou de chegar
// (histórico e repintura aparecem prontos). Qualquer repintura no meio, como
// uma pergunta nova, termina na hora (biaParaAnimacao).
function biaAnimar(el){
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const fala=el.querySelector('.bia-resp .bia-fala');if(!fala)return;
  const ws=[];
  const partir=n=>[...n.childNodes].forEach(c=>{
    if(c.nodeType!==3){partir(c);return}
    const f=document.createDocumentFragment();
    c.textContent.split(/(\s+)/).forEach(p=>{
      if(!p)return;
      if(/^\s+$/.test(p)){f.appendChild(document.createTextNode(p));return}
      const w=document.createElement('span');w.className='bia-w';w.textContent=p;f.appendChild(w);ws.push(w);
    });
    c.replaceWith(f);
  });
  partir(fala);
  const resto=[...el.querySelectorAll('.bia-opcoes button,.bia-card,.bia-salvos-tit,.bia-salvo')];
  resto.forEach(x=>x.classList.add('bia-entra'));
  // ~1,5 s pro texto inteiro, nem lento demais na frase curta nem na longa.
  const passo=Math.max(22,Math.min(55,1500/Math.max(1,ws.length)));
  const a={t:[]};BIA.anim=a;
  ws.forEach((w,i)=>a.t.push(setTimeout(()=>w.classList.add('v'),i*passo)));
  const depois=ws.length*passo+120;
  resto.forEach((x,i)=>a.t.push(setTimeout(()=>x.classList.add('v'),depois+i*110)));
  a.t.push(setTimeout(()=>{if(BIA.anim!==a)return;BIA.anim=null;if(BIA.repintar){BIA.repintar=false;biaPintar()}},depois+resto.length*110+400));
}
function biaParaAnimacao(){
  const a=BIA.anim;if(!a)return;
  a.t.forEach(clearTimeout);BIA.anim=null;BIA.repintar=false;
}
