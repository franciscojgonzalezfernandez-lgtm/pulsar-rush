import { GFX } from './gfx';

const G = 9.81;

export interface Wave {
  dx: number;
  dz: number;
  /** Número de onda (2π / longitud). */
  k: number;
  /** Amplitud (m). */
  a: number;
  /** Velocidad angular. */
  w: number;
  /** Pendiente (para el desplazamiento horizontal). */
  q: number;
}

/** Olas de Gerstner a partir de GFX.waves. El shader del mar y la flotación de los barcos usan esta misma lista. */
export function buildWaves(): Wave[] {
  return GFX.waves.list.map((o) => {
    const k = (Math.PI * 2) / o.length;
    const rad = (o.angle * Math.PI) / 180;
    return { dx: Math.sin(rad), dz: Math.cos(rad), k, a: (o.steepness / k) * GFX.waves.amplitude, w: Math.sqrt(G * k) * o.speed, q: o.steepness };
  });
}

/** Altura del agua y pendiente en un punto (aproximación: ignora el desplazamiento horizontal, suficiente para flotar). */
export function sampleWaves(waves: Wave[], x: number, z: number, t: number, out: { y: number; sx: number; sz: number }) {
  let y = 0;
  let sx = 0;
  let sz = 0;
  for (const w of waves) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.w * t;
    y += w.a * Math.sin(ph);
    const c = w.a * w.k * Math.cos(ph);
    sx += w.dx * c;
    sz += w.dz * c;
  }
  out.y = y;
  out.sx = sx;
  out.sz = sz;
  return out;
}
