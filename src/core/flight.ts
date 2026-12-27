import type { Course, CourseItem } from './course';
import { AIRSPACE_CEILING, AIRSPACE_GRACE, initialState, speedOf, step, type FlightInput, type FlightState, type RocketSpec } from './physics';

export type FlightEvent =
  | { type: 'target' | 'fuel' | 'obstacle'; item: CourseItem }
  | { type: 'bounce' | 'splash' | 'sunk' | 'finish' | 'airspaceOut' | 'airspaceBack' | 'airspaceLost' };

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
  /** Segundos que quedan para volver al espacio aéreo; null si se está dentro. */
  airspaceLeft: number | null = null;
  /** El misil explotó contra un objetivo. */
  detonated = false;
  /** Ids de objetivos destruidos en este vuelo. */
  readonly destroyedNow: number[] = [];
  private used = new Set<number>();
  private cursor = 0;

  /** `destroyed`: objetivos ya destruidos en vuelos anteriores, que no vuelven a aparecer. */
  constructor(
    readonly spec: RocketSpec,
    readonly course: Course,
    destroyed: Iterable<number> = [],
  ) {
    for (const id of destroyed) this.used.add(id);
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
      // El cilindro tiene fondo: por debajo del casco (o del submarino sumergido) no hay impacto.
      const hit = it.h > 0 ? flat < it.r + 1.5 && s.y <= it.y + it.h && s.y >= it.y - 4 : Math.hypot(flat, s.y - it.y) < it.r + 2;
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
        this.destroyedNow.push(it.id);
        this.targetValue += it.value;
        // El misil detona contra el objetivo: ambos se destruyen y el vuelo termina ahí.
        this.detonated = true;
        s.alive = false;
      }
      events.push({ type: it.kind, item: it });
    }
    if (surface !== 'none' && !this.detonated) {
      // Si el impacto final destruye un objetivo, cuenta: el vuelo termina igualmente.
      events.push({ type: surface });
    }
    // Espacio aéreo: demasiado alto inicia una cuenta atrás; si no se vuelve, se pierde el misil.
    if (s.alive && s.sunk === 0) {
      if (s.y > AIRSPACE_CEILING) {
        if (this.airspaceLeft === null) {
          this.airspaceLeft = AIRSPACE_GRACE;
          events.push({ type: 'airspaceOut' });
        } else {
          this.airspaceLeft -= dt;
          if (this.airspaceLeft <= 0) {
            this.airspaceLeft = 0;
            s.alive = false;
            events.push({ type: 'airspaceLost' });
          }
        }
      } else if (this.airspaceLeft !== null) {
        this.airspaceLeft = null;
        events.push({ type: 'airspaceBack' });
      }
    }
    if (s.alive && s.sunk === 0 && s.z >= this.course.finish) {
      this.finished = true;
      events.push({ type: 'finish' });
    }
    return events;
  }

  get distance() {
    return Math.min(this.course.finish, Math.max(0, this.state.z));
  }
}
