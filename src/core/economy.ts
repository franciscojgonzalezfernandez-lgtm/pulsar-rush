export type UpgradeId = 'power' | 'rate' | 'earn';
export const UPGRADE_IDS: UpgradeId[] = ['power', 'rate', 'earn'];
export type Upgrades = Record<UpgradeId, number>;

const BASE_COST: Record<UpgradeId, number> = { power: 40, rate: 60, earn: 50 };
const GROWTH: Record<UpgradeId, number> = { power: 1.22, rate: 1.26, earn: 1.24 };

export function upgradeCost(id: UpgradeId, level: number): number {
  return Math.round(BASE_COST[id] * Math.pow(GROWTH[id], level));
}

export function startPower(level: number): number {
  return Math.round(5 * Math.pow(1.13, level)) + level;
}

/** Multiplicador de cadencia de disparo. */
export function fireRateMult(level: number): number {
  return 1 + 0.07 * level;
}

export function earnMult(level: number): number {
  return 1 + 0.1 * level;
}

/** Potencia de referencia con la que se diseña cada etapa. */
export function basePower(stage: number): number {
  return Math.round(5 * Math.pow(1.2, stage - 1));
}

export function stageReward(stage: number): number {
  return Math.round(60 * Math.pow(1.2, stage - 1));
}

export interface RunStats {
  stage: number;
  /** 0..1 del recorrido completado: garantiza ingresos aunque la partida salga mal. */
  progress: number;
  blocksDestroyed: number;
  coreFraction: number; // 0..1 de daño hecho al núcleo
  cleared: boolean;
}

export function runCredits(s: RunStats, earnLevel: number): number {
  const r = stageReward(s.stage);
  const raw = r * 0.25 * s.progress + s.blocksDestroyed * Math.ceil(r * 0.03) + r * s.coreFraction + (s.cleared ? r * 0.5 : 0);
  return Math.round(raw * earnMult(earnLevel));
}

/** Bonus por anuncio en el menú: créditos ×2 durante unas partidas. */
export const BOOST_RUNS = 3;
export const BOOST_MULT = 2;
/** Multiplicador del anuncio recompensado al terminar la partida. */
export const REWARD_MULT = 3;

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
