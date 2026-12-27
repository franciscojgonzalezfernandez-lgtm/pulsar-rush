import { earnMult, fireRateMult, runCredits, startPower, upgradeCost, UPGRADE_IDS, type Upgrades } from './economy';
import { tierFor } from './evolution';
import { applyGate, MAX_CHARGES, type Gate } from './gates';
import { generateStage } from './level';
import { BASE_FIRE_INTERVAL, CORE_TIME, ROW_GAP, SCROLL_SPEED } from './tuning';

/**
 * Simulador abstracto de un jugador "medio": elige casi siempre la mejor puerta,
 * carga un poco las de suma y acierta parte de los disparos. Sirve para medir la
 * curva de progreso sin ejecutar el motor gráfico.
 */
export interface SimSkill {
  /** Probabilidad de elegir la mejor puerta. */
  gateAccuracy: number;
  /** Fracción de disparos que impactan donde el jugador quiere. */
  aim: number;
}
export const AVERAGE: SimSkill = { gateAccuracy: 0.85, aim: 0.55 };

const score = (p: number, g: Gate) => (g.kind === 'rate' ? p * 1.1 : applyGate(p, g));

export function simulateRun(stage: number, up: Upgrades, skill: SimSkill, rand: () => number) {
  const st = generateStage(stage);
  let power = startPower(up.power);
  let rate = fireRateMult(up.rate);
  let blocks = 0;
  const rowTime = ROW_GAP / SCROLL_SPEED;
  for (const row of st.rows) {
    const shots = (rowTime / BASE_FIRE_INTERVAL) * rate * tierFor(power).bolts * skill.aim;
    if (row.kind === 'gates') {
      const charge = (g: Gate): Gate =>
        g.kind === 'add' ? { kind: 'add', value: g.value + Math.min(MAX_CHARGES, Math.round(shots * 0.5)) * (g.step ?? 1) } : g;
      const opts = [charge(row.left), charge(row.right)].sort((a, b) => score(power, b) - score(power, a));
      const g = rand() < skill.gateAccuracy ? opts[0] : opts[1];
      if (g.kind === 'rate') rate *= 1 + g.value / 100;
      power = applyGate(power, g);
    } else {
      // Rompe los bloques que le da tiempo, empezando por los más débiles.
      let dmg = shots * power;
      for (const hp of row.hp.filter((h) => h > 0).sort((a, b) => a - b)) {
        if (dmg < hp) break;
        dmg -= hp;
        blocks++;
      }
    }
  }
  const coreDmg = (CORE_TIME / BASE_FIRE_INTERVAL) * rate * tierFor(power).bolts * skill.aim * power;
  const coreFraction = Math.min(1, coreDmg / st.coreHp);
  return { cleared: coreFraction >= 1, blocks, coreFraction };
}

/** Juega desde cero hasta `maxStage` comprando siempre la mejora más barata. */
export function simulateProgress(maxStage: number, skill: SimSkill, rand: () => number, maxRuns = 5000) {
  const up: Upgrades = { power: 0, rate: 0, earn: 0 };
  let credits = 0;
  let stage = 1;
  const runsPerStage: number[] = [];
  let runsHere = 0;
  let total = 0;
  while (stage <= maxStage && total < maxRuns) {
    const r = simulateRun(stage, up, skill, rand);
    total++;
    runsHere++;
    credits += runCredits({ stage, progress: 1, blocksDestroyed: r.blocks, coreFraction: r.coreFraction, cleared: r.cleared }, up.earn);
    for (;;) {
      const id = [...UPGRADE_IDS].sort((a, b) => upgradeCost(a, up[a]) - upgradeCost(b, up[b]))[0];
      const cost = upgradeCost(id, up[id]);
      if (credits < cost) break;
      credits -= cost;
      up[id]++;
    }
    if (r.cleared) {
      runsPerStage.push(runsHere);
      runsHere = 0;
      stage++;
    }
  }
  return { runsPerStage, totalRuns: total, upgrades: up, reached: stage, earn: earnMult(up.earn) };
}
