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

function toggleSenhaLogin(btn){
  const c=document.getElementById('authPassword');if(!c)return;
  const mostrar=c.type==='password';
  c.type=mostrar?'text':'password';
  btn.textContent=mostrar?'Ocultar':'Mostrar';
}
