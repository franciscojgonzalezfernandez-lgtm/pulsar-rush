import type { Course, CourseItem } from './course';
import { initialState, speedOf, step, type FlightInput, type FlightState, type RocketSpec } from './physics';

export type FlightEvent =
  | { type: 'target' | 'fuel' | 'obstacle'; item: CourseItem }
  | { type: 'bounce' | 'splash' | 'finish' };

export const FUEL_BOOST = 10;
export const FUEL_GAIN = 0.22;

/** Un vuelo completo: física + contacto con objetivos, combustible y obstáculos + meta. */
export class Flight {
  state: FlightState;
  targets = 0;
  /** Suma de los valores de los objetivos destruidos (para el premio). */
  targetValue = 0;
  pickups = 0;
  finished = false;
  private used = new Set<number>();
  private cursor = 0;

  constructor(
    readonly spec: RocketSpec,
    readonly course: Course,
  ) {
    this.state = initialState(spec);
  }

  get over() {
    return !this.state.alive || this.finished;
  }

  step(input: FlightInput, dt: number): FlightEvent[] {
    const events: FlightEvent[] = [];
    if (this.over) return events;
    const s = this.state;
    const prevZ = s.z;
    const surface = step(s, this.spec, input, dt);

    const items = this.course.items;
    while (this.cursor < items.length && items[this.cursor].z < prevZ - 40) this.cursor++;
    for (let i = this.cursor; i < items.length && items[i].z < s.z + 40; i++) {
      const it = items[i];
      if (this.used.has(it.id)) continue;
      const dx = s.x - it.x;
      const dz = s.z - it.z;
      const flat = Math.hypot(dx, dz);
      // Apoyado en la superficie: cilindro. Aéreo: esfera.
      const hit = it.h > 0 ? flat < it.r + 1.5 && s.y <= it.y + it.h : Math.hypot(flat, s.y - it.y) < it.r + 2;
      if (!hit) continue;
      this.used.add(it.id);
      if (it.kind === 'obstacle') {
        s.vx *= 0.35;
        s.vy = Math.min(s.vy, 0) * 0.5;
        s.vz *= 0.35;
      } else if (it.kind === 'fuel') {
        this.pickups++;
        const sp = speedOf(s) || 1;
        const k = (sp + FUEL_BOOST) / sp;
        s.vx *= k;
        s.vz *= k;
        s.fuel = Math.min(1, s.fuel + FUEL_GAIN);
      } else {
        this.targets++;
        this.targetValue += it.value;
        // Atravesar un objetivo lo destruye y apenas frena el misil.
        s.vx *= 0.94;
        s.vz *= 0.94;
        if (s.y < 3 && s.alive) s.vy = Math.max(s.vy, 6);
      }
      events.push({ type: it.kind, item: it });
    }
    if (surface !== 'none') {
      // Si el impacto final destruye un objetivo, cuenta: el vuelo termina igualmente.
      events.push({ type: surface });
    }
    if (s.alive && s.z >= this.course.finish) {
      this.finished = true;
      events.push({ type: 'finish' });
    }
    return events;
  }

  get distance() {
    return Math.min(this.course.finish, Math.max(0, this.state.z));
  }
}
