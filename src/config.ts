export { BASE_FIRE_INTERVAL, CORE_TIME, CRASH_KEEP, ROW_GAP, SCROLL_SPEED } from './core/tuning';

export const W = 720;
const hasWindow = typeof window !== 'undefined';
const aspect = hasWindow ? window.innerHeight / window.innerWidth : 16 / 9;
/** Alto lógico: se adapta a pantallas alargadas (hasta 20:9) en vez de dejar bandas. */
export const H = Math.round(Math.min(1600, Math.max(1280, W * aspect)));
/** Desplazamiento para centrar los menús, diseñados sobre 1280 de alto. */
export const OY = (H - 1280) / 2;
export const PLAYER_Y = H - 260;
export const BOLT_SPEED = 1150;

/** Margen superior seguro (notch / isla dinámica) en unidades de juego. */
function measureSafeTop(): number {
  if (!hasWindow || aspect < 1280 / W) return 0;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);width:0;visibility:hidden';
  document.body.appendChild(probe);
  const px = probe.getBoundingClientRect().height;
  probe.remove();
  return Math.round((px * W) / window.innerWidth);
}
export const SAFE_TOP = measureSafeTop();
export const COLS = 5;
export const COL_W = W / COLS;

export const COLORS = {
  bg: 0x05030f,
  cyan: 0x22e6ff,
  magenta: 0xff2bd6,
  green: 0x3dff9a,
  red: 0xff3b5c,
  yellow: 0xffe14a,
  violet: 0x8a5cff,
  white: 0xffffff,
};

export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
