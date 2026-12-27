import { BONUS_LEVEL } from './economy';

/**
 * Mundos: cada nivel cambia de temática (tierra, mar, espacio…), de misil, de objetivos
 * y de dificultad. El misil empieza de cero en cada mundo.
 */
export type ThemeKind = 'land' | 'sea' | 'space';

export interface TargetDef {
  model: string;
  /** Radio de contacto. */
  r: number;
  /** Altura del volumen de contacto si está apoyado en la superficie; 0 = objetivo aéreo (esfera). */
  h: number;
  /** Multiplicador del premio. */
  value: number;
  /** Rango de altura para objetivos aéreos. */
  air?: [number, number];
  weight: number;
}

/** Familia de misil de cada mundo: cambia la silueta y las piezas que gana al evolucionar. */
export type RocketStyle = 'missile' | 'slbm' | 'launcher' | 'interceptor' | 'skimmer' | 'ion' | 'heavy';

export interface World {
  kind: ThemeKind;
  rocket: RocketStyle;
  name: { es: string; en: string };
  zenith: number;
  horizon: number;
  sun: number;
  fog: number;
  groundA: number;
  groundB: number;
  rock: number;
  rockTop: number;
  /** Colores del misil: cuerpo, morro y bandas. */
  hull: number;
  nose: number;
  band: number;
  /** Color de acento de la interfaz. */
  ui: number;
  ui2: number;
  sunHeight: number;
  clouds: number;
  targets: TargetDef[];
  obstacle: { model: string; r: number; h: [number, number]; air?: [number, number] };
}

const LAND_TARGETS: TargetDef[] = [
  { model: 'tank', r: 8, h: 9, value: 1, weight: 4 },
  { model: 'truck', r: 7, h: 8, value: 0.8, weight: 3 },
  { model: 'tower', r: 6, h: 28, value: 1.5, weight: 3 },
  { model: 'radar', r: 8, h: 18, value: 1.6, weight: 3 },
  { model: 'antenna', r: 5, h: 46, value: 1.3, weight: 2 },
  { model: 'plane', r: 12, h: 9, value: 2.2, weight: 2 },
  { model: 'heli', r: 8, h: 0, value: 2, air: [22, 55], weight: 2 },
];
const SEA_TARGETS: TargetDef[] = [
  { model: 'boat', r: 10, h: 11, value: 1, weight: 4 },
  { model: 'frigate', r: 17, h: 20, value: 3, weight: 2 },
  { model: 'sub', r: 13, h: 9, value: 2, weight: 3 },
  { model: 'buoy', r: 5, h: 12, value: 0.7, weight: 3 },
  { model: 'platform', r: 15, h: 36, value: 2.6, weight: 2 },
  { model: 'heli', r: 8, h: 0, value: 2, air: [22, 55], weight: 2 },
];
const SPACE_TARGETS: TargetDef[] = [
  { model: 'satellite', r: 9, h: 0, value: 1, air: [12, 60], weight: 4 },
  { model: 'fighter', r: 9, h: 0, value: 1.6, air: [12, 60], weight: 3 },
  { model: 'station', r: 17, h: 0, value: 3, air: [25, 65], weight: 2 },
  { model: 'probe', r: 7, h: 0, value: 0.8, air: [10, 50], weight: 3 },
];

export const WORLDS: World[] = [
  {
    rocket: 'missile', kind: 'land', name: { es: 'DESIERTO', en: 'DESERT' },
    zenith: 0x2f6fc4, horizon: 0xd9e6f2, sun: 0xfff1d6, fog: 0xcfd9e2,
    groundA: 0xc9a66b, groundB: 0xa9814d, rock: 0x8a5a3c, rockTop: 0xc98f5f,
    hull: 0x5d6b3c, nose: 0x2b2f24, band: 0xe8c23a, ui: 0xffb347, ui2: 0xff6a3d,
    sunHeight: 0.55, clouds: 0.45, targets: LAND_TARGETS, obstacle: { model: 'rock', r: 9, h: [30, 75] },
  },
  {
    rocket: 'slbm', kind: 'sea', name: { es: 'OCÉANO', en: 'OCEAN' },
    zenith: 0x1f5fae, horizon: 0xcfe4f3, sun: 0xfff6e0, fog: 0xbcd3e4,
    groundA: 0x0d3b66, groundB: 0x1b6a8f, rock: 0x5b5f57, rockTop: 0x4f7a3f,
    hull: 0xc9ced6, nose: 0xff6a1f, band: 0x1d2f4f, ui: 0x4fd8ff, ui2: 0xffb347,
    sunHeight: 0.42, clouds: 0.55, targets: SEA_TARGETS, obstacle: { model: 'rock', r: 10, h: [25, 60] },
  },
  {
    rocket: 'launcher', kind: 'space', name: { es: 'ÓRBITA', en: 'ORBIT' },
    zenith: 0x01030a, horizon: 0x3a7bd5, sun: 0xffffff, fog: 0x4f8fdc,
    groundA: 0x1f5fae, groundB: 0xf2f6fa, rock: 0x6a6560, rockTop: 0x8c857c,
    hull: 0xf2f2f2, nose: 0xd8a52b, band: 0x15171c, ui: 0xb79bff, ui2: 0x4fd8ff,
    sunHeight: 0.3, clouds: 0, targets: SPACE_TARGETS, obstacle: { model: 'asteroid', r: 11, h: [0, 0], air: [10, 60] },
  },
  {
    rocket: 'interceptor', kind: 'land', name: { es: 'TUNDRA', en: 'TUNDRA' },
    zenith: 0x4a78a8, horizon: 0xe9eef2, sun: 0xfff8ee, fog: 0xdfe6ec,
    groundA: 0xe6edf2, groundB: 0xb8c6d1, rock: 0x6c7a86, rockTop: 0xf4f8fb,
    hull: 0xdfe3e6, nose: 0x30343a, band: 0xc0392b, ui: 0x9fe3ff, ui2: 0xff6a3d,
    sunHeight: 0.3, clouds: 0.65, targets: LAND_TARGETS, obstacle: { model: 'rock', r: 9, h: [30, 80] },
  },
  {
    rocket: 'skimmer', kind: 'sea', name: { es: 'MAR AL ATARDECER', en: 'SUNSET SEA' },
    zenith: 0x2a2f6b, horizon: 0xffb07a, sun: 0xffd9a0, fog: 0xd9a58a,
    groundA: 0x1a2550, groundB: 0x7a4a5a, rock: 0x3f3a44, rockTop: 0x5a4a3a,
    hull: 0x3a4250, nose: 0xe8c23a, band: 0xc0392b, ui: 0xffb347, ui2: 0xff5a7a,
    sunHeight: 0.13, clouds: 0.5, targets: SEA_TARGETS, obstacle: { model: 'rock', r: 10, h: [25, 65] },
  },
  {
    rocket: 'ion', kind: 'space', name: { es: 'PLANETA ROJO', en: 'RED PLANET' },
    zenith: 0x040208, horizon: 0xd5683a, sun: 0xfff2e0, fog: 0x2a120c,
    groundA: 0xa8452a, groundB: 0xe0a070, rock: 0x5a4038, rockTop: 0x8a6a5a,
    hull: 0x2b2f38, nose: 0xc0392b, band: 0xf2f2f2, ui: 0xff8a5c, ui2: 0xb79bff,
    sunHeight: 0.25, clouds: 0, targets: SPACE_TARGETS, obstacle: { model: 'asteroid', r: 12, h: [0, 0], air: [10, 60] },
  },
];

/** Mundo final de pago (gemas): isla volcánica. */
export const BONUS_WORLD: World = {
  rocket: 'heavy', kind: 'land', name: { es: 'ISLA VOLCÁNICA', en: 'VOLCANO ISLAND' },
  zenith: 0x3a2030, horizon: 0xf08a4a, sun: 0xffc27a, fog: 0x8a5a4a,
  groundA: 0x3a3230, groundB: 0x1c1817, rock: 0x241d1c, rockTop: 0xc2491c,
  hull: 0x1a1a1e, nose: 0xd9a52b, band: 0xc0392b, ui: 0xff7a3d, ui2: 0xffd23a,
  sunHeight: 0.16, clouds: 0.6, targets: LAND_TARGETS, obstacle: { model: 'rock', r: 10, h: [35, 90] },
};

/** Aspectos especiales del misil, que se compran con gemas. */
export interface Skin {
  id: string;
  name: { es: string; en: string };
  gems: number;
  hull: number;
  nose: number;
  band: number;
}
export const SKINS: Skin[] = [
  { id: 'gold', name: { es: 'ORO', en: 'GOLD' }, gems: 120, hull: 0xd9a52b, nose: 0x2a2118, band: 0xfff2c0 },
  { id: 'stealth', name: { es: 'FURTIVO', en: 'STEALTH' }, gems: 80, hull: 0x17191d, nose: 0x0c0d10, band: 0x4fd8ff },
  { id: 'arctic', name: { es: 'ÁRTICO', en: 'ARCTIC' }, gems: 60, hull: 0xf2f6fa, nose: 0x2f6fc4, band: 0x15171c },
  { id: 'crimson', name: { es: 'CARMESÍ', en: 'CRIMSON' }, gems: 60, hull: 0xb3261e, nose: 0x15171c, band: 0xf2f2f2 },
];

/** Solo el segundo mundo lanza en vertical. */
export const VERTICAL_LEVEL = 2;

export function worldFor(level: number): World {
  if (level === BONUS_LEVEL) return BONUS_WORLD;
  return WORLDS[(level - 1) % WORLDS.length];
}

/** Evoluciones del misil según las mejoras compradas. */
export const TIER_NAMES = [
  { es: 'MK I', en: 'MK I' },
  { es: 'MK II', en: 'MK II' },
  { es: 'MK III', en: 'MK III' },
  { es: 'MK IV', en: 'MK IV' },
  { es: 'MK V', en: 'MK V' },
  { es: 'MK VI', en: 'MK VI' },
];
export function tierFor(up: { engine: number; fuel: number }): number {
  return Math.min(TIER_NAMES.length - 1, Math.floor((up.engine + up.fuel) / 6));
}
