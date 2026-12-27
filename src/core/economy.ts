export type UpgradeId = 'engine' | 'fuel' | 'income';
export const UPGRADE_IDS: UpgradeId[] = ['engine', 'fuel', 'income'];
export type Upgrades = Record<UpgradeId, number>;
export const MAX_LEVEL = 40;

const BASE_COST: Record<UpgradeId, number> = { engine: 70, fuel: 45, income: 80 };
const GROWTH: Record<UpgradeId, number> = { engine: 1.2, fuel: 1.19, income: 1.22 };

/** Mundo final, que se desbloquea con gemas. En dificultad y economía equivale al mundo 8. */
export const BONUS_LEVEL = 99;
export const BONUS_WORLD_GEMS = 300;
export const rank = (level: number) => (level === BONUS_LEVEL ? 8 : level);

/** Cada mundo multiplica precios y premios: el cohete empieza de cero pero los números crecen. */
export function worldMult(level: number): number {
  return Math.pow(2.5, rank(level) - 1);
}

export function upgradeCost(id: UpgradeId, lvl: number, level: number): number {
  return Math.round(BASE_COST[id] * Math.pow(GROWTH[id], lvl) * worldMult(level));
}

export function incomeMult(lvl: number): number {
  return 1 + 0.15 * lvl;
}

/** Distancia a la meta de cada mundo, en metros. */
export function finishDistance(level: number): number {
  return 5000 + 500 * (Math.min(rank(level), 7) - 1);
}

export const CASH_PER_METER = 0.4;
export const TARGET_CASH = 170;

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
/**
 * Barra del anuncio recompensado: un cursor la recorre de lado a lado y el multiplicador es el del
 * tramo donde está al pulsar. `width` es el porcentaje de barra: cuanto mayor el premio, más estrecho.
 */
export const AD_BAR = [
  { mult: 2, width: 22 },
  { mult: 3, width: 15 },
  { mult: 6, width: 9 },
  { mult: 10, width: 8 },
  { mult: 6, width: 9 },
  { mult: 3, width: 15 },
  { mult: 2, width: 22 },
];
/** Multiplicador para una posición 0..1 de la barra. */
export function barMult(pos: number): number {
  let acc = 0;
  for (const s of AD_BAR) {
    acc += s.width;
    if (pos * 100 < acc) return s.mult;
  }
  return AD_BAR[AD_BAR.length - 1].mult;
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

/** Probabilidad de cada multiplicador del anuncio: decreciente, ×10 es el más raro. */
export const AD_ODDS = [
  { mult: 2, chance: 0.45 },
  { mult: 3, chance: 0.3 },
  { mult: 6, chance: 0.18 },
  { mult: 10, chance: 0.07 },
];

/** Sortea el multiplicador del anuncio. `roll` en 0..1. No depende de la habilidad del jugador. */
export function rollAdMult(roll: number): number {
  let acc = 0;
  for (const o of AD_ODDS) {
    acc += o.chance;
    if (roll < acc) return o.mult;
  }
  return AD_ODDS[0].mult;
}

/** Posición 0..1 en la barra donde detener el cursor para un multiplicador dado. `pick` en 0..1 elige tramo y punto. */
export function barPosFor(mult: number, pick: number): number {
  const total = AD_BAR.reduce((a, b) => a + b.width, 0);
  const spans: [number, number][] = [];
  let x = 0;
  for (const b of AD_BAR) {
    if (b.mult === mult) spans.push([x / total, (x + b.width) / total]);
    x += b.width;
  }
  const i = Math.min(spans.length - 1, Math.floor(pick * spans.length));
  const [a, b] = spans[i];
  const k = (pick * spans.length) % 1;
  return a + (b - a) * (0.25 + 0.5 * k);
}
