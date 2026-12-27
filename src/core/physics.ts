/**
 * Física de vuelo pura (sin motor gráfico): unidades en metros y segundos.
 * Ejes: x lateral, y altura, z avance hacia la meta.
 */
import { rank } from './economy';
import { VERTICAL_LEVEL, worldFor } from './worlds';

export interface RocketSpec {
  /** Aceleración del motor (m/s²). */
  thrust: number;
  /** Segundos de combustible. */
  burnTime: number;
  /** Velocidad de salida de la rampa (m/s). */
  launchSpeed: number;
  /** Planeo: multiplica la sustentación y reduce la resistencia del aire. */
  glide: number;
  /** Lanzamiento vertical (mundos marinos): sale recto hacia arriba y el jugador lo tumba hacia delante. */
  vertical?: boolean;
  /** Superficie de agua (mundos marinos): el misil no explota al tocarla, se hunde. */
  water?: boolean;
}

/** Cada mundo estrena un cohete base algo mejor; las mejoras se compran desde cero. */
export function specFor(engineLvl: number, fuelLvl: number, level = 1): RocketSpec {
  const w = Math.min(rank(level) - 1, 12);
  return {
    thrust: 16 + 1.8 * w + 1.42 * engineLvl,
    burnTime: 2.8 + 0.6 * w + 0.43 * fuelLvl,
    launchSpeed: 26 + 1.2 * w + 0.8 * engineLvl,
    // Mejorar el cohete mejora también su planeo.
    glide: 1 + 0.03 * engineLvl,
    vertical: level === VERTICAL_LEVEL,
    water: worldFor(level).kind === 'sea',
  };
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  /** 0..1 */
  fuel: number;
  bounces: number;
  alive: boolean;
  time: number;
  /** Segundos bajo el agua (0 = en el aire). */
  sunk: number;
}

export interface FlightInput {
  thrust: boolean;
  /** -1 (izquierda) .. 1 (derecha) */
  steer: number;
  /** -1 (morro abajo) .. 1 (morro arriba). Por defecto 0. */
  pitch?: number;
}

export const G = 9.8;
export const LAUNCH_HEIGHT = 26;
export const LAUNCH_ANGLE = 0.5;
export const VERTICAL_ANGLE = Math.PI / 2;
/** En lanzamiento vertical, cuánto tumba el morro el dedo a tope (llega a picar, como en rampa). */
export const VERTICAL_RANGE = 2;
export const launchAngle = (spec: RocketSpec) => (spec.vertical ? VERTICAL_ANGLE : LAUNCH_ANGLE);
export const LANE_HALF_WIDTH = 85;
const DRAG = 0.0008;
const LIFT = 0.0012;
const MAX_LIFT = 0.5;
/** Tope de sustentación con el depósito vacío. */
const DEAD_LIFT = 0.04;
/** Sin combustible: cuánto mando queda sobre la caída (fracción) y cuánto más frena el aire. */
const DEAD_CONTROL = 0.25;
const DEAD_DRAG = 1.7;
/** Inclinación con motor: neutra y cuánto la cambia el dedo. */
const CLIMB_PITCH = 0.2;
const PITCH_RANGE = 0.62;
/** Por encima de esta altura se sale del espacio aéreo. */
export const AIRSPACE_CEILING = 700;
export const AIRSPACE_GRACE = 5;
const TURN_RATE = 2.1;
const MAX_YAW = 0.85;
const MAX_BOUNCES = 3;

export function initialState(spec: RocketSpec): FlightState {
  const angle = launchAngle(spec);
  return {
    x: 0,
    y: LAUNCH_HEIGHT,
    z: 0,
    vx: 0,
    vy: Math.sin(angle) * spec.launchSpeed,
    vz: Math.cos(angle) * spec.launchSpeed,
    yaw: 0,
    pitch: angle,
    fuel: 1,
    bounces: 0,
    alive: true,
    time: 0,
    sunk: 0,
  };
}

export type SurfaceEvent = 'none' | 'bounce' | 'splash' | 'sunk';

/** Bajo el agua: segundos que aguanta, freno del agua (1/s), hundimiento (m/s²) y profundidad máxima. */
export const SINK_TIME = 2.2;
const WATER_DRAG = 1.9;
const SINK_ACCEL = 5;
export const SINK_DEPTH = 45;

export function speedOf(s: FlightState): number {
  return Math.hypot(s.vx, s.vy, s.vz);
}

/** Avanza la simulación `dt` segundos. Devuelve qué pasó con la superficie. */
export function step(s: FlightState, spec: RocketSpec, input: FlightInput, dt: number): SurfaceEvent {
  if (!s.alive) return 'none';
  s.time += dt;
  if (s.sunk > 0) {
    // Bajo el agua no hay motor ni mando: el agua lo frena y se va al fondo.
    s.sunk += dt;
    const k = Math.exp(-WATER_DRAG * dt);
    s.vx *= k;
    s.vz *= k;
    s.vy = s.vy * k - SINK_ACCEL * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.pitch += (Math.atan2(s.vy, Math.max(0.01, Math.hypot(s.vx, s.vz))) - s.pitch) * Math.min(1, 3 * dt);
    if (s.sunk > SINK_TIME || s.y < -SINK_DEPTH) {
      s.alive = false;
      return 'sunk';
    }
    return 'none';
  }
  const thrusting = input.thrust && s.fuel > 0;

  // Dirección: el giro inclina el morro y arrastra la trayectoria horizontal.
  s.yaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, s.yaw + input.steer * TURN_RATE * dt));
  const hs = Math.hypot(s.vx, s.vz);
  if (hs > 0.01) {
    const cur = Math.atan2(s.vx, s.vz);
    const next = cur + (s.yaw - cur) * Math.min(1, 5.5 * dt);
    s.vx = Math.sin(next) * hs;
    s.vz = Math.cos(next) * hs;
  }

  // Cabeceo: con motor sube el morro; sin motor sigue a la trayectoria.
  const pathPitch = Math.atan2(s.vy, Math.max(0.01, hs));
  const pin = Math.max(-1, Math.min(1, input.pitch ?? 0));
  // En vertical el motor empuja recto hacia arriba salvo que el jugador tumbe el morro.
  const powered = spec.vertical ? Math.min(VERTICAL_ANGLE, VERTICAL_ANGLE + pin * VERTICAL_RANGE) : CLIMB_PITCH + pin * PITCH_RANGE;
  const targetPitch = thrusting ? powered : pathPitch + pin * 0.25;
  s.pitch += (targetPitch - s.pitch) * Math.min(1, (thrusting ? (spec.vertical ? 3.5 : 7) : 6) * dt);

  let ax = 0;
  let ay = -G;
  let az = 0;
  if (thrusting) {
    const cp = Math.cos(s.pitch);
    ax += Math.sin(s.yaw) * cp * spec.thrust;
    ay += Math.sin(s.pitch) * spec.thrust;
    az += Math.cos(s.yaw) * cp * spec.thrust;
    s.fuel = Math.max(0, s.fuel - dt / spec.burnTime);
  }
  // Sustentación: a más velocidad, más planea.
  // Sin combustible la sustentación cae: el misil planea poco y acaba bajando.
  const cap = s.fuel > 0 ? Math.min(0.7, MAX_LIFT + (spec.glide - 1) * 0.04) : Math.min(0.14, DEAD_LIFT + (spec.glide - 1) * 0.02);
  ay += Math.min(cap * G, LIFT * spec.glide * hs * hs);
  // Planeando, el dedo cambia sustentación por velocidad (subir frena, picar acelera).
  if (!thrusting && pin !== 0) {
    const k = Math.min(0.45 * G, 0.0016 * hs * hs) * pin * (s.fuel > 0 ? 1 : DEAD_CONTROL);
    ay += k;
    az -= Math.abs(k) * 0.35 * Math.sign(pin) * Math.cos(s.yaw);
    ax -= Math.abs(k) * 0.35 * Math.sign(pin) * Math.sin(s.yaw);
  }
  // Resistencia del aire.
  const sp = speedOf(s);
  const drag = (DRAG / Math.sqrt(spec.glide)) * (s.fuel > 0 ? 1 : DEAD_DRAG);
  ax -= drag * sp * s.vx;
  ay -= drag * sp * s.vy;
  az -= drag * sp * s.vz;

  s.vx += ax * dt;
  s.vy += ay * dt;
  s.vz += az * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  // Límites laterales blandos.
  if (Math.abs(s.x) > LANE_HALF_WIDTH) {
    s.x = Math.sign(s.x) * LANE_HALF_WIDTH;
    s.vx *= -0.3;
    s.yaw *= 0.5;
  }

  if (s.y <= 0 && spec.water) {
    s.sunk = dt;
    return 'splash';
  }
  if (s.y <= 0) {
    const hs2 = Math.hypot(s.vx, s.vz);
    const angle = Math.atan2(-s.vy, Math.max(0.01, hs2));
    // Rebote sobre la superficie si llega rápido y rasante, como una piedra plana.
    if (s.bounces < MAX_BOUNCES && hs2 > 32 && angle < 0.42) {
      s.bounces++;
      s.y = 0.05;
      s.vy = -s.vy * 0.5 + 2;
      s.vx *= 0.74;
      s.vz *= 0.74;
      return 'bounce';
    }
    s.y = 0;
    s.alive = false;
    return 'splash';
  }
  return 'none';
}
