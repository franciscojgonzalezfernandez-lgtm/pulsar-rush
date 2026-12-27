import * as THREE from 'three';
import { generateCourse, type Course } from '../core/course';
import { BOOST_MULT, flightCash, fmt, TARGET_CASH, incomeMult, worldMult } from '../core/economy';
import { Flight, type FlightEvent } from '../core/flight';
import { LAUNCH_ANGLE, LAUNCH_HEIGHT, specFor, speedOf } from '../core/physics';
import { load, persist } from '../core/save';
import { tierFor, worldFor } from '../core/worlds';
import { engineSound, sfx } from '../services/audio';
import { haptics } from '../services/haptics';
import { Effects } from './effects';
import { Environment } from './environment';
import { Rocket } from './rocket';
import { Stage } from './stage';

export interface HudData {
  speed: number;
  fuel: number;
  distance: number;
  altitude: number;
  finish: number;
  best: number;
}

export interface FlightSummary {
  level: number;
  distance: number;
  targets: number;
  finished: boolean;
  record: boolean;
  boosted: boolean;
  cash: number;
}

export interface GameHooks {
  onHud(d: HudData): void;
  onToast(text: string, tone: 'good' | 'bad' | 'cash'): void;
  onLaunch(): void;
  onEnd(s: FlightSummary): void;
}

type Mode = 'hangar' | 'flight' | 'ended';

/** Une la simulación pura (core) con la escena 3D, la cámara, los efectos y la entrada táctil. */
const FIRE = 0xff8a2b;

export class Game {
  readonly stage: Stage;
  private env!: Environment;
  private course!: Course;
  private rocket!: Rocket;
  private effects: Effects;
  private flight: Flight | null = null;
  private mode: Mode = 'hangar';
  private time = 0;
  private last = 0;
  private pressing = false;
  private steer = 0;
  private anchorX = 0;
  private keys = new Set<string>();
  private smoke: Effects;
  private roll = 0;
  private shake = 0;
  private endTimer = 0;
  private fuelWarned = false;
  private recordShown = false;
  private camPos = new THREE.Vector3(0, 40, -40);
  private camLook = new THREE.Vector3(0, LAUNCH_HEIGHT, 0);
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private col = new THREE.Color();
  paused = false;

  constructor(
    canvas: HTMLCanvasElement,
    private hooks: GameHooks,
  ) {
    this.stage = new Stage(canvas);
    this.effects = new Effects(this.stage.scene);
    this.smoke = new Effects(this.stage.scene, false);
    this.loadWorld();
    this.bindInput(canvas);
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- mundo y cohete ----------

  loadWorld() {
    const save = load();
    this.env?.dispose();
    this.course = generateCourse(save.level);
    this.env = new Environment(this.stage.scene, worldFor(save.level), this.course);
    this.refreshRocket();
    this.toHangar();
  }

  /** Reconstruye el cohete según las mejoras (evoluciona al subir de tier). */
  refreshRocket() {
    const save = load();
    const w = worldFor(save.level);
    if (this.rocket) this.stage.scene.remove(this.rocket.group);
    this.rocket = new Rocket(tierFor(save.upgrades), w.hull, w.nose, w.band);
    this.stage.scene.add(this.rocket.group);
    this.poseOnPad();
  }

  celebrateEvolution() {
    const w = worldFor(load().level);
    this.rocket.group.getWorldPosition(this.tmp);
    this.effects.burst(this.tmp, this.col.set(w.ui), 90, 26, 2.2, 1.1);
    this.effects.wave(this.tmp, w.ui, 26, false, 0.8);
    sfx.evolve();
    haptics.medium();
  }

  private poseOnPad() {
    this.rocket.setPose(0, LAUNCH_HEIGHT, 0, 0, LAUNCH_ANGLE, 0);
    this.rocket.setThrust(0, 0);
  }

  toHangar() {
    this.mode = 'hangar';
    this.flight = null;
    this.pressing = false;
    this.rocket.group.visible = true;
    for (const v of this.env.items.values()) v.mesh.visible = true;
    this.poseOnPad();
    engineSound(0);
  }

  // ---------- entrada ----------

  private bindInput(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (this.paused) return;
      canvas.setPointerCapture(e.pointerId);
      this.anchorX = e.clientX;
      this.steer = 0;
      this.pressing = true;
      if (this.mode === 'hangar') this.launch();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.pressing) return;
      const range = Math.max(60, canvas.clientWidth * 0.2);
      this.steer = Math.max(-1, Math.min(1, (e.clientX - this.anchorX) / range));
    });
    const up = () => {
      this.pressing = false;
      this.steer = 0;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space' && this.mode === 'hangar' && !this.paused) this.launch();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  launch() {
    const save = load();
    this.flight = new Flight(specFor(save.upgrades.engine, save.upgrades.fuel, save.level, save.upgrades.glide), this.course);
    this.mode = 'flight';
    this.fuelWarned = false;
    this.recordShown = false;
    this.hooks.onLaunch();
    const w = worldFor(save.level);
    this.rocket.exhaust(this.tmp);
    this.effects.burst(this.tmp, this.col.set(FIRE), 60, 30, 2.6, 0.8);
    this.smoke.burst(this.tmp, this.col.set(0xd8d4cc), 50, 16, 5, 2.2, 4);
    sfx.gateGood();
    haptics.medium();
    this.shake = 0.6;
  }

  // ---------- bucle ----------

  private frame(now: number) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    if (this.paused) return;
    this.time += dt;
    if (this.mode === 'flight') this.updateFlight(dt);
    else if (this.mode === 'ended') this.updateEnded(dt);
    this.updateCamera(dt);
    this.effects.update(dt);
    this.smoke.update(dt);
    this.env.update(this.time, dt, this.stage.camera.position);
    this.stage.render();
  }

  private updateFlight(dt: number) {
    const f = this.flight!;
    const s = f.state;
    const keySteer = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const steerScreen = keySteer || this.steer;
    const thrust = this.pressing || this.keys.has('Space');
    // En pantalla, la derecha es -X del mundo (la cámara mira hacia +Z).
    const input = { thrust, steer: -steerScreen };
    // Dos subpasos para que los contactos sean estables a cualquier tasa de refresco.
    const events: FlightEvent[] = [...f.step(input, dt / 2), ...f.step(input, dt / 2)];
    const burning = thrust && s.fuel > 0;

    this.roll += (steerScreen * 0.75 - this.roll) * Math.min(1, 8 * dt);
    this.rocket.setPose(s.x, s.y, s.z, s.yaw, s.pitch, this.roll);
    this.rocket.setThrust(burning ? 1 : 0, this.time);
    const speed = speedOf(s);
    engineSound(burning ? 1 : 0, speed);

    const w = worldFor(load().level);
    this.rocket.exhaust(this.tmp);
    if (burning) {
      for (let i = 0; i < 2; i++) {
        this.tmp2.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, -18 - Math.random() * 14);
        this.effects.emit(this.tmp, this.tmp2, this.col.set(i === 0 ? 0xfff0c0 : FIRE).multiplyScalar(0.5), 0.8, 0.2 + Math.random() * 0.15, 1.6, 1.2);
      }
      // Estela de humo blanca
      this.tmp2.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, -5);
      this.smoke.emit(this.tmp, this.tmp2, this.col.set(w.kind === 'space' ? 0x9fb4d0 : 0xf1efea), 1.0, 1.4 + Math.random() * 0.8, 2.6, 0.8);
    }
    // Estela sobre la superficie al volar rasante
    if (w.kind !== 'space' && s.y < 5 && speed > 25) {
      this.tmp.set(s.x + (Math.random() - 0.5) * 3, 0.3, s.z - 2);
      this.tmp2.set((Math.random() - 0.5) * 10, 6 + Math.random() * 8, -6);
      this.smoke.emit(this.tmp, this.tmp2, this.col.set(this.surfaceColor()), 1.6, 0.7, 3, 2);
    }

    for (const e of events) this.handleEvent(e);

    if (!this.fuelWarned && s.fuel <= 0) {
      this.fuelWarned = true;
      this.hooks.onToast('noFuel', 'bad');
    }
    const save = load();
    if (!this.recordShown && save.best > 50 && f.distance > save.best) {
      this.recordShown = true;
      this.hooks.onToast('newRecord', 'good');
      sfx.buy();
    }
    this.hooks.onHud({ speed: speed * 3.6, fuel: s.fuel, distance: f.distance, altitude: s.y, finish: this.course.finish, best: save.best });

    if (f.over) {
      this.mode = 'ended';
      this.endTimer = f.finished ? 2.2 : 1.5;
      engineSound(0);
      this.rocket.setThrust(0, 0);
    }
  }

  private handleEvent(e: FlightEvent) {
    const s = this.flight!.state;
    const save = load();
    const w = worldFor(save.level);
    const at = this.tmp.set(s.x, s.y, s.z);
    switch (e.type) {
      case 'fuel':
        this.env.hide(e.item.id);
        this.effects.burst(at, this.col.set(0xffc94a), 40, 30, 2, 0.7);
        this.effects.wave(at, 0xffc94a, 18);
        this.hooks.onToast('ringFuel', 'good');
        sfx.gateGood();
        haptics.light();
        break;
      case 'target': {
        this.env.hide(e.item.id);
        at.set(e.item.x, e.item.h > 0 ? Math.min(s.y, e.item.h * 0.6) + 2 : e.item.y, e.item.z);
        this.explode(at, e.item.r);
        const cash = Math.round(TARGET_CASH * e.item.value * incomeMult(save.upgrades.income) * worldMult(save.level));
        this.hooks.onToast(`+◆${fmt(cash)}`, 'cash');
        sfx.breakBlock();
        sfx.crash();
        haptics.medium();
        this.shake = Math.max(this.shake, 0.6);
        break;
      }
      case 'obstacle':
        this.effects.burst(at, this.col.set(FIRE), 40, 30, 2.4, 0.6);
        this.smoke.burst(at, this.col.set(w.rock), 70, 30, 4, 1.6, 6);
        sfx.crash();
        haptics.heavy();
        this.shake = 1.2;
        break;
      case 'bounce':
        this.splash(at.setY(0.5), 50, 22);
        sfx.hit();
        haptics.medium();
        this.shake = Math.max(this.shake, 0.5);
        break;
      case 'splash':
        this.splash(at.setY(0.5), 120, 34);
        this.explode(at, 7);
        sfx.crash();
        haptics.heavy();
        this.shake = 1;
        this.rocket.group.visible = false;
        break;
      case 'finish':
        for (let i = 0; i < 5; i++) {
          this.tmp2.set(s.x + (Math.random() - 0.5) * 60, s.y + Math.random() * 40, s.z + 20 + Math.random() * 40);
          this.effects.burst(this.tmp2, this.col.set(i % 2 ? w.ui : w.ui2), 80, 50, 2.6, 1.6);
        }
        this.effects.wave(at, 0xffffff, 60, false, 1.2);
        sfx.win();
        haptics.heavy();
        break;
    }
  }

  private surfaceColor(): number {
    const w = worldFor(load().level);
    return w.kind === 'sea' ? 0xffffff : w.kind === 'land' ? w.groundA : 0xffb070;
  }

  /** Explosión: destello y fuego (aditivo) más una columna de humo oscuro. */
  private explode(p: THREE.Vector3, size: number) {
    const k = Math.min(2.2, 0.6 + size / 9);
    this.effects.burst(p, this.col.set(0xfff0c0).multiplyScalar(0.7), 14, 14 * k, 2.2 * k, 0.3);
    this.effects.burst(p, this.col.set(FIRE).multiplyScalar(0.7), Math.round(70 * k), 38 * k, 1.3 * k, 0.7, 8);
    this.smoke.burst(p, this.col.set(0x2a2725), Math.round(40 * k), 14 * k, 3.2 * k, 2.2, 14);
    this.smoke.burst(p, this.col.set(0x6b655e), Math.round(30 * k), 30 * k, 1.4 * k, 1.4, 10);
  }

  private splash(p: THREE.Vector3, count: number, speed: number) {
    this.col.set(this.surfaceColor());
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * speed * 0.5;
      this.tmp2.set(Math.cos(a) * r, speed * (0.4 + Math.random() * 0.8), Math.sin(a) * r);
      this.smoke.emit(p, this.tmp2, this.col, 1.6 + Math.random() * 2, 0.8 + Math.random() * 0.8, 3, 0.6);
    }
  }

  private updateEnded(dt: number) {
    const f = this.flight;
    if (!f) return;
    if (f.finished) {
      // Tras la meta, el cohete sigue planeando hacia el horizonte.
      const s = f.state;
      s.z += s.vz * dt;
      s.y += (40 - s.y) * dt;
      this.rocket.setPose(s.x, s.y, s.z, 0, 0.1, 0);
    }
    if (this.endTimer > 0) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.finishFlight();
    }
  }

  private finishFlight() {
    const f = this.flight!;
    const save = load();
    const boosted = save.boostRuns > 0;
    const result = { level: save.level, distance: f.distance, targets: f.targets, finished: f.finished };
    const cash = (boosted ? BOOST_MULT : 1) * flightCash({ ...result, targets: f.targetValue }, save.upgrades.income);
    const record = f.distance > save.best;
    if (record) save.best = Math.round(f.distance);
    save.runs++;
    if (boosted) save.boostRuns--;
    save.cash += cash;
    persist();
    this.hooks.onEnd({ ...result, record, boosted, cash });
  }

  // ---------- cámara ----------

  private updateCamera(dt: number) {
    const cam = this.stage.camera;
    let fov = 62;
    if (this.mode === 'hangar') {
      const a = Math.sin(this.time * 0.25) * 0.5 + 2.55;
      this.tmp.set(Math.sin(a) * 34, LAUNCH_HEIGHT + 9 + Math.sin(this.time * 0.4) * 1.5, Math.cos(a) * 34);
      this.camPos.lerp(this.tmp, Math.min(1, 2.5 * dt));
      this.camLook.lerp(this.tmp2.set(0, LAUNCH_HEIGHT + 2, 1), Math.min(1, 4 * dt));
    } else if (this.flight) {
      const s = this.flight.state;
      const speed = speedOf(s);
      if (this.mode === 'flight' || this.flight.finished) {
        const back = 17 + speed * 0.06;
        this.tmp.set(s.x - Math.sin(s.yaw) * back, Math.max(3, s.y + 6.5 + speed * 0.015), s.z - Math.cos(s.yaw) * back);
        this.camPos.lerp(this.tmp, Math.min(1, 5 * dt));
        this.camLook.lerp(this.tmp2.set(s.x + Math.sin(s.yaw) * 14, s.y + 1.5, s.z + Math.cos(s.yaw) * 14), Math.min(1, 9 * dt));
        fov = 62 + Math.min(20, speed * 0.14);
      } else {
        // Vuelo terminado: órbita lenta alrededor del punto de caída.
        const a = this.time * 0.35;
        this.tmp.set(s.x + Math.sin(a) * 34, 14, s.z + Math.cos(a) * 34);
        this.camPos.lerp(this.tmp, Math.min(1, 1.5 * dt));
        this.camLook.lerp(this.tmp2.set(s.x, 2, s.z), Math.min(1, 3 * dt));
      }
    }
    cam.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.4);
      cam.position.x += (Math.random() - 0.5) * this.shake * 1.6;
      cam.position.y += (Math.random() - 0.5) * this.shake * 1.6;
    }
    cam.lookAt(this.camLook);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, 4 * dt);
      cam.updateProjectionMatrix();
    }
  }

  /** Solo para pruebas automáticas. */
  get debug() {
    return { mode: this.mode, flight: this.flight, course: this.course, setInput: (p: boolean, st: number) => ((this.pressing = p), (this.steer = st)) };
  }
}
