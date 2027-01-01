import { LX_DEBUG, clamp } from './util.js';
import { MQ, Motion, motionMs, scrollSettleHooks } from './motion.js';
import { viewMode } from './theme.js';
import { gridSwitch } from './tabs.js';

const REACH = 190;
const FOLLOW_S = 0.055;

let pointerFieldDirty = true;
export const assignPointerFieldDirty = (v) => (pointerFieldDirty = v);
export let pointerVX = 0;

export const initPointerField = () => {
  const grid = document.getElementById('appGrid');
  if (!grid || !MQ.hoverFine || MQ.reducedMotion) return;

  let lamps = [];
  const near = new Set();
  let active = false;
  let px = 0, py = 0, lx = 0, ly = 0;
  let lastMove = 0;
  let engageTimer = 0;

  const dim = (card) => { card.classList.remove('is-near'); near.delete(card); };

  const measure = () => {
    pointerFieldDirty = false;
    const mode = viewMode();
    const cards = mode === 'list' ? [] : [...grid.querySelectorAll(mode === 'icons' ? '.icon-plate' : '.app-card')];
    if (LX_DEBUG) window.__lxDebugPointerFieldCount = cards.length;
    lamps = cards.flatMap((card) => {
      const edge = card.querySelector(':scope > .card-edge');
      if (!edge) return [];
      const r = edge.getBoundingClientRect();
      return [{ card, left: r.left, top: r.top, right: r.right, bottom: r.bottom, blob: edge.firstElementChild }];
    });
    for (const card of near) if (!card.isConnected) dim(card);
  };

  Motion.add({
    fixed(dt) {
      if (!active || gridSwitch) return;
      const k = 1 - Math.exp(-dt / FOLLOW_S);
      lx += (px - lx) * k;
      ly += (py - ly) * k;
    },
    render() {
      if (!active || gridSwitch) return false;
      if (pointerFieldDirty) measure();
      for (const lamp of lamps) {
        const dx = Math.max(lamp.left - lx, 0, lx - lamp.right);
        const dy = Math.max(lamp.top - ly, 0, ly - lamp.bottom);
        if (dx * dx + dy * dy > REACH * REACH) {
          if (near.has(lamp.card)) dim(lamp.card);
          continue;
        }
        lamp.blob.style.transform = `translate(${(lx - lamp.left).toFixed(1)}px, ${(ly - lamp.top).toFixed(1)}px)`;
        if (!near.has(lamp.card)) { near.add(lamp.card); lamp.card.classList.add('is-near'); }
      }
      return Math.abs(px - lx) > 0.3 || Math.abs(py - ly) > 0.3;
    }
  });

  const leave = () => {
    active = false;
    pointerVX = 0;
    clearTimeout(engageTimer);
    engageTimer = 0;
    grid.classList.remove('is-engaged');
    [...near].forEach(dim);
  };

  grid.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const now = performance.now();
    if (active) pointerVX = clamp((e.clientX - px) / Math.max((now - lastMove) / 1000, 1 / 240), -4000, 4000);
    px = e.clientX;
    py = e.clientY;
    lastMove = now;
    if (!active) {
      active = true;
      lx = px;
      ly = py;
      pointerFieldDirty = true;
    }
    if (!engageTimer) engageTimer = setTimeout(() => grid.classList.add('is-engaged'), motionMs('--t-120'));
    Motion.wake();
  }, { passive: true });
  grid.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);

  const invalidate = () => { pointerFieldDirty = true; if (active) Motion.wake(); };
  grid.addEventListener('animationend', invalidate);
  window.addEventListener('scroll', invalidate, { passive: true, capture: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(invalidate).observe(grid);
  window.addEventListener('resize', invalidate, { passive: true });
};

scrollSettleHooks.push(() => { pointerFieldDirty = true; });
