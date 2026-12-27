export type UpgradeId = 'engine' | 'fuel' | 'income';
export const UPGRADE_IDS: UpgradeId[] = ['engine', 'fuel', 'income'];
export type Upgrades = Record<UpgradeId, number>;
export const MAX_LEVEL = 40;

const BASE_COST: Record<UpgradeId, number> = { engine: 70, fuel: 45, income: 80 };
const GROWTH: Record<UpgradeId, number> = { engine: 1.2, fuel: 1.19, income: 1.22 };

/** Cada mundo multiplica precios y premios: el cohete empieza de cero pero los números crecen. */
export function worldMult(level: number): number {
  return Math.pow(2.5, level - 1);
}

export function upgradeCost(id: UpgradeId, lvl: number, level: number): number {
  return Math.round(BASE_COST[id] * Math.pow(GROWTH[id], lvl) * worldMult(level));
}

export function incomeMult(lvl: number): number {
  return 1 + 0.15 * lvl;
}

/** Distancia a la meta de cada mundo, en metros. */
export function finishDistance(level: number): number {
  return 5000 + 500 * (Math.min(level, 7) - 1);
}

export const CASH_PER_METER = 0.4;
export const TARGET_CASH = 30;

export interface FlightResult {
  level: number;
  distance: number;
  /** Suma de valores de los objetivos destruidos. */
  targets: number;
  finished: boolean;
}

/** Premio que se cobra en el momento de destruir un objetivo. */
export function targetCash(value: number, incomeLvl: number, level: number): number {
  return Math.round(value * TARGET_CASH * incomeMult(incomeLvl) * worldMult(level));
}

export function flightCash(r: FlightResult, incomeLvl: number): number {
  const raw = r.distance * CASH_PER_METER + r.targets * TARGET_CASH + (r.finished ? finishDistance(r.level) * 0.5 : 0);
  return Math.round(raw * incomeMult(incomeLvl) * worldMult(r.level));
}

/** Bonus por anuncio en el hangar: dinero ×2 durante unos vuelos. */
export const BOOST_RUNS = 3;
export const BOOST_MULT = 2;
/** Ruleta del anuncio recompensado al terminar el vuelo: probabilidad decreciente. */
export const AD_WHEEL = [
  { mult: 2, weight: 50 },
  { mult: 3, weight: 30 },
  { mult: 6, weight: 15 },
  { mult: 10, weight: 5 },
];
/** Devuelve el índice del sector que toca para un número aleatorio 0..1. */
export function spinWheel(rnd: number): number {
  const total = AD_WHEEL.reduce((a, s) => a + s.weight, 0);
  let pick = rnd * total;
  for (let i = 0; i < AD_WHEEL.length; i++) {
    pick -= AD_WHEEL[i].weight;
    if (pick < 0) return i;
  }
  return AD_WHEEL.length - 1;
}
/** Cápsula de suministros gratuita. */
export const CRATE_COOLDOWN_MS = 2 * 60 * 60 * 1000;
export function crateCash(level: number): number {
  return Math.round(400 * worldMult(level));
}

export function fmt(n: number): string {
  if (n < 1000) return String(Math.floor(n));
  const units = ['K', 'M', 'B', 'T'];
  let u = -1;
  while (n >= 1000 && u < units.length - 1) {
    n /= 1000;
    u++;
  }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)) + units[u];
}
