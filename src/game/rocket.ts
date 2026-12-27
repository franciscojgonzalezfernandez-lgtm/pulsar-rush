import * as THREE from 'three';
import type { RocketStyle } from '../core/worlds';
import { panelTex } from './textures';

type Fin = 'swept' | 'delta' | 'box' | 'grid';
type Wing = 'swept' | 'delta' | 'panel' | 'stub';
interface Style {
  /** Perfil del fuselaje: [posición 0..1 a lo largo, radio relativo]. */
  profile: [number, number][];
  lenK: number;
  radK: number;
  /** Lados del torneado (6 = fuselaje facetado). */
  sides: number;
  fin: Fin;
  /** Qué gana en cada evolución: nivel a partir del cual aparece cada pieza (99 = nunca). */
  boosters: number;
  moreBoosters: number;
  wings: number;
  wing: Wing;
  canards: number;
  intake: number;
  halo: number;
  /** Color de la llama. */
  flame: number;
  /** Bandas luminosas (misiles de energía) en lugar de pintadas. */
  glow?: boolean;
}

/**
 * Una familia de misil por mundo, acorde a su temática:
 * crucero táctico (desierto), balístico de submarino (océano), lanzador orbital (órbita),
 * interceptor (tundra), antibuque rasante (atardecer), sonda de iones (planeta rojo) y pesado (isla volcánica).
 */
const STYLES: Record<RocketStyle, Style> = {
  missile: { profile: [[0, 0.55], [0.04, 0.95], [0.1, 1], [0.62, 1], [0.74, 0.9], [0.86, 0.6], [0.95, 0.28], [1, 0]], lenK: 1, radK: 1, sides: 20, fin: 'swept', boosters: 2, moreBoosters: 4, wings: 3, wing: 'swept', canards: 99, intake: 99, halo: 5, flame: 0xff8a2b },
  slbm: { profile: [[0, 0.7], [0.03, 1], [0.78, 1], [0.86, 0.92], [0.93, 0.7], [0.98, 0.35], [1, 0]], lenK: 0.82, radK: 1.45, sides: 24, fin: 'box', boosters: 99, moreBoosters: 99, wings: 4, wing: 'stub', canards: 99, intake: 99, halo: 2, flame: 0xffe9b0 },
  launcher: { profile: [[0, 0.5], [0.04, 0.86], [0.58, 0.86], [0.65, 1.12], [0.83, 1.12], [0.93, 0.7], [1, 0]], lenK: 1.2, radK: 0.95, sides: 24, fin: 'grid', boosters: 1, moreBoosters: 3, wings: 5, wing: 'panel', canards: 99, intake: 99, halo: 99, flame: 0xffd27a },
  interceptor: { profile: [[0, 0.5], [0.04, 0.82], [0.48, 0.82], [0.62, 0.7], [0.8, 0.42], [0.93, 0.16], [1, 0]], lenK: 1.3, radK: 0.74, sides: 16, fin: 'delta', boosters: 4, moreBoosters: 99, wings: 3, wing: 'delta', canards: 1, intake: 99, halo: 99, flame: 0x9fd4ff },
  skimmer: { profile: [[0, 0.6], [0.05, 0.96], [0.55, 1], [0.72, 0.94], [0.88, 0.7], [0.97, 0.38], [1, 0]], lenK: 1.08, radK: 0.92, sides: 18, fin: 'swept', boosters: 5, moreBoosters: 99, wings: 1, wing: 'swept', canards: 3, intake: 2, halo: 99, flame: 0xff6a3a },
  ion: { profile: [[0, 0.75], [0.06, 1], [0.3, 1], [0.38, 0.72], [0.6, 0.72], [0.68, 1], [0.8, 0.9], [0.93, 0.45], [1, 0]], lenK: 1.05, radK: 0.95, sides: 6, fin: 'box', boosters: 99, moreBoosters: 99, wings: 2, wing: 'panel', canards: 99, intake: 99, halo: 1, flame: 0x59e0ff, glow: true },
  heavy: { profile: [[0, 0.6], [0.04, 1], [0.7, 1], [0.8, 0.92], [0.9, 0.62], [0.97, 0.3], [1, 0]], lenK: 1.1, radK: 1.3, sides: 20, fin: 'delta', boosters: 0, moreBoosters: 2, wings: 4, wing: 'delta', canards: 5, intake: 99, halo: 3, flame: 0xff5a1f },
};

/**
 * Cohete modelado por código. Cada evolución (tier) añade piezas: aletas mayores,
 * propulsores laterales, alas y anillos de energía. El morro apunta a +Z.
 */
export class Rocket {
  readonly group = new THREE.Group();
  private model = new THREE.Group();
  private flames: THREE.Mesh[] = [];
  private light: THREE.PointLight;
  private nozzleZ = -4;

  constructor(tier: number, hullColor: number, noseColor: number, bandColor: number, private style: RocketStyle = 'missile') {
    this.group.add(this.model);
    this.light = new THREE.PointLight(0xffa040, 0, 70, 1.6);
    this.group.add(this.light);
    this.build(tier, hullColor, noseColor, bandColor);
  }

  private build(tier: number, hullColor: number, noseColor: number, bandColor: number) {
    const st = STYLES[this.style];
    const accent2 = st.flame;
    const pt = panelTex();
    const hull = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.9, metalness: 0.6, map: pt.map, normalMap: pt.normal, roughnessMap: pt.rough });
    const dark = new THREE.MeshStandardMaterial({ color: noseColor, roughness: 0.95, metalness: 0.6, map: pt.map, normalMap: pt.normal, roughnessMap: pt.rough });
    // Bandas pintadas (no luminosas) y luces de posición pequeñas.
    const glow = new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.6, metalness: 0.2, emissive: st.glow ? st.flame : 0x000000, emissiveIntensity: st.glow ? 1.6 : 0 });
    const glow2 = glow;
    const lamp = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 2.5 });

    const len = (7 + tier * 0.9) * st.lenK;
    const rad = (0.8 + tier * 0.07) * st.radK;
    // Perfil del fuselaje (torneado): tobera, cuerpo y ojiva.
    const pts: THREE.Vector2[] = [];
    const profile = st.profile;
    for (const [t, r] of profile) pts.push(new THREE.Vector2(r * rad, t * len));
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, st.sides), hull);
    if (st.sides < 10) (hull as THREE.MeshStandardMaterial).flatShading = true;
    const axis = new THREE.Group();
    axis.add(body);

    // Morro oscuro y bandas de energía
    // Punta: la altura y el radio salen del último tramo del perfil para que encaje con cada silueta.
    const tipT = profile[profile.length - 2][0];
    const tipR = profile[profile.length - 2][1] * rad;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(tipR * 1.04, len * (1 - tipT) * 1.06, st.sides), dark);
    nose.position.y = len * (tipT + (1 - tipT) * 0.53);
    axis.add(nose);
    const bands = 1 + Math.min(3, tier);
    for (let i = 0; i < bands; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.02, 0.07, 8, 28), i % 2 ? glow2 : glow);
      band.rotation.x = Math.PI / 2;
      band.position.y = len * (0.2 + i * 0.14);
      axis.add(band);
    }
    // Ventana del sensor
    const sensor = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.34, 12, 8), new THREE.MeshStandardMaterial({ color: 0x0c1018, roughness: 0.15, metalness: 0.9 }));
    sensor.scale.set(0.9, 1.5, 0.5);
    sensor.position.set(0, len * 0.78, rad * 0.62);
    axis.add(sensor);
    // Tobera
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.5, rad * 0.82, len * 0.08, 16, 1, true), dark);
    nozzle.position.y = -len * 0.03;
    axis.add(nozzle);

    // Aletas
    const finCount = tier >= 2 ? 4 : 3;
    const finShape = new THREE.Shape();
    const fw = (1.1 + tier * 0.28) * (st.fin === 'box' ? 0.7 : st.fin === 'delta' ? 1.25 : 1);
    const fh = len * (0.2 + tier * 0.012) * (st.fin === 'delta' ? 1.5 : st.fin === 'box' ? 0.7 : 1);
    finShape.moveTo(0, 0);
    if (st.fin === 'delta') {
      finShape.lineTo(fw, 0);
      finShape.lineTo(0, fh);
    } else if (st.fin === 'box' || st.fin === 'grid') {
      finShape.lineTo(fw, 0);
      finShape.lineTo(fw, fh * 0.7);
      finShape.lineTo(0, fh);
    } else {
      finShape.lineTo(fw, -fh * 0.25);
      finShape.lineTo(fw * 0.95, fh * 0.2);
      finShape.lineTo(0, fh);
    }
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.12, bevelEnabled: false });
    finGeo.translate(rad * 0.9, len * 0.03, -0.06);
    for (let i = 0; i < finCount; i++) {
      const fin = new THREE.Mesh(finGeo, dark);
      fin.rotation.y = (i / finCount) * Math.PI * 2 + (finCount === 3 ? Math.PI / 2 : Math.PI / 4);
      axis.add(fin);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.09, fh * 0.5, 0.18), glow2);
      edge.position.set(rad * 0.9 + fw, len * 0.03 - fh * 0.02, 0);
      const holder = new THREE.Group();
      holder.rotation.y = fin.rotation.y;
      holder.add(edge);
      axis.add(holder);
    }
    // Propulsores laterales (tier 2+)
    const boosters: THREE.Vector3[] = [];
    if (tier >= st.boosters) {
      const n = tier >= st.moreBoosters ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const bl = len * 0.42;
        const b = new THREE.Mesh(new THREE.CapsuleGeometry(rad * 0.38, bl, 6, 12), hull);
        b.position.set(Math.cos(a) * rad * 1.45, bl * 0.55, Math.sin(a) * rad * 1.45);
        const cap = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.4, 0.06, 6, 16), glow);
        cap.rotation.x = Math.PI / 2;
        cap.position.copy(b.position).setY(bl * 0.9);
        axis.add(b, cap);
        boosters.push(new THREE.Vector3(b.position.x, 0, b.position.z));
      }
    }
    // Alas: forma según la familia.
    if (tier >= st.wings) {
      const wing = new THREE.Shape();
      const grow = Math.max(0, tier - st.wings);
      const span = (st.wing === 'stub' ? 1.3 : st.wing === 'panel' ? 3.4 : 2.6) + grow * 0.7;
      wing.moveTo(0, 0);
      if (st.wing === 'delta') {
        wing.lineTo(span, -1.6);
        wing.lineTo(span * 0.9, -1.0);
        wing.lineTo(0, 4.2);
      } else if (st.wing === 'panel') {
        wing.lineTo(span, 0);
        wing.lineTo(span, 1.9);
        wing.lineTo(0, 1.9);
      } else if (st.wing === 'stub') {
        wing.lineTo(span, 0.2);
        wing.lineTo(span, 1.2);
        wing.lineTo(0, 1.8);
      } else {
        wing.lineTo(span, -1.4);
        wing.lineTo(span, -0.5);
        wing.lineTo(0, 2.6);
      }
      wing.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: st.wing === 'panel' ? 0.05 : 0.1, bevelEnabled: false });
      // Los paneles solares van en azul oscuro brillante; el resto, del color del fuselaje.
      const wingMat = st.wing === 'panel' ? new THREE.MeshStandardMaterial({ color: 0x14285a, roughness: 0.25, metalness: 0.9, emissive: 0x0a1a4a, emissiveIntensity: 0.5 }) : hull;
      for (const s of [1, -1]) {
        const w = new THREE.Mesh(wingGeo, wingMat);
        w.position.set(s * rad * 0.8, len * (st.wing === 'panel' ? 0.42 : 0.36), -0.05);
        w.scale.x = s;
        axis.add(w);
        const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lamp);
        tipLight.position.set(s * (rad * 0.8 + span), len * 0.36 + (st.wing === 'panel' ? 1.4 : -0.9), 0);
        axis.add(tipLight);
      }
    }
    // Aletas delanteras de control (canards)
    if (tier >= st.canards) {
      const cg = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.2, -0.3), new THREE.Vector2(1.1, 0.2), new THREE.Vector2(0, 1.1)]), { depth: 0.08, bevelEnabled: false });
      for (let i = 0; i < 4; i++) {
        const holder = new THREE.Group();
        holder.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const c = new THREE.Mesh(cg, dark);
        c.position.set(rad * 0.62, len * 0.66, -0.04);
        holder.add(c);
        axis.add(holder);
      }
    }
    // Toma de aire ventral (misiles con turborreactor)
    if (tier >= st.intake) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.9, len * 0.3, rad * 0.6), hull);
      scoop.position.set(0, len * 0.32, -rad * 0.95);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.7, 0.1, rad * 0.42), new THREE.MeshStandardMaterial({ color: 0x08090c, roughness: 0.4, metalness: 0.8 }));
      mouth.position.set(0, len * 0.47, -rad * 0.95);
      axis.add(scoop, mouth);
    }
    // Anillos: de energía en los misiles de iones, de refuerzo en el resto.
    if (tier >= st.halo) {
      const rings = st.glow ? Math.min(3, 1 + Math.floor((tier - st.halo) / 2)) : 1;
      for (let i = 0; i < rings; i++) {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(rad * (st.glow ? 1.5 + i * 0.25 : 1.12), st.glow ? 0.09 : 0.14, 8, 40), st.glow ? glow : dark);
        halo.rotation.x = Math.PI / 2;
        halo.position.y = len * (st.glow ? 0.49 : 0.5 + i * 0.12);
        axis.add(halo);
      }
    }

    // Llamas: cono interior blanco y exterior de color, con mezcla aditiva.
    const flameAt = (x: number, z: number, s: number) => {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 0.75 * s, len * 0.9 * s, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: accent2, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 0.4 * s, len * 0.55 * s, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff2d0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      for (const f of [outer, inner]) {
        f.rotation.x = Math.PI; // la punta hacia atrás
        f.geometry.translate(0, -(f.geometry as THREE.ConeGeometry).parameters.height / 2, 0);
        f.position.set(x, -len * 0.05, z);
        axis.add(f);
        this.flames.push(f);
      }
    };
    flameAt(0, 0, 1);
    for (const b of boosters) flameAt(b.x, b.z, 0.5);

    // El modelo se construyó a lo largo de +Y: lo tumbamos para que el morro mire a +Z y lo centramos.
    axis.position.y = -len * 0.45;
    const tilt = new THREE.Group();
    tilt.add(axis);
    tilt.rotation.x = Math.PI / 2;
    this.model.add(tilt);
    this.model.scale.setScalar(1.25);
    this.nozzleZ = -len * 0.5 * 1.25;
    this.light.position.set(0, 0, this.nozzleZ - 2);
    this.setThrust(0, 0);
  }

  /** Posición del escape en coordenadas del mundo. */
  exhaust(out: THREE.Vector3) {
    return this.group.localToWorld(out.set(0, 0, this.nozzleZ));
  }

  setThrust(power: number, time: number) {
    const flick = 0.85 + 0.15 * Math.sin(time * 70) + 0.08 * Math.sin(time * 23);
    for (const f of this.flames) {
      f.visible = power > 0.02;
      f.scale.set(1, power * flick, 1);
    }
    this.light.intensity = power * 120 * flick;
  }

  setPose(x: number, y: number, z: number, yaw: number, pitch: number, roll: number) {
    this.group.position.set(x, y, z);
    this.group.rotation.set(-pitch, yaw, roll, 'YXZ');
  }
}
