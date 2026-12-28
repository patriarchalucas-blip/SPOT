// ═══ CAPTURA DAS TELAS DA APP STORE, COM A CASCA (24/12/2026) ═══
//
// O capturar.cjs fotografa o SITE sozinho. No iPhone a aba Você e a barra de
// baixo são NATIVAS (mobile/TelaViagens.js, BarraDeAbas.js) e não se parecem
// com o que o site desenha no navegador: cartões de vidro com bandeiras e
// fotos em leque, mapa de contorno fino. O Lucas, vendo a foto do site: "não
// está com a versão atual". Aqui a foto sai como no iPhone: a faixa do
// relógio em cima, o site por baixo (avisado de que está na casca, como o
// App.js faz) e, por cima, a aba Você e a barra de verdade, desenhadas pelo
// react-native-web a partir do MESMO arquivo que vai pro aparelho.
//
// Antes: node ferramentas/capturas-loja/casca/montar.mjs  (imprime a pasta)
//        node ferramentas/capturas-loja/srv.js <pasta> . 8796
// Depois: node ferramentas/capturas-loja/capturar-casca.cjs   (SO=01: só uma)
//
// LOJA=android (28/12/2026): as cinco da Google Play, em capturas-android/.
// 405x720 pontos a 8/3 = 1080x1920, o 9:16 que a Play recomenda (ela recusa
// mais alto que 2:1, então o 1290x2796 do iPhone não serve). Sai em JPG (a
// Play não aceita canal alfa), com a faixa de cima do Android e o site
// avisado de que o aparelho é Android (sem "Entrar com a Apple").
const path = require('path');
const fs = require('fs');
const LOJA = __dirname;
const puppeteer = require(path.join(LOJA, 'node_modules/puppeteer-core'));

const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:' + (process.env.PORTA || 8796) + '/';
const ANDROID = process.env.LOJA === 'android';
const SAIDA = process.env.SAIDA || path.join(__dirname, ANDROID ? 'capturas-android' : 'capturas');
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const SO = process.env.SO || '';
const esperar = ms => new Promise(r => setTimeout(r, ms));

// O que a casca injeta no site antes de ele carregar (App.js,
// injectedJavaScriptBeforeContentLoaded), mais o canal de mensagens. Só no
// quadro do site: a página de fora é a casca.
const COMO_NA_CASCA = (android) => {
  if (window === window.top) return;
  window.ReactNativeWebView = { postMessage: s => { try { window.parent.__daCasca(s); } catch (e) {} } };
  window.cascaTemApple = !android; window.cascaTemLocal = true; window.cascaPedeLocal = true;
  window.cascaTemExplorarWeb = true; window.cascaBarraSpotAI = true;
};

const TELAS = [
  ['01-voce.png', async f => {
    await f.evaluate(async () => { goTo('dashboard'); await loadDashboard(); darDadosDeViagens(); });
    await esperar(6000); // o placar conta do zero e as fotos abrem em leque
  }],
  ['02-ficha.png', async f => {
    await f.evaluate(async () => {
      await loadDashboard(); await hsAbrir();
      const s = allSpotsFlat().find(x => x.name === 'Mercado Municipal');
      await openPlace(s.id, 'hotspots');
    });
    await esperar(4000);
    // No 9:16 da Play a foto do lugar toma a tela e a nota e os amigos ficam
    // de fora: a ficha desce um pouco, como quem começou a ler.
    if (ANDROID) {
      await f.evaluate(() => {
        const rola = [...document.querySelectorAll('.screen.active, .screen.active *')].find(e => e.scrollHeight > e.clientHeight + 80 && /auto|scroll/.test(getComputedStyle(e).overflowY)) || document.scrollingElement;
        rola.scrollTop = 250;
      });
      await esperar(1200);
    }
  }],
  ['03-hotspots.png', async f => {
    await f.evaluate(async () => { await loadDashboard(); HSV.aba = 'voce'; await hsAbrir(); });
    await esperar(3500);
  }],
  ['04-lista.png', async f => {
    await f.evaluate(async () => {
      await loadDashboard(); await lsAbrir();
      const l = LS2.listas.find(x => x.nome === 'Rio em janeiro');
      await lsVer(l.id);
    });
    await esperar(3000);
  }],
  ['05-amiga.png', async f => {
    await f.evaluate(async () => { await loadDashboard(); await openFriend(DEMO.ANA); });
    await esperar(3500);
  }]
];

(async () => {
  fs.mkdirSync(SAIDA, { recursive: true });
  const navegador = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'] });
  const erros = [];
  for (const [nome, montar] of TELAS) {
    if (SO && !nome.startsWith(SO)) continue;
    const pagina = await navegador.newPage();
    await pagina.setViewport(ANDROID ? { width: 405, height: 720, deviceScaleFactor: 8 / 3, isMobile: true }
      : { width: 430, height: 932, deviceScaleFactor: 3, isMobile: true });
    if (ANDROID) await pagina.setUserAgent(UA_ANDROID);
    await pagina.evaluateOnNewDocument(() => { try { localStorage.setItem('spot_idioma', 'pt'); } catch (e) {} });
    await pagina.evaluateOnNewDocument(COMO_NA_CASCA, ANDROID);
    await pagina.evaluateOnNewDocument(fs.readFileSync(path.join(LOJA, 'demo.js'), 'utf8'));
    pagina.on('pageerror', e => erros.push(nome + ' página: ' + e.message.split('\n')[0]));
    pagina.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(nome + ' console: ' + m.text().slice(0, 200)); });

    await pagina.goto(BASE + '__casca/index.html' + (ANDROID ? '?so=android' : ''), { waitUntil: 'networkidle2', timeout: 60000 });
    const site = pagina.frames().find(f => f !== pagina.mainFrame());
    if (!site) throw new Error('o quadro do site não abriu');
    await site.waitForFunction(() => typeof window.prepararDemo === 'function' && typeof window.goTo === 'function', { timeout: 30000 });
    const resumo = await site.evaluate(() => window.prepararDemo());
    if (resumo.semFoto.length) console.log('SEM FOTO:', resumo.semFoto.join(', '));
    await site.evaluate(() => document.fonts.ready);
    await pagina.evaluate(() => document.fonts.ready);

    await montar(site);
    // Toda foto carregada, nas duas camadas (site e casca).
    const conferir = async () => {
      const urls = new Set();
      document.querySelectorAll(document.getElementById('casca') ? '#casca *' : '.screen.active *, .overlay.show *').forEach(el => {
        const bg = getComputedStyle(el).backgroundImage;
        (bg.match(/url\("([^"]+)"\)/g) || []).forEach(u => urls.add(u.slice(5, -2)));
        if (el.tagName === 'IMG' && el.src) urls.add(el.src);
      });
      const ruins = [];
      await Promise.all([...urls].map(u => new Promise(ok => {
        const i = new Image(); i.onload = () => ok(); i.onerror = () => { ruins.push(u); ok(); }; i.src = u;
      })));
      return ruins;
    };
    const faltando = (await site.evaluate(conferir)).concat(await pagina.evaluate(conferir));
    if (faltando.length) erros.push(nome + ' fotos que não abriram: ' + faltando.map(u => decodeURIComponent(u).slice(-70)).join(' | '));
    // Bandeiras: o Chrome do Windows não tem o emoji de bandeira (sairia "BR").
    // No iPhone é o emoji do sistema; aqui entra o Noto, só nesses textos.
    for (const q of [pagina, site]) await q.evaluate(async () => {
      const eh = /^(?:[\u{1F1E6}-\u{1F1FF}]{2}\s*)+$/u;
      const nos = [...document.querySelectorAll('body *')].filter(el => !el.children.length && eh.test(el.textContent || ''));
      if (!nos.length) return;
      if (!document.querySelector('link[href*="Noto+Color+Emoji"]')) {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap';
        document.head.appendChild(l); await new Promise(r => { l.onload = r; l.onerror = r; });
      }
      nos.forEach(el => { el.style.fontFamily = '"Noto Color Emoji"'; });
      await Promise.all(nos.map(el => document.fonts.load('16px "Noto Color Emoji"', el.textContent)));
    });
    await esperar(800);
    console.log(nome, JSON.stringify(await pagina.evaluate(() => window.__estado)));

    const arq = path.join(SAIDA, ANDROID ? nome.replace(/\.png$/, '.jpg') : nome);
    await pagina.screenshot(ANDROID ? { path: arq, type: 'jpeg', quality: 92 } : { path: arq, type: 'png' });
    const b = fs.readFileSync(arq);
    if (ANDROID) {
      // Tamanho lido do próprio JPG (marcador SOF): a Play recusa fora da medida.
      let i = 2, medida = '?';
      while (i < b.length) { const m = b[i + 1]; if (m >= 0xC0 && m <= 0xC3) { medida = b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5); break; } i += 2 + b.readUInt16BE(i + 2); }
      console.log('  ', medida, Math.round(b.length / 1024) + 'KB');
      if (medida !== '1080x1920') erros.push(nome + ' saiu ' + medida + ', não 1080x1920');
    } else console.log('  ', b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), 'cor ' + b[25], Math.round(b.length / 1024) + 'KB');
    await pagina.close();
  }
  if (erros.length) console.log('ERROS:\n  ' + [...new Set(erros)].join('\n  '));
  await navegador.close();
})().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
