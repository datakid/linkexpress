const IDLE_MS = 25000;
let idleTimer;
let armIdleAt = 0;

export const stopIdle = () => { document.body.classList.remove('is-cinema'); };

const armIdle = () => {
  const now = performance.now();
  if (now - armIdleAt < 150) return;
  armIdleAt = now;
  clearTimeout(idleTimer);
  if (document.body.classList.contains('is-cinema')) stopIdle();
  idleTimer = setTimeout(() => { if (!document.hidden) document.body.classList.add('is-cinema'); }, IDLE_MS);
};

export const initIdle = () => {
  ['pointermove', 'keydown', 'wheel', 'touchstart'].forEach((evt) =>
    document.addEventListener(evt, armIdle, { passive: true })
  );
  armIdle();
};
