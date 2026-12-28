// google.maps DE MENTIRA, só pro teste local (ferramentas/explorar-mapa.mjs).
//
// A chave do mapa só vale em meuspot.app, então o mapa do Explorar nunca rodou
// fora do app: mexer em pino era às cegas. Isto aqui imita o pedaço da
// biblioteca do Google que o Explorar usa (Map, OverlayView, LatLng,
// LatLngBounds, Point), com a mesma projeção (Mercator), pra o código de
// verdade do app posicionar os pinos, agrupar e enquadrar.
//
// O que NÃO imita: as ruas e os nomes de rua do Google (o fundo é um xadrez
// nas cores do estilo), o arrasto com o dedo e a pinça. O logo e a faixa de
// direitos são desenhados no lugar onde o Google os põe, pra conferir que
// nada do app fica por cima deles.
(function () {
  const LADO = 256;
  const mx = (lng) => (lng + 180) / 360;
  const my = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
  const delat = (y) => { const n = Math.PI - 2 * Math.PI * y; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))) };
  const num = (v) => (typeof v === 'function' ? v() : v);

  class LatLng {
    constructor(a, b) { if (a && typeof a === 'object') { b = num(a.lng); a = num(a.lat) } this._lat = Number(a); this._lng = Number(b) }
    lat() { return this._lat } lng() { return this._lng } toJSON() { return { lat: this._lat, lng: this._lng } }
  }
  const LL = (p) => (p instanceof LatLng ? p : new LatLng(p));
  class LatLngBounds {
    constructor(sw, ne) { this.s = 90; this.n = -90; this.w = 180; this.e = -180; if (sw) this.extend(sw); if (ne) this.extend(ne) }
    extend(p) { p = LL(p); this.s = Math.min(this.s, p.lat()); this.n = Math.max(this.n, p.lat()); this.w = Math.min(this.w, p.lng()); this.e = Math.max(this.e, p.lng()); return this }
    getNorthEast() { return new LatLng(this.n, this.e) } getSouthWest() { return new LatLng(this.s, this.w) }
    getCenter() { return new LatLng((this.s + this.n) / 2, (this.w + this.e) / 2) }
    contains(p) { p = LL(p); return p.lat() >= this.s && p.lat() <= this.n && p.lng() >= this.w && p.lng() <= this.e }
  }
  class Point { constructor(x, y) { this.x = x; this.y = y } }

  function corDoEstilo(estilos, tipo, padrao) {
    let cor = padrao;
    (estilos || []).forEach((e) => { if (e.featureType === tipo && (!e.elementType || e.elementType === 'geometry')) (e.stylers || []).forEach((s) => { if (s.color) cor = s.color }) });
    return cor;
  }

  class Map {
    constructor(el, op) {
      this.el = el; this.op = op || {}; this.c = LL(this.op.center || { lat: 0, lng: 0 }); this.z = this.op.zoom || 3; this.ouv = {}; this.camadas = [];
      const terra = corDoEstilo(this.op.styles, 'landscape', this.op.backgroundColor || '#e5e3df');
      const rua = corDoEstilo(this.op.styles, 'road', '#ffffff'), via = corDoEstilo(this.op.styles, 'road.arterial', rua);
      el.style.overflow = 'hidden'; el.style.backgroundColor = terra;
      this.fundo = document.createElement('div');
      this.fundo.style.cssText = 'position:absolute;inset:-60%;transform:rotate(14deg);background:'
        + 'repeating-linear-gradient(0deg,transparent 0 68px,' + rua + ' 68px 74px),'
        + 'repeating-linear-gradient(90deg,transparent 0 92px,' + rua + ' 92px 98px),'
        + 'repeating-linear-gradient(0deg,transparent 0 290px,' + via + ' 290px 301px),' + terra;
      el.appendChild(this.fundo);
      this.pane = document.createElement('div'); this.pane.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
      el.appendChild(this.pane);
      // Onde o Google põe o logo e os direitos (não saem com disableDefaultUI).
      const logo = document.createElement('div'); logo.className = 'mapa-de-mentira-logo';
      logo.style.cssText = 'position:absolute;left:6px;bottom:4px;width:66px;height:26px;z-index:3;font:600 17px/26px sans-serif;color:#fff;text-shadow:0 0 2px #000;pointer-events:none';
      logo.textContent = 'Google'; el.appendChild(logo);
      const dir = document.createElement('div'); dir.className = 'mapa-de-mentira-direitos';
      dir.style.cssText = 'position:absolute;right:0;bottom:0;height:14px;padding:0 6px;z-index:3;font:10px/14px sans-serif;color:#000;background:rgba(245,245,245,.7);pointer-events:none';
      dir.textContent = 'Dados cartográficos ©2026 Google   Termos'; el.appendChild(dir);
      el.addEventListener('click', (e) => { if (e.target === el || e.target === this.fundo || e.target === this.pane) this._dispara('click') });
      if (window.ResizeObserver) new ResizeObserver(() => this._mudou()).observe(el);
      this._mudou();
    }
    _escala() { return LADO * Math.pow(2, this.z) }
    _px(p) { p = LL(p); const s = this._escala(); return new Point((mx(p.lng()) - mx(this.c.lng())) * s + this.el.clientWidth / 2, (my(p.lat()) - my(this.c.lat())) * s + this.el.clientHeight / 2) }
    _ll(pt) { const s = this._escala(); return new LatLng(delat(my(this.c.lat()) + (pt.y - this.el.clientHeight / 2) / s), (mx(this.c.lng()) + (pt.x - this.el.clientWidth / 2) / s) * 360 - 180) }
    getBounds() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return undefined; return new LatLngBounds(this._ll({ x: 0, y: h }), this._ll({ x: w, y: 0 })) }
    getZoom() { return this.z } getCenter() { return this.c } getDiv() { return this.el } setOptions() {}
    setZoom(z) { this.z = Math.max(1, Math.min(21, z)); this._mudou() }
    setCenter(c) { this.c = LL(c); this._mudou() } panTo(c) { this.setCenter(c) }
    fitBounds(b, folga) {
      folga = typeof folga === 'number' ? { top: folga, left: folga, right: folga, bottom: folga } : (folga || {});
      const w = Math.max(40, this.el.clientWidth - (folga.left || 0) - (folga.right || 0)), h = Math.max(40, this.el.clientHeight - (folga.top || 0) - (folga.bottom || 0));
      const dx = Math.abs(mx(b.e) - mx(b.w)) || 1e-9, dy = Math.abs(my(b.s) - my(b.n)) || 1e-9;
      this.z = Math.max(1, Math.min(21, Math.floor(Math.min(Math.log2(w / (dx * LADO)), Math.log2(h / (dy * LADO))))));
      const s = this._escala(), ox = ((folga.left || 0) - (folga.right || 0)) / 2, oy = ((folga.top || 0) - (folga.bottom || 0)) / 2;
      this.c = new LatLng(delat((my(b.n) + my(b.s)) / 2 - oy / s), ((mx(b.w) + mx(b.e)) / 2 - ox / s) * 360 - 180);
      this._mudou();
    }
    addListener(ev, fn) { (this.ouv[ev] = this.ouv[ev] || []).push(fn); return { remove: () => { this.ouv[ev] = (this.ouv[ev] || []).filter((f) => f !== fn) } } }
    _dispara(ev) { (this.ouv[ev] || []).slice().forEach((f) => { try { f() } catch (e) { console.error(e) } }) }
    _mudou() {
      this.camadas.forEach((c) => { if (c._pronta && c.draw) c.draw() });
      clearTimeout(this._t); this._t = setTimeout(() => this._dispara('idle'), 80);
    }
  }
  class OverlayView {
    setMap(m) { this.map = m; if (!m) { if (this.onRemove) this.onRemove(); return } m.camadas.push(this); setTimeout(() => { if (this.onAdd) this.onAdd(); this._pronta = true; if (this.draw) this.draw() }, 0) }
    getPanes() { const p = this.map.pane; return { overlayMouseTarget: p, overlayLayer: p, floatPane: p, markerLayer: p } }
    getProjection() { const m = this.map; if (!m || !this._pronta) return undefined; return { fromLatLngToDivPixel: (p) => m._px(p), fromLatLngToContainerPixel: (p) => m._px(p), fromContainerPixelToLatLng: (pt) => m._ll(pt), fromDivPixelToLatLng: (pt) => m._ll(pt) } }
    static preventMapHitsAndGesturesFrom() {}
  }
  class Marker { constructor() {} setMap() {} setPosition() {} setIcon() {} addListener() { return { remove() {} } } }
  window.google = { maps: { Map, LatLng, LatLngBounds, Point, OverlayView, Marker, SymbolPath: { CIRCLE: 0 },
    event: { addListener: (o, ev, fn) => o.addListener(ev, fn), addListenerOnce: (o, ev, fn) => { const h = o.addListener(ev, () => { h.remove(); fn() }); return h }, trigger: (o, ev) => o._dispara && o._dispara(ev) } } };
})();
