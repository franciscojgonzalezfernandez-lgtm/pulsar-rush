import * as THREE from 'three';
import { GFX } from './gfx';

/** Texturas generadas por código (sin archivos): chapa con paneles, camuflaje, roca y hormigón. */
function hash(x: number, y: number, s: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
/** Ruido de valor que se repite cada `period` celdas, para que la textura enlace sin costuras. */
function vnoise(x: number, y: number, period: number, s: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = (a: number) => ((a % period) + period) % period;
  const a = hash(w(xi), w(yi), s);
  const b = hash(w(xi + 1), w(yi), s);
  const c = hash(w(xi), w(yi + 1), s);
  const d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, period: number, s: number, oct = 4) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * vnoise(x * f, y * f, period * f, s + i * 13);
    f *= 2;
    amp *= 0.5;
  }
  return v / (1 - Math.pow(0.5, oct));
}

function canvasTex(size: number, fill: (data: Uint8ClampedArray) => void, srgb: boolean): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  fill(img.data);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = GFX.pbr.anisotropy;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/** Juego PBR de un material: color (albedo), normales, rugosidad y la altura original (bump). */
export interface Tex {
  map: THREE.Texture;
  normal: THREE.Texture;
  rough: THREE.Texture;
  bump: THREE.Texture;
}
const cache: Partial<Record<string, Tex>> = {};
/**
 * De una única función de altura/tono salen los tres mapas PBR:
 * - color: el tono tal cual;
 * - normales: pendiente de la altura (filtro de Sobel), con la fuerza de GFX.pbr.normal;
 * - rugosidad: las zonas oscuras (juntas, grietas, suciedad) son más mates que las claras.
 */
const pair = (key: keyof typeof GFX.pbr.normal, _size: number, fn: (u: number, v: number) => number): Tex => {
  let t = cache[key];
  if (!t) {
    const size = GFX.pbr.size;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = Math.max(0, Math.min(1, fn(x / size, y / size)));
    const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
    const gray = (srgb: boolean, f: (v: number) => number) =>
      canvasTex(size, (d) => {
        for (let i = 0; i < size * size; i++) {
          d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = f(h[i]) * 255;
          d[i * 4 + 3] = 255;
        }
      }, srgb);
    const strength = GFX.pbr.normal[key];
    const normal = canvasTex(size, (d) => {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
          const dy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
          const nx = -dx * strength;
          const ny = dy * strength;
          const inv = 1 / Math.hypot(nx, ny, 1);
          const i = (y * size + x) * 4;
          d[i] = (nx * inv * 0.5 + 0.5) * 255;
          d[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
          d[i + 2] = (inv * 0.5 + 0.5) * 255;
          d[i + 3] = 255;
        }
      }
    }, false);
    const [rLight, rDark] = GFX.pbr.roughness[key];
    const rough = gray(false, (v) => rDark + (rLight - rDark) * Math.max(0, Math.min(1, (v - 0.45) / 0.45)));
    t = cache[key] = { map: gray(true, (v) => v), normal, rough, bump: gray(false, (v) => v) };
  }
  return t;
};

/** Copia de un juego PBR con otra repetición (cada malla puede tener su escala). */
export function tiled(t: Tex, rx: number, ry: number): Tex {
  const c = (x: THREE.Texture) => {
    const k = x.clone();
    k.repeat.set(rx, ry);
    return k;
  };
  return { map: c(t.map), normal: c(t.normal), rough: c(t.rough), bump: c(t.bump) };
}

/** Chapa pintada: juntas entre paneles, remaches, suciedad y arañazos. */
export const panelTex = () =>
  pair('panel', 256, (u, v) => {
    const P = 4;
    const pu = (u * P) % 1;
    const pv = (v * P + (Math.floor(u * P) % 2) * 0.5) % 1;
    const edge = Math.min(pu, 1 - pu, pv, 1 - pv);
    let g = 0.86 + 0.1 * fbm(u * 8, v * 8, 8, 1) - 0.1 * fbm(u * 3, v * 3, 3, 5);
    g -= 0.05 * hash(Math.floor(u * 256), Math.floor(v * 256), 2);
    // Chorretones verticales de suciedad
    g -= 0.1 * Math.pow(vnoise(u * 40, v * 3, 40, 9), 3);
    if (edge < 0.018) g *= 0.45;
    else if (edge < 0.035) g *= 1.06;
    // Remaches en las esquinas de cada panel
    const ru = Math.min(pu, 1 - pu) - 0.09;
    const rv = Math.min(pv, 1 - pv) - 0.09;
    if (ru * ru + rv * rv < 0.0009) g *= 0.6;
    return g;
  });

/** Camuflaje: manchas en tres tonos sobre la chapa. */
export const camoTex = () =>
  pair('camo', 256, (u, v) => {
    const n = fbm(u * 4, v * 4, 4, 21, 3);
    const tone = n > 0.6 ? 0.5 : n > 0.47 ? 0.72 : 0.95;
    return tone * (0.92 + 0.12 * fbm(u * 16, v * 16, 16, 3) - 0.05 * hash(Math.floor(u * 256), Math.floor(v * 256), 4));
  });

/** Roca: estratos, grietas y grano. */
export const rockTex = () =>
  pair('rock', 256, (u, v) => {
    const warp = fbm(u * 3, v * 3, 3, 31) * 0.35;
    const strata = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 2 * 7);
    const crack = Math.abs(fbm(u * 6, v * 6, 6, 41) - 0.5);
    let g = 0.62 + 0.22 * fbm(u * 10, v * 10, 10, 51) + 0.14 * strata;
    if (crack < 0.02) g *= 0.55;
    return g - 0.06 * hash(Math.floor(u * 256), Math.floor(v * 256), 6);
  });

/** Hormigón: manchas, poros y juntas de losa. */
export const concreteTex = () =>
  pair('concrete', 256, (u, v) => {
    const pu = (u * 3) % 1;
    const pv = (v * 3) % 1;
    const edge = Math.min(pu, 1 - pu, pv, 1 - pv);
    let g = 0.78 + 0.16 * fbm(u * 6, v * 6, 6, 61) - 0.1 * hash(Math.floor(u * 256), Math.floor(v * 256), 7);
    if (edge < 0.012) g *= 0.5;
    return g;
  });

/** Sombra de contacto suave para apoyar los objetos en el suelo. */
let blob: THREE.CanvasTexture | null = null;
export function blobShadowTex(): THREE.CanvasTexture {
  if (blob) return blob;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.4)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  blob = new THREE.CanvasTexture(cv);
  return blob;
}
