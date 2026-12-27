import * as THREE from 'three';
import { panelTex } from './textures';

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

  constructor(tier: number, hullColor: number, noseColor: number, bandColor: number) {
    this.group.add(this.model);
    this.light = new THREE.PointLight(0xffa040, 0, 70, 1.6);
    this.group.add(this.light);
    this.build(tier, hullColor, noseColor, bandColor);
  }

  private build(tier: number, hullColor: number, noseColor: number, bandColor: number) {
    const accent2 = 0xff8a2b;
    const pt = panelTex();
    const hull = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.55, metalness: 0.55, map: pt.map, bumpMap: pt.bump, bumpScale: 0.8, roughnessMap: pt.bump });
    const dark = new THREE.MeshStandardMaterial({ color: noseColor, roughness: 0.6, metalness: 0.6, map: pt.map, bumpMap: pt.bump, bumpScale: 0.8, roughnessMap: pt.bump });
    // Bandas pintadas (no luminosas) y luces de posición pequeñas.
    const glow = new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.6, metalness: 0.2 });
    const glow2 = glow;
    const lamp = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a2a, emissiveIntensity: 2.5 });

    const len = 7 + tier * 0.9;
    const rad = 0.8 + tier * 0.07;
    // Perfil del fuselaje (torneado): tobera, cuerpo y ojiva.
    const pts: THREE.Vector2[] = [];
    const profile: [number, number][] = [
      [0.0, 0.55], [0.04, 0.95], [0.1, 1.0], [0.62, 1.0], [0.74, 0.9], [0.86, 0.6], [0.95, 0.28], [1.0, 0.0],
    ];
    for (const [t, r] of profile) pts.push(new THREE.Vector2(r * rad, t * len));
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), hull);
    const axis = new THREE.Group();
    axis.add(body);

    // Morro oscuro y bandas de energía
    const nose = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.62, len * 0.15, 20), dark);
    nose.position.y = len * 0.93;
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
    const fw = 1.1 + tier * 0.28;
    const fh = len * (0.2 + tier * 0.012);
    finShape.moveTo(0, 0);
    finShape.lineTo(fw, -fh * 0.25);
    finShape.lineTo(fw * 0.95, fh * 0.2);
    finShape.lineTo(0, fh);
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
    if (tier >= 2) {
      const n = tier >= 4 ? 4 : 2;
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
    // Alas (tier 3+)
    if (tier >= 3) {
      const wing = new THREE.Shape();
      const span = 2.6 + (tier - 3) * 0.8;
      wing.moveTo(0, 0);
      wing.lineTo(span, -1.4);
      wing.lineTo(span, -0.5);
      wing.lineTo(0, 2.6);
      wing.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: 0.1, bevelEnabled: false });
      for (const s of [1, -1]) {
        const w = new THREE.Mesh(wingGeo, hull);
        w.position.set(s * rad * 0.8, len * 0.36, -0.05);
        w.scale.x = s;
        axis.add(w);
        const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lamp);
        tipLight.position.set(s * (rad * 0.8 + span), len * 0.36 - 0.9, 0);
        axis.add(tipLight);
      }
    }
    // Anillo de energía (tier 5)
    if (tier >= 5) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.6, 0.12, 8, 40), dark);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = len * 0.5;
      axis.add(halo);
    }

    // Llamas: cono interior blanco y exterior de color, con mezcla aditiva.
    const flameAt = (x: number, z: number, s: number) => {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(rad * 0.75 * s, len * 0.9 * s, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: accent2, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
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
