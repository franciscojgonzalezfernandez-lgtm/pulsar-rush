import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { camoTex, panelTex } from '../game/textures';

/**
 * Iconos de la interfaz: pequeños modelos 3D renderizados una vez a imagen al arrancar,
 * con materiales metálicos y reflejos, en lugar de emojis.
 */
export type IconName = 'engine' | 'fuel' | 'income' | 'coin' | 'shop' | 'crate' | 'noads' | 'ad' | 'boost' | 'flag' | 'gem' | 'lock';

const std = (color: number, rough = 0.45, metal = 0.6, tex = true) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  if (tex) {
    const t = panelTex();
    m.bumpMap = t.bump;
    m.bumpScale = 0.6;
    m.roughnessMap = t.bump;
  }
  return m;
};
const glow = (color: number) => new THREE.MeshBasicMaterial({ color });
const add = (g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
};

/** Textura de billete dibujada por código: cenefa, sello central y cifras. */
let billTex: THREE.CanvasTexture | null = null;
function billTexture() {
  if (billTex) return billTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const x = cv.getContext('2d')!;
  x.fillStyle = '#4f9f58';
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = '#2f6b3a';
  x.lineWidth = 7;
  x.strokeRect(9, 9, 238, 110);
  x.lineWidth = 2;
  x.strokeRect(20, 20, 216, 88);
  for (let i = 0; i < 26; i++) {
    x.beginPath();
    x.moveTo(24 + i * 8, 22);
    x.lineTo(24 + i * 8, 106);
    x.globalAlpha = 0.18;
    x.stroke();
  }
  x.globalAlpha = 1;
  x.fillStyle = '#a9d9a4';
  x.beginPath();
  x.ellipse(128, 64, 34, 38, 0, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.fillStyle = '#2f6b3a';
  x.font = 'bold 44px sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('$', 128, 67);
  x.font = 'bold 22px sans-serif';
  for (const [px, py] of [[40, 38], [216, 38], [40, 92], [216, 92]]) x.fillText('100', px, py);
  billTex = new THREE.CanvasTexture(cv);
  billTex.colorSpace = THREE.SRGBColorSpace;
  return billTex;
}

/** Fajo de billetes con su faja de papel. `n` billetes de alto. */
function coin(g: THREE.Group, x = 0, y = 0, z = 0, r = 0.8, n = 6) {
  const c = new THREE.Group();
  const w = r * 2.2;
  const d = r * 1.1;
  const th = r * 0.07 * n;
  const face = new THREE.MeshStandardMaterial({ map: billTexture(), roughness: 0.8, metalness: 0 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x8fc98a, roughness: 0.9, metalness: 0 });
  add(c, new THREE.BoxGeometry(w, th, d), [edge, edge, face, face, edge, edge] as unknown as THREE.Material);
  add(c, new THREE.BoxGeometry(w * 0.2, th * 1.06, d * 1.02), new THREE.MeshStandardMaterial({ color: 0xf2ead2, roughness: 0.9 }));
  c.position.set(x, y, z);
  g.add(c);
  return c;
}

function screen(g: THREE.Group) {
  add(g, new THREE.BoxGeometry(1.9, 1.3, 0.22), std(0x2a2e35, 0.5, 0.7));
  add(g, new THREE.BoxGeometry(1.66, 1.06, 0.04), new THREE.MeshStandardMaterial({ color: 0x0d1a2c, roughness: 0.1, metalness: 0.9, emissive: 0x123a66, emissiveIntensity: 0.6 }), 0, 0, 0.12);
  add(g, new THREE.BoxGeometry(0.2, 0.3, 0.14), std(0x2a2e35), 0, -0.8, 0);
  add(g, new THREE.BoxGeometry(0.9, 0.08, 0.4), std(0x2a2e35), 0, -0.96, 0);
}

const builders: Record<IconName, (g: THREE.Group) => void> = {
  engine(g) {
    // Tobera de motor cohete con su cámara, tuberías y llama.
    const steel = std(0x9aa2ab, 0.35, 0.95);
    const dark = std(0x3a3f47, 0.5, 0.9);
    const pts = [0.3, 0.34, 0.45, 0.62, 0.8, 0.92].map((r, i) => new THREE.Vector2(r, -i * 0.22));
    const bell = add(g, new THREE.LatheGeometry(pts, 36), dark, 0, 0.25, 0);
    (bell.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    add(g, new THREE.CylinderGeometry(0.42, 0.34, 0.5, 28), steel, 0, 0.5, 0);
    add(g, new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 0.75, 0);
    for (const r of [0.47, 0.66, 0.84]) add(g, new THREE.TorusGeometry(r, 0.035, 8, 36), steel, 0, 0.25 - (r - 0.3) * 1.6, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.4, 0.05, 8, 20, Math.PI), std(0xc98a3a, 0.3, 1), s * 0.38, 0.42, 0).rotation.set(0, Math.PI / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    const f1 = add(g, new THREE.ConeGeometry(0.62, 1.0, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -1.3, 0);
    f1.rotation.x = Math.PI;
    const f2 = add(g, new THREE.ConeGeometry(0.34, 0.75, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -1.18, 0);
    f2.rotation.x = Math.PI;
    g.position.y = 0.25;
    g.rotation.z = 0.25;
  },
  fuel(g) {
    // Bidón de combustible con aros, tapón y franja de aviso.
    const body = new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.45, metalness: 0.6, bumpMap: panelTex().bump, bumpScale: 0.5 });
    add(g, new THREE.CylinderGeometry(0.72, 0.72, 1.9, 36), body);
    for (const y of [-0.95, -0.32, 0.32, 0.95]) add(g, new THREE.TorusGeometry(0.73, 0.06, 10, 36), std(0x8f241d, 0.4, 0.7), 0, y, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.735, 0.735, 0.36, 36, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5, metalness: 0.4 }), 0, 0, 0);
    add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.16, 16), std(0x2a2e35), 0.32, 1.02, 0);
    add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.12, 12), std(0xb9c0c8, 0.3, 1), -0.35, 1.0, 0.1);
    g.rotation.z = -0.2;
  },
  income(g) {
    // Fajos apilados con flecha verde hacia arriba.
    for (let i = 0; i < 3; i++) coin(g, -0.3 + (i % 2) * 0.12, -0.85 + i * 0.34, 0, 0.62).rotation.y = 0.25 * (i - 1);
    const green = new THREE.MeshStandardMaterial({ color: 0x2fd66a, roughness: 0.35, metalness: 0.5, emissive: 0x0f6a2c, emissiveIntensity: 0.6 });
    add(g, new THREE.BoxGeometry(0.26, 0.8, 0.2), green, 0.85, 0.4, 0.3);
    add(g, new THREE.ConeGeometry(0.46, 0.6, 4), green, 0.85, 1.05, 0.3).rotation.y = Math.PI / 4;
    g.rotation.y = -0.35;
  },
  coin(g) {
    // Billete suelto, de frente.
    const c = coin(g, 0, 0, 0, 1.3, 3);
    c.rotation.set(Math.PI / 2 - 0.12, 0, 0.12);
    g.rotation.y = -0.25;
  },
  boost(g) {
    coin(g, -0.2, 0.25, -0.2, 0.8).rotation.set(0.9, 0.4, 0.2);
    coin(g, 0.3, -0.35, 0.5, 0.8).rotation.set(1.0, -0.3, -0.15);
  },
  gem(g) {
    // Gema tallada.
    const m = new THREE.MeshPhysicalMaterial({ color: 0x35d8ff, roughness: 0.05, metalness: 0.2, flatShading: true, emissive: 0x0a5a8a, emissiveIntensity: 0.7, clearcoat: 1 });
    add(g, new THREE.CylinderGeometry(0.75, 1.25, 0.5, 8), m, 0, 0.45, 0);
    add(g, new THREE.ConeGeometry(1.25, 1.5, 8), m, 0, -0.55, 0).rotation.x = Math.PI;
    g.rotation.set(0.25, 0.3, 0.12);
  },
  lock(g) {
    const steel = std(0xb9c0c8, 0.3, 1);
    add(g, new THREE.BoxGeometry(1.6, 1.3, 0.6), std(0xd9a52b, 0.35, 0.9), 0, -0.5, 0);
    add(g, new THREE.TorusGeometry(0.55, 0.14, 12, 28, Math.PI), steel, 0, 0.15, 0);
    add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.2, 16), std(0x2a2e35), 0, -0.4, 0.31).rotation.x = Math.PI / 2;
  },
  shop(g) {
    // Caja de munición abierta, llena de fajos.
    const t = camoTex();
    const olive = new THREE.MeshStandardMaterial({ color: 0x5d6b3c, roughness: 0.7, metalness: 0.3, map: t.map, bumpMap: t.bump });
    add(g, new THREE.BoxGeometry(2, 0.9, 1.3), olive, 0, -0.45, 0);
    const lid = add(g, new THREE.BoxGeometry(2, 0.14, 1.3), olive, 0, 0.55, -0.85);
    lid.rotation.x = -1.1;
    add(g, new THREE.BoxGeometry(0.3, 0.5, 0.06), std(0x2a2e35), 0, -0.4, 0.67);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.08, 0.95, 1.34), std(0x3b4426, 0.6, 0.5), s * 0.7, -0.45, 0);
    for (let i = 0; i < 6; i++) coin(g, -0.5 + (i % 2) * 1.0, 0.08 + Math.floor(i / 2) * 0.16, -0.25 + ((i * 7) % 3) * 0.2, 0.42, 4).rotation.y = 0.25 * ((i % 3) - 1);
    g.rotation.y = -0.5;
  },
  crate(g) {
    // Cápsula de suministros con paracaídas.
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98a4e, roughness: 0.85, metalness: 0.05, bumpMap: panelTex().bump, bumpScale: 1.5 });
    add(g, new THREE.BoxGeometry(1.2, 1, 1.2), wood, 0, -0.9, 0);
    for (const y of [-1.38, -0.42]) add(g, new THREE.BoxGeometry(1.28, 0.1, 1.28), std(0x4a4f57), 0, y, 0);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.1, 1.02, 1.28), std(0x4a4f57), s * 0.4, -0.9, 0);
    const chute = add(g, new THREE.SphereGeometry(1.25, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, flatShading: true }), 0, 0.35, 0);
    chute.scale.y = 0.75;
    add(g, new THREE.SphereGeometry(1.26, 16, 4, 0, Math.PI * 2, Math.PI / 4, Math.PI / 9), new THREE.MeshStandardMaterial({ color: 0xd9541e, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }), 0, 0.35, 0).scale.y = 0.75;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const line = add(g, new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4), std(0xdddddd, 0.8, 0), Math.cos(a) * 0.8, 0.15, Math.sin(a) * 0.8);
      line.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
    }
    g.rotation.y = 0.6;
    g.position.y = 0.2;
  },
  noads(g) {
    screen(g);
    const red = new THREE.MeshStandardMaterial({ color: 0xe0302a, roughness: 0.35, metalness: 0.4, emissive: 0x5a0a08, emissiveIntensity: 0.6 });
    add(g, new THREE.TorusGeometry(1.25, 0.14, 12, 48), red, 0, -0.05, 0.3);
    add(g, new THREE.BoxGeometry(2.4, 0.26, 0.14), red, 0, -0.05, 0.3).rotation.z = Math.PI / 4;
  },
  ad(g) {
    screen(g);
    const tri = new THREE.Shape();
    tri.moveTo(-0.3, -0.38);
    tri.lineTo(0.42, 0);
    tri.lineTo(-0.3, 0.38);
    tri.closePath();
    add(g, new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }), glow(0x6dff9b), 0, 0, 0.14);
    g.rotation.y = -0.35;
  },
  flag(g) {
    // Banderín a cuadros de meta.
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 10), std(0xcfd4da, 0.3, 1), -0.8, 0, 0);
    for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) add(g, new THREE.BoxGeometry(0.42, 0.42, 0.05), new THREE.MeshStandardMaterial({ color: (x + y) % 2 ? 0x15171c : 0xf2f2f2, roughness: 0.7 }), -0.55 + x * 0.42, 1.05 - y * 0.42, 0);
  },
};

export const ICON: Partial<Record<IconName, string>> = {};

export function renderIcons(size = 160) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(1.6, 1.5, 6.4);
  camera.lookAt(0, 0, 0);
  for (const name of Object.keys(builders) as IconName[]) {
    const scene = new THREE.Scene();
    scene.environment = env;
    const key = new THREE.DirectionalLight(0xfff2dd, 3);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0x8fb8ff, 1.6);
    rim.position.set(-4, 2, -3);
    const g = new THREE.Group();
    builders[name](g);
    scene.add(g, key, rim, new THREE.AmbientLight(0xffffff, 0.35));
    renderer.render(scene, camera);
    ICON[name] = renderer.domElement.toDataURL('image/png');
    scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
  env.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}

/** HTML de un icono 3D. */
export const ic = (name: IconName, cls = '') => `<img class="ic ${cls}" src="${ICON[name] ?? ''}" alt="" draggable="false">`;

/** Símbolos planos de control (pausa, sonido, cerrar, flechas) dibujados como vector. */
export const SVG = {
  pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.2"/><rect x="14" y="4" width="5" height="16" rx="1.2"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5a9 9 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16 9l6 6M22 9l-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
