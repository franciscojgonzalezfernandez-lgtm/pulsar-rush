import { generateCourse } from './course';
import { flightCash, UPGRADE_IDS, upgradeCost, MAX_LEVEL, type Upgrades } from './economy';
import { Flight } from './flight';
import { specFor } from './physics';

/** Vuelo simulado de un jugador sencillo: mantiene el motor y no gira (ignora anillos y objetivos). */
export function simulateFlight(level: number, up: Upgrades) {
  const f = new Flight(specFor(up.engine, up.fuel, level, up.glide), generateCourse(level));
  let t = 0;
  while (!f.over && t < 600) {
    f.step({ thrust: true, steer: 0 }, 1 / 60);
    t += 1 / 60;
  }
  return { distance: f.distance, finished: f.finished, time: t, targets: f.targetValue };
}

/** Juega un mundo desde cero comprando siempre la mejora más barata. */
export function simulateLevel(level: number, maxFlights = 400) {
  const up: Upgrades = { engine: 0, fuel: 0, glide: 0, income: 0 };
  let cash = 0;
  let flights = 0;
  let seconds = 0;
  for (; flights < maxFlights; ) {
    const r = simulateFlight(level, up);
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
