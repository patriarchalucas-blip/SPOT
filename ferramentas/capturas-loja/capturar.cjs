// ═══ CAPTURA DAS TELAS DA APP STORE (redesenho "noite verde", 01/12/2026) ═══
//
// Chrome de verdade, em modo automático, com 3 pixels por ponto. Uma tela de
// 430x932 pontos sai em 1290x2796 — um dos tamanhos que a App Store aceita
// no espaço do iPhone de 6,9" (os outros: 1320x2868 e 1260x2736).
//
// POR QUE 430 E NÃO 440 (que daria 1320x2868): o body do app tem
// max-width:430px. A 440 a tela inteira sai com uma faixa escura de 5 px de
// cada lado — a foto do topo da ficha e a capa dos Hotspots ficam com
// moldura. A 430 o app ocupa a largura toda, como num iPhone de 6,7".
//
// POR QUE NÃO html2canvas (a primeira tentativa, 09/2026): ele reimplementa
// CSS em JavaScript e erra (PNG preto, desfoque, <textarea>, sombra inset,
// cartão sem margem). Aqui quem desenha é o navegador.
//
// O app é o index.html de hoje, servido pelo srv.js. A conta é a do demo.js,
// que entra ANTES do app (evaluateOnNewDocument) e troca o fetch por um banco
// falso: nada toca o Supabase. A barra de baixo nova (Você · Hotspots · + ·
// Explorar · Listas) é a que o próprio site desenha (barraNova) — no iPhone é
// a casca que desenha uma igual.
//
// Explorar ficou de fora: o mapa é do Google e precisa da chave que vem de
// meuspot.app/api/mapa-chave (que esta rede bloqueia, e que nem deve servir
// pra print). Sem mapa a tela sai com metade vazia. No lugar entrou o perfil
// de uma amiga (mapa dela + cidades com fotos).
//
// Uso (da raiz do projeto, com o srv.js de pé na 8795):
//   node ferramentas/capturas-loja/capturar.cjs
//   SO=03 node ferramentas/capturas-loja/capturar.cjs   (só a tela 03)
// Saem os PNG da loja em capturas/ e os JPG da landing em landing-nova/.

const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:' + (process.env.PORTA || 8795) + '/';
// LOJA=android: 360x640 pontos a 3x = 1080x1920, o 9:16 que a Google Play
// aceita. Sai em JPEG: a Play pede imagem sem canal alfa. (Não refeito no
// redesenho: o Android está pausado.)
const ANDROID = process.env.LOJA === 'android';
const SAIDA = path.join(__dirname, ANDROID ? 'capturas-android' : 'capturas');
const LANDING = path.join(__dirname, 'landing-nova');
const SO = process.env.SO || '';

const esperar = ms => new Promise(r => setTimeout(r, ms));

// Cada tela: nome do arquivo, o que fazer no app, e qual JPG da landing (se
// algum) sai dela. A landing (meuspot.app/sobre) mostra as telas num
// celular de 281x608 com object-fit:cover pelo topo; o JPG sai a 2x
// (860x1864), que já sobra pra tela de retina.
const TELAS = [
  ['01-voce.png', 'viagens.jpg', async p => {
    await p.evaluate(async () => { goTo('dashboard'); await loadDashboard(); });
    await esperar(3500);
  }],
  ['02-ficha.png', 'ficha.jpg', async p => {
    // A ficha de um spot da Marina que está nos Hotspots da semana (o
    // "Indicado por 5 perfis" vem da lista aberta no hsAbrir) e que duas
    // amigas também salvaram, com a frase delas.
    await p.evaluate(async () => {
      await loadDashboard(); await hsAbrir();
      const s = allSpotsFlat().find(x => x.name === 'Mercado Municipal');
      await openPlace(s.id, 'hotspots');
    });
    await esperar(4000);
  }],
  ['03-hotspots.png', 'perfil.jpg', async p => {
    await p.evaluate(async () => { await loadDashboard(); HSV.aba = 'voce'; await hsAbrir(); });
    await esperar(3500);
  }],
  ['04-lista.png', null, async p => {
    // A viagem ao Rio (Lista V4) aberta no roteiro de dois dias.
    await p.evaluate(async () => {
      await loadDashboard(); await lsAbrir();
      const l = LS2.listas.find(x => x.nome === 'Rio em janeiro');
      await lsVer(l.id);
    });
    await esperar(3000);
  }],
  ['05-amiga.png', 'explorar.jpg', async p => {
    await p.evaluate(async () => { await loadDashboard(); await openFriend(DEMO.ANA); });
    await esperar(3500);
  }]
];

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  fs.mkdirSync(LANDING, { recursive: true });

  const navegador = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none']
  });
  const erros = [];
  const W = ANDROID ? 360 : 430, H = ANDROID ? 640 : 932;

  for (const [nome, landing, montar] of TELAS) {
    if (SO && !nome.startsWith(SO)) continue;
    // Página nova por tela: estado limpo (rolagem, folhas abertas, memória
    // de 2 min dos amigos), e uma tela que falhe não contamina a próxima.
    const pagina = await navegador.newPage();
    await pagina.setViewport({ width: W, height: H, deviceScaleFactor: 3, isMobile: true });
    await pagina.evaluateOnNewDocument(() => { try { localStorage.setItem('spot_idioma', 'pt'); } catch (e) {} });
    await pagina.evaluateOnNewDocument(fs.readFileSync(path.join(__dirname, 'demo.js'), 'utf8'));
    pagina.on('pageerror', e => erros.push(nome + ' página: ' + e.message.split('\n')[0]));
    pagina.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(nome + ' console: ' + m.text().slice(0, 160)); });

    await pagina.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 });
    const resumo = await pagina.evaluate(() => window.prepararDemo());
    if (resumo.semFoto.length) console.log('SEM FOTO:', resumo.semFoto.join(', '));
    // Fontes carregadas antes do print (senão sai a do sistema).
    await pagina.evaluate(() => document.fonts.ready);

    await montar(pagina);
    // Toda foto da tela carregada (as de fundo também): imagem quebrada ou
    // ainda chegando = print com buraco cinza.
    const faltando = await pagina.evaluate(async () => {
      const urls = new Set();
      document.querySelectorAll('.screen.active *, .overlay.show *').forEach(el => {
        const bg = getComputedStyle(el).backgroundImage;
        (bg.match(/url\("([^"]+)"\)/g) || []).forEach(u => urls.add(u.slice(5, -2)));
        if (el.tagName === 'IMG' && el.src) urls.add(el.src);
      });
      const ruins = [];
      await Promise.all([...urls].map(u => new Promise(ok => {
        const i = new Image(); i.onload = () => ok(); i.onerror = () => { ruins.push(u); ok(); }; i.src = u;
      })));
      return ruins;
    });
    if (faltando.length) erros.push(nome + ' fotos que não abriram: ' + faltando.map(u => decodeURIComponent(u).slice(-70)).join(' | '));
    await esperar(800);

    const arq = path.join(SAIDA, ANDROID ? nome.replace(/\.png$/, '.jpg') : nome);
    await pagina.screenshot(ANDROID ? { path: arq, type: 'jpeg', quality: 92 } : { path: arq, type: 'png' });
    const b = fs.readFileSync(arq);
    console.log(path.basename(arq), ANDROID ? '1080x1920' : b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), Math.round(b.length / 1024) + 'KB');

    if (landing && !ANDROID) {
      const l = path.join(LANDING, landing);
      await pagina.screenshot({ path: l, type: 'jpeg', quality: 84, clip: { x: 0, y: 0, width: W, height: H, scale: 2 / 3 } });
      console.log('  landing-nova/' + landing, Math.round(fs.statSync(l).size / 1024) + 'KB');
    }
    await pagina.close();
  }

  if (erros.length) console.log('ERROS:\n  ' + erros.join('\n  '));
  await navegador.close();
})().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
