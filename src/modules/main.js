import { LX_DEBUG } from './util.js';
import { categories, loadCatalog, refreshCatalog, renderEmptyCatalog } from './catalogue.js';
import { warmGlyphs } from './marks.js';
import { assignLang, resolveInitialLang } from './i18n.js';
import { syncOpenModeUI } from './open.js';
import { initPointerField } from './pointer-field.js';
import { fitIconLabels } from './views/icons.js';
import { applyTheme, initThemeControls, tone } from './theme.js';
import { initOrbs } from './orbs.js';
import { applyStoredSoundPref, initControlToggles, initRefreshButton, initSoundResume, updateZenButtonLabel } from './controls.js';
import { applyI18n } from './i18n-apply.js';
import { activateTab, applyTabAccent, buildTabRail, currentTabId, getInitialTab, initTabGhost, initTabInput, measureRail } from './tabs.js';
import { initBarSearchButton, initPaletteDialog, initPaletteHints, initPaletteInput, syncHeroRestBox, warmPalette } from './palette/view.js';
import { initQrDialog, openQrFromUrl } from './qr-dialog.js';
import { initIdle } from './idle.js';
import { assignZenFontsPending, syncZenMetrics } from './zen.js';
import { initDebugOverlay } from './debug.js';
import { initDataMenu } from './data-menu.js';
import { initLookMenu } from './appearance-menu.js';
import { initShortcuts } from './shortcuts.js';
import { initGridKeyboardNav } from './views/nav.js';

const initFontsReady = () => {
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const applyFontsReady = () => {
        requestAnimationFrame(() => {
          measureRail();
          syncHeroRestBox();
          syncZenMetrics();
          const iconGrid = document.getElementById('appGrid');
          if (iconGrid && iconGrid.dataset.layout === 'icons') fitIconLabels(iconGrid);
          document.documentElement.classList.add('fonts-ready');
        });
      };
      if (document.documentElement.classList.contains('is-zen-transitioning')) {
        assignZenFontsPending(applyFontsReady);
      } else {
        requestAnimationFrame(applyFontsReady);
      }
    });
  } else {
    document.documentElement.classList.add('fonts-ready');
  }
};

const initViewportSync = () => {
  let debTimer;
  window.addEventListener('resize', () => {
    clearTimeout(debTimer);
    debTimer = setTimeout(() => {
      window.bgAnim?.resize();
      measureRail();
      syncHeroRestBox();
      syncZenMetrics();
      const g = document.getElementById('appGrid');
      if (g && g.classList.contains('is-auto-flow')) {
        g.classList.toggle('has-overflow', g.scrollHeight - g.clientHeight > 4);
      }
    }, 180);
  });
};

const initPageShow = () => {
  window.addEventListener('pageshow', () => {
    updateZenButtonLabel();
    let id = null;
    try { id = localStorage.getItem('lx-last-open'); } catch (err) { if (LX_DEBUG) console.warn(err); }
    if (!id) return;
    const card = document.querySelector(`.app-card[data-app-id="${CSS.escape(id.split('::')[0])}"]`);
    if (!card) return;
    card.classList.add('is-returned');
    card.addEventListener('animationend', () => card.classList.remove('is-returned'), { once: true });
  });
};

const afterPaint = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));

const pause = () => (window.scheduler && window.scheduler.yield ? window.scheduler.yield() : new Promise((resolve) => setTimeout(resolve, 0)));

const initAmbient = () => {
  syncHeroRestBox();
  syncZenMetrics();
  initOrbs();
  const cat = categories.find((c) => c.id === currentTabId);
  if (cat) window.bgAnim.seedCategory(tone(cat.accent));
  initPointerField();
  initIdle();
  initDebugOverlay();
};

const setupInteractions = async () => {
  assignLang(resolveInitialLang());
  applyI18n({ rebuild: false });

  applyTheme();
  applyStoredSoundPref();
  initSoundResume();
  const initialTab = getInitialTab();
  applyTabAccent(categories.find((c) => c.id === initialTab));
  document.body.classList.add('is-booted');
  buildTabRail();
  await pause();

  activateTab(initialTab, { pushHash: false, playSound: false, instant: true });
  await pause();
  initTabGhost();
  initFontsReady();
  initViewportSync();
  initPageShow();
  afterPaint(initAmbient);
  await pause();
  initThemeControls();
  initControlToggles();
  initTabInput();
  initPaletteInput();
  await pause();
  initQrDialog();
  openQrFromUrl();
  initPaletteDialog();
  initBarSearchButton();
  initShortcuts();
  initGridKeyboardNav();
  initPaletteHints();
};

const boot = async () => {
  const { instant } = await loadCatalog();
  await pause();
  await setupInteractions();
  await pause();
  initDataMenu();
  initLookMenu();
  syncOpenModeUI();
  initRefreshButton();
  if (!categories.length) renderEmptyCatalog();
  warmGlyphs();
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
  afterPaint(() => idle(warmPalette));
  if (instant) {
    idle(() => refreshCatalog(), { timeout: 1500 });
  }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

const isBundled = !document.querySelector('script[type="module"]');
if (isBundled && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((e) => { if (LX_DEBUG) console.warn(e); });
  });
}
