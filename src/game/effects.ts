import * as THREE from 'three';
import { GFX } from './gfx';

/**
 * Partículas por GPU: la CPU solo escribe los datos de nacimiento de cada partícula
 * (posición, velocidad, hora, vida, tamaño, color). Su trayectoria, tamaño y transparencia
 * se calculan en el shader de vértices a partir del reloj, sin recorrerlas cada fotograma.
 */
const VERT = /* glsl */ `
attribute vec3 aVel;
attribute vec4 aLife;   // nacimiento, vida, tamaño inicial, crecimiento
attribute vec4 aColor;  // rgb + freno del aire
uniform float uTime, uGravity, uSize, uTurb;
varying vec4 vColor;
varying float vSeed;
void main() {
  float age = uTime - aLife.x;
  float t = clamp(age / aLife.y, 0.0, 1.0);
  float alive = step(0.0, age) * step(age, aLife.y);
  float k = max(aColor.a, 0.001);
  // Movimiento con freno del aire resuelto de forma exacta: no hace falta integrarlo paso a paso.
  float travel = (1.0 - exp(-k * age)) / k;
  vec3 p = position + aVel * travel;
  p.y += uGravity * (age - travel) / k;
  vSeed = float(gl_VertexID) * 0.618;
  // Turbulencia: el humo se retuerce al envejecer.
  p += vec3(sin(vSeed * 7.0 + age * 2.1), cos(vSeed * 5.0 + age * 1.7), sin(vSeed * 3.0 + age * 2.6)) * uTurb * t * aLife.z;
  vColor = vec4(aColor.rgb, (1.0 - t) * alive);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = alive * (aLife.z + aLife.w * t) * (uSize / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
precision mediump float;
varying vec4 vColor;
varying float vSeed;
uniform float uSoft;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float cs = cos(vSeed), sn = sin(vSeed);
  vec2 q = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
  // Borde irregular, como una bocanada de humo o una lengua de fuego.
  float n = noise(q * 5.0 + vSeed) * 0.6 + noise(q * 11.0 - vSeed) * 0.4;
  float d = length(c) * (1.0 + (n - 0.5) * 0.9);
  float a = smoothstep(0.5, 0.12, d);
  // El humo se ilumina por arriba y se oscurece por abajo.
  float lit = mix(1.0, 0.62 + 0.55 * (0.5 - c.y) + 0.25 * n, uSoft);
  gl_FragColor = vec4(vColor.rgb * lit, vColor.a * a);
}`;


/** Partículas (estela, chispas, explosiones y salpicaduras) y ondas expansivas. */
export class Effects {
  private points: THREE.Points;
  private max: number;
  private pos: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private col: Float32Array;
  private next = 0;
  private dirtyFrom = -1;
  private dirtyTo = -1;
  private wrapped = false;
  private time = 0;
  private uniforms: Record<string, THREE.IUniform>;
  private waves: { mesh: THREE.Mesh; life: number; max: number; scale: number }[] = [];
  private waveGeo = new THREE.TorusGeometry(1, 0.06, 6, 40);

  constructor(
    private scene: THREE.Scene,
    additive = true,
  ) {
    const P = GFX.particles;
    this.max = additive ? P.maxFire : P.maxSmoke;
    this.pos = new Float32Array(this.max * 3);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max * 4).fill(-1e6);
    this.col = new Float32Array(this.max * 4);
    const geo = new THREE.BufferGeometry();
    const attr = (name: string, arr: Float32Array, n: number) => {
      const a = new THREE.BufferAttribute(arr, n);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
    };
    attr('position', this.pos, 3);
    attr('aVel', this.vel, 3);
    attr('aLife', this.life, 4);
    attr('aColor', this.col, 4);
    // Chispas: caen por gravedad. Humo: flota hacia arriba y se retuerce.
    this.uniforms = {
      uSoft: { value: additive ? 0 : 1 },
      uTime: { value: 0 },
      uGravity: { value: additive ? -P.sparkGravity : P.smokeRise },
      uSize: { value: P.sizeScale },
      uTurb: { value: additive ? 0 : P.turbulence },
    };
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(p: THREE.Vector3, v: THREE.Vector3, color: THREE.Color, size: number, life: number, grow = 0, drag = 1.5) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    if (this.next === 0) this.wrapped = true;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.life.set([this.time, life, size, grow], i * 4);
    this.col.set([color.r, color.g, color.b, drag], i * 4);
    if (this.dirtyFrom < 0) this.dirtyFrom = i;
    this.dirtyTo = i;
  }

  private tmpV = new THREE.Vector3();
  burst(p: THREE.Vector3, color: THREE.Color, count: number, speed: number, size = 1.6, life = 0.9, up = 0) {
    const n = Math.round(count * GFX.particles.amount);
    for (let i = 0; i < n; i++) {
      this.tmpV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      this.tmpV.y += up;
      this.emit(p, this.tmpV, color, size * (0.5 + Math.random()), life * (0.5 + Math.random() * 0.8), 0, 1.2);
    }
  }

  wave(p: THREE.Vector3, color: number, scale: number, flat = false, life = 0.6) {
    const mesh = new THREE.Mesh(
      this.waveGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mesh.position.copy(p);
    if (flat) mesh.rotation.x = Math.PI / 2;
    this.scene.add(mesh);
    this.waves.push({ mesh, life, max: life, scale });
  }

  update(dt: number) {
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    // Solo se suben a la GPU las partículas nacidas en este fotograma.
    if (this.dirtyFrom >= 0) {
      const g = this.points.geometry;
      const whole = this.wrapped || this.dirtyTo < this.dirtyFrom;
      const from = whole ? 0 : this.dirtyFrom;
      const count = whole ? this.max : this.dirtyTo - this.dirtyFrom + 1;
      for (const [name, n] of [['position', 3], ['aVel', 3], ['aLife', 4], ['aColor', 4]] as const) {
        const a = g.attributes[name] as THREE.BufferAttribute;
        a.clearUpdateRanges();
        a.addUpdateRange(from * n, count * n);
        a.needsUpdate = true;
      }
      this.dirtyFrom = this.dirtyTo = -1;
      this.wrapped = false;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      const t = 1 - w.life / w.max;
      w.mesh.scale.setScalar(1 + t * w.scale);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        (w.mesh.material as THREE.Material).dispose();
        this.waves.splice(i, 1);
      }
    }
  }
}
