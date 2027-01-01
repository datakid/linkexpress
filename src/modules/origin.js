let originEl = null;

const centerOf = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

export const railCenter = () => centerOf(document.getElementById('tabRail'));

export const lastInteractionPoint = () => (originEl && originEl.isConnected ? centerOf(originEl) : null);

export const setInteractionOrigin = (el) => { originEl = el; };
