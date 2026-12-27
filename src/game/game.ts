import * as THREE from 'three';
import { GFX } from './gfx';
import { generateCourse, type Course } from '../core/course';
import { BONUS_LEVEL, BOOST_MULT, flightCash, targetCash } from '../core/economy';
import { Flight, type FlightEvent } from '../core/flight';
import { LAUNCH_HEIGHT, launchAngle, specFor, speedOf } from '../core/physics';
import { t } from '../core/i18n';
import { load, persist } from '../core/save';
import { SKINS, tierFor, worldFor } from '../core/worlds';
import { engineSound, sfx } from '../services/audio';
import { haptics } from '../services/haptics';
import { Debris } from './debris';
import { Effects } from './effects';
import { blobShadowTex } from './textures';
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
  /** Segundos para volver al espacio aéreo, o null si se está dentro. */
  airspace: number | null;
}

export interface FlightSummary {
  level: number;
  distance: number;
  targets: number;
  finished: boolean;
  record: boolean;
  boosted: boolean;
  /** Dinero por distancia (y meta), que se cobra al terminar. */
  cash: number;
  /** Dinero ya cobrado por objetivos durante el vuelo. */
  targetCash: number;
  /** Vuelo en un mundo ya superado. */
  replay: boolean;
  lost: boolean;
}

export interface GameHooks {
  onHud(d: HudData): void;
  onToast(text: string, tone: 'good' | 'bad' | 'cash'): void;
  onLaunch(): void;
  /** Dinero cobrado en pleno vuelo, con la posición en pantalla de donde sale. */
  onCash(amount: number, x: number, y: number): void;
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
  private debris!: Debris;
  private shadow!: THREE.Mesh;
  private flash: THREE.PointLight;
  private fires: { p: THREE.Vector3; life: number; size: number }[] = [];
  private pitchIn = 0;
  private anchorY = 0;
  private bankedTargets = 0;
  private lost = false;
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
    this.flash = new THREE.PointLight(0xffb060, 0, 400, 1.4);
    this.stage.scene.add(this.flash);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, fog: false }),
    );
    this.shadow.renderOrder = -3;
    this.stage.scene.add(this.shadow);
    this.loadWorld();
    this.bindInput(canvas);
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- mundo y cohete ----------

  loadWorld() {
    const save = load();
    this.env?.dispose();
    this.course = generateCourse(save.level);
    const w = worldFor(save.level);
    this.env = new Environment(this.stage.scene, w, this.course, this.stage.renderer, new Set(save.destroyed));
    this.debris?.clear();
    this.debris = new Debris(this.stage.scene, this.smoke, w.kind);
    this.shadow.visible = w.kind !== 'space';
    this.refreshRocket();
    this.toHangar();
  }

  /** Reconstruye el cohete según las mejoras (evoluciona al subir de tier). */
  refreshRocket() {
    const save = load();
    const w = worldFor(save.level);
    if (this.rocket) this.stage.scene.remove(this.rocket.group);
    const skin = SKINS.find((k) => k.id === save.skin) ?? w;
    this.rocket = new Rocket(tierFor(save.upgrades), skin.hull, skin.nose, skin.band, w.rocket);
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
    this.rocket.setPose(0, LAUNCH_HEIGHT, 0, 0, launchAngle(specFor(0, 0, load().level)), 0);
    this.rocket.setThrust(0, 0);
  }

  toHangar() {
    this.mode = 'hangar';
    this.flight = null;
    this.pressing = false;
    this.rocket.group.visible = true;
    this.env.restore();
    this.env.setRecord(load().best, this.course.finish, t.recordMark);
    this.fires.length = 0;
    this.poseOnPad();
    engineSound(0);
  }

  // ---------- entrada ----------

  private bindInput(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (this.paused) return;
      canvas.setPointerCapture(e.pointerId);
      this.anchorX = e.clientX;
      this.anchorY = e.clientY;
      this.steer = 0;
      this.pitchIn = 0;
      this.pressing = true;
      if (this.mode === 'hangar') this.launch();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.pressing) return;
      const range = Math.max(36, canvas.clientWidth * 0.11);
      this.steer = Math.max(-1, Math.min(1, (e.clientX - this.anchorX) / range));
      // Eje vertical invertido, como una palanca de vuelo: dedo hacia abajo = morro arriba.
      const rangeY = Math.max(40, canvas.clientHeight * 0.07);
      this.pitchIn = Math.max(-1, Math.min(1, (e.clientY - this.anchorY) / rangeY));
    });
    const up = () => {
      this.pressing = false;
      this.steer = 0;
      this.pitchIn = 0;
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
    this.flight = new Flight(specFor(save.upgrades.engine, save.upgrades.fuel, save.level), this.course, save.destroyed);
    this.bankedTargets = 0;
    this.lost = false;
    this.mode = 'flight';
    this.fuelWarned = false;
    this.recordShown = false;
    this.hooks.onLaunch();
    const w = worldFor(save.level);
    this.rocket.exhaust(this.tmp);
    this.effects.burst(this.tmp, this.col.set(FIRE), 60, 30, 2.6, 0.8);
    this.smoke.burst(this.tmp, this.col.set(0xd8d4cc), 50, 16, 5, 2.2, 4);
    sfx.launch();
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
    // Bajo el agua cambia todo el ambiente: niebla, luz y la superficie vista desde abajo.
    const cam = this.stage.camera.position;
    const under = worldFor(load().level).kind === 'sea' && cam.y < this.env.waterHeight(cam.x, cam.z) - 0.2;
    this.env.setUnderwater(under);
    this.stage.setUnderwater(under, this.time);
    this.effects.update(dt);
    this.smoke.update(dt);
    this.debris.update(dt);
    this.updateFires(dt);
    this.env.update(this.time, dt, this.stage.camera.position);
    this.stage.adapt(dt);
    this.stage.render();
  }

  private updateFlight(dt: number) {
    const f = this.flight!;
    const s = f.state;
    const keySteer = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const steerScreen = keySteer || this.steer;
    const thrust = this.pressing || this.keys.has('Space');
    // En pantalla, la derecha es -X del mundo (la cámara mira hacia +Z).
    const keyPitch = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);
    const input = { thrust, steer: -steerScreen, pitch: keyPitch || this.pitchIn };
    // Dos subpasos para que los contactos sean estables a cualquier tasa de refresco.
    const events: FlightEvent[] = [...f.step(input, dt / 2), ...f.step(input, dt / 2)];
    const burning = thrust && s.fuel > 0 && s.sunk === 0;

    this.roll += (steerScreen * 0.75 - this.roll) * Math.min(1, 8 * dt);
    this.rocket.setPose(s.x, s.y, s.z, s.yaw, s.pitch, this.roll);
    this.rocket.setThrust(burning ? 1 : 0, this.time);
    const speed = speedOf(s);
    engineSound(burning ? 1 : 0, speed);
    this.stage.setMotion(s.sunk > 0 ? 0 : speed * 3.6);

    const w = worldFor(load().level);
    this.rocket.exhaust(this.tmp);
    if (burning) {
      for (let i = 0; i < Math.round(2 * GFX.particles.amount); i++) {
        this.tmp2.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, -18 - Math.random() * 14);
        this.effects.emit(this.tmp, this.tmp2, this.col.set(i === 0 ? 0xfff0c0 : FIRE).multiplyScalar(0.5), 0.8, 0.2 + Math.random() * 0.15, 1.6, 1.2);
      }
      // Estela de humo blanca
      this.tmp2.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, -5);
      this.smoke.emit(this.tmp, this.tmp2, this.col.set(w.kind === 'space' ? 0x9fb4d0 : 0xf1efea), 1.0, 1.4 + Math.random() * 0.8, 2.6, 0.8);
    }
    // Estela sobre la superficie al volar rasante
    if (s.sunk > 0) {
      // Bajo el agua: rastro de burbujas que sube a la superficie.
      for (let i = 0; i < 3; i++) {
        this.tmp.set(s.x + (Math.random() - 0.5) * 2, s.y, s.z + (Math.random() - 0.5) * 2);
        this.tmp2.set((Math.random() - 0.5) * 3, 5 + Math.random() * 6, (Math.random() - 0.5) * 3);
        this.smoke.emit(this.tmp, this.tmp2, this.col.set(0xe8f6ff), 0.5 + Math.random() * 0.6, 0.8 + Math.random() * 0.6, 0.6, 0.8);
      }
    } else if (w.kind !== 'space' && s.y < 5 && speed > 25) {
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
      sfx.win(0);
    }
    this.hooks.onHud({ speed: speed * 3.6, fuel: s.fuel, distance: f.distance, altitude: s.y, finish: this.course.finish, best: save.best, airspace: f.airspaceLeft });

    if (f.over) {
      this.mode = 'ended';
      this.stage.setMotion(0);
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
        sfx.pickup();
        haptics.light();
        break;
      case 'target': {
        const it = e.item;
        at.set(it.x, it.h > 0 ? Math.min(s.y, it.h * 0.6) + 2 : it.y, it.z);
        const model = this.env.take(it.id);
        this.explode(at, it.r, it.h > 0);
        if (model) this.debris.shatter(model, at, this.tmp2.set(s.vx, 0, s.vz), 16 + it.r);
        if (it.h > 0) this.debris.scorch(it.x, it.z, it.r);
        // El premio se cobra al momento y el objetivo queda destruido para siempre.
        const cash = targetCash(it.value, save.upgrades.income, save.level) * (save.boostRuns > 0 ? BOOST_MULT : 1);
        save.cash += cash;
        save.destroyed.push(it.id);
        this.bankedTargets += cash;
        persist();
        const sp = this.tmp2.copy(at).project(this.stage.camera);
        const cv = this.stage.canvas;
        this.hooks.onCash(cash, ((sp.x + 1) / 2) * cv.clientWidth, ((1 - sp.y) / 2) * cv.clientHeight);
        sfx.explosion(0.7 + it.r / 20);
        
        haptics.medium();
        this.shake = 1.1;
        // El misil detona con el objetivo.
        this.rocket.group.visible = false;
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
        if (s.sunk > 0) {
          // En el mar el misil no explota: entra en el agua levantando una columna y se hunde.
          this.splash(at.setY(0.5), 160, 42);
          this.effects.wave(this.tmp.copy(at).setY(0.4), 0xffffff, 14, true, 0.7);
          sfx.hit();
          haptics.heavy();
          this.shake = 0.8;
          break;
        }
        this.splash(at.setY(0.5), 120, 34);
        this.explode(at, 7, true);
        this.debris.scorch(s.x, s.z, 5);
        sfx.explosion(0.8);
        haptics.heavy();
        this.shake = 1;
        this.rocket.group.visible = false;
        break;
      case 'sunk':
        // Última bocanada de burbujas y el misil desaparece en el fondo.
        for (let i = 0; i < 40; i++) {
          this.tmp2.set((Math.random() - 0.5) * 8, 6 + Math.random() * 10, (Math.random() - 0.5) * 8);
          this.smoke.emit(at, this.tmp2, this.col.set(0xe8f6ff), 0.6 + Math.random(), 1 + Math.random(), 0.8, 0.7);
        }
        this.rocket.group.visible = false;
        break;
      case 'airspaceOut':
        sfx.alarm();
        haptics.medium();
        break;
      case 'airspaceBack':
        break;
      case 'airspaceLost':
        this.lost = true;
        this.explode(at, 8, false);
        this.hooks.onToast('airspaceLost', 'bad');
        sfx.explosion(1);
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
        sfx.win(3);
        haptics.heavy();
        break;
    }
  }

  private surfaceColor(): number {
    const w = worldFor(load().level);
    return w.kind === 'sea' ? 0xffffff : w.kind === 'land' ? w.groundA : 0xffb070;
  }

  /** Explosión: destello, bola de fuego que crece, chispas, onda y columna de humo que perdura. */
  private explode(p: THREE.Vector3, size: number, ground: boolean) {
    const k = Math.min(2.4, 0.7 + size / 10);
    this.flash.position.copy(p).setY(p.y + 6);
    this.flash.intensity = 9000 * k;
    // Núcleo blanco y bola de fuego que se hincha
    for (let i = 0; i < 14 * k; i++) {
      this.tmp2.set((Math.random() - 0.5) * 16 * k, Math.random() * 14 * k, (Math.random() - 0.5) * 16 * k);
      this.effects.emit(p, this.tmp2, this.col.set(i % 3 ? FIRE : 0xfff0c0).multiplyScalar(0.55), 2.2 * k, 0.45 + Math.random() * 0.35, 7 * k, 2.2);
    }
    // Chispas rápidas
    this.effects.burst(p, this.col.set(0xffd27a), Math.round(46 * k), 70 * k, 0.5, 0.7, 14);
    // Humo negro que sube y polvo que se abre a ras de suelo
    for (let i = 0; i < 16 * k; i++) {
      this.tmp2.set((Math.random() - 0.5) * 12 * k, 8 + Math.random() * 14 * k, (Math.random() - 0.5) * 12 * k);
      this.smoke.emit(p, this.tmp2, this.col.set(i % 2 ? 0x1f1c1a : 0x3d3834), 3 * k, 1.8 + Math.random() * 1.4, 9 * k, 1.1);
    }
    if (ground) {
      const dust = this.surfaceColor();
      for (let i = 0; i < 22 * k; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (18 + Math.random() * 22) * k;
        this.tmp2.set(Math.cos(a) * sp, 1 + Math.random() * 4, Math.sin(a) * sp);
        this.smoke.emit(this.tmp.copy(p).setY(1), this.tmp2, this.col.set(dust), 2 * k, 1 + Math.random() * 0.8, 6 * k, 2.4);
      }
      p.copy(this.tmp.copy(p));
      this.effects.wave(this.tmp.copy(p).setY(0.6), 0xffe2b0, 16 * k, true, 0.45);
    }
    this.fires.push({ p: p.clone(), life: 2.6, size: k });
  }

  /** Focos que siguen ardiendo y humeando unos segundos tras cada explosión. */
  private updateFires(dt: number) {
    this.flash.intensity *= Math.max(0, 1 - dt * 7);
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.fires.splice(i, 1);
        continue;
      }
      if (Math.random() < 0.7) {
        this.tmp2.set((Math.random() - 0.5) * 3, 9 + Math.random() * 6, (Math.random() - 0.5) * 3);
        this.smoke.emit(f.p, this.tmp2, this.col.set(0x2a2623), 2.2 * f.size, 1.6 + Math.random(), 6 * f.size, 0.5);
      }
      if (f.life > 1.2 && Math.random() < 0.6) {
        this.tmp2.set((Math.random() - 0.5) * 4, 5 + Math.random() * 5, (Math.random() - 0.5) * 4);
        this.effects.emit(f.p, this.tmp2, this.col.set(FIRE).multiplyScalar(0.5), 1.6 * f.size, 0.35 + Math.random() * 0.2, 1.5, 1);
      }
    }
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
    // Los objetivos ya se cobraron en vuelo: aquí solo la distancia (y la meta).
    const cash = (boosted ? BOOST_MULT : 1) * flightCash({ ...result, targets: 0 }, save.upgrades.income);
    const record = f.distance > save.best;
    if (record) save.best = Math.round(f.distance);
    save.runs++;
    if (boosted) save.boostRuns--;
    save.cash += cash;
    persist();
    this.hooks.onEnd({ ...result, record, boosted, cash, targetCash: this.bankedTargets, replay: save.level < save.maxLevel || save.level === BONUS_LEVEL, lost: this.lost });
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
        this.tmp.set(s.x - Math.sin(s.yaw) * back, s.sunk > 0 ? Math.min(-2.5, s.y + 4.5) : Math.max(3, s.y + 6.5 + speed * 0.015), s.z - Math.cos(s.yaw) * back);
        this.camPos.lerp(this.tmp, Math.min(1, 5 * dt));
        this.camLook.lerp(this.tmp2.set(s.x + Math.sin(s.yaw) * 14, s.y + 1.5 + s.vy * 0.12, s.z + Math.cos(s.yaw) * 14), Math.min(1, 9 * dt));
        fov = 62 + Math.min(20, speed * 0.14);
      } else {
        // Vuelo terminado: órbita lenta alrededor del punto de caída.
        const a = this.time * 0.35;
        this.tmp.set(s.x + Math.sin(a) * 34, 14, s.z + Math.cos(a) * 34);
        this.camPos.lerp(this.tmp, Math.min(1, 1.5 * dt));
        this.camLook.lerp(this.tmp2.set(s.x, 2, s.z), Math.min(1, 3 * dt));
      }
    }
    // Sombra del misil sobre la superficie: se difumina con la altura.
    const rp = this.rocket.group.position;
    const alt = Math.max(0, rp.y);
    const ss = 7 + alt * 0.12;
    this.shadow.scale.set(ss, 1, ss);
    this.shadow.position.set(rp.x, 0.35, rp.z);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = this.rocket.group.visible ? Math.max(0, 0.75 - alt / 130) : 0;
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
    return { mode: this.mode, flight: this.flight, course: this.course, setInput: (p: boolean, st: number, pitch = 0) => ((this.pressing = p), (this.steer = st), (this.pitchIn = pitch)) };
  }
}
