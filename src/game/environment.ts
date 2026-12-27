import * as THREE from 'three';
import { TARGET_SCALE, type Course } from '../core/course';
import { VERTICAL_LEVEL } from '../core/worlds';
import { GFX } from './gfx';
import { buildWaves, sampleWaves, type Wave } from './waves';
import { makeRng } from '../core/rng';
import type { World } from '../core/worlds';
import { buildModel } from './models';
import { blobShadowTex, concreteTex, panelTex, rockTex, tiled } from './textures';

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

const NOISE3 = /* glsl */ `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uSun, uFog, uSunDir;
uniform float uTime, uClouds, uSpace;
uniform float uRay, uMie, uMieG, uSunI, uSunDisc, uAtmoMix;
uniform float uCBase, uCTop, uCScale, uCDetail, uCDensity, uCWind, uCAbs, uCSilver, uCAmb;
${NOISE}
${NOISE3}
float hg(float mu, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.25; }

// Dispersión atmosférica: Rayleigh (el aire tiñe la luz del color del cenit) + Mie (bruma y halo solar).
vec3 atmosphere(vec3 d) {
  float mu = dot(d, uSunDir);
  float h = max(d.y, 0.0);
  float air = 1.0 / (h + 0.12);                       // masa de aire que atraviesa la mirada
  float airSun = 1.0 / (max(uSunDir.y, 0.0) + 0.12);  // y la que atraviesa la luz del sol
  vec3 tint = uZenith / max(max(uZenith.r, uZenith.g), max(uZenith.b, 0.001));
  vec3 bR = tint * uRay;
  vec3 seen = 1.0 - exp(-bR * air * 0.32);            // luz dispersada hacia el ojo
  vec3 sunT = exp(-(1.0 - tint) * airSun * 0.05);     // el sol bajo pierde los tonos que el aire dispersa
  vec3 ray = seen * 0.36 * (1.0 + 0.6 * mu * mu) * sunT;
  // Cerca del horizonte la dispersión se satura hacia el color de la bruma de ese mundo.
  ray = mix(ray, uHorizon * (0.82 + 0.22 * mu), smoothstep(0.4, 0.0, h) * 0.8);
  vec3 mie = uSun * uMie * hg(mu, uMieG) * (1.0 - exp(-air * 0.22)) * sunT;
  return (ray + mie) * uSunI;
}

// Densidad de nube en un punto del espacio: ruido 3D recortado por la cobertura y por el perfil de altura.
float cloud(vec3 p, float fine) {
  float hgt = (p.y - uCBase) / (uCTop - uCBase);
  float prof = smoothstep(0.0, 0.2, hgt) * smoothstep(1.0, 0.5, hgt);
  vec3 q = p * uCScale + vec3(uTime * uCWind * uCScale, 0.0, uTime * uCWind * uCScale * 0.35);
  float n = noise3(q) * 0.62 + noise3(q * 2.7 + 7.3) * 0.38;
  if (fine > 0.5) n += (noise3(q * 7.9 + 2.1) - 0.5) * uCDetail;
  return max(0.0, n - (1.0 - uClouds)) * prof * 4.0;
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  float mu = dot(d, uSunDir);
  float ang = acos(clamp(mu, -1.0, 1.0));
  vec3 art = mix(uHorizon, uZenith, pow(h, mix(0.5, 0.22, uSpace)));
  vec3 col = mix(art, atmosphere(d), uAtmoMix * (1.0 - uSpace));
  // Estrellas (solo en el espacio)
  if (uSpace > 0.5) {
    vec2 sp = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
    vec2 cell = floor(sp);
    float star = step(0.975, hash(cell)) * smoothstep(0.4, 0.0, length(fract(sp) - 0.5));
    col += vec3(star) * smoothstep(0.1, 0.4, h) * (0.5 + hash(cell + 3.0));
    col += vec3(0.25, 0.2, 0.45) * fbm(d.xy * 3.0 + 4.0) * smoothstep(0.25, 0.9, h) * 0.5;
  }
  // Sol
  col += uSun * smoothstep(0.045, 0.035, ang) * uSunDisc;
  col += uSun * exp(-ang * 9.0) * 0.3;
  // Nubes volumétricas: se recorre la capa de nubes a lo largo del rayo acumulando luz y opacidad.
  if (uClouds > 0.01 && d.y > 0.02) {
    float camY = cameraPosition.y;
    float t0 = (uCBase - camY) / d.y;
    float t1 = (uCTop - camY) / d.y;
    float dt = (t1 - t0) / float(CLOUD_STEPS);
    // Desfase por píxel (ruido de gradiente intercalado) para disimular los pasos sin grano.
    float t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float lstep = (uCTop - uCBase) / float(CLOUD_LIGHT_STEPS * 2);
    float T = 1.0;
    vec3 L = vec3(0.0);
    vec3 amb = mix(uZenith, vec3(1.0), 0.55) * uCAmb;
    float silver = 1.0 + uCSilver * min(hg(mu, 0.7), 1.2);
    for (int i = 0; i < CLOUD_STEPS; i++) {
      vec3 p = vec3(cameraPosition.x, camY, cameraPosition.z) + d * t;
      float den = cloud(p, 1.0);
      if (den > 0.002) {
        float ld = 0.0;
        for (int j = 1; j <= CLOUD_LIGHT_STEPS; j++) ld += cloud(p + uSunDir * lstep * float(j), 0.0);
        float sunT = exp(-ld * lstep * uCDensity * uCAbs);
        float hgt = (p.y - uCBase) / (uCTop - uCBase);
        vec3 lit = mix(uSun, vec3(1.0), 0.5) * 0.62 * sunT * silver * (1.0 - exp(-den * 3.0) * 0.35) + amb * (0.5 + 0.5 * hgt);
        float a = 1.0 - exp(-den * uCDensity * dt);
        L += T * a * lit;
        T *= 1.0 - a;
        if (T < 0.03) break;
      }
      t += dt;
    }
    // Las nubes lejanas se funden con la bruma del horizonte.
    float far = exp(-t0 * 0.00005) * smoothstep(0.02, 0.1, d.y);
    col = mix(col, col * T + L, far);
  }
  col = mix(col, uFog, smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

const GROUND_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
uniform float uDisp, uKind, uTime;
uniform vec4 uWaveA[4];
uniform vec2 uWaveB[4];
uniform vec2 uHalf;
uniform float uLaneFlat, uLaneRise, uHillH, uHillF, uRidge;
${NOISE}
// Relieve procedural: ruido en varias capas con crestas afiladas; el pasillo de vuelo queda llano.
float hill(vec2 p) {
  float m = smoothstep(uLaneFlat, uLaneFlat + uLaneRise, abs(p.x)) * smoothstep(uHalf.x, uHalf.x - 320.0, abs(p.x));
  if (m <= 0.0) return 0.0;
  float v = 0.0, a = 0.5, f = uHillF;
  for (int i = 0; i < HILL_OCTAVES; i++) {
    float n = noise(p * f + float(i) * 19.7);
    float r = 1.0 - abs(2.0 * n - 1.0);
    v += a * mix(n, r * r, uRidge);
    f *= 2.07;
    a *= 0.5;
  }
  return v * uHillH * m;
}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float hh = 0.0;
  if (uDisp > 0.5) {
    if (uKind < 0.5) {
      float e = 8.0;
      float h0 = hill(w.xz), hx = hill(w.xz + vec2(e, 0.0)), hz = hill(w.xz + vec2(0.0, e));
      w.y += h0;
      n = normalize(vec3(h0 - hx, e, h0 - hz));
      hh = h0 / uHillH;
    } else if (uKind < 1.5) {
      // Olas de Gerstner: cada vértice describe un círculo; la suma da crestas picudas y valles anchos.
      vec3 d = vec3(0.0);
      vec3 nn = vec3(0.0, 1.0, 0.0);
      float amp = 0.0;
      for (int i = 0; i < 4; i++) {
        vec4 A = uWaveA[i];
        float ph = A.z * (A.x * w.x + A.y * w.z) - uWaveB[i].x * uTime;
        float sn = sin(ph), cs = cos(ph);
        d.x += uWaveB[i].y * A.w * A.x * cs;
        d.z += uWaveB[i].y * A.w * A.y * cs;
        d.y += A.w * sn;
        nn.x -= A.x * A.z * A.w * cs;
        nn.z -= A.y * A.z * A.w * cs;
        nn.y -= uWaveB[i].y * A.z * A.w * sn;
        amp += A.w;
      }
      // En el borde de la malla el oleaje se apaga para enlazar con el mar lejano, que es plano.
      float f = 1.0 - smoothstep(0.7, 0.98, max(abs(position.x) / uHalf.x, abs(position.z) / uHalf.y));
      w.xyz += d * f;
      n = normalize(mix(vec3(0.0, 1.0, 0.0), nn, f));
      hh = d.y * f / max(amp, 0.001);
    }
  }
  vWorld = w.xyz;
  vN = n;
  vH = hh;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GROUND_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
uniform vec3 uA, uB, uFog, uSun, uHorizon, uZenith, uSunDir, uRock, uRockTop;
uniform float uTime, uKind, uFogDensity, uDisp, uFogSun;
uniform vec4 uHole;
uniform float uRipple, uRippleScale, uFoamStart, uFoam, uClarity, uUnder;
uniform vec3 uUnderSurf;
${NOISE}
float landH(vec2 p, float near, float mid) {
  float h = fbm(p * 0.012) * 9.0;
  h += sin(p.x * 0.35 + p.y * 0.12 + fbm(p * 0.02) * 9.0) * 0.5 * mid;
  h += (noise(p * 0.9) * 0.5 + noise(p * 2.7) * 0.2) * near;
  return h;
}
void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 v = toCam / dist;
  vec2 p = vWorld.xz;
  vec3 col;
  float alpha = 1.0;
  // La superficie lejana (plana) deja un hueco donde va la malla con relieve.
  if (uDisp < 0.5 && abs(p.x - uHole.x) < uHole.z && abs(p.y - uHole.y) < uHole.w) discard;
  if (uKind < 0.5) {
    // TIERRA: relieve en tres escalas (dunas, ondas de arena y grano) iluminado por el sol.
    float near = exp(-dist * 0.004);
    float mid = exp(-dist * 0.0012);
    float big = fbm(p * 0.0022);
    float e = 1.5;
    float hC = landH(p, near, mid);
    float hX = landH(p + vec2(e, 0.0), near, mid);
    float hZ = landH(p + vec2(0.0, e), near, mid);
    vec3 n = normalize(vN + vec3((hC - hX) / e, 0.0, (hC - hZ) / e));
    float diff = clamp(dot(n, uSunDir), 0.0, 1.0);
    col = mix(uB, uA, smoothstep(0.3, 0.7, big));
    // Vetas de otro tono y zonas pedregosas
    col = mix(col, uB * 0.8, smoothstep(0.55, 0.75, fbm(p * 0.02 + 11.0)) * 0.5);
    float stones = smoothstep(0.86, 0.93, noise(p * 0.9)) * near;
    col = mix(col, uB * 0.45, stones);
    col *= 0.92 + 0.16 * noise(p * 2.7) * near;
    // Grietas de terreno seco
    float crack = smoothstep(0.035, 0.0, abs(noise(p * 0.11) - 0.5)) * smoothstep(0.5, 0.7, fbm(p * 0.006 + 5.0));
    col *= 1.0 - 0.45 * crack * mid;
    // Colinas: roca en las pendientes y tono de cumbre arriba.
    float slope = 1.0 - vN.y;
    vec3 rock = mix(uRock, uRockTop, smoothstep(0.35, 0.9, vH + 0.2 * noise(p * 0.02)));
    rock *= 0.8 + 0.3 * sin(vWorld.y * 0.35 + fbm(p * 0.01) * 6.0);
    col = mix(col, rock, clamp(smoothstep(0.04, 0.22, slope) + smoothstep(0.25, 0.6, vH), 0.0, 1.0));
    col *= 0.38 + 0.95 * diff;
    // Oclusión en las hondonadas y luz del cielo
    col *= 0.8 + 0.4 * smoothstep(0.2, 0.8, fbm(p * 0.012));
    col += uZenith * 0.05;
    float road = smoothstep(0.012, 0.0, abs(fbm(p * 0.0011 + 40.0) - 0.5));
    col = mix(col, col * 0.72, road * 0.6);
  } else if (uKind < 1.5) {
    // MAR: la forma de las olas viene de la malla (Gerstner); aquí se añade el rizado fino y la luz.
    vec2 q = p * uRippleScale + vec2(uTime * 0.21, uTime * 0.14);
    float e = 0.35;
    float hC = fbm(q) + 0.5 * fbm(q * 3.1 - uTime * 0.3);
    float hX = fbm(q + vec2(e, 0.0)) + 0.5 * fbm((q + vec2(e, 0.0)) * 3.1 - uTime * 0.3);
    float hZ = fbm(q + vec2(0.0, e)) + 0.5 * fbm((q + vec2(0.0, e)) * 3.1 - uTime * 0.3);
    float flat_ = exp(-dist * 0.0016);
    vec3 n = normalize(vN + vec3((hC - hX), 0.0, (hC - hZ)) * uRipple * flat_);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 r = reflect(-v, n);
    r.y = abs(r.y);
    vec3 sky = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
    // Agua más clara en las crestas (la luz la atraviesa) y oscura en los valles.
    vec3 deep = mix(uA * 0.75, uB, smoothstep(-0.4, 0.9, vH));
    deep += uB * 0.35 * pow(max(dot(v, -uSunDir), 0.0), 3.0) * smoothstep(0.2, 1.0, vH);
    col = mix(deep, sky, fres);
    float spec = max(dot(r, uSunDir), 0.0);
    col += uSun * pow(spec, 260.0) * 3.0 + uSun * pow(spec, 20.0) * 0.16;
    // Espuma en las crestas, rota por ruido.
    float foam = smoothstep(uFoamStart, 1.0, vH + (hC - 0.75) * 0.5) * uFoam * flat_;
    col = mix(col, vec3(0.95), clamp(foam, 0.0, 1.0));
    // Mirando hacia abajo el agua deja ver lo que hay sumergido.
    alpha = clamp(1.0 - uClarity * (1.0 - fres) * (1.0 - foam) * smoothstep(900.0, 60.0, dist), 0.0, 1.0);
    if (uUnder > 0.5) {
      // Desde abajo: una ventana circular de luz (ventana de Snell) y, fuera de ella, el reflejo oscuro del fondo.
      float up = clamp(-v.y, 0.0, 1.0);
      float window = smoothstep(0.6, 0.82, up + (hC - 0.75) * 0.12);
      float shimmer = 0.75 + 0.5 * smoothstep(0.55, 1.1, hC);
      vec3 lightCol = uUnderSurf * shimmer + uSun * pow(max(dot(-v, uSunDir), 0.0), 24.0) * 1.5;
      col = mix(uFog * (0.75 + 0.35 * hC), lightCol, window);
      alpha = 1.0;
    }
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
  // Perspectiva aérea: la niebla se tiñe del color del sol al mirar hacia él.
  vec3 fogCol = uFog + uSun * pow(max(dot(-v, uSunDir), 0.0), 6.0) * uFogSun;
  col = mix(col, fogCol, 1.0 - exp(-dist * uFogDensity));
  gl_FragColor = vec4(col, alpha);
}`;

export interface CourseVisual {
  mesh: THREE.Object3D;
  spinner?: THREE.Object3D;
  axis?: 'y' | 'z';
  /** Flota sobre las olas: posición base, rumbo y cuánto cabecea. */
  float?: { x: number; z: number; rot: number; tilt: number };
}

/** Modelos que flotan en el mar (el resto está anclado al fondo o vuela). */
const FLOATING = new Set(['boat', 'frigate', 'buoy']);

/** Cielo, superficie, relieve, objetivos y plataforma de lanzamiento de un mundo. */
export class Environment {
  readonly group = new THREE.Group();
  readonly items = new Map<number, CourseVisual>();
  readonly sunDir = new THREE.Vector3();
  private sky: THREE.Mesh;
  private ground: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;
  private envMap: THREE.Texture;
  private shadows = new Map<number, THREE.Mesh>();
  private record = new THREE.Group();
  private vertical = false;
  private airFog = { color: new THREE.Color(), density: 0 };
  private under = false;
  private waves: Wave[] = [];
  private surface: THREE.Mesh | null = null;
  private surfaceFollows = false;
  private seabed: THREE.Mesh | null = null;
  private groundUniforms: Record<string, THREE.IUniform> = {};
  private wavePoint = { y: 0, sx: 0, sz: 0 };
  private tiltQ = new THREE.Quaternion();
  private yawQ = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private nrm = new THREE.Vector3();

  constructor(
    private scene: THREE.Scene,
    readonly world: World,
    course: Course,
    renderer: THREE.WebGLRenderer,
    destroyed: ReadonlySet<number> = new Set(),
  ) {
    const c = (hex: number) => new THREE.Color(hex);
    const kind = world.kind === 'land' ? 0 : world.kind === 'sea' ? 1 : 2;
    this.sunDir.set(-0.35, world.sunHeight, 1).normalize();
    const A = GFX.atmosphere;
    const C = GFX.clouds;
    const T = GFX.terrain;
    const fogDensity = world.kind === 'space' ? A.fogSpace : world.kind === 'sea' ? A.fogSea : A.fogLand;
    this.vertical = course.level === VERTICAL_LEVEL;
    this.waves = world.kind === 'sea' ? buildWaves() : [];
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
      uRay: { value: A.rayleigh },
      uMie: { value: A.mie },
      uMieG: { value: A.mieG },
      uSunI: { value: A.sunIntensity },
      uSunDisc: { value: A.sunDisc },
      uAtmoMix: { value: A.mix },
      uFogSun: { value: A.fogSunTint },
      uCBase: { value: C.base },
      uCTop: { value: C.top },
      uCScale: { value: C.scale },
      uCDetail: { value: C.detail },
      uCDensity: { value: C.density },
      uCWind: { value: C.wind },
      uCAbs: { value: C.absorption },
      uCSilver: { value: C.silver },
      uCAmb: { value: C.ambient },
      uRock: { value: c(world.rock) },
      uRockTop: { value: c(world.rockTop) },
      uLaneFlat: { value: T.laneFlat },
      uLaneRise: { value: T.laneRise },
      uHillH: { value: T.height },
      uHillF: { value: T.frequency },
      uRidge: { value: T.ridge },
      uRipple: { value: GFX.waves.ripple },
      uRippleScale: { value: GFX.waves.rippleScale },
      uFoamStart: { value: GFX.waves.foamStart },
      uFoam: { value: GFX.waves.foam },
      uClarity: { value: GFX.waves.clarity },
      uWaveA: { value: [0, 1, 2, 3].map((i) => { const w = this.waves[i]; return w ? new THREE.Vector4(w.dx, w.dz, w.k, w.a) : new THREE.Vector4(1, 0, 1, 0); }) },
      uWaveB: { value: [0, 1, 2, 3].map((i) => { const w = this.waves[i]; return w ? new THREE.Vector2(w.w, w.q) : new THREE.Vector2(); }) },
      uHalf: { value: new THREE.Vector2(1, 1) },
      uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
      uDisp: { value: 0 },
      uUnder: { value: 0 },
      uUnderSurf: { value: c(GFX.underwater.surface) },
    };
    this.airFog = { color: c(world.fog), density: fogDensity };
    scene.fog = new THREE.FogExp2(world.fog, fogDensity);
    scene.background = c(world.fog);

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 16),
      new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false, defines: { CLOUD_STEPS: C.steps, CLOUD_LIGHT_STEPS: C.lightSteps } }),
    );
    this.sky.scale.setScalar(5000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.group.add(this.sky);

    const sea = world.kind === 'sea';
    const defines = { HILL_OCTAVES: T.octaves };
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(12000, 12000, 1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: this.uniforms, defines, fog: false, transparent: sea, side: sea ? THREE.DoubleSide : THREE.FrontSide }),
    );
    this.ground.renderOrder = -2;
    this.group.add(this.ground);
    if (world.kind !== 'space') {
      // Malla densa con relieve real: colinas fijas en tierra; en el mar, olas que acompañan a la cámara.
      const len = sea ? T.length : course.finish + 2600;
      const segX = Math.round(T.width / T.cell);
      const segZ = Math.min(700, Math.round(len / (sea ? T.cell : T.cell * 1.4)));
      this.groundUniforms = { ...this.uniforms, uDisp: { value: 1 }, uHalf: { value: new THREE.Vector2(T.width / 2, len / 2) } };
      this.uniforms.uHalf.value.set(T.width / 2, len / 2);
      this.surface = new THREE.Mesh(
        new THREE.PlaneGeometry(T.width, len, segX, segZ).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: this.groundUniforms, defines, fog: false, transparent: sea, side: sea ? THREE.DoubleSide : THREE.FrontSide }),
      );
      this.surface.frustumCulled = false;
      this.surface.renderOrder = -2;
      this.surfaceFollows = sea;
      if (!sea) this.surface.position.z = len / 2 - 900;
      this.uniforms.uHole.value.set(0, this.surface.position.z, T.width / 2 - 4, len / 2 - 4);
      this.group.add(this.surface);
    }
    if (sea) {
      // Fondo: lo que se ve a través del agua se oscurece hacia el color de la profundidad.
      this.seabed = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(world.groundA).multiplyScalar(0.35), fog: true }));
      this.seabed.position.y = -GFX.waves.depthFade;
      this.group.add(this.seabed);
    }

    const hemi = new THREE.HemisphereLight(world.kind === 'space' ? 0x8fb4ff : world.zenith, world.groundA, world.kind === 'space' ? 2.2 : 1.5);
    const sun = new THREE.DirectionalLight(world.sun, 3.2);
    sun.position.copy(this.sunDir).multiplyScalar(200);
    this.group.add(hemi, sun, sun.target);

    // Reflejos: el propio cielo sirve de mapa de entorno para los materiales.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const skyScene = new THREE.Scene();
    const skyCopy = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), this.sky.material);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(world.groundA).multiplyScalar(0.6) }));
    floor.position.y = -2;
    skyScene.add(skyCopy, floor);
    this.envMap = pmrem.fromScene(skyScene, 0, 1, 200).texture;
    scene.environment = this.envMap;
    scene.environmentIntensity = world.kind === 'space' ? 0.5 : GFX.pbr.envIntensity;
    pmrem.dispose();
    skyCopy.geometry.dispose();

    this.buildRelief(course);
    if (world.kind === 'land') this.buildScatter(course);
    this.buildPad();
    this.buildFinish(course.finish);
    const markGeo = new THREE.ConeGeometry(1.6, 3.4, 4);
    const markMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, opacity: 0.8, fog: false });
    for (const it of course.items) {
      if (destroyed.has(it.id)) continue;
      if (it.h > 0 && world.kind === 'land') {
        const sh = new THREE.Mesh(shadowGeo, shadowMat);
        const size = it.r * (it.kind === 'obstacle' ? 3.4 : 3);
        sh.scale.set(size, 1, size);
        sh.position.set(it.x - this.sunDir.x * it.r * 0.5, 0.25, it.z - this.sunDir.z * it.r * 0.5);
        sh.renderOrder = -5;
        this.group.add(sh);
        this.shadows.set(it.id, sh);
      }
      const m = buildModel(it.model, it.r, it.h, world.rock, world.rockTop, it.id * 3.7);
      m.group.position.set(it.x, it.y, it.z);
      m.group.rotation.y = it.rot;
      if (it.kind === 'target') {
        m.group.scale.setScalar(TARGET_SCALE);
        // Marcador rojo sobre cada objetivo
        const mark = new THREE.Mesh(markGeo, markMat);
        // Sobre un submarino sumergido, el marcador queda flotando encima del agua.
        mark.position.set(0, it.y < -1 ? (7 - it.y) / TARGET_SCALE : (it.h > 0 ? it.h : it.r) / TARGET_SCALE + 5, 0);
        mark.rotation.x = Math.PI;
        m.group.add(mark);
      }
      this.group.add(m.group);
      const float = sea && FLOATING.has(it.model) ? { x: it.x, z: it.z, rot: it.rot, tilt: GFX.waves.floatTilt / (1 + it.r / 25) } : undefined;
      this.items.set(it.id, { mesh: m.group, spinner: m.spinner, axis: m.spinAxis, float });
    }
    scene.add(this.group);
  }

  /** Montañas, islas o asteroides a los lados del recorrido. */
  private buildRelief(course: Course) {
    const w = this.world;
    const rng = makeRng(course.level * 31 + 5);
    const space = w.kind === 'space';
    const count = Math.floor((course.finish + 1600) / (w.kind === 'land' ? 26 : space ? 60 : 70));
    const geo = space ? new THREE.IcosahedronGeometry(1, GFX.terrain.mountainDetail) : new THREE.CylinderGeometry(w.kind === 'land' ? 0.3 : 0.1, 1, 1, 28 + GFX.terrain.mountainDetail * 4, 8 + GFX.terrain.mountainDetail * 2);
    if (!space) geo.translate(0, 0.5, 0);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const base = new THREE.Color(w.rock);
    const top = new THREE.Color(w.rockTop);
    const tmp = new THREE.Color();
    const nz = (x: number, y: number, z: number) => {
      const v = Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 - y * 2.1) + 0.5 * Math.sin(x * 11.3 + z * 9.1 + y * 7.7);
      return v / 1.5;
    };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = nz(x, y, z);
      if (space) {
        const k = 1 + n * GFX.terrain.mountainRough;
        pos.setXYZ(i, x * k, y * k, z * k);
        tmp.copy(base).lerp(top, 0.5 + n * 0.5);
      } else {
        // Laderas con barrancos y repisas; la base no se mueve para que apoye en el suelo.
        const k = 1 + n * GFX.terrain.mountainRough * Math.min(1, y * 4);
        const ledge = y > 0.02 && y < 0.98 ? Math.sin(y * 19 + n * 2) * 0.012 : 0;
        pos.setXYZ(i, x * k, y + ledge + (y > 0.9 ? n * 0.06 : 0), z * k);
        const strata = 0.5 + 0.5 * Math.sin(y * 34 + n * 3);
        tmp.copy(base).multiplyScalar(0.8 + 0.3 * strata).lerp(top, Math.pow(Math.max(0, Math.min(1, y + n * 0.15)), 1.8));
      }
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const rt = rockTex();
    const tt = tiled(rt, space ? 3 : 6, space ? 2 : 3);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map: tt.map, normalMap: tt.normal, roughnessMap: tt.rough }), count);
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
    const ct = w.kind === 'land' ? concreteTex() : panelTex();
    const pt = panelTex();
    const metal = new THREE.MeshStandardMaterial({ color: w.kind === 'sea' ? 0x7a838e : w.kind === 'space' ? 0xc9ced6 : 0x9a9488, roughness: 0.85, metalness: w.kind === 'land' ? 0.05 : 0.55, map: ct.map, normalMap: ct.normal, roughnessMap: ct.rough });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a3e45, roughness: 0.7, metalness: 0.6, map: pt.map, normalMap: pt.normal, roughnessMap: pt.rough });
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
    if (this.vertical) {
      // Lanzamiento vertical: mesa de lanzamiento y torre de servicio, sin rampa.
      add(new THREE.CylinderGeometry(5.5, 6.5, 3, 12), dark, 0, 18, 0);
      add(new THREE.TorusGeometry(5.2, 0.4, 4, 24), stripe, 0, 19.6, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(1.6, 13, 1.6), dark, 0, 23.5, -7);
      for (const y of [22, 28]) add(new THREE.BoxGeometry(0.8, 0.5, 5), stripe, 0, y, -4.5);
    } else {
      add(new THREE.BoxGeometry(5, 1.4, 30), dark, 0, 20.5, -6, -0.5);
      add(new THREE.BoxGeometry(0.5, 0.6, 30), stripe, -2.6, 21.3, -6, -0.5);
      add(new THREE.BoxGeometry(0.5, 0.6, 30), stripe, 2.6, 21.3, -6, -0.5);
      add(new THREE.BoxGeometry(7, 9, 7), metal, 0, 20, -18);
    }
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
    // Franja a cuadros sobre la superficie y haz de luz en la meta
    const stripTex = tex.clone();
    stripTex.wrapS = THREE.RepeatWrapping;
    stripTex.repeat.set(2, 1);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(192, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: stripTex, fog: false }));
    strip.position.y = 0.4;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(192, 100), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.position.y = 50;
    g.add(banner, veil, strip, glow);
    g.position.z = z;
    this.group.add(g);
  }

  /** Rocas y matojos repartidos por el suelo para dar escala y sensación de velocidad. */
  private buildScatter(course: Course) {
    const rng = makeRng(course.level * 77 + 1);
    const count = Math.floor(course.finish / 9);
    const rt = rockTex();
    const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(this.world.rock).lerp(new THREE.Color(this.world.groundB), 0.5), roughness: 1, flatShading: true, map: rt.map, normalMap: rt.normal, roughnessMap: rt.rough }),
      count,
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < count; i++) {
      const s = rng.chance(0.12) ? rng.range(2.5, 5) : rng.range(0.5, 1.8);
      e.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(rng.range(-125, 125), s * 0.15, rng.range(-150, course.finish + 300)), q, new THREE.Vector3(s, s * 0.6, s * rng.range(0.7, 1.3)));
      mesh.setMatrixAt(i, m);
    }
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  /** Línea verde en el punto del récord anterior (0 la oculta). */
  setRecord(z: number, finish: number, label = 'RECORD') {
    this.record.clear();
    if (z < 60 || z >= finish - 30) return;
    const green = new THREE.MeshBasicMaterial({ color: 0x1fe85a, fog: false });
    const soft = new THREE.MeshBasicMaterial({ color: 0x1fe85a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(192, 16).rotateX(-Math.PI / 2), green);
    strip.position.y = 0.6;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(192, 64), soft);
    wall.position.y = 32;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(198, 4, 4), green);
    bar.position.y = 66;
    // Cartel con la marca a batir
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 96;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#0b3d1c';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#1fe85a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#5dff8f';
    ctx.font = 'bold 58px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label} ${Math.round(z)} m`, 256, 52);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(96, 18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide, fog: false }));
    sign.position.y = 79;
    sign.rotation.y = Math.PI;
    this.record.add(strip, wall, bar, sign);
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 68, 10), green);
      pole.position.set(s * 97, 34, 0);
      this.record.add(pole);
    }
    this.record.position.z = z;
    this.group.add(this.record);
  }

  hide(id: number) {
    const v = this.items.get(id);
    if (v) v.mesh.visible = false;
  }

  /** Entrega el modelo de un objetivo destruido para convertirlo en restos; ya no vuelve. */
  take(id: number): THREE.Object3D | null {
    const v = this.items.get(id);
    if (!v) return null;
    this.items.delete(id);
    const sh = this.shadows.get(id);
    if (sh) this.group.remove(sh);
    return v.mesh;
  }

  /** Vuelve a mostrar lo recogido en el vuelo anterior (bidones). */
  restore() {
    for (const v of this.items.values()) v.mesh.visible = true;
  }

  /** Altura del agua en un punto (0 fuera del mar). */
  waterHeight(x: number, z: number): number {
    if (!this.waves.length) return 0;
    return sampleWaves(this.waves, x, z, this.uniforms.uTime.value, this.wavePoint).y;
  }

  /** Cambia el ambiente al entrar o salir del agua: niebla densa verdeazulada y superficie vista desde abajo. */
  setUnderwater(on: boolean) {
    if (on === this.under || !this.waves.length) return;
    this.under = on;
    const fog = this.scene.fog as THREE.FogExp2;
    const color = on ? new THREE.Color(GFX.underwater.color) : this.airFog.color;
    const density = on ? GFX.underwater.fog : this.airFog.density;
    fog.color.copy(color);
    fog.density = density;
    (this.scene.background as THREE.Color).copy(color);
    (this.uniforms.uFog.value as THREE.Color).copy(color);
    // La superficie se sigue viendo desde lejos bajo el agua: su niebla es más ligera.
    this.uniforms.uFogDensity.value = on ? density * 0.35 : density;
    this.uniforms.uUnder.value = on ? 1 : 0;
  }

  update(time: number, dt: number, focus: THREE.Vector3) {
    this.uniforms.uTime.value = time;
    this.sky.position.copy(focus);
    this.ground.position.set(focus.x, 0, focus.z);
    if (this.seabed) this.seabed.position.set(focus.x, -GFX.waves.depthFade, focus.z);
    if (this.surface && this.surfaceFollows) {
      // La malla del mar sigue a la cámara a saltos de una celda para que las olas no "naden".
      const cell = GFX.terrain.cell;
      this.surface.position.set(Math.round(focus.x / cell) * cell, 0, Math.round((focus.z + GFX.terrain.length * 0.3) / cell) * cell);
      const hole = this.uniforms.uHole.value as THREE.Vector4;
      hole.x = this.surface.position.x;
      hole.y = this.surface.position.z;
    }
    for (const v of this.items.values()) {
      if (v.spinner && v.mesh.visible) {
        if (v.axis === 'z') v.spinner.rotation.z += dt * 0.6;
        else v.spinner.rotation.y += dt * (v.spinner === v.mesh ? 0.5 : 2.2);
      }
      const f = v.float;
      if (f && v.mesh.visible && Math.abs(f.z - focus.z) < 1500) {
        // Flotación: el barco sube y baja con la ola y se inclina según su pendiente.
        const w = sampleWaves(this.waves, f.x, f.z, time, this.wavePoint);
        v.mesh.position.y = w.y * GFX.waves.floatHeight - 0.4;
        this.nrm.set(-w.sx * f.tilt, 1, -w.sz * f.tilt).normalize();
        this.tiltQ.setFromUnitVectors(this.up, this.nrm);
        this.yawQ.setFromAxisAngle(this.up, f.rot);
        v.mesh.quaternion.copy(this.tiltQ).multiply(this.yawQ);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.envMap.dispose();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m.geometry as THREE.BufferGeometry & { shared?: boolean }).shared) m.geometry?.dispose?.();
    });
  }
}
