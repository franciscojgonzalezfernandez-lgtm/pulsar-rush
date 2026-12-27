import * as THREE from 'three';
import { camoTex, concreteTex, panelTex, rockTex } from './textures';

/** Modelos de objetivos y obstáculos construidos con primitivas (diseño propio, estilo low-poly). */
const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: number, rough = 0.75, metal = 0.15, emissive = 0): THREE.MeshStandardMaterial {
  const key = `${color}-${rough}-${metal}-${emissive}`;
  let m = mats.get(key);
  if (!m) {
    const camo = color === OLIVE || color === OLIVE_D;
    const stone = color === 0x9a9488;
    const t = emissive ? null : camo ? camoTex() : stone ? concreteTex() : panelTex();
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: emissive ? 2 : 0 });
    if (t) {
      m.map = t.map;
      m.bumpMap = t.bump;
      m.bumpScale = 1.2;
      m.roughnessMap = t.bump;
      m.roughness = Math.min(1, rough + 0.2);
    }
    mats.set(key, m);
  }
  return m;
}

function box(g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
function cyl(g: THREE.Group, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 14) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
function ball(g: THREE.Group, r: number, m: THREE.Material, x = 0, y = 0, z = 0, detail = 1) {
  const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), m);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}

const OLIVE = 0x4f5d34;
const OLIVE_D = 0x353f24;
const STEEL = 0x8d949c;
const DARK = 0x23262b;
const NAVY = 0x5c6672;
const RED = 0xc0392b;
const WHITE = 0xe8eaed;
const GOLD = 0xc9a13b;
const PANEL = 0x1e3a6e;

export interface Model {
  group: THREE.Group;
  /** Pieza que gira (antena de radar, rotor…). */
  spinner?: THREE.Object3D;
  spinAxis?: 'y' | 'z';
}

const builders: Record<string, () => Model> = {
  tank() {
    const g = new THREE.Group();
    box(g, 6.4, 1.8, 10, mat(OLIVE), 0, 1.9, 0);
    box(g, 1.5, 1.7, 10.6, mat(DARK), -3.3, 1.0, 0);
    box(g, 1.5, 1.7, 10.6, mat(DARK), 3.3, 1.0, 0);
    box(g, 4, 1.6, 4.6, mat(OLIVE_D), 0, 3.5, -0.6);
    const barrel = cyl(g, 0.3, 0.36, 7, mat(DARK), 0, 3.6, 4.2, 8);
    barrel.rotation.x = Math.PI / 2;
    box(g, 0.8, 0.5, 0.8, mat(OLIVE_D), 1, 4.5, -1);
    return { group: g };
  },
  truck() {
    const g = new THREE.Group();
    box(g, 4.6, 2.6, 3.4, mat(OLIVE_D), 0, 2.7, 3.4);
    box(g, 4.8, 3.4, 6.6, mat(OLIVE), 0, 3.1, -1.8);
    box(g, 4.4, 0.6, 10.4, mat(DARK), 0, 1.1, 0);
    for (const z of [3.4, -0.8, -3.6]) for (const x of [-2.3, 2.3]) cyl(g, 1, 1, 0.9, mat(DARK), x, 1, z, 10).rotation.z = Math.PI / 2;
    return { group: g };
  },
  tower() {
    const g = new THREE.Group();
    for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
      const leg = cyl(g, 0.3, 0.4, 21, mat(0x6b4a2f), x * 0.85, 10.5, z * 0.85, 6);
      leg.rotation.set(-z * 0.014, 0, x * 0.014);
    }
    box(g, 7.4, 0.5, 7.4, mat(0x5a3e28), 0, 21, 0);
    box(g, 6.2, 3.6, 6.2, mat(OLIVE), 0, 23.1, 0);
    box(g, 6.4, 1.3, 6.4, mat(DARK, 0.3, 0.6), 0, 23.6, 0);
    const roof = cyl(g, 0.2, 5.4, 2.4, mat(OLIVE_D), 0, 26.1, 0, 4);
    roof.rotation.y = Math.PI / 4;
    ball(g, 0.5, mat(DARK, 0.5, 0, RED), 0, 27.6, 0, 0);
    return { group: g };
  },
  radar() {
    const g = new THREE.Group();
    box(g, 8, 3.2, 8, mat(0x9a9488), 0, 1.6, 0);
    cyl(g, 1, 1.4, 6, mat(STEEL), 0, 6.2, 0, 8);
    const head = new THREE.Group();
    head.position.y = 10.5;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(6, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(WHITE, 0.5, 0.3));
    dish.material.side = THREE.DoubleSide;
    dish.rotation.x = Math.PI * 0.62;
    dish.position.set(0, 1.5, -2.5);
    head.add(dish);
    cyl(head, 0.15, 0.15, 5, mat(DARK), 0, 2.4, 1.2, 6).rotation.x = Math.PI * 0.12;
    g.add(head);
    return { group: g, spinner: head, spinAxis: 'y' };
  },
  antenna() {
    const g = new THREE.Group();
    box(g, 5, 1.2, 5, mat(0x9a9488), 0, 0.6, 0);
    cyl(g, 0.25, 1.1, 42, mat(RED, 0.6, 0.3), 0, 22, 0, 4);
    for (let i = 1; i <= 4; i++) cyl(g, 0.9 - i * 0.14, 0.9 - i * 0.14, 0.5, mat(WHITE), 0, i * 9, 0, 4);
    for (const s of [-1, 1]) cyl(g, 1.3, 1.3, 0.5, mat(WHITE, 0.5, 0.3), s * 1.6, 34, 0, 10).rotation.z = Math.PI / 2;
    ball(g, 0.7, mat(DARK, 0.5, 0, RED), 0, 43.6, 0, 0);
    return { group: g };
  },
  plane() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 13, 6, 10), mat(STEEL, 0.45, 0.5));
    body.rotation.x = Math.PI / 2;
    body.position.y = 3.2;
    g.add(body);
    box(g, 21, 0.35, 3.6, mat(STEEL, 0.45, 0.5), 0, 3, 0.5);
    box(g, 7.5, 0.3, 2.2, mat(STEEL, 0.45, 0.5), 0, 3.6, -7);
    box(g, 0.35, 3.6, 2.6, mat(RED), 0, 5.3, -7.2);
    ball(g, 1.25, mat(DARK, 0.2, 0.7), 0, 4.2, 4.6, 1).scale.set(0.8, 0.7, 1.8);
    for (const x of [-1.6, 1.6, 0]) cyl(g, 0.6, 0.6, 0.5, mat(DARK), x, 0.9, x ? 0 : 6, 8).rotation.z = Math.PI / 2;
    for (const x of [-5.5, 5.5]) {
      const e = cyl(g, 0.7, 0.7, 3, mat(DARK, 0.4, 0.6), x, 2.4, 1, 8);
      e.rotation.x = Math.PI / 2;
    }
    return { group: g };
  },
  heli() {
    const g = new THREE.Group();
    ball(g, 2.6, mat(OLIVE), 0, 0, 0.6, 1).scale.set(1, 0.9, 1.5);
    ball(g, 1.8, mat(DARK, 0.2, 0.7), 0, 0.3, 3, 1).scale.set(0.9, 0.75, 1);
    const tail = cyl(g, 0.3, 0.8, 8, mat(OLIVE_D), 0, 0.5, -6, 6);
    tail.rotation.x = Math.PI / 2;
    box(g, 0.3, 2.6, 1.2, mat(OLIVE_D), 0, 1.6, -9.6);
    box(g, 4.6, 0.25, 0.4, mat(DARK), 0, -2.6, 1);
    box(g, 0.3, 0.3, 6, mat(DARK), -2.2, -2.9, 1);
    box(g, 0.3, 0.3, 6, mat(DARK), 2.2, -2.9, 1);
    const rotor = new THREE.Group();
    rotor.position.y = 2.7;
    box(rotor, 15, 0.12, 0.7, mat(DARK));
    box(rotor, 0.7, 0.12, 15, mat(DARK));
    g.add(rotor);
    return { group: g, spinner: rotor, spinAxis: 'y' };
  },
  boat() {
    const g = new THREE.Group();
    const hull = new THREE.Shape();
    hull.moveTo(-3, -7);
    hull.lineTo(3, -7);
    hull.lineTo(3.2, 3);
    hull.lineTo(0, 9);
    hull.lineTo(-3.2, 3);
    hull.closePath();
    const geo = new THREE.ExtrudeGeometry(hull, { depth: 2.8, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const h = new THREE.Mesh(geo, mat(NAVY, 0.6, 0.3));
    h.rotation.y = Math.PI;
    h.position.y = -0.4;
    g.add(h);
    box(g, 4, 2.6, 5, mat(WHITE), 0, 3.7, -1.5);
    box(g, 4.2, 0.9, 5.2, mat(DARK, 0.2, 0.7), 0, 4.2, -1.5);
    cyl(g, 0.15, 0.15, 5, mat(DARK), 0, 7.4, -2, 5);
    const gun = cyl(g, 0.2, 0.2, 3.4, mat(DARK), 0, 3.2, 4.2, 6);
    gun.rotation.x = Math.PI / 2.4;
    return { group: g };
  },
  frigate() {
    const g = new THREE.Group();
    const hull = new THREE.Shape();
    hull.moveTo(-4.4, -15);
    hull.lineTo(4.4, -15);
    hull.lineTo(4.8, 6);
    hull.lineTo(0, 17);
    hull.lineTo(-4.8, 6);
    hull.closePath();
    const geo = new THREE.ExtrudeGeometry(hull, { depth: 4.5, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const h = new THREE.Mesh(geo, mat(NAVY, 0.6, 0.3));
    h.rotation.y = Math.PI;
    h.position.y = -0.6;
    g.add(h);
    box(g, 9.8, 0.5, 30, mat(RED), 0, 0.2, 1);
    box(g, 7, 4, 12, mat(STEEL), 0, 6, -1);
    box(g, 5.4, 3, 6, mat(STEEL), 0, 9.4, 0);
    box(g, 5.6, 1, 6.2, mat(DARK, 0.2, 0.7), 0, 9.9, 0);
    cyl(g, 1.3, 1.7, 4.4, mat(DARK), 0, 10, -5.4, 8);
    cyl(g, 0.2, 0.3, 9, mat(DARK), 0, 15, 0.5, 5);
    box(g, 4.4, 0.3, 0.3, mat(DARK), 0, 17, 0.5);
    ball(g, 1.6, mat(WHITE), 0, 12.6, 2.4, 1);
    box(g, 2.6, 1.6, 2.6, mat(STEEL), 0, 4.6, 9.5);
    const gun = cyl(g, 0.25, 0.25, 5, mat(DARK), 0, 4.9, 12.5, 6);
    gun.rotation.x = Math.PI / 2.2;
    return { group: g };
  },
  sub() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(3.4, 20, 6, 12), mat(0x2c3138, 0.5, 0.4));
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.4;
    g.add(body);
    box(g, 2.4, 4.6, 6, mat(0x23272d, 0.5, 0.4), 0, 5.4, 2.5);
    box(g, 7, 0.3, 1.8, mat(0x23272d), 0, 6, 2.5);
    cyl(g, 0.15, 0.15, 3.6, mat(STEEL), 0.4, 9, 3.4, 5);
    cyl(g, 0.12, 0.12, 2.4, mat(STEEL), -0.5, 8.6, 1.8, 5);
    box(g, 0.3, 4.6, 2.4, mat(0x23272d), 0, 2, -12.4);
    return { group: g };
  },
  buoy() {
    const g = new THREE.Group();
    cyl(g, 2.6, 3, 2.4, mat(RED), 0, 0.6, 0, 10);
    cyl(g, 0.5, 2, 5, mat(WHITE), 0, 4.2, 0, 6);
    cyl(g, 0.12, 0.12, 4, mat(DARK), 0, 8.6, 0, 5);
    ball(g, 0.6, mat(DARK, 0.5, 0, 0xffb347), 0, 10.9, 0, 0);
    const dish = new THREE.Group();
    dish.position.y = 7.6;
    box(dish, 2.6, 0.9, 0.2, mat(STEEL));
    g.add(dish);
    return { group: g, spinner: dish, spinAxis: 'y' };
  },
  platform() {
    const g = new THREE.Group();
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) cyl(g, 1.5, 1.8, 20, mat(0xd9a520, 0.6, 0.3), x, 8, z, 8);
    box(g, 24, 2.4, 24, mat(STEEL), 0, 19, 0);
    box(g, 10, 6, 9, mat(WHITE), -5, 23.2, -5);
    box(g, 10.2, 1.2, 9.2, mat(DARK, 0.2, 0.7), -5, 24.4, -5);
    const tower = cyl(g, 0.4, 2.2, 15, mat(RED, 0.6, 0.3), 6, 27.5, 5, 4);
    tower.rotation.y = Math.PI / 4;
    const crane = box(g, 0.7, 0.7, 14, mat(0xd9a520), 5, 24, -6);
    crane.rotation.x = -0.5;
    cyl(g, 7, 7, 0.4, mat(0x3b4046), 6, 20.4, -7, 8);
    ball(g, 0.6, mat(DARK, 0.5, 0, RED), 6, 35.4, 5, 0);
    return { group: g };
  },
  satellite() {
    const g = new THREE.Group();
    box(g, 4, 4, 5.5, mat(GOLD, 0.4, 0.7));
    for (const s of [-1, 1]) {
      box(g, 9, 0.2, 4.4, mat(PANEL, 0.3, 0.6), s * 7, 0, 0);
      box(g, 9.2, 0.25, 0.25, mat(STEEL), s * 7, 0, 0);
    }
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(WHITE, 0.5, 0.3));
    dish.material.side = THREE.DoubleSide;
    dish.position.set(0, 3.4, 0);
    dish.rotation.x = Math.PI;
    g.add(dish);
    cyl(g, 0.1, 0.1, 4, mat(STEEL), 0, -3.6, 1, 5);
    return { group: g, spinner: g, spinAxis: 'y' };
  },
  fighter() {
    const g = new THREE.Group();
    const body = cyl(g, 0.3, 1.9, 13, mat(0x3a4250, 0.4, 0.6), 0, 0, 0, 6);
    body.rotation.x = Math.PI / 2;
    const wing = new THREE.Shape();
    wing.moveTo(0, 3);
    wing.lineTo(8, -5.5);
    wing.lineTo(8, -4);
    wing.lineTo(0, -3.5);
    wing.closePath();
    const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.3, bevelEnabled: false });
    wg.rotateX(Math.PI / 2);
    for (const s of [1, -1]) {
      const w = new THREE.Mesh(wg, mat(0x4b5563, 0.4, 0.6));
      w.scale.x = s;
      g.add(w);
      box(g, 0.25, 2.6, 2.6, mat(RED), s * 2.2, 1.4, -5);
      ball(g, 0.7, mat(DARK, 0.5, 0, 0x4fd8ff), s * 1.2, 0, -6.6, 0);
    }
    ball(g, 1.1, mat(DARK, 0.15, 0.8), 0, 1, 2.2, 1).scale.set(0.8, 0.7, 2);
    return { group: g };
  },
  station() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(12, 1.5, 8, 22), mat(WHITE, 0.5, 0.4));
    g.add(ring);
    const hub = cyl(g, 2.6, 2.6, 9, mat(STEEL, 0.4, 0.6), 0, 0, 0, 10);
    hub.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const spoke = box(g, 0.8, 22, 0.8, mat(STEEL));
      spoke.rotation.z = (i * Math.PI) / 4;
    }
    for (const s of [-1, 1]) box(g, 7, 0.2, 14, mat(PANEL, 0.3, 0.6), 0, 0, s * 11).rotation.x = Math.PI / 2;
    ball(g, 0.8, mat(DARK, 0.5, 0, RED), 0, 0, 5, 0);
    return { group: g, spinner: ring, spinAxis: 'z' };
  },
  probe() {
    const g = new THREE.Group();
    cyl(g, 2.2, 2.8, 4.4, mat(WHITE, 0.5, 0.3), 0, 0, 0, 8);
    cyl(g, 0.5, 2.2, 2, mat(GOLD, 0.4, 0.7), 0, 3.2, 0, 8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = cyl(g, 0.12, 0.12, 6, mat(STEEL), Math.cos(a) * 3, -3, Math.sin(a) * 3, 5);
      leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    box(g, 7, 0.15, 3, mat(PANEL, 0.3, 0.6), 5.4, 0.6, 0);
    return { group: g, spinner: g, spinAxis: 'y' };
  },
  fuel() {
    const g = new THREE.Group();
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(2.2, 4.4, 6, 12), mat(0xf2a31b, 0.45, 0.4));
    g.add(tank);
    cyl(g, 2.3, 2.3, 1, mat(DARK), 0, 0, 0, 12);
    cyl(g, 0.5, 0.5, 1, mat(STEEL), 0, 4.6, 0, 8);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(6, 0.3, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.85 }));
    g.add(halo);
    return { group: g, spinner: g, spinAxis: 'y' };
  },
};

function lumpy(r: number, h: number, color: number, top: number, seed: number) {
  const tall = h > 0;
  const geo = tall ? new THREE.CylinderGeometry(r * 0.45, r, h, 12, 6) : new THREE.IcosahedronGeometry(r, 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const a = new THREE.Color(color);
  const b = new THREE.Color(top);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453;
    const k = 1 + ((n - Math.floor(n)) - 0.5) * (tall ? 0.3 : 0.4);
    pos.setXYZ(i, x * k, tall ? y : y * k, z * k);
    c.copy(a).lerp(b, tall ? Math.max(0, y / h + 0.5) ** 2 : (n - Math.floor(n)) * 0.6);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const rt = rockTex();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !tall, roughness: 0.95, map: rt.map, bumpMap: rt.bump, bumpScale: 3 }));
  if (tall) m.position.y = h / 2;
  return m;
}

export function buildModel(name: string, r: number, h: number, rock: number, rockTop: number, seed: number): Model {
  if (name === 'rock' || name === 'asteroid') {
    const g = new THREE.Group();
    g.add(lumpy(r, h, rock, rockTop, seed));
    return name === 'asteroid' ? { group: g, spinner: g, spinAxis: 'y' } : { group: g };
  }
  return (builders[name] ?? builders.tank)();
}
