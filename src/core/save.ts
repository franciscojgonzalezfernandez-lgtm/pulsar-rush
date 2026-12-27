import type { Upgrades } from './economy';

export interface SaveData {
  cash: number;
  /** Mundo actual (1..n). Al superarlo, el cohete empieza de cero en el siguiente. */
  level: number;
  upgrades: Upgrades;
  best: number;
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

const KEY = 'pulsar-rush-save-v2';
export const FREE_CASH_PER_DAY = 3;

export function freshUpgrades(): Upgrades {
  return { engine: 0, fuel: 0, glide: 0, income: 0 };
}

export function defaultSave(): SaveData {
  return {
    cash: 0,
    level: 1,
    upgrades: freshUpgrades(),
    best: 0,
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
    return { ...d, ...p, upgrades: { ...d.upgrades, ...(p.upgrades ?? {}) } };
  } catch {
    return d;
  }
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
