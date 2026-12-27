import { finishDistance, rank } from './economy';
import { makeRng } from './rng';
import { worldFor } from './worlds';

/** Los objetivos se dibujan y colisionan ampliados para verse bien desde lejos. */
export const TARGET_SCALE = 1.7;
/** Agua por encima de la vela de un submarino sumergido (m). */
export const SUB_DEPTH = 2.5;

export type ItemKind = 'target' | 'fuel' | 'obstacle';
export interface CourseItem {
  id: number;
  kind: ItemKind;
  model: string;
  x: number;
  /** Base del objeto (0 = apoyado en la superficie) o centro si es aéreo. */
  y: number;
  z: number;
  r: number;
  /** Altura del volumen de contacto; 0 = esfera de radio r centrada en y. */
  h: number;
  value: number;
  rot: number;
}

export interface Course {
  level: number;
  finish: number;
  items: CourseItem[];
}

/** Recorrido determinista: el mismo nivel es igual para todos los jugadores. */
export function generateCourse(level: number): Course {
  const rng = makeRng(level * 9973 + 7);
  const world = worldFor(level);
  const finish = finishDistance(level);
  const items: CourseItem[] = [];
  const total = world.targets.reduce((a, t) => a + t.weight, 0);
  // La dificultad sube con el nivel: más obstáculos y menos combustible por el camino.
  const obstacleChance = Math.min(0.3, 0.1 + rank(level) * 0.025);
  const fuelChance = Math.max(0.12, 0.24 - rank(level) * 0.012);
  let z = 190;
  let id = 0;
  while (z < finish - 120) {
    const roll = rng.next();
    const x = rng.range(-64, 64);
    const rot = rng.range(0, Math.PI * 2);
    if (roll < obstacleChance) {
      const o = world.obstacle;
      const air = o.air;
      items.push({
        id: id++, kind: 'obstacle', model: o.model, x, z, rot, value: 0,
        y: air ? rng.range(air[0], air[1]) : 0,
        r: o.r * rng.range(0.8, 1.25),
        h: air ? 0 : rng.range(o.h[0], o.h[1]),
      });
    } else if (roll < obstacleChance + fuelChance) {
      items.push({ id: id++, kind: 'fuel', model: 'fuel', x, y: rng.range(18, 55), z, r: 9, h: 0, value: 0, rot });
    } else {
      let pick = rng.next() * total;
      let def = world.targets[0];
      for (const t of world.targets) {
        pick -= t.weight;
        if (pick <= 0) {
          def = t;
          break;
        }
      }
      items.push({
        id: id++, kind: 'target', model: def.model, x, z, rot, r: def.r * TARGET_SCALE, h: def.h * TARGET_SCALE, value: def.value,
        // Los submarinos van sumergidos: solo se les alcanza hundiendo el misil sobre ellos.
        y: def.air ? rng.range(def.air[0], def.air[1]) : def.model === 'sub' ? -(def.h * TARGET_SCALE + SUB_DEPTH) : 0,
      });
    }
    z += rng.range(105, 185);
  }
  return { level, finish, items };
}
