import { BONUS_LEVEL, type Upgrades } from './economy';

export interface SaveData {
  cash: number;
  /** Mundo actual (1..n). Al superarlo, el cohete empieza de cero en el siguiente. */
  level: number;
  upgrades: Upgrades;
  best: number;
  /** Objetivos ya destruidos en el mundo actual (no reaparecen). */
  destroyed: number[];
  /** Mundo más alto desbloqueado. */
  maxLevel: number;
  /** Estado guardado de los otros mundos, para poder volver a ellos con su misil. */
  archive: Record<string, WorldState>;
  /** Moneda de pago: se compra con dinero real. */
  gems: number;
  /** Aspecto especial del misil en uso ('' = el propio de cada mundo) y los comprados. */
  skin: string;
  skins: string[];
  /** Último mundo, desbloqueado con gemas. */
  bonusWorld: boolean;
  muted: boolean;
  noAds: boolean;
  runs: number;
  /** Vuelos restantes con dinero ×2 (bonus por anuncio). */
  boostRuns: number;
  /** Momento (ms) en que vuelve a estar disponible la cápsula de suministros. */
  crateAt: number;
  /** Dinero gratis por anuncio: usos que quedan hoy. */
  freeCashDay: string;
  freeCashLeft: number;
}

export interface WorldState {
  upgrades: Upgrades;
  best: number;
  destroyed: number[];
  /** Dinero de ese mundo: cada mundo tiene su propia cuenta. */
  cash?: number;
}

const KEY = 'pulsar-rush-save-v2';
export const FREE_CASH_PER_DAY = 3;

export function freshUpgrades(): Upgrades {
  return { engine: 0, fuel: 0, income: 0 };
}

export function defaultSave(): SaveData {
  return {
    cash: 0,
    level: 1,
    upgrades: freshUpgrades(),
    best: 0,
    destroyed: [],
    maxLevel: 1,
    archive: {},
    gems: 0,
    skin: '',
    skins: [],
    bonusWorld: false,
    muted: false,
    noAds: false,
    runs: 0,
    boostRuns: 0,
    crateAt: 0,
    freeCashDay: '',
    freeCashLeft: FREE_CASH_PER_DAY,
  };
}

export function parseSave(raw: string | null): SaveData {
  const d = defaultSave();
  if (!raw) return d;
  try {
    const p = JSON.parse(raw);
    const up = p.upgrades ?? {};
    const s: SaveData = { ...d, ...p, upgrades: { engine: up.engine ?? 0, fuel: up.fuel ?? 0, income: up.income ?? 0 } };
    s.maxLevel = Math.max(s.maxLevel, s.level);
    if (!Array.isArray(s.destroyed)) s.destroyed = [];
    if (!s.archive || typeof s.archive !== 'object') s.archive = {};
    if (!Array.isArray(s.skins)) s.skins = [];
    return s;
  } catch {
    return d;
  }
}

/** Cambia de mundo guardando el misil, el récord, los objetivos y el dinero del actual. */
export function switchWorld(s: SaveData, level: number): void {
  const allowed = level === BONUS_LEVEL ? s.bonusWorld : level >= 1 && level <= s.maxLevel;
  if (level === s.level || !allowed) return;
  s.archive[s.level] = { upgrades: s.upgrades, best: s.best, destroyed: s.destroyed, cash: s.cash };
  const w = s.archive[level];
  s.upgrades = w ? { ...freshUpgrades(), ...w.upgrades } : freshUpgrades();
  s.best = w?.best ?? 0;
  s.destroyed = w?.destroyed ?? [];
  // El dinero no viaja entre mundos: cada uno empieza de cero y guarda lo suyo.
  s.cash = w?.cash ?? 0;
  delete s.archive[level];
  s.level = level;
}

/** Desbloquea el mundo siguiente al actual y entra en él con un misil nuevo. */
export function advanceWorld(s: SaveData): void {
  s.maxLevel = Math.max(s.maxLevel, s.level + 1);
  switchWorld(s, s.level + 1);
}

let cache: SaveData | null = null;

export function load(): SaveData {
  if (!cache) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      /* almacenamiento no disponible */
    }
    cache = parseSave(raw);
  }
  return cache;
}

export function persist(): void {
  if (!cache) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* almacenamiento no disponible */
  }
}
