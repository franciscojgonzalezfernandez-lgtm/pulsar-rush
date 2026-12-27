import type { Upgrades } from './economy';

export interface SaveData {
  credits: number;
  stage: number;
  upgrades: Upgrades;
  muted: boolean;
  noAds: boolean;
  runs: number;
  /** Partidas restantes con créditos ×2 (bonus por anuncio). */
  boostRuns: number;
}

const KEY = 'pulsar-rush-save-v1';

export function defaultSave(): SaveData {
  return { credits: 0, stage: 1, upgrades: { power: 0, rate: 0, earn: 0 }, muted: false, noAds: false, runs: 0, boostRuns: 0 };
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
