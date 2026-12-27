import { generateCourse } from './course';
import { flightCash, UPGRADE_IDS, upgradeCost, MAX_LEVEL, type Upgrades } from './economy';
import { Flight } from './flight';
import { specFor, VERTICAL_ANGLE, VERTICAL_RANGE } from './physics';

/**
 * Vuelo simulado de un jugador sencillo: mantiene el motor, no gira y solo cuida la altura.
 * `destroyed` acumula los objetivos destruidos, que no reaparecen.
 */
export function simulateFlight(level: number, up: Upgrades, destroyed: number[] = []) {
  const spec = specFor(up.engine, up.fuel, level);
  const f = new Flight(spec, generateCourse(level), destroyed);
  let t = 0;
  while (!f.over && t < 600) {
    const pitch = Math.max(-1, Math.min(0.55, (380 - f.state.y - f.state.vy * 1.5) / 60));
    // En vertical: sube recto un momento y luego tumba hasta el mismo ángulo que pediría en rampa.
    const tilt = spec.vertical ? (f.state.y < 50 ? 0 : (0.2 + 0.62 * pitch - VERTICAL_ANGLE) / VERTICAL_RANGE) : pitch;
    f.step({ thrust: true, steer: 0, pitch: tilt }, 1 / 60);
    t += 1 / 60;
  }
  destroyed.push(...f.destroyedNow);
  return { distance: f.distance, finished: f.finished, time: t, targets: f.targetValue };
}

/** Juega un mundo desde cero comprando siempre la mejora más barata. */
export function simulateLevel(level: number, maxFlights = 400) {
  const up: Upgrades = { engine: 0, fuel: 0, income: 0 };
  const destroyed: number[] = [];
  let cash = 0;
  let flights = 0;
  let seconds = 0;
  for (; flights < maxFlights; ) {
    const r = simulateFlight(level, up, destroyed);
    flights++;
    seconds += r.time;
    if (r.finished) return { flights, seconds, upgrades: up, finished: true };
    cash += flightCash({ level, distance: r.distance, targets: r.targets, finished: false }, up.income);
    for (;;) {
      const id = [...UPGRADE_IDS].filter((u) => up[u] < MAX_LEVEL).sort((a, b) => upgradeCost(a, up[a], level) - upgradeCost(b, up[b], level))[0];
      if (!id) break;
      const cost = upgradeCost(id, up[id], level);
      if (cash < cost) break;
      cash -= cost;
      up[id]++;
    }
  }
  return { flights, seconds, upgrades: up, finished: false };
}
