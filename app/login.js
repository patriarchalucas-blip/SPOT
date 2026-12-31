// A FOLHA DE ENTRAR (20/12/2026). O Lucas viu o login do app Duet ("achei
// muito bom essa tela de início") e escolheu, na prancha
// claude.ai/artifact/CuRaCMFgh7PYGMkrgVuXNt, a variante B: três camadas em
// onda sobem uma depois da outra e a da frente vira a folha; email e senha na
// frente, Apple e Google em dois quadrados só com ícone embaixo ("estava
// melhor antes" quando os dois ficaram em cima). Trocar Entrar/Criar conta
// faz as ondas rolarem de lado.
//
// "Bem-vindo de volta" só pra quem já entrou neste aparelho: a marca
// spot_ja_entrou é gravada ao logar e sobrevive ao Sair (limparDadosLocais
// não a apaga); excluir a conta limpa tudo e a pessoa volta a ser nova.
//
// authMode, handleAuth, pedirRecuperacao e hideAuthErr ficam no script
// principal (o login em si); aqui só a folha.

function jaEntrouNesteAparelho(){
  try{return localStorage.getItem('spot_ja_entrou')==='1'}catch(e){return false}
}

// Textos da folha conforme o modo. Quem nunca entrou vê a frase da marca como
// título e nada embaixo (a frase não aparece duas vezes).
function aplicarModoLogin(){
  const criar=authMode==='signup';
  const novo=!jaEntrouNesteAparelho();
  const tit=document.getElementById('lgTitulo');
  const sub=document.getElementById('lgSub');
  if(tit)tit.textContent=criar?'Criar sua conta':(novo?'Seus lugares, sua voz.':'Bem-vindo de volta');
  if(sub)sub.style.display=(!criar&&novo)?'none':'';
  const btn=document.getElementById('authBtn');
  if(btn&&!btn.disabled)btn.textContent=criar?'Criar conta':'Entrar';
  const per=document.getElementById('lgPergunta');
  if(per)per.textContent=criar?'Já tem conta?':'Novo aqui?';
  const tro=document.getElementById('authToggleText');
  if(tro)tro.textContent=criar?'Entrar':'Criar conta';
  // No cadastro o campo avisa a exigência antes de a pessoa digitar, e o
  // autocomplete certo faz o gerenciador de senhas oferecer uma senha nova.
  const pw=document.getElementById('authPassword');
  if(pw){
    pw.placeholder=criar?'Senha (8+ caracteres)':'Senha';
    pw.setAttribute('autocomplete',criar?'new-password':'current-password');
  }
  const folha=document.getElementById('loginFolha');
  if(folha)folha.classList.toggle('criar',criar);
}

function abrirFolhaLogin(){
  authMode='signin';
  aplicarModoLogin();
  hideAuthErr();
  const l=document.getElementById('login');if(l)l.classList.add('folha-aberta');
  document.getElementById('ov-login').classList.add('show');
  if(typeof avisarSeTemJanela==='function')avisarSeTemJanela();
}

// O email agora está sempre na folha. Quem chamava "mostrar o email" (o
// "Entrar com email" de outras telas) só quer o cursor no campo.
function showEmailForm(){
  setTimeout(()=>{const c=document.getElementById('authEmail');if(c)c.focus()},450);
}
function hideEmailForm(){hideAuthErr()}

// O modo troca NA HORA (quem toca rápido em "Criar conta" já cadastra no modo
// certo); só os textos esperam sumir pra trocar e voltar. As ondas rolam pela
// transição do CSS.
function toggleAuthMode(){
  authMode=authMode==='signup'?'signin':'signup';
  hideAuthErr();
  const folha=document.getElementById('loginFolha');
  const parado=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!folha||parado){aplicarModoLogin();return}
  folha.classList.add('mudando');
  clearTimeout(toggleAuthMode.t);
  toggleAuthMode.t=setTimeout(()=>{aplicarModoLogin();folha.classList.remove('mudando')},200);
}

// ═══ ESQUECI A SENHA, DIZENDO A VERDADE (30/12/2026) ═══
//
// Antes o app respondia "Link enviado" pra qualquer e-mail, de propósito, pra
// não revelar quem tem cadastro. Quem tinha criado a conta com o Google (não
// há senha pra recuperar) ou digitava o e-mail errado ficava esperando um link
// que nunca ia sair, e acabava abrindo uma segunda conta vazia pela Apple.
// Foi o que aconteceu com a tia do Lucas numa viagem; ele decidiu que o app diz
// a verdade. Quem sabe a verdade é o servidor (/api/como-entra).
//
// Qualquer falha (sem rede, teto de perguntas, rota fora) devolve 'nao_sei', e
// aí vale o comportamento antigo: manda o link e não afirma nada.
async function comoEntra(email){
  try{
    const r=await fetch('/api/como-entra',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});
    if(!r||!r.ok)return 'nao_sei';
    const j=await r.json();
    return ['senha','google','apple','sem_conta'].includes(j&&j.como)?j.como:'nao_sei';
  }catch(e){return 'nao_sei'}
}

// A conta entra com Google ou Apple: diz isso e acende o quadrado certo, que
// fica logo embaixo da frase. Apaga quando a frase some ou troca.
function avisarEntradaCerta(como){
  showAuthErr(como==='google'?'Essa conta entra com o Google.':'Essa conta entra com a Apple.');
  const b=document.querySelector('#loginButtons .lg-social[data-entra="'+(como==='google'?'google':'apple')+'"]');
  if(b)b.classList.add('chama');
}
// Com o quadrado do Google aceso, o e-mail do campo é o da conta: vai como
// dica pro Google (login_hint), que abre direto nela em vez de oferecer o
// outro Gmail do aparelho. Fora disso, nada: a pessoa escolhe a conta.
function dicaDaContaGoogle(provedor){
  if(provedor!=='google')return {};
  const aceso=document.querySelector('#loginButtons .lg-social.chama[data-entra="google"]');
  const campo=document.getElementById('authEmail');
  const email=String((campo&&campo.value)||'').trim();
  return (aceso&&email)?{queryParams:{login_hint:email}}:{};
}
function apagarEntradaCerta(){
  document.querySelectorAll('#loginButtons .lg-social.chama').forEach(b=>b.classList.remove('chama'));
}

async function pedirRecuperacao(){
  const email=document.getElementById('authEmail').value.trim();
  if(!email){showAuthErr('Escreve seu e-mail primeiro, aí eu mando o link.');return}
  const link=document.getElementById('linkEsqueci');
  if(link.dataset.ocupado==='1')return;
  const antes=link.innerHTML;
  link.dataset.ocupado='1';
  link.innerHTML='<span>Enviando...</span>';link.style.pointerEvents='none';
  const soltar=()=>{link.innerHTML=antes;link.style.pointerEvents='';link.dataset.ocupado=''};
  const como=await comoEntra(email);
  if(como==='sem_conta'){
    soltar();
    showAuthErr('Não achei conta com esse e-mail. Confira se digitou certo, ou entre com a Apple ou o Google.');
    return;
  }
  if(como==='google'||como==='apple'){soltar();avisarEntradaCerta(como);return}
  let erro=null;
  try{
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
    erro=r&&r.error;
  }catch(e){erro=e}
  soltar();
  // Teto diário de e-mail (22/12): "alguns minutos" não resolve; diz o caminho.
  if(erro){showAuthErr(/error sending|rate limit/i.test(String((erro&&erro.message)||''))?ERRO_ENVIO_EMAIL:'Não consegui enviar agora. Tenta de novo em alguns minutos.');return}
  hideAuthErr();
  // Só afirma que o link saiu quando o servidor confirmou a conta. Sem essa
  // confirmação ('nao_sei') fica a frase antiga, que não promete nada.
  if(como==='senha')toast('Link enviado','Chega em instantes no seu e-mail. Confira também o spam.','check');
  else toast('Link enviado','Se existir conta com esse e-mail, o link chega em instantes.','check');
}

function toggleSenhaLogin(btn){
  const c=document.getElementById('authPassword');if(!c)return;
  const mostrar=c.type==='password';
  c.type=mostrar?'text':'password';
  btn.textContent=mostrar?'Ocultar':'Mostrar';
}
