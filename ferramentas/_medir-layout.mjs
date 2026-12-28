// Mede o que sai do lugar quando a tela estreita (28/12/2026, Android).
//
// O iPhone mais estreito tem 375 pontos; muito Android tem 360 e, com "tamanho
// de exibição" grande, 320. O app nunca tinha sido aberto nessas larguras. O
// pente-fino roda as mesmas telas em cada largura (LARGURA=360) e guarda esta
// medida a cada passo (MEDIR=arquivo); `comparar` diz o que mudou em relação à
// largura de base: só o que é NOVO na tela estreita, pra não acusar o que já
// é assim de propósito (faixa que rola de lado, por exemplo).

// Roda DENTRO da página (vai como texto pro Chrome): nada de fora entra aqui.
export function MEDIR() {
  const W = innerWidth;
  const raizes = [document.querySelector('.screen.active'), ...document.querySelectorAll('.overlay.show')].filter(Boolean);
  const estilos = new WeakMap();
  const estilo = (el) => { let c = estilos.get(el); if (!c) { c = getComputedStyle(el); estilos.set(el, c); } return c; };
  const caixa = (el) => {
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null;
    const c = estilo(el); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) return null;
    return r;
  };
  // Dentro de faixa que rola de lado, passar da borda é o desenho.
  const rolam = new WeakMap();
  const rolaDeLado = (el) => {
    const p = el.parentElement; if (!p || p === document.body) return false;
    if (rolam.has(p)) return rolam.get(p);
    const c = estilo(p);
    const r = (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 1) || rolaDeLado(p);
    rolam.set(p, r); return r;
  };
  const texto = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
  const vistos = new Map(), nomes = new WeakMap();
  // O mesmo elemento tem sempre o mesmo nome, e dois iguais ganham número.
  const nome = (el) => {
    if (nomes.has(el)) return nomes.get(el);
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter((c) => !/^(on|active|show|sel|aceso)$/.test(c)).slice(0, 2).join('.') : '';
    const base = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (cls ? '.' + cls : '')) + (texto(el) ? ' "' + texto(el) + '"' : '');
    const n = (vistos.get(base) || 0) + 1; vistos.set(base, n);
    const final = n > 1 ? base + ' (' + n + ')' : base;
    nomes.set(el, final); return final;
  };
  const linhas = (el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    const tops = new Set(); for (const q of r.getClientRects()) if (q.width > 1) tops.add(Math.round(q.top / 4));
    return tops.size;
  };
  const fora = [], cortado = [], encurtado = [], botoes = [], fileiras = [];
  const jaFora = new Set();
  for (const raiz of raizes) {
    for (const el of raiz.querySelectorAll('*')) {
      const r = caixa(el); if (!r) continue;
      if (el.closest('svg') && el.tagName !== 'svg') continue;
      const c = estilo(el);
      if ((r.right > W + 1 || r.left < -1) && !rolaDeLado(el) && c.position !== 'fixed') {
        let p = el.parentElement, filho = false; while (p) { if (jaFora.has(p)) { filho = true; break; } p = p.parentElement; }
        jaFora.add(el); if (!filho) fora.push(nome(el) + ' [' + Math.round(r.left) + '..' + Math.round(r.right) + ' de ' + W + ']');
        continue;
      }
      const temLetra = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (temLetra && c.overflowX === 'hidden' && c.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1) cortado.push(nome(el));
      // Texto que termina em reticências porque não coube ("18 marca…").
      if (temLetra && c.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) encurtado.push(nome(el));
      if (el.matches('button,a,[onclick],[role=button]') && !rolaDeLado(el) && texto(el)) botoes.push({ k: nome(el), l: linhas(el), h: Math.round(r.height) });
    }
    // Irmãos que eram uma fileira só: se um desce, a fileira quebrou.
    for (const pai of raiz.querySelectorAll('*')) {
      const filhos = [...pai.children].filter((f) => f.matches('button,a,[onclick],[role=button]') && caixa(f));
      if (filhos.length < 2 || rolaDeLado(filhos[0])) continue;
      const tops = filhos.map((f) => f.getBoundingClientRect()).map((q) => Math.round((q.top + q.height / 2) / 10));
      fileiras.push({ k: nome(pai).replace(/ ".*$/, '') + ' {' + filhos.length + ' botões}', umaSo: new Set(tops).size === 1 });
    }
  }
  return { larg: W, rolaAPagina: document.documentElement.scrollWidth > W + 1, fora, cortado, encurtado, botoes, fileiras };
}

// O que a tela estreita tem que a de base não tinha, passo a passo.
export function comparar(base, estreita) {
  const achados = [];
  const porPasso = new Map(base.map((p) => [p.passo, p]));
  for (const e of estreita) {
    const b = porPasso.get(e.passo); if (!b || b.ativa !== e.ativa) continue;
    const novo = [];
    if (e.rolaAPagina && !b.rolaAPagina) novo.push('a página rola de lado');
    const semMedida = (s) => s.replace(/ \[.*$/, '');
    const bFora = new Set(b.fora.map(semMedida));
    for (const f of e.fora) if (!bFora.has(semMedida(f))) novo.push('passa da borda: ' + f);
    const bCort = new Set(b.cortado);
    for (const c of e.cortado) if (!bCort.has(c)) novo.push('texto cortado: ' + c);
    const bEnc = new Set(b.encurtado || []);
    for (const c of e.encurtado || []) if (!bEnc.has(c)) novo.push('texto encurtado com reticências: ' + c);
    const bBot = new Map(b.botoes.map((x) => [x.k, x]));
    // Só o que era UMA linha: texto que já corria em várias ganhar mais uma é normal.
    for (const x of e.botoes) { const y = bBot.get(x.k); if (y && y.l === 1 && x.l > 1) novo.push('quebrou em ' + x.l + ' linhas: ' + x.k); }
    const bFil = new Map(b.fileiras.map((x) => [x.k, x.umaSo]));
    for (const x of e.fileiras) if (bFil.get(x.k) === true && !x.umaSo) novo.push('fileira desmontou: ' + x.k);
    if (novo.length) achados.push({ passo: e.passo, tela: e.ativa, novo });
  }
  return achados;
}
