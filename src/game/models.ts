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

const LIGHT = 0xfff2c0;
const GLASS = 0x10161f;
const RUST = 0x7a4a2c;

/** Segunda pasada de detalle: ruedas, escotillas, barandillas, antenas, luces… */
const details: Record<string, (g: THREE.Group) => void> = {
  tank(g) {
    for (const x of [-3.3, 3.3]) {
      for (let i = 0; i < 6; i++) cyl(g, 0.72, 0.72, 1.6, mat(0x2e3138, 0.6, 0.5), x, 0.85, -4.2 + i * 1.7, 12).rotation.z = Math.PI / 2;
      box(g, 1.9, 0.14, 10.8, mat(OLIVE_D), x, 2.05, 0);
    }
    cyl(g, 0.75, 0.75, 0.3, mat(OLIVE_D), -0.8, 4.45, -0.9, 12);
    cyl(g, 0.42, 0.34, 0.9, mat(DARK), 0, 3.6, 7.6, 10).rotation.x = Math.PI / 2;
    box(g, 0.18, 0.18, 1.6, mat(DARK), -0.8, 4.9, -0.2);
    cyl(g, 0.04, 0.04, 3.2, mat(DARK), 1.5, 5.9, -2.2, 4);
    for (const x of [-2.2, 2.2]) box(g, 1.2, 0.7, 1.6, mat(OLIVE_D), x, 2.9, -4.4);
    box(g, 5.6, 0.9, 0.5, mat(OLIVE_D), 0, 2.3, 5.1).rotation.x = -0.6;
    for (const x of [-1.6, 1.6]) ball(g, 0.2, mat(DARK, 0.4, 0, LIGHT), x, 2.5, 5.1, 0);
    box(g, 2.4, 0.5, 0.8, mat(RUST, 0.9, 0.2), 0, 3.3, -3.3);
  },
  truck(g) {
    box(g, 4.3, 1.1, 0.12, mat(GLASS, 0.1, 0.9), 0, 3.3, 5.12);
    for (const x of [-1.7, 1.7]) ball(g, 0.3, mat(DARK, 0.4, 0, LIGHT), x, 1.9, 5.12, 0);
    box(g, 4.9, 0.5, 0.4, mat(DARK), 0, 1.2, 5.3);
    for (let i = 0; i < 4; i++) box(g, 5, 0.14, 0.14, mat(OLIVE_D), 0, 4.85, -4.6 + i * 1.9);
    cyl(g, 0.95, 0.95, 0.5, mat(DARK), 0, 3, -5.4, 12).rotation.x = Math.PI / 2;
    for (const x of [-2.6, 2.6]) box(g, 0.1, 0.5, 0.7, mat(DARK), x, 3.4, 4.4);
    cyl(g, 0.14, 0.14, 2.2, mat(STEEL), 2.2, 4.6, 1.9, 6);
    box(g, 1.2, 0.9, 1.6, mat(RUST, 0.9, 0.2), -1.4, 1.9, 1.4);
  },
  tower(g) {
    for (let lvl = 0; lvl < 3; lvl++) {
      for (let side = 0; side < 4; side++) {
        const brace = box(g, 0.14, 7.6, 0.14, mat(0x5a3e28));
        const a = (side * Math.PI) / 2;
        brace.position.set(Math.sin(a) * 2.25, 3.6 + lvl * 6.6, Math.cos(a) * 2.25);
        brace.rotation.set(side % 2 ? (lvl % 2 ? 0.6 : -0.6) : 0, 0, side % 2 ? 0 : lvl % 2 ? 0.6 : -0.6);
      }
      box(g, 4.6, 0.16, 4.6, mat(0x5a3e28), 0, 6.8 + lvl * 6.6, 0).visible = lvl < 2;
    }
    for (let i = 0; i < 20; i++) box(g, 0.9, 0.08, 0.08, mat(STEEL), 0, 1 + i, 2.5);
    for (const x of [-0.45, 0.45]) box(g, 0.08, 21, 0.08, mat(STEEL), x, 10.5, 2.5);
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const rail = box(g, 7.4, 0.12, 0.12, mat(STEEL));
      rail.position.set(Math.sin(a) * 3.65, 22.3, Math.cos(a) * 3.65);
      rail.rotation.y = a + Math.PI / 2;
    }
    const lamp = cyl(g, 0.5, 0.7, 0.9, mat(DARK), 2.4, 25.4, 2.4, 10);
    lamp.rotation.x = Math.PI / 2.4;
    ball(g, 0.45, mat(DARK, 0.4, 0, LIGHT), 2.4, 25.2, 2.9, 0);
    for (let i = 0; i < 5; i++) box(g, 2.2, 0.7, 0.9, mat(0x9a8a62, 0.95, 0), -4 + (i % 3) * 2.2, 0.35 + Math.floor(i / 3) * 0.7, 4.2);
  },
  radar(g) {
    box(g, 1.4, 2.2, 0.14, mat(DARK), 1.6, 1.2, 4.05);
    for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) cyl(g, 0.1, 0.1, 3.6, mat(STEEL), x, 1.8, z, 5);
    for (const z of [-4.2, 4.2]) box(g, 8.4, 0.08, 0.08, mat(STEEL), 0, 3.4, z);
    for (const x of [-4.2, 4.2]) box(g, 0.08, 0.08, 8.4, mat(STEEL), x, 3.4, 0);
    for (let i = 0; i < 3; i++) {
      const strut = cyl(g, 0.12, 0.12, 4.4, mat(STEEL), Math.cos(i * 2.1) * 1.6, 5.2, Math.sin(i * 2.1) * 1.6, 5);
      strut.rotation.set(Math.sin(i * 2.1) * 0.5, 0, -Math.cos(i * 2.1) * 0.5);
    }
    box(g, 2.6, 1.4, 2, mat(OLIVE), -2.4, 3.9, -2.2);
    cyl(g, 0.5, 0.5, 0.3, mat(DARK), -2.4, 4.75, -2.2, 10);
    ball(g, 0.3, mat(DARK, 0.5, 0, RED), 0, 9.6, 0, 0);
  },
  antenna(g) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      const wire = cyl(g, 0.045, 0.045, 36, mat(DARK), Math.cos(a) * 7.5, 15.5, Math.sin(a) * 7.5, 3);
      wire.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      box(g, 1, 0.6, 1, mat(0x9a9488), Math.cos(a) * 15, 0.3, Math.sin(a) * 15);
    }
    for (let i = 0; i < 8; i++) {
      const brace = box(g, 0.1, 5.4, 0.1, mat(WHITE), 0, 3 + i * 5, 0);
      brace.rotation.z = i % 2 ? 0.5 : -0.5;
    }
    box(g, 3.2, 2.4, 2.6, mat(OLIVE), 3.4, 1.2, 0);
    box(g, 0.9, 1.6, 0.1, mat(DARK), 3.4, 0.9, 1.33);
    for (const y of [18, 27]) ball(g, 0.4, mat(DARK, 0.5, 0, RED), 0.6, y, 0, 0);
  },
  plane(g) {
    for (const x of [-10.4, 10.4]) {
      const m = cyl(g, 0.22, 0.22, 3.4, mat(WHITE, 0.4, 0.4), x, 3, 0.6, 8);
      m.rotation.x = Math.PI / 2;
      cyl(g, 0.02, 0.22, 0.6, mat(RED), x, 3, 2.6, 8).rotation.x = Math.PI / 2;
    }
    for (const x of [-1.9, 1.9]) box(g, 0.9, 1.1, 2.4, mat(DARK, 0.4, 0.7), x, 2.9, 3.2);
    for (const x of [-0.8, 0.8]) cyl(g, 0.6, 0.75, 1.2, mat(0x1a1c20, 0.3, 0.9), x, 3.2, -8.6, 12).rotation.x = Math.PI / 2;
    for (const x of [-1.6, 1.6, 0]) cyl(g, 0.1, 0.1, 1.7, mat(STEEL), x, 1.8, x ? 0 : 6, 5);
    box(g, 0.1, 0.1, 2.6, mat(STEEL), 0, 3.4, 10.2);
    for (const x of [-3.6, 3.6]) box(g, 0.5, 0.5, 2.6, mat(OLIVE_D), x, 2.5, 0.8);
    box(g, 2.2, 0.06, 0.4, mat(RED), 0, 3.2, -1.4);
    for (const x of [-7, 7]) box(g, 1.2, 0.05, 3.7, mat(DARK), x, 3.2, 0.5);
  },
  heli(g) {
    const tr = new THREE.Group();
    tr.position.set(0.45, 1.8, -9.6);
    box(tr, 0.08, 3.2, 0.4, mat(DARK));
    box(tr, 0.08, 0.4, 3.2, mat(DARK));
    g.add(tr);
    for (const x of [-3.1, 3.1]) {
      box(g, 2.2, 0.2, 1.4, mat(OLIVE_D), x * 0.75, -0.4, 0.4);
      cyl(g, 0.5, 0.5, 2.6, mat(DARK), x, -0.8, 0.6, 10).rotation.x = Math.PI / 2;
    }
    for (const x of [-1.2, 1.2]) cyl(g, 0.5, 0.6, 1.8, mat(DARK, 0.4, 0.8), x, 1.9, -1.4, 10).rotation.x = Math.PI / 2;
    cyl(g, 0.25, 0.25, 0.9, mat(STEEL), 0, 2.3, 0.6, 8);
    cyl(g, 0.12, 0.12, 1.6, mat(DARK), 0, -1.2, 4.4, 6).rotation.x = Math.PI / 2;
    ball(g, 0.18, mat(DARK, 0.5, 0, RED), 0, 0.2, -10.3, 0);
  },
  boat(g) {
    for (const x of [-3, 3]) {
      box(g, 0.08, 0.08, 9, mat(STEEL), x, 3.5, -2);
      for (let i = 0; i < 5; i++) cyl(g, 0.05, 0.05, 1, mat(STEEL), x, 3, -6 + i * 2, 4);
    }
    for (const x of [-1.2, 0, 1.2]) box(g, 0.9, 0.7, 0.1, mat(GLASS, 0.1, 0.9), x, 4.3, 1.05);
    cyl(g, 0.9, 0.9, 1.6, mat(0xd9541e, 0.7, 0.1), 2, 3, -5.4, 10).rotation.z = Math.PI / 2;
    const bar = new THREE.Group();
    bar.position.set(0, 8.2, -2);
    box(bar, 2.6, 0.2, 0.3, mat(WHITE));
    g.add(bar);
    box(g, 0.05, 0.9, 1.4, mat(RED, 0.9, 0), 0, 9.6, -2.7);
    box(g, 6.6, 0.3, 0.3, mat(DARK), 0, 2.5, 3.2);
    cyl(g, 0.6, 0.7, 0.8, mat(STEEL), 0, 2.9, 4, 10);
    for (const x of [-3.3, 3.3]) for (let i = 0; i < 3; i++) cyl(g, 0.45, 0.45, 0.3, mat(DARK, 0.9, 0), x, 1.6, -4 + i * 3, 10).rotation.z = Math.PI / 2;
  },
  frigate(g) {
    for (const x of [-4.5, 4.5]) {
      box(g, 0.08, 0.08, 26, mat(STEEL), x, 5, -3);
      for (let i = 0; i < 10; i++) cyl(g, 0.05, 0.05, 1.1, mat(STEEL), x, 4.5, -15 + i * 2.7, 4);
      cyl(g, 0.9, 0.9, 3.6, mat(0xd9541e, 0.7, 0.1), x * 0.82, 6.2, -6, 10).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 8; i++) box(g, 0.9, 0.3, 0.9, mat(DARK), -1.6 + (i % 4) * 1.05, 4.2, 6.2 + Math.floor(i / 4) * 1.1);
    cyl(g, 4, 4, 0.1, mat(0x3b4046), 0, 4.1, -11.5, 20);
    cyl(g, 2.6, 2.6, 0.12, mat(WHITE), 0, 4.12, -11.5, 20).scale.set(1, 1, 1);
    cyl(g, 2.3, 2.3, 0.14, mat(0x3b4046), 0, 4.14, -11.5, 20);
    for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) box(g, 0.8, 0.9, 0.1, mat(GLASS, 0.1, 0.9), x, 10, 3.05);
    const rad = new THREE.Group();
    rad.position.set(0, 19.6, 0.5);
    box(rad, 5, 0.9, 0.2, mat(STEEL));
    g.add(rad);
    cyl(g, 1, 1.2, 1.4, mat(WHITE), 0, 12, -3.4, 12);
    ball(g, 0.9, mat(WHITE), 0, 13.2, -3.4, 1);
    for (const x of [-2, 2]) cyl(g, 0.35, 0.35, 2.4, mat(DARK), x, 8.6, -7.6, 8).rotation.x = 0.9;
    box(g, 0.05, 1.2, 1.8, mat(RED, 0.9, 0), 0, 4.8, -15.4);
    cyl(g, 0.05, 0.05, 2.4, mat(STEEL), 0, 4.6, -15.4, 4);
    box(g, 9.9, 0.4, 0.5, mat(DARK), 0, 2.2, 6);
  },
  sub(g) {
    for (const x of [-3.4, 3.4]) box(g, 3.2, 0.25, 1.6, mat(0x23272d), x, 1.2, 8.4);
    for (const x of [-2.6, 2.6]) box(g, 2.6, 0.25, 1.6, mat(0x23272d), x, 0.4, -12);
    const prop = new THREE.Group();
    prop.position.set(0, 0.4, -14);
    for (let i = 0; i < 5; i++) {
      const blade = box(prop, 0.5, 2.2, 0.08, mat(0xc98a3a, 0.3, 1), Math.sin(i * 1.257) * 1.1, Math.cos(i * 1.257) * 1.1, 0);
      blade.rotation.z = -i * 1.257;
    }
    g.add(prop);
    cyl(g, 0.6, 0.6, 0.2, mat(0x1a1d22), 0, 3.85, -4, 12);
    cyl(g, 0.6, 0.6, 0.2, mat(0x1a1d22), 0, 3.8, 9, 12);
    box(g, 0.5, 0.06, 24, mat(0x3b4046), 0, 3.82, 0);
    for (const x of [-0.7, 0.7]) box(g, 0.5, 0.6, 0.1, mat(GLASS, 0.1, 0.9), x, 6.4, 5.55);
    ball(g, 0.16, mat(DARK, 0.5, 0, LIGHT), 0, 10.9, 3.4, 0);
    box(g, 0.05, 0.8, 1.2, mat(RED, 0.9, 0), 0, 9.4, 1.2);
    // Espuma en la línea de flotación
    const foam = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.scale.set(1, 3.4, 1);
    foam.position.y = 0.3;
    g.add(foam);
  },
  buoy(g) {
    for (let i = 0; i < 3; i++) {
      const leg = cyl(g, 0.1, 0.1, 5.2, mat(STEEL), Math.cos(i * 2.1) * 1.3, 4.4, Math.sin(i * 2.1) * 1.3, 5);
      leg.rotation.set(Math.sin(i * 2.1) * 0.28, 0, -Math.cos(i * 2.1) * 0.28);
    }
    box(g, 1.6, 0.08, 1.1, mat(PANEL, 0.2, 0.7), 0, 6.6, 1).rotation.x = 0.6;
    cyl(g, 3.05, 3.05, 0.5, mat(WHITE), 0, 1, 0, 14);
    cyl(g, 0.9, 0.9, 1.2, mat(0xf2c230, 0.6, 0.3), 0, 7.2, 0, 10);
  },
  platform(g) {
    for (const [x, z] of [[-9, 0], [9, 0], [0, -9], [0, 9]]) {
      const brace = cyl(g, 0.5, 0.5, 20, mat(0xd9a520, 0.6, 0.3), x, 8, z, 6);
      brace.rotation.set(z ? 0.75 : 0, 0, x ? 0.75 : 0);
    }
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const rail = box(g, 24, 0.14, 0.14, mat(0xf2c230));
      rail.position.set(Math.sin(a) * 11.9, 21.4, Math.cos(a) * 11.9);
      rail.rotation.y = a + Math.PI / 2;
    }
    cyl(g, 5.4, 5.4, 0.12, mat(0xf2c230), 6, 20.62, -7, 20);
    cyl(g, 4.8, 4.8, 0.14, mat(0x3b4046), 6, 20.64, -7, 20);
    box(g, 3.4, 0.16, 0.7, mat(WHITE), 6, 20.74, -7);
    box(g, 0.7, 0.16, 3.4, mat(WHITE), 6, 20.74, -7);
    for (let i = 0; i < 3; i++) box(g, 5, 2.4, 2.3, mat([RUST, 0x2f6fc4, 0x3d7a3a][i], 0.8, 0.3), -6 + (i % 2) * 0.6, 21.4 + (i === 2 ? 2.4 : 0), 4 + (i % 2) * 2.5);
    const boom = cyl(g, 0.3, 0.3, 14, mat(STEEL), -14, 24, 8, 6);
    boom.rotation.z = 1.0;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4, 8), new THREE.MeshBasicMaterial({ color: 0xff9a2b, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.position.set(-20, 29.6, 8);
    g.add(flame);
    for (let i = 0; i < 4; i++) cyl(g, 0.3, 0.3, 14, mat(RUST, 0.8, 0.5), -2 + i * 0.9, 12, 0, 6);
    for (const x of [-8.6, -6.2, -3.8, -1.4]) box(g, 1.2, 1, 0.1, mat(GLASS, 0.1, 0.9), x, 24.4, -0.42);
    box(g, 3, 2.6, 3, mat(0xf2c230, 0.6, 0.3), 6.6, 22.4, -1.2);
  },
  satellite(g) {
    for (const [x, y, z] of [[1.6, 1.6, 2.4], [-1.6, 1.6, 2.4], [1.6, -1.6, 2.4], [-1.6, -1.6, 2.4]]) cyl(g, 0.05, 0.25, 0.6, mat(DARK, 0.3, 0.9), x, y, z + 0.5, 8).rotation.x = -Math.PI / 2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) box(g, 0.06, 0.24, 4.5, mat(STEEL), s * (3.2 + i * 2.3), 0, 0);
      box(g, 1.4, 0.3, 0.3, mat(STEEL), s * 2.4, 0, 0);
    }
    cyl(g, 0.9, 0.9, 1.6, mat(WHITE, 0.4, 0.4), 0, -2.6, -1, 12);
    cyl(g, 0.4, 0.6, 1, mat(DARK, 0.2, 0.9), 0, 0, 3.1, 12).rotation.x = Math.PI / 2;
    box(g, 2.2, 1.4, 0.1, mat(0x1a1c20, 0.3, 0.6), 0, 0.4, 2.8);
    ball(g, 0.16, mat(DARK, 0.5, 0, RED), 1.8, 2.1, 0, 0);
    cyl(g, 0.03, 0.03, 5, mat(STEEL), -1.4, 3.6, -1.6, 4);
  },
  fighter(g) {
    for (const s of [-1, 1]) {
      cyl(g, 0.12, 0.12, 4, mat(DARK), s * 5.4, -0.2, -2, 6).rotation.x = Math.PI / 2;
      cyl(g, 0.5, 0.75, 2.2, mat(0x1a1c20, 0.3, 0.9), s * 1.2, 0, -5.6, 12).rotation.x = Math.PI / 2;
      box(g, 0.9, 0.9, 2.2, mat(DARK, 0.4, 0.7), s * 1.4, -0.3, 1.6);
      cyl(g, 0.18, 0.18, 2.6, mat(WHITE, 0.4, 0.4), s * 3.6, -0.5, -1, 8).rotation.x = Math.PI / 2;
      ball(g, 0.14, mat(DARK, 0.5, 0, s > 0 ? 0x33ff66 : RED), s * 8, 0.2, -5, 0);
    }
    box(g, 0.08, 0.08, 3, mat(STEEL), 0, 0, 7.8);
    box(g, 2, 0.06, 0.5, mat(RED), 0, 1.05, -1);
  },
  station(g) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pod = cyl(g, 1.9, 1.9, 4.6, mat(i % 2 ? WHITE : STEEL, 0.5, 0.4), Math.cos(a) * 12, Math.sin(a) * 12, 0, 12);
      pod.rotation.z = a;
      for (const s of [-1, 1]) box(g, 0.9, 0.9, 0.1, mat(GLASS, 0.1, 0.9, 0x3a6a9a), Math.cos(a) * 12 - Math.sin(a) * s * 1.1, Math.sin(a) * 12 + Math.cos(a) * s * 1.1, 1.92);
    }
    cyl(g, 1.6, 2.2, 2.4, mat(GOLD, 0.4, 0.8), 0, 0, 5.6, 12).rotation.x = Math.PI / 2;
    cyl(g, 1.2, 1.2, 0.6, mat(DARK, 0.3, 0.8), 0, 0, 7, 12).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(g, 7.1, 0.3, 0.1, mat(STEEL), 0, s * (5 + i * 2.8) , s * 11).rotation.x = Math.PI / 2;
    cyl(g, 0.06, 0.06, 9, mat(STEEL), 0, 0, -8, 4).rotation.x = Math.PI / 2;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(WHITE, 0.5, 0.3));
    dish.rotation.x = -Math.PI / 2;
    dish.position.set(0, 0, -11.5);
    g.add(dish);
  },
  probe(g) {
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(WHITE, 0.5, 0.3));
    dish.position.y = 6.2;
    dish.rotation.x = Math.PI;
    g.add(dish);
    cyl(g, 0.06, 0.06, 2.4, mat(STEEL), 0, 4.2, 0, 4);
    const boom = cyl(g, 0.1, 0.1, 6, mat(STEEL), -4.2, 0.4, 0, 5);
    boom.rotation.z = Math.PI / 2;
    cyl(g, 0.5, 0.5, 1.8, mat(DARK, 0.6, 0.5), -7.4, 0.4, 0, 10).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) cyl(g, 0.6, 0.6, 0.15, mat(STEEL), Math.cos((i / 3) * Math.PI * 2) * 4.6, -5.5, Math.sin((i / 3) * Math.PI * 2) * 4.6, 10);
    for (let i = 0; i < 4; i++) cyl(g, 0.08, 0.3, 0.6, mat(DARK, 0.3, 0.9), Math.cos(i * 1.57) * 1.6, -2.6, Math.sin(i * 1.57) * 1.6, 8);
    box(g, 2.4, 1.2, 0.1, mat(GOLD, 0.35, 0.9), 0, 0, 2.5);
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
  const m = (builders[name] ?? builders.tank)();
  details[name]?.(m.group);
  return m;
}
