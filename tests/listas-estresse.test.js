const { test } = require('node:test');
const assert = require('node:assert');
const { app, lerIndex, lerArquivo } = require('./_ajuda.js');

// Estresse da aba Listas (24–28/12/2026): oito robôs rodaram a aba no Chrome
// com banco falso e acharam ~90 bugs. Aqui fica o que dá pra travar sem
// navegador: as contas (roteiro, datas, distância) e as marcas no código dos
// consertos que só aparecem rodando (o que cada uma evita está no nome do teste).

const A = app();
const html = lerIndex();

function mundo() {
  A.avaliar("S.user={id:'eu'};S.profile={home_city:'São Paulo'}");
  A.avaliar(`S.trips=[{id:'pt',name:'Portugal',destinations:['Portugal'],dates:'',_spotsLoaded:true,_spots:[
    {id:'s1',trip_id:'pt',name:'Ramiro',category:'hotel',city:'Lisboa',status:'want',photo_url:'https://x.test/nova.jpg',lat:38.72,lng:-9.13},
    {id:'s2',trip_id:'pt',name:'Belém',category:'food',city:'Lisboa',status:'been',fui_em:'2020-01-01T00:00:00Z',lat:38.72,lng:-9.13}]}]`);
  A.avaliar(`LS2.listas=[{id:'L',dono_id:'eu',nome:'Lisboa',tipo:'viagem',roteiro_dias:2,data_ini:'2027-03-10',data_fim:'2027-03-11'}];
    LS2.spots={L:[
      {id:'x1',lista_id:'L',spot_id:'s1',posto_por:'eu',nome:'Ramiro velho',foto:'',categoria:'food',dia:1,turno:0},
      {id:'x2',lista_id:'L',spot_id:'s2',posto_por:'eu',nome:'Belém',foto:'',categoria:'food',dia:1,turno:0},
      {id:'x3',lista_id:'L',spot_id:'zz',posto_por:'bia',nome:'Do amigo',foto:'',categoria:'food',dia:2,turno:null}]};
    LS2.membros={L:[{lista_id:'L',user_id:'eu',papel:'dono'}]};LS2.atual='L';LS2.vivos=lsVivos()`);
}

test('roteiro: dois spots no mesmo dia e turno aparecem os dois (um sumia da tela)', () => {
  mundo();
  const h = A.avaliar("lsRoteiroHTML(LS2.listas[0],LS2.spots.L,true)");
  assert.ok(h.includes("lsMover('x1')") && h.includes("lsMover('x2')"), 'os dois do turno têm linha');
  assert.strictEqual(h.split('>Manhã<').length - 1, 2, 'o rótulo do turno aparece uma vez no dia 1 (e uma no dia 2 vago)');
});

test('roteiro: dia sem turno não conta como "no roteiro" (ficava invisível)', () => {
  mundo();
  assert.strictEqual(A.avaliar("lsNoRoteiro(LS2.listas[0],LS2.spots.L[2])"), false);
  assert.strictEqual(A.avaliar("lsNoRoteiro(LS2.listas[0],LS2.spots.L[0])"), true);
  assert.strictEqual(A.avaliar("lsNoRoteiro(LS2.listas[0],{dia:3,turno:0})"), false, 'dia além do roteiro');
  const h = A.avaliar("lsRoteiroHTML(LS2.listas[0],LS2.spots.L,true)");
  assert.ok(h.includes('Se der tempo') && h.includes("lsMover('x3')"));
});

test('a linha mostra o spot de agora, não a cópia velha (nome, foto, categoria)', () => {
  mundo();
  assert.deepStrictEqual(A.avaliar("JSON.stringify(lsV(LS2.spots.L[0]))"), JSON.stringify({ nome: 'Ramiro', foto: 'https://x.test/nova.jpg', categoria: 'hotel' }));
  assert.strictEqual(A.avaliar("lsV(LS2.spots.L[2]).nome"), 'Do amigo', 'spot de outra pessoa fica com a cópia');
});

test('distância: mesmo lugar não tem, 975 m vira km, sem "1000 m a pé"', () => {
  assert.strictEqual(A.avaliar("lsAndar(0)"), '');
  assert.strictEqual(A.avaliar("lsAndar(0.02)"), '');
  assert.strictEqual(A.avaliar("lsAndar(0.34)"), '350 m a pé');
  assert.strictEqual(A.avaliar("lsAndar(0.949)"), '950 m a pé');
  assert.strictEqual(A.avaliar("lsAndar(0.98)"), '1,0 km');
  assert.strictEqual(A.avaliar("lsAndar(2.34)"), '2,3 km');
  assert.strictEqual(A.avaliar("lsAndar(19615.4)"), '19615 km');
});

test('dia do roteiro: dois dígitos, e nada de data depois da volta', () => {
  mundo();
  assert.strictEqual(A.avaliar("lsDiaData(LS2.listas[0],1)"), ' · qua 10/03');
  assert.strictEqual(A.avaliar("lsDiaData({data_ini:'2027-03-01',data_fim:'2027-03-02'},1)"), ' · seg 01/03');
  assert.strictEqual(A.avaliar("lsDiaData(LS2.listas[0],3)"), '', 'dia 3 de uma viagem de 2 dias');
  assert.strictEqual(A.avaliar("lsDiaData({data_ini:null},1)"), '');
});

test('viagem fecha na virada do dia seguinte ao último, e não com data futura', () => {
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) };
  assert.strictEqual(A.avaliar(`lsPodeFechar({data_fim:'${dia(-1)}'})`), true, 'acabou ontem');
  assert.strictEqual(A.avaliar(`lsPodeFechar({data_fim:'${dia(0)}'})`), false, 'acaba hoje');
  assert.strictEqual(A.avaliar(`lsPodeFechar({data_fim:'${dia(3)}'})`), false);
  assert.strictEqual(A.avaliar("lsPodeFechar({roteiro_dias:3})"), false, 'sem data e com roteiro não fecha sozinha');
  assert.strictEqual(A.avaliar("lsPodeFechar({})"), true);
  assert.ok(!/fim\.getTime\(\)\+864e5/.test(html), 'somar 24 h erra no dia de horário de verão');
});

test('carga das listas: monta tudo antes de trocar a memória, e falha de parte é falha', () => {
  const f = html.slice(html.indexOf('async function lsCarregarJa()'), html.indexOf('function lsCarregarPerfis') > 0 ? html.indexOf('// Gente da lista que não é minha amiga') : undefined);
  assert.ok(f.includes('const ids=ls.map(l=>l.id),membros={},spots={}'), 'variáveis locais');
  assert.ok(!/LS2\.membros=\{\};LS2\.spots=\{\}/.test(f), 'não zera a memória antes de buscar');
  assert.ok(f.includes('LS2.erro=false;LS2.listas=ls;LS2.membros=membros;LS2.spots=spots;LS2.carregou=true'), 'troca de uma vez');
  assert.ok(f.includes('if(velha())return depois()'), 'carga velha que chega depois não vale');
  assert.ok(f.includes("dbGetTodas('lista_spots'") && f.includes("dbGetTodas('lista_membros'"), 'de 1000 em 1000');
  assert.ok(/some\(r=>!Array\.isArray\(r\)\|\|falhou\(r\)\)\)\{LS2\.erro=true;return\}/.test(f), 'spots ou membros que não vieram = erro, não lista vazia');
});

test('aba vazia olha as próximas viagens de qualquer sub-aba (ficava presa em Compartilhadas)', () => {
  const f = html.slice(html.indexOf('function lsPintar(){'), html.indexOf('// ── A lista aberta ──'));
  assert.ok(f.includes('temPx=proximasViagens().length>0') && f.includes("if(!LS2.listas.length&&!temPx){"));
  assert.ok(f.includes("LS2.aba='suas'"), 'o vazio volta pra Suas');
  assert.ok(!f.includes("getElementById(\\'listas\\').scrollTop=0"), 'quem rola é a janela');
});

test('foto de outro membro não vai crua pra dentro de url() (injetava CSS na folha)', () => {
  const bloco = html.slice(html.indexOf('const LS2={'), html.indexOf('async function carregarCurtidasDeSpot'));
  assert.ok(!/url\('\+escUrl\(/.test(bloco), 'sobrou url(...) montado na mão no bloco das Listas');
  assert.ok(bloco.includes("<span class=\"place-thumb\"'+lsFotoCss("));
});

test('"põe na lista quando salvar" só vale pra busca que a lista abriu', () => {
  const busca = html.slice(html.indexOf('function abrirBuscaDeSpot(){'), html.indexOf('function addSpotToCurrentTrip'));
  assert.ok(busca.includes('LS2.poeDepois=null'), 'qualquer busca desarma');
  const novo = html.slice(html.indexOf('function lsBuscarNovo(){'), html.indexOf('function lsEsperaNovo'));
  assert.ok(novo.indexOf('abrirBuscaDeSpot()') < novo.indexOf('LS2.poeDepois=LS2.atual'), 'arma DEPOIS de abrir a busca');
  assert.ok(novo.includes("S.buscarEm={cidade:l.nome,pais:''}") && !novo.includes("txt+' '+l.nome"), 'o lugar da viagem não entra no nome digitado');
  assert.ok(/LS2\.poeDepois=null;LS2\.vaga=null;goTo\('lista'\)/.test(html), 'abrir uma lista desarma');
});

test('voltar da viagem: a marca "veio de Listas" cai ao chegar numa aba', () => {
  assert.ok(html.includes("if(ABAS_DO_APP[id])VIAGEM_VOLTA='';"));
  assert.ok(/\bvar VIAGEM_VOLTA=''/.test(html), 'var: o goTo roda desde a carga');
});

test('rosto dentro de botão de escolher gente não abre o perfil', () => {
  assert.ok(html.includes("el.closest('.exm-pin,.lp-gente,#friend .am-topo,.ls-pessoa,.pln-amigo')"));
});

test('amigos: falha de rede não vira "sem amigos", e quem saiu não fica na folha', () => {
  mundo();
  const f = html.slice(html.indexOf('function plnCarregarAmigos(){'), html.indexOf('function plnSpotsDeles'));
  assert.ok(f.includes('if(falhou(ids0)){PLN_AMIGOS.t=0;PLN_AMIGOS.p=null;return listaComFalha()}'));
  assert.ok(f.includes('PLN_AMIGOS.perfis=novo'), 'a lista de perfis é trocada, não só acrescida');
  assert.ok(html.includes('if(falhou(aceitos))return aceitos;'));
});

test('avatar: nome só de emoji não sai cortado ao meio', () => {
  A.avaliar("S.user={id:'eu'};PLN_AMIGOS.perfis={'11111111-1111-4111-8111-111111111111':{id:'11111111-1111-4111-8111-111111111111',display_name:'🦊 raposa'}}");
  const h = A.avaliar("plnAvatar('11111111-1111-4111-8111-111111111111','p')");
  assert.ok(h.includes('>🦊</span>'), h);
});

test('segurar pra confirmar engole o clique do soltar (abria a ficha de baixo do dedo)', () => {
  const m = lerArquivo('app/movimento.js');
  assert.ok(m.includes('function engolirProximoClique()') && m.includes('engolirProximoClique();aoConfirmar()'));
});

test('aviso não segura toque e sobe pro topo quando há folha aberta', () => {
  assert.ok(/\.toast\{[^}]*pointer-events:none/.test(html.replace(/\r?\n/g, '')));
  assert.ok(html.includes('body:has(.overlay.show) .toast{bottom:auto;'));
  assert.ok(html.includes('clearTimeout(toast._t);toast._t=setTimeout('), 'o 2º aviso não some com o relógio do 1º');
});

test('nome que a pessoa deu não é traduzido no app em inglês', () => {
  for (const trecho of ['<span class="lp-nome" data-sem-traduzir>', '<b data-sem-traduzir>\'+esc(v.nome)', '<h1 class="ls-tit lp-nomeh"><span data-sem-traduzir>', '<span class="cid-nome" data-sem-traduzir>'])
    assert.ok(html.includes(trecho), trecho);
});

test('migração 047: função dos perfis da lista fechada pra anônimo, e o check do roteiro', () => {
  const sql = lerArquivo('migrations/047_perfis_da_lista.sql');
  assert.ok(/revoke all on function public\.perfis_da_lista\(uuid\[\]\) from public, anon;/.test(sql));
  assert.ok(/security definer set search_path = public/.test(sql));
  assert.ok(sql.includes('public.sou_da_lista(m.lista_id)') && sql.includes('not public.ha_bloqueio(auth.uid(), p.id)'));
  assert.ok(sql.includes('dia is not null and turno is not null'));
  // o app aguenta o banco sem a função (404): fica como estava
  assert.ok(html.includes("if(r.status===404){LS2.semPerfisDaLista=true;return}"));
});

test('rede ruim e corrida: o que já carregou fica na tela, e cada gravação age na lista certa', () => {
  assert.ok(html.includes('if(LS2.erro&&!LS2.carregou){cabecalho(false)'), 'falha com listas na memória não vira "Não carregou"');
  assert.ok(html.includes('function lsAtualizarSeNaTela(folga)') && html.includes('lsAtualizarSeNaTela(0)') && html.includes('lsAtualizarSeNaTela(10000)'), 'rede de volta e volta do segundo plano recarregam');
  assert.ok(html.includes('const id=(LS2.nova&&LS2.nova.chamando)||LS2.atual;'), 'chamar usa a lista da folha, não a que estiver aberta');
  assert.ok(html.includes("if(telaAtual()==='listas'||telaAtual()==='lista')lsVer(data.id);"), 'criar com rede lenta não puxa de volta quem saiu da aba');
  assert.ok(html.includes('LS2.notaFila=(LS2.notaFila||Promise.resolve()).then('), 'duas notas seguidas gravam na ordem');
  assert.ok(html.includes('if(c.indo)return;c.indo=true;'), 'curtir: um toque por vez');
  assert.ok(html.includes('if(LS2.maisDia)return;LS2.maisDia=true;'), 'adicionar dia: um por vez');
});
