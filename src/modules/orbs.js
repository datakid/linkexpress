import { MQ, Motion, Spring } from './motion.js';
import { ORB_SAT, hueFromHex, isLightTheme, paletteMode } from './theme.js';

const ORB_SEED = 20260101;
const CANVAS_SCALE = 0.25;
const SEED_SCALE = 0.35;
const FRAME_S = 1 / 40;

const mulberry32 = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

class OrbField {
  constructor(canvas) {
    this.cv = canvas;
    this.cx = canvas.getContext('2d');
    this.hues = [];
    this.dirty = true;
    this.lastDraw = 0;
    this.resize();
    Motion.add(this);
  }

  resize() {
    this.cv.width = Math.round(window.innerWidth * CANVAS_SCALE);
    this.cv.height = Math.round(window.innerHeight * CANVAS_SCALE);
    const { width, height } = this.cv;
    const n = window.innerWidth < 768 ? 4 : 6;
    const minSide = Math.min(width, height);
    const rand = mulberry32(ORB_SEED);
    const base = isLightTheme ? [205, 225, 195] : [222, 258, 195];
    this.orbs = Array.from({ length: n }, (_, i) => {
      const ang = i * 2.399;
      const rad = 0.34 * minSide * Math.sqrt(i / n);
      const orbit = minSide * (0.06 + rand() * 0.03);
      rand();
      const r = (rand() * 160 + 120) * (CANVAS_SCALE / SEED_SCALE) * 1.25;
      const phase = rand() * Math.PI * 2;
      this.hues[i] ||= new Spring(70, 17, base[i % 3]);
      return {
        x: width / 2 + Math.cos(ang) * rad + Math.cos(phase) * orbit,
        y: height / 2 + Math.sin(ang) * rad + Math.sin(phase) * orbit,
        r,
        hue: this.hues[i]
      };
    });
    this.draw();
  }

  refresh() {
    this.dirty = true;
    if (MQ.reducedMotion) { this.orbs.forEach((o) => o.hue.snap()); this.draw(); }
    else Motion.wake();
  }

  retarget() { this.refresh(); }

  retargetCategory(hex) {
    const hue = hueFromHex(hex);
    this.orbs.forEach((o, i) => { o.hue.to = (hue + (i - (this.orbs.length - 1) / 2) * 22 + 360) % 360; });
    this.refresh();
  }

  seedCategory(hex) {
    this.retargetCategory(hex);
    this.orbs.forEach((o) => o.hue.snap());
    this.draw();
  }

  fixed(dt) {
    if (!this.dirty) return;
    this.orbs.forEach((o) => {
      o.hue.fixed(dt);
      if (Math.abs(o.hue.v - o.hue.to) < 0.5 && Math.abs(o.hue.dv) < 2) o.hue.snap();
    });
  }

  render(now) {
    if (!this.dirty) return false;
    const moving = this.orbs.some((o) => o.hue.v !== o.hue.to);
    if (moving && now - this.lastDraw < FRAME_S) return true;
    this.lastDraw = now;
    this.draw();
    this.dirty = moving;
    return moving;
  }

  draw() {
    const { cx, cv } = this;
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.globalCompositeOperation = isLightTheme ? 'multiply' : 'screen';
    const sat = (ORB_SAT[paletteMode()] ?? 1) * 0.8;
    const s1 = Math.round(52 * sat), s2 = Math.round(44 * sat);
    const core = isLightTheme ? 62 : 35, body = isLightTheme ? 72 : 26;
    const a = isLightTheme ? 0.07 : 0.09;
    this.orbs.forEach(({ x, y, r, hue }) => {
      const g = cx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `hsla(${hue.v}, ${s1}%, ${core}%, ${a})`);
      g.addColorStop(0.3, `hsla(${hue.v}, ${s2}%, ${body}%, ${a * 0.4})`);
      g.addColorStop(0.65, `hsla(${hue.v}, ${s2}%, ${body}%, ${a * 0.12})`);
      g.addColorStop(1, `hsla(${hue.v}, ${s2}%, ${body}%, 0)`);
      cx.fillStyle = g;
      cx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
}

export const initOrbs = () => {
  window.bgAnim = new OrbField(document.getElementById('gradient-canvas'));
};
