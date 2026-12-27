import * as THREE from 'three';

const MAX = 1400;

const VERT = /* glsl */ `
attribute float aSize;
attribute vec4 aColor;
varying vec4 vColor;
varying float vSeed;
void main() {
  vColor = aColor;
  vSeed = float(gl_VertexID) * 0.618;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (320.0 / -mv.z);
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

interface P {
  life: number;
  max: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  r: number;
  g: number;
  b: number;
  drag: number;
}

/** Partículas (estela, chispas, explosiones y salpicaduras) y ondas expansivas. */
export class Effects {
  private points: THREE.Points;
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 4);
  private size = new Float32Array(MAX);
  private ps: (P | null)[] = new Array(MAX).fill(null);
  private next = 0;
  private waves: { mesh: THREE.Mesh; life: number; max: number; scale: number }[] = [];
  private waveGeo = new THREE.TorusGeometry(1, 0.06, 6, 40);

  constructor(
    private scene: THREE.Scene,
    additive = true,
  ) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uSoft: { value: additive ? 0 : 1 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(p: THREE.Vector3, v: THREE.Vector3, color: THREE.Color, size: number, life: number, grow = 0, drag = 1.5) {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.ps[i] = { life, max: life, vx: v.x, vy: v.y, vz: v.z, size, grow, r: color.r, g: color.g, b: color.b, drag };
    this.pos.set([p.x, p.y, p.z], i * 3);
  }

  private tmpV = new THREE.Vector3();
  burst(p: THREE.Vector3, color: THREE.Color, count: number, speed: number, size = 1.6, life = 0.9, up = 0) {
    for (let i = 0; i < count; i++) {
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
    for (let i = 0; i < MAX; i++) {
      const p = this.ps[i];
      if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.ps[i] = null;
        this.col[i * 4 + 3] = 0;
        this.size[i] = 0;
        continue;
      }
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      this.pos[i * 3] += p.vx * dt;
      this.pos[i * 3 + 1] += p.vy * dt;
      this.pos[i * 3 + 2] += p.vz * dt;
      const t = p.life / p.max;
      this.col.set([p.r, p.g, p.b, t], i * 4);
      this.size[i] = p.size + p.grow * (1 - t);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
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
