import * as THREE from 'three';
import { TARGET_SCALE, type Course } from '../core/course';
import { makeRng } from '../core/rng';
import type { World } from '../core/worlds';
import { buildModel } from './models';

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}`;

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uSun, uFog, uSunDir;
uniform float uTime, uClouds, uSpace;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, mix(0.5, 0.22, uSpace)));
  float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  // Estrellas (solo en el espacio)
  if (uSpace > 0.5) {
    vec2 sp = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
    vec2 cell = floor(sp);
    float star = step(0.975, hash(cell)) * smoothstep(0.4, 0.0, length(fract(sp) - 0.5));
    col += vec3(star) * smoothstep(0.1, 0.4, h) * (0.5 + hash(cell + 3.0));
    col += vec3(0.25, 0.2, 0.45) * fbm(d.xy * 3.0 + 4.0) * smoothstep(0.25, 0.9, h) * 0.5;
  }
  // Nubes proyectadas sobre un plano alto
  if (uClouds > 0.01 && d.y > 0.01) {
    vec2 uv = d.xz / (d.y + 0.12) * 1.3 + vec2(uTime * 0.006, uTime * 0.003);
    float c = fbm(uv * 1.5);
    float cov = smoothstep(1.0 - uClouds, 1.05 - uClouds * 0.35, c + 0.25);
    float light = 0.72 + 0.28 * fbm(uv * 3.0 + 9.0);
    vec3 cc = mix(uHorizon, vec3(1.0), 0.75) * light + uSun * exp(-ang * 3.0) * 0.25;
    col = mix(col, cc, cov * smoothstep(0.0, 0.16, d.y) * 0.9);
  }
  // Sol
  col += uSun * smoothstep(0.045, 0.035, ang) * 3.0;
  col += uSun * exp(-ang * 9.0) * 0.5 + uSun * exp(-ang * 2.2) * 0.12;
  col = mix(col, uFog, smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

const GROUND_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GROUND_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform vec3 uA, uB, uFog, uSun, uHorizon, uZenith, uSunDir;
uniform float uTime, uKind, uFogDensity;
${NOISE}
void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 v = toCam / dist;
  vec2 p = vWorld.xz;
  vec3 col;
  if (uKind < 0.5) {
    // TIERRA: manchas grandes, dunas y grano fino, con sombreado según el sol.
    float big = fbm(p * 0.0022);
    float e = 6.0;
    float hC = fbm(p * 0.012);
    float hX = fbm((p + vec2(e, 0.0)) * 0.012);
    float hZ = fbm((p + vec2(0.0, e)) * 0.012);
    vec3 n = normalize(vec3((hC - hX) * 9.0, 1.0, (hC - hZ) * 9.0));
    float diff = clamp(dot(n, uSunDir) * 0.75 + 0.45, 0.0, 1.3);
    col = mix(uB, uA, smoothstep(0.3, 0.7, big));
    col *= 0.9 + 0.2 * noise(p * 0.35);
    col *= diff;
    // Pistas y caminos tenues
    float road = smoothstep(0.012, 0.0, abs(fbm(p * 0.0011 + 40.0) - 0.5));
    col = mix(col, col * 0.72, road * 0.6);
  } else if (uKind < 1.5) {
    // MAR: oleaje en dos escalas, reflejo del cielo y destellos del sol.
    vec2 q = p * 0.02 + vec2(uTime * 0.05, uTime * 0.035);
    float e = 0.35;
    float hC = fbm(q) + 0.5 * fbm(q * 3.1 - uTime * 0.08);
    float hX = fbm(q + vec2(e, 0.0)) + 0.5 * fbm((q + vec2(e, 0.0)) * 3.1 - uTime * 0.08);
    float hZ = fbm(q + vec2(0.0, e)) + 0.5 * fbm((q + vec2(0.0, e)) * 3.1 - uTime * 0.08);
    float flat_ = exp(-dist * 0.0012);
    vec3 n = normalize(vec3((hC - hX) * 1.6 * flat_, 1.0, (hC - hZ) * 1.6 * flat_));
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 r = reflect(-v, n);
    vec3 sky = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
    vec3 deep = mix(uA, uB, smoothstep(0.5, 1.1, hC));
    col = mix(deep, sky, fres);
    col += uSun * pow(max(dot(r, uSunDir), 0.0), 220.0) * 2.5;
    col += uSun * pow(max(dot(r, uSunDir), 0.0), 18.0) * 0.18;
    col += vec3(1.0) * smoothstep(1.28, 1.42, hC) * 0.35 * flat_;
  } else {
    // ÓRBITA: el planeta visto desde arriba, con océanos, continentes y nubes.
    float ln = fbm(p * 0.0022 + 3.0);
    float land = smoothstep(0.48, 0.54, ln);
    vec3 terrain = mix(uA * 0.55 + vec3(0.1, 0.16, 0.05), uB * vec3(0.75, 0.62, 0.42), smoothstep(0.54, 0.75, ln + 0.25 * noise(p * 0.02)));
    vec3 surf = mix(uA * (0.75 + 0.5 * ln), terrain, land);
    vec2 cp = p * 0.0045 + vec2(uTime * 0.01, 0.0);
    float cl = smoothstep(0.5, 0.78, fbm(cp) * 0.75 + 0.35 * fbm(cp * 3.3));
    float sh = smoothstep(0.5, 0.78, fbm(cp + 0.06) * 0.75 + 0.35 * fbm((cp + 0.06) * 3.3));
    col = surf * (1.0 - 0.45 * sh);
    col = mix(col, vec3(1.0), cl * 0.92);
    col *= 0.75 + 0.4 * clamp(uSunDir.y * 2.0, 0.0, 1.0);
  }
  col = mix(col, uFog, 1.0 - exp(-dist * uFogDensity));
  gl_FragColor = vec4(col, 1.0);
}`;

export interface CourseVisual {
  mesh: THREE.Object3D;
  spinner?: THREE.Object3D;
  axis?: 'y' | 'z';
}

/** Cielo, superficie, relieve, objetivos y plataforma de lanzamiento de un mundo. */
export class Environment {
  readonly group = new THREE.Group();
  readonly items = new Map<number, CourseVisual>();
  readonly sunDir = new THREE.Vector3();
  private sky: THREE.Mesh;
  private ground: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;

  constructor(
    private scene: THREE.Scene,
    readonly world: World,
    course: Course,
  ) {
    const c = (hex: number) => new THREE.Color(hex);
    const kind = world.kind === 'land' ? 0 : world.kind === 'sea' ? 1 : 2;
    this.sunDir.set(-0.35, world.sunHeight, 1).normalize();
    const fogDensity = world.kind === 'space' ? 0.00009 : 0.00042;
    this.uniforms = {
      uZenith: { value: c(world.zenith) },
      uHorizon: { value: c(world.horizon) },
      uSun: { value: c(world.sun) },
      uFog: { value: c(world.fog) },
      uA: { value: c(world.groundA) },
      uB: { value: c(world.groundB) },
      uSunDir: { value: this.sunDir },
      uTime: { value: 0 },
      uKind: { value: kind },
      uClouds: { value: world.clouds },
      uSpace: { value: world.kind === 'space' ? 1 : 0 },
      uFogDensity: { value: fogDensity },
    };
    scene.fog = new THREE.FogExp2(world.fog, fogDensity);
    scene.background = c(world.fog);

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    this.sky.scale.setScalar(5000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.group.add(this.sky);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(12000, 12000, 1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: this.uniforms, fog: false }),
    );
    this.group.add(this.ground);

    const hemi = new THREE.HemisphereLight(world.kind === 'space' ? 0x8fb4ff : world.zenith, world.groundA, world.kind === 'space' ? 2.2 : 1.5);
    const sun = new THREE.DirectionalLight(world.sun, 3.2);
    sun.position.copy(this.sunDir).multiplyScalar(200);
    this.group.add(hemi, sun, sun.target);

    this.buildRelief(course);
    this.buildPad();
    this.buildFinish(course.finish);
    const markGeo = new THREE.ConeGeometry(1.6, 3.4, 4);
    const markMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    for (const it of course.items) {
      const m = buildModel(it.model, it.r, it.h, world.rock, world.rockTop, it.id * 3.7);
      m.group.position.set(it.x, it.y, it.z);
      m.group.rotation.y = it.rot;
      if (it.kind === 'target') {
        m.group.scale.setScalar(TARGET_SCALE);
        // Marcador rojo sobre cada objetivo
        const mark = new THREE.Mesh(markGeo, markMat);
        mark.position.set(0, (it.h > 0 ? it.h : it.r) / TARGET_SCALE + 5, 0);
        mark.rotation.x = Math.PI;
        m.group.add(mark);
      }
      this.group.add(m.group);
      this.items.set(it.id, { mesh: m.group, spinner: m.spinner, axis: m.spinAxis });
    }
    scene.add(this.group);
  }

  /** Montañas, islas o asteroides a los lados del recorrido. */
  private buildRelief(course: Course) {
    const w = this.world;
    const rng = makeRng(course.level * 31 + 5);
    const space = w.kind === 'space';
    const count = Math.floor((course.finish + 1600) / (w.kind === 'land' ? 26 : space ? 60 : 70));
    const geo = space ? new THREE.IcosahedronGeometry(1, 1) : new THREE.CylinderGeometry(w.kind === 'land' ? 0.35 : 0.12, 1, 1, 7, 3);
    if (!space) geo.translate(0, 0.5, 0);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const base = new THREE.Color(w.rock);
    const top = new THREE.Color(w.rockTop);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const n = Math.sin(i * 91.7) * 0.5 + 0.5;
      if (!space && pos.getY(i) > 0.05 && pos.getY(i) < 0.95) {
        pos.setX(i, pos.getX(i) * (0.85 + n * 0.3));
        pos.setZ(i, pos.getZ(i) * (0.85 + (1 - n) * 0.3));
      }
      tmp.copy(base).lerp(top, space ? n * 0.5 : Math.pow(Math.max(0, pos.getY(i)), 1.6));
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const far = rng.next();
      const off = 150 + far * far * 1300;
      const x = side * off;
      const z = -400 + (i / count) * (course.finish + 2000) + rng.range(-40, 40);
      if (space) {
        const s = rng.range(14, 60);
        e.set(rng.range(0, 3), rng.range(0, 3), 0);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(x, rng.range(20, 420), z), q, new THREE.Vector3(s, s * rng.range(0.6, 1), s * rng.range(0.7, 1.2)));
      } else {
        const h = w.kind === 'land' ? rng.range(40, 130) + far * 420 : rng.range(14, 60) + far * 110;
        const r = w.kind === 'land' ? rng.range(60, 150) + far * 260 : rng.range(70, 200) + far * 180;
        e.set(0, rng.range(0, Math.PI), 0);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(side * (off + r * 1.5), -3, z), q, new THREE.Vector3(r, h, r * rng.range(0.7, 1.3)));
      }
      mesh.setMatrixAt(i, m);
    }
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  private buildPad() {
    const w = this.world;
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: w.kind === 'sea' ? 0x59616b : w.kind === 'space' ? 0xbfc4cc : 0x6b6558, roughness: 0.6, metalness: 0.5, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x25282d, roughness: 0.6, metalness: 0.5, flatShading: true });
    const stripe = new THREE.MeshStandardMaterial({ color: 0xe8c23a, roughness: 0.7, flatShading: true });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      g.add(o);
      return o;
    };
    add(new THREE.CylinderGeometry(28, 31, 5, 8), metal, 0, 14, -8);
    add(new THREE.CylinderGeometry(22, 22, 0.3, 24), dark, 0, 16.6, -8);
    add(new THREE.TorusGeometry(15, 0.5, 4, 32), stripe, 0, 16.8, -8, Math.PI / 2);
    for (const [x, z] of [[-18, -24], [18, -24], [-18, 8], [18, 8]]) add(new THREE.CylinderGeometry(2.4, 3.6, 22, 6), dark, x, 3, z);
    add(new THREE.BoxGeometry(5, 1.4, 30), dark, 0, 20.5, -6, -0.5);
    add(new THREE.BoxGeometry(0.5, 0.6, 30), stripe, -2.6, 21.3, -6, -0.5);
    add(new THREE.BoxGeometry(0.5, 0.6, 30), stripe, 2.6, 21.3, -6, -0.5);
    add(new THREE.BoxGeometry(7, 9, 7), metal, 0, 20, -18);
    add(new THREE.BoxGeometry(3, 28, 3), metal, -14, 30, -22);
    add(new THREE.BoxGeometry(8, 5, 8), metal, 14, 19, -20);
    add(new THREE.BoxGeometry(8.2, 1.6, 8.2), new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.2, metalness: 0.8 }), 14, 20, -20);
    add(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 3 }), -14, 45, -22);
    this.group.add(g);
  }

  private buildFinish(z: number) {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6, flatShading: true });
    const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6, flatShading: true });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 14, 8), i % 2 ? white : red);
        seg.position.set(s * 96, 7 + i * 14, 0);
        g.add(seg);
      }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 3 }));
      lamp.position.set(s * 96, 116, 0);
      g.add(lamp);
    }
    // Pancarta a cuadros
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 32;
    const ctx = cv.getContext('2d')!;
    for (let x = 0; x < 32; x++) for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
    const tex = new THREE.CanvasTexture(cv);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(192, 14), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
    banner.position.y = 104;
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(192, 100), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
    veil.position.y = 50;
    g.add(banner, veil);
    g.position.z = z;
    this.group.add(g);
  }

  hide(id: number) {
    const v = this.items.get(id);
    if (v) v.mesh.visible = false;
  }

  update(time: number, dt: number, focus: THREE.Vector3) {
    this.uniforms.uTime.value = time;
    this.sky.position.copy(focus);
    this.ground.position.set(focus.x, 0, focus.z);
    for (const v of this.items.values()) {
      if (v.spinner && v.mesh.visible) {
        if (v.axis === 'z') v.spinner.rotation.z += dt * 0.6;
        else v.spinner.rotation.y += dt * (v.spinner === v.mesh ? 0.5 : 2.2);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m.geometry as THREE.BufferGeometry & { shared?: boolean }).shared) m.geometry?.dispose?.();
    });
  }
}
