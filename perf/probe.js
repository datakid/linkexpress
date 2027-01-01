(() => {
  const REPS = 1;
  let seed = 7;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const store = sessionStorage;
  const rep = Number(store.getItem('perf-rep') || 0);
  const F = { n: 0, ms: 0 };
  let depth = 0;
  const timed = (fn) => function (...a) {
    if (depth) return fn.apply(this, a);
    depth++;
    const t = performance.now();
    try { return fn.apply(this, a); } finally { const d = performance.now() - t; depth--; F.ms += d; if (d > 0.15) F.n++; }
  };
  const wrapGet = (proto, name) => {
    const d = Object.getOwnPropertyDescriptor(proto, name);
    if (d && d.get) Object.defineProperty(proto, name, { ...d, get: timed(d.get) });
  };
  Element.prototype.getBoundingClientRect = timed(Element.prototype.getBoundingClientRect);
  Element.prototype.getAnimations = timed(Element.prototype.getAnimations);
  Element.prototype.scrollIntoView = timed(Element.prototype.scrollIntoView);
  ['scrollWidth', 'scrollHeight', 'clientWidth', 'clientHeight', 'scrollTop'].forEach((n) => wrapGet(Element.prototype, n));
  ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft'].forEach((n) => wrapGet(HTMLElement.prototype, n));
  CSSStyleDeclaration.prototype.getPropertyValue = timed(CSSStyleDeclaration.prototype.getPropertyValue);

  let longMs = 0;
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { longMs += Math.max(0, e.duration - 50); })).observe({ type: 'longtask', buffered: true }); } catch (e) {}

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const r1 = (x) => Math.round(x * 10) / 10;
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const act = (fn) => new Promise((res) => {
    const f0 = F.ms, n0 = F.n;
    let s = 0;
    requestAnimationFrame(() => { s = performance.now(); });
    const t = performance.now();
    fn();
    const sync = performance.now() - t;
    requestAnimationFrame(() => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => res({ total: sync + performance.now() - s, forced: F.ms - f0, n: F.n - n0 });
      ch.port2.postMessage(0);
    });
  });
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const sum = (rows) => ({ total: r1(med(rows.map((x) => x.total))), forced: r1(med(rows.map((x) => x.forced))), n: med(rows.map((x) => x.n)) });

  let boot = null;
  const mo = new MutationObserver(() => {
    if (!document.querySelector('#appGrid .app-card')) return;
    mo.disconnect();
    const at = performance.now();
    const snap = { forced: F.ms, n: F.n };
    requestAnimationFrame(() => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { boot = { cardsDom: r1(at), cardsPaint: r1(performance.now()), forced: r1(snap.forced), n: snap.n }; };
      ch.port2.postMessage(0);
    });
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); };

  addEventListener('error', (e) => console.log('PERF-ERR ' + e.message + ' ' + e.filename + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => console.log('PERF-REJ ' + (e.reason && e.reason.stack || e.reason)));

  addEventListener('load', async () => {
    await wait(1700);
    const out = { rep, boot, longMs: r1(longMs) };
    const sig = {};
    const geo = [...document.querySelectorAll('.site-header, .site-header h1, .lx-bar, #tabRail, .tab-btn, #tabIndicator, #appGrid, #appGrid .app-card, #appGrid .app-title, #appGrid .app-icon-wrapper')].map(box).join('|');
    sig.home = hash(geo);
    const tabs = [...document.querySelectorAll('.tab-btn')];
    const sw = [];
    for (let lap = 0; lap < 3; lap++) {
      for (let i = 1; i <= tabs.length; i++) {
        const b = tabs[i % tabs.length];
        sw.push(await act(() => b.click()));
        await wait(330);
        if (!lap) sig['tab' + (i % tabs.length)] = hash([...document.querySelectorAll('.tab-btn, #tabIndicator, #appGrid .app-card')].map(box).join('|'));
      }
    }
    out.tab = sum(sw);
    const open = await act(() => document.getElementById('lxBarSearch').click());
    out.open = sum([open]);
    await wait(450);
    const input = document.getElementById('paletteInput');
    const keys = [];
    const parts = [];
    const cursorOk = [];
    const queries = ['harvest', 'calc', 'drug list', 'bugpill', 'express', 'الحاسبة', 'zzqq', 'core'];
    for (const q of queries) {
      for (let i = 1; i <= q.length; i++) {
        keys.push(await act(() => { input.value = q.slice(0, i); input.dispatchEvent(new InputEvent('input', { bubbles: true })); }));
        if (q === 'zzqq') continue;
        const list = document.getElementById('paletteResults');
        const cur = list.querySelector('.palette-cursor');
        const isTry = list.querySelector('.palette-group-header') && !list.querySelector('.palette-item mark');
        cursorOk.push(!cur || !list.querySelector('.palette-item.is-active') || Math.abs(Number(cur.dataset.y) - list.querySelector('.palette-item.is-active').offsetTop) < 2);
        if (isTry) { parts.push(q.slice(0, i) + ':try'); continue; }
        parts.push([...list.querySelectorAll('.palette-item, .palette-group-header')].map((li) => (li.dataset.key || li.className) + (li.querySelector('.palette-item-title')?.innerHTML || '') + (li.querySelector('.palette-item-cat')?.innerHTML || '') + li.className).join('~') + '#' + document.getElementById('paletteStatus').textContent + '#' + document.getElementById('paletteDetail').textContent.replace(/\s+/g, ' '));
      }
      keys.push(await act(() => { input.value = ''; input.dispatchEvent(new InputEvent('input', { bubbles: true })); }));
      await wait(30);
    }
    out.key = sum(keys);
    out.keyMax = r1(Math.max(...keys.map((k) => k.total)));
    sig.search = hash(parts.join('\n'));
    sig.cursorMiss = cursorOk.filter((x) => !x).length;
    sig.parts = parts.map((p) => hash(p).slice(0, 3)).join('');
    const arrows = [];
    for (let i = 0; i < 12; i++) arrows.push(await act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))));
    out.arrow = sum(arrows);
    const { search } = await import('../src/search.js');
    const { paletteSearchIndex } = await import('../src/modules/palette/query.js');
    const ix = paletteSearchIndex();
    const t0 = performance.now();
    for (let k = 0; k < 20; k++) for (const q of queries) for (let i = 1; i <= q.length; i++) search(ix, q.slice(0, i), {});
    out.matchMs = Math.round((performance.now() - t0) / (20 * queries.reduce((a, q) => a + q.length, 0)) * 1000) / 1000;
    out.sig = sig;
    console.log('PERF ' + JSON.stringify(out));
    store.setItem('perf-rep', String(rep + 1));
    if (rep + 1 < REPS) location.reload();
    else { store.removeItem('perf-rep'); console.log('PERF-DONE'); }
  });
})();
