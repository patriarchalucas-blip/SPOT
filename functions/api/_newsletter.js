// A NEWSLETTER DOS HOTSPOTS (08/12/2026): toda sexta às 8h, logo depois de a
// lista da semana ser publicada (hotspots.js, op "publicar"), um e-mail por
// cidade com os lugares e o quiz da sexta (_quiz-perguntas.js, /q/<data>).
//
// QUEM RECEBE, por enquanto: só os sócios, testando. A lista NÃO fica no
// código (o repositório é público): vem da variável NEWSLETTER_TESTE do
// Cloudflare, e-mails separados por vírgula. Quem está nela recebe TODAS as
// cidades, pra revisar cada edição. Inscrição de verdade (pop-up no app,
// Ajustes, página pública, sair da lista) é a fase seguinte.
//
// COMO ENVIA: API do Resend (o mesmo serviço do e-mail de login), plano
// grátis — 100 por dia, divididos com o login: a newsletter para em 60 por
// dia e deixa 40 pro login (ver TETO_DIA). Chave em RESEND_API_KEY.
// Não repete: cada (edição, cidade, e-mail) enviado fica marcado no KV, e o
// agendador chamar "publicar" três vezes na sexta não manda três e-mails.
//
// O E-MAIL: tabela e estilo em linha (é o que Gmail e Outlook respeitam),
// fonte do sistema como reserva da Archivo, fundo escuro com bgcolor. Fotos
// pelo nosso /api/place-photo com endereço completo (o leitor de e-mail não
// manda Referer, então a foto abre). Nunca aparece quem indicou.

import { lerKV, gravarKV } from './_kv.js';
import { PERGUNTAS } from './_quiz-perguntas.js';
import { escreverHistoria } from './_historia.js';
import { avisarDono } from './_aviso-dono.js';

const SITE = 'https://meuspot.app';
const DE = 'Spot <hotspots@meuspot.app>';
const LOJA = 'https://apps.apple.com/app/id6814856044';
const ANO = 60 * 60 * 24 * 365;

export function esc(t) {
  return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// A data de hoje em Brasília (UTC-3), AAAA-MM-DD: é o id da edição e do quiz.
export function dataBR(ms) {
  return new Date(ms - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

// A edição é a da SEXTA (30/12/2026). A janela de publicar vai até sábado 9h e
// o GitHub já chegou de madrugada: com a data do relógio, a chamada de sábado
// era "outra edição" e mandava tudo de novo, sem o quiz.
export function dataDaEdicao(ms) {
  const sabado = new Date(ms - 3 * 3600 * 1000).getUTCDay() === 6;
  return dataBR(sabado ? ms - 86400 * 1000 : ms);
}

export function quizDoDia(data) {
  return PERGUNTAS.find((p) => p.id === data) || null;
}

// A abertura muda toda semana (pela data), pra não virar texto de robô.
const ABERTURAS = [
  'O grupo já perguntou “onde a gente vai?” e ninguém respondeu. Pode deixar: separamos {n} lugares que a cena andou indicando. Você só escolhe um e finge que a ideia foi sua.',
  'Sexta de manhã, café na mão, fim de semana sem plano. Resolvido: {n} lugares que gente da cena andou indicando nas últimas semanas.',
  'Ninguém aqui recebeu jabá. São {n} lugares que gente da cena indicou nas últimas semanas, e só.',
  'Se alguém perguntar onde você descobriu, pode dizer que foi intuição. São {n} lugares pro fim de semana.'
];
const ASSUNTOS = [
  '{n} lugares pro fim de semana {em}',
  'Pro grupo parar de perguntar: {n} lugares {em}',
  '{curta}, sexta de manhã: {n} lugares e um quiz',
  'Hotspots {de}: o que a cena anda indicando'
];
// "no Rio", "do Rio", mas "em São Paulo", "de São Paulo".
const NOME = { 'Rio de Janeiro': { em: 'no Rio', de: 'do Rio', curta: 'Rio' } };
export function nomesDaCidade(c) {
  return NOME[c] || { em: 'em ' + c, de: 'de ' + c, curta: c };
}
function daSemana(lista, data) {
  const semanas = Math.floor(Date.parse(data + 'T12:00:00Z') / (7 * 86400000));
  return lista[((semanas % lista.length) + lista.length) % lista.length];
}
const PRECO = ['', '$', '$$', '$$$', '$$$$'];

// A PRÉVIA (o texto cinza depois do assunto, na notificação e na caixa de
// entrada). 18/12, o Lucas escolheu a opção A: os nomes dos lugares e a
// pergunta do quiz. Antes era só o quiz, curto, e o Gmail completava com o
// começo do corpo ("A lista da semana · 18/12 Hotspots do Rio O grupo...").
// O recheio invisível depois dela segura o corpo de fora.
export function nomeCurto(nome) {
  let n = String(nome || '').normalize('NFKC').replace(/[「」『』【】《》]/g, ' ').replace(/\s+/g, ' ').trim();
  n = n.replace(/\s+[-–|·]\s+.*$/, '');
  const sem = n.replace(/^(restaurante|restaurant)\s+/i, '').replace(/\s+(restaurante|restaurant)$/i, '').trim();
  return sem || n;
}
export function previaDaEdicao(lugares, quiz) {
  const nomes = lugares.map((x) => nomeCurto(x.nome)).filter(Boolean);
  const lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes.join('');
  return (lista ? lista + '.' : '') + (quiz ? ' E o quiz: ' + quiz.pergunta.replace(/[“”"]/g, '') : '');
}
const PREVIA_RECHEIO = '&#847;&zwnj;&nbsp;'.repeat(120);

// Monta a edição de UMA cidade. `lista` = { cidade, lugares } da vitrine (a
// lista publicada, a mesma que o app mostra). Devolve null sem lugar.
// `teste`: a chave do envio de teste do dono, que abre a página do quiz antes
// da sexta (quiz.js). Vazia no envio de verdade.
export function montarEdicao(lista, data, quiz, teste) {
  const linkQuiz = (i) => SITE + '/q/' + quiz.id + '?r=' + (i + 1) + (teste ? '&teste=' + teste : '');
  const lugares = (lista && lista.lugares || []).filter((x) => x && x.nome);
  if (!lugares.length) return null;
  const cidade = lista.cidade;
  const n = lugares.length;
  const nc = nomesDaCidade(cidade);
  const troca = (t) => t.replace(/\{n\}/g, String(n)).replace(/\{em\}/g, nc.em).replace(/\{de\}/g, nc.de).replace(/\{curta\}/g, nc.curta).replace(/\{cidade\}/g, cidade);
  const assunto = troca(daSemana(ASSUNTOS, data));
  const abertura = troca(daSemana(ABERTURAS, data));
  const preheader = previaDaEdicao(lugares, quiz);
  const fonte = "font-family:'Archivo',-apple-system,'Segoe UI',Roboto,Arial,sans-serif;";
  // Fundo que o modo escuro do Gmail não troca (imagem em vez de cor) e
  // texto que ele não escurece (gm: as duas camadas do truque do Gmail).
  const fundo = (cor) => 'background-color:' + cor + ';background-image:linear-gradient(' + cor + ',' + cor + ');';
  const gm = (h) => '<div class="gm-s"><div class="gm-d">' + h + '</div></div>';
  const linkBtn = (url, texto, cheio) => '<a href="' + esc(url) + '" style="' + fonte + 'display:inline-block;padding:11px 18px;border-radius:99px;font-size:14px;font-weight:700;text-decoration:none;'
    + (cheio ? 'background:#F2EDE3;color:#0C1714;' : 'background:#1A312A;color:#F5F5F3;') + '">' + esc(texto) + '</a>';

  const blocos = lugares.map((x, i) => {
    const foto = x.foto ? (/^(https?|data):/.test(x.foto) ? x.foto : SITE + x.foto) : '';
    const meta = [x.bairro || '', PRECO[x.preco] || ''].filter(Boolean).join(' · ');
    // "Ver no Spot" abre o lugar dentro do app (/?hs=<id>, a casca repassa).
    const botoes = [x.id && linkBtn(SITE + '/?hs=' + encodeURIComponent(x.id), 'Ver no Spot', true), x.maps && linkBtn(x.maps, 'Como chegar', false)].filter(Boolean).join('&nbsp;&nbsp;');
    return '<tr><td style="padding:36px 0 0">'
      + (foto ? '<img src="' + esc(foto) + '" width="560" alt="' + esc(x.nome) + '" style="display:block;width:100%;max-width:560px;height:auto;border-radius:16px;border:0">' : '')
      + gm('<p style="' + fonte + 'margin:14px 0 0;font-size:13px;color:#9BA4A0">' + (i + 1) + (meta ? ' · ' + esc(meta) : '') + (x.novo ? ' · novo' : '') + '</p>'
      + '<p style="' + fonte + 'margin:4px 0 0;font-size:28px;line-height:1.05;font-weight:700;color:#F5F5F3">' + esc(x.nome) + '</p>'
      + (x.historia && x.historia.gancho ? '<p style="' + fonte + 'margin:8px 0 0;font-size:17px;line-height:1.3;font-weight:600;color:#F2EDE3">' + esc(x.historia.gancho) + '</p>' : '')
      + (x.historia && x.historia.historia ? '<p style="' + fonte + 'margin:8px 0 0;font-size:16px;line-height:1.6;color:#D9DEDB">' + esc(x.historia.historia) + '</p>' : '')
      + (x.historia && x.historia.peca ? '<p style="' + fonte + 'margin:10px 0 0;font-size:14px;line-height:1.45;color:#F5F5F3"><span style="color:#9BA4A0">Peça&nbsp;&nbsp;</span>' + esc(x.historia.peca) + '</p>' : '')
      + (x.endereco ? '<p style="' + fonte + 'margin:8px 0 0;font-size:14px;line-height:1.45;color:#9BA4A0">' + esc(x.endereco) + '</p>' : '')
      + (botoes ? '<p style="margin:14px 0 0">' + botoes + '</p>' : ''))
      + '</td></tr>';
  }).join('');

  const quizHtml = quiz ? '<tr><td style="padding:44px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="' + fundo('#0B2A21') + 'border-radius:20px"><tr><td style="padding:24px 20px">' + gm(''
    + '<p style="' + fonte + 'margin:0;font-size:13px;font-weight:600;color:#9BA4A0">O quiz da sexta · ' + esc(quiz.formato) + '</p>'
    + '<p style="' + fonte + 'margin:6px 0 0;font-size:24px;line-height:1.1;font-weight:700;color:#F5F5F3">' + esc(quiz.pergunta) + '</p>'
    + quiz.opcoes.map((o, i) => '<a href="' + esc(linkQuiz(i)) + '" style="' + fonte + 'display:block;margin:10px 0 0;padding:14px 16px;border-radius:14px;background:#1A312A;color:#F5F5F3;font-size:15px;font-weight:600;text-decoration:none">'
      + String.fromCharCode(65 + i) + '&nbsp;&nbsp;' + esc(o) + '</a>').join('')
    + '<p style="' + fonte + 'margin:12px 0 0;font-size:12px;color:#61716C">Toque numa resposta. A gente conta quantos acertaram.</p>')
    + '</td></tr></table></td></tr>' : '';

  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">'
    + '<style>u + .body .gm-s{background:#000;mix-blend-mode:screen}u + .body .gm-d{background:#000;mix-blend-mode:difference}</style>'
    + '<title>' + esc(assunto) + '</title>'
    + '<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&display=swap" rel="stylesheet"></head>'
    + '<body class="body" style="margin:0;padding:0;' + fundo('#072019') + '" bgcolor="#072019"><u></u>'
    + '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(preheader) + PREVIA_RECHEIO + '</div>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#072019" style="' + fundo('#072019') + '"><tr><td align="center" style="padding:24px 16px 40px;' + fundo('#072019') + '">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">'
    + '<tr><td><img src="' + SITE + '/icon-180.png" width="36" height="36" alt="Spot" style="display:block;border-radius:9px;border:0"></td></tr>'
    + '<tr><td style="padding:36px 0 0">' + gm('<p style="' + fonte + 'margin:0;font-size:13px;color:#9BA4A0">A lista da semana · ' + esc(data.split('-').reverse().slice(0, 2).join('/')) + '</p>'
    + '<p style="' + fonte + 'margin:6px 0 0;font-size:48px;line-height:.95;font-weight:700;color:#F5F5F3">Hotspots<br><span style="color:#F2EDE3">' + esc(nc.de) + '</span></p>'
    + '<p style="' + fonte + 'margin:18px 0 0;font-size:17px;line-height:1.5;color:#D9DEDB">' + esc(abertura) + '</p>'
    + '<p style="' + fonte + 'margin:10px 0 0;font-size:13px;color:#9BA4A0">' + n + ' lugares · zero publi · nome de quem indicou nunca aparece</p>') + '</td></tr>'
    + blocos + quizHtml
    + '<tr><td style="padding:44px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="' + fundo('#F2EDE3') + 'border-radius:20px"><tr><td style="padding:24px 22px">'
    + '<p style="' + fonte + 'margin:0;font-size:24px;line-height:1.05;font-weight:700;color:#0C1714">Tudo isso já está no Spot.</p>'
    + '<p style="' + fonte + 'margin:8px 0 0;font-size:15px;line-height:1.5;color:#33413C">Na aba Hotspots, com foto e mapa. Salva o que gostou e manda pros amigos de lá.</p>'
    + '<p style="margin:16px 0 0"><a href="' + SITE + '/?hs=1" style="' + fonte + 'display:inline-block;padding:12px 20px;border-radius:99px;background:#0C1714;color:#F2EDE3;font-size:15px;font-weight:700;text-decoration:none">Abrir o Spot</a></p>'
    + '</td></tr></table></td></tr>'
    + '<tr><td style="padding:28px 0 0"><p style="' + fonte + 'margin:0;font-size:12px;line-height:1.6;color:#61716C;text-align:center">Os Hotspots saem toda sexta às 8h. Ninguém pagou pra estar aqui.<br>Você recebe porque está testando a newsletter do Spot.</p>' + '</td></tr>'
    + '</table></td></tr></table></body></html>';

  const texto = [assunto, '', abertura, '']
    .concat(lugares.map((x, i) => (i + 1) + '. ' + x.nome + (x.bairro ? ' · ' + x.bairro : '')
      + (x.historia && x.historia.historia ? '\n   ' + [x.historia.gancho, x.historia.historia].filter(Boolean).join(' ') : '')
      + (x.maps ? '\n   ' + x.maps : '')))
    .concat(quiz ? ['', 'O quiz da sexta: ' + quiz.pergunta].concat(quiz.opcoes.map((o, i) => String.fromCharCode(65 + i) + ') ' + o + ' — ' + linkQuiz(i))) : [])
    .concat(['', 'Os Hotspots saem toda sexta às 8h. Você recebe porque está testando a newsletter do Spot.']).join('\n');

  return { cidade, assunto, preheader, html, texto };
}

export function destinatarios(env) {
  return String((env && env.NEWSLETTER_TESTE) || '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)).slice(0, 20);
}

async function resumo(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

// RESERVA DO LOGIN (09/12/2026, pedido do Lucas): o Resend grátis dá 100
// e-mails por DIA (UTC), divididos com a confirmação de cadastro e o
// "esqueci a senha" (SMTP do Supabase). Uma sexta com muitos inscritos não
// pode derrubar o login de todo mundo: a newsletter conta o que mandou no dia
// e para em TETO_DIA, deixando o resto pro login. O que não saiu fica em
// `news_pendente` (a data da edição) e o agendador chama "newsletter_resto"
// todo dia de manhã até acabar; a marca de já enviado é por edição, então
// ninguém recebe duas vezes. O dono é avisado no celular quando para.
export const TETO_DIA = 60;
const PENDENTE = 'news_pendente';

function tetoDoDia(env) {
  const n = parseInt((env && env.NEWSLETTER_TETO_DIA) || '', 10);
  return n > 0 && n <= 95 ? n : TETO_DIA;
}

export function chaveDoContador(ms) {
  return 'news_conta_' + new Date(ms).toISOString().slice(0, 10);
}

// Manda a edição de cada cidade da vitrine pra quem está na lista.
// `repetir`: o dono pedindo um envio de teste (ignora a marca de já enviado).
// `dataEdicao`: continuar uma edição que parou no teto (newsletter_resto).
export async function enviarNewsletter(env, vitrine, agora, repetir, dataEdicao) {
  if (!env.RESEND_API_KEY) return { ok: false, error: 'sem_chave_resend' };
  const para = destinatarios(env);
  if (!para.length) return { ok: false, error: 'sem_destinatarios' };
  const data = dataEdicao || (repetir ? dataBR(agora) : dataDaEdicao(agora));
  const teto = tetoDoDia(env);
  const contador = chaveDoContador(agora);
  let mandados = parseInt((await lerKV(env, contador)) || '0', 10) || 0;
  let adiados = 0;
  let quiz = quizDoDia(data);
  let teste = '';
  if (repetir) {
    // O TESTE DO DONO sai completo, como o de sexta (o Lucas, 08/12: "quero
    // que venha tudo bonitinho, com história e tudo, quiz funcionando"):
    // - o quiz é o próximo, e o link leva uma chave de teste que abre a
    //   página antes da sexta. Os votos do teste ficam à parte (quiz.js) e não
    //   entram na porcentagem de sexta;
    // - a história de cada lugar é escrita agora, se ainda não houver (fica
    //   guardada: a de sexta reaproveita).
    quiz = quiz || PERGUNTAS.find((p) => p.id > data) || null;
    teste = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await gravarKV(env, 'quiz_teste_chave', teste, 60 * 60 * 24 * 14);
  }
  // A história de cada lugar: a de sexta também procura (12/12/2026). Antes
  // só o teste do dono preenchia o que faltava, e a edição de verdade saía da
  // vitrine como ela foi publicada — publicada antes de as histórias existirem,
  // o e-mail do Rio de 12/12 foi sem nenhuma. Quase sempre já está guardada
  // (hs_hist_, 60 dias): aqui só lê. Lugar sem fato achado também fica
  // marcado por uns dias (_historia.js), pra o resto diário não pagar de novo.
  const faltam = [];
  for (const l of (vitrine && vitrine.listas) || []) for (const x of l.lugares || []) if (!x.historia) faltam.push([x, l.cidade]);
  for (let i = 0; i < faltam.length; i += 5) {
    await Promise.all(faltam.slice(i, i + 5).map(async ([x, cidade]) => {
      const h = await escreverHistoria(env, x, cidade);
      if (h) x.historia = { gancho: h.gancho, historia: h.historia, peca: h.peca };
    }));
  }
  const edicoes = ((vitrine && vitrine.listas) || []).map((l) => montarEdicao(l, data, quiz, teste)).filter(Boolean);
  const feito = [];
  for (const e of edicoes) {
    for (const email of para) {
      const marca = 'news_env_' + data + '_' + await resumo(e.cidade + '|' + email);
      if (!repetir && await lerKV(env, marca)) { feito.push([e.cidade, 'ja']); continue }
      if (mandados >= teto) { adiados++; continue }
      let ok = false;
      try {
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json',
            ...(repetir ? {} : { 'Idempotency-Key': marca }) },
          body: JSON.stringify({ from: DE, to: [email], subject: e.assunto, html: e.html, text: e.texto })
        });
        ok = r.ok;
      } catch (err) {}
      if (ok) {
        mandados++;
        await gravarKV(env, contador, String(mandados), 60 * 60 * 48);
      }
      if (ok && !repetir) await gravarKV(env, marca, '1', ANO);
      feito.push([e.cidade, ok ? 'enviado' : 'falhou']);
    }
  }
  // O teste do dono não deixa pendência (é só pra ele ver); a edição de
  // verdade sim, e some quando tudo saiu.
  // O que FALHOU (Resend fora, 429) também fica pro dia seguinte: antes só o
  // que parava no teto ficava, e quem falhou na sexta perdia a edição.
  const falhas = feito.filter((f) => f[1] === 'falhou').length;
  if (!repetir) {
    if (adiados || falhas) await gravarKV(env, PENDENTE, data, 60 * 60 * 24 * 6);
    else if (dataEdicao || await lerKV(env, PENDENTE) === data) await gravarKV(env, PENDENTE, '', 60);
  }
  // Um aviso por dia: o agendador chama "publicar" três vezes na sexta.
  if (adiados && !(await lerKV(env, contador + '_avisou'))) {
    await gravarKV(env, contador + '_avisou', '1', 60 * 60 * 48);
    try {
      await avisarDono(env, 'Newsletter parou no limite do dia',
        adiados + ' e-mails ficaram pra amanhã: ' + teto + ' por dia, o resto fica pro login.', 'cota');
    } catch (err) {}
  }
  const historias = ((vitrine && vitrine.listas) || []).reduce((a, l) => a + (l.lugares || []).filter((x) => x.historia).length, 0);
  return { ok: !falhas, data, quiz: quiz ? quiz.id : null, historias, edicoes: edicoes.map((e) => [e.cidade, e.assunto]), envios: feito.length, falhas, adiados, hoje: mandados, teto };
}

// O que ficou do teto de ontem: manda com a MESMA data de edição (mesmo quiz,
// mesmas marcas). Uma edição só vale por 6 dias; depois disso a próxima sexta
// já trouxe outra lista e a pendência é esquecida.
export async function enviarRestoDaNewsletter(env, vitrine, agora) {
  const data = await lerKV(env, PENDENTE);
  if (!data) return { ok: true, pulou: 'nada_pendente' };
  if (dataBR(agora) > dataBR(Date.parse(data + 'T12:00:00Z') + 6 * 86400 * 1000)) {
    await gravarKV(env, PENDENTE, '', 60);
    return { ok: true, pulou: 'vencida', data };
  }
  return enviarNewsletter(env, vitrine, agora, false, data);
}
