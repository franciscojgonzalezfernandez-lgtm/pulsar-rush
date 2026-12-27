import * as THREE from 'three';
import type { Effects } from './effects';
import { blobShadowTex } from './textures';

interface Piece {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  w: THREE.Vector3;
  life: number;
  rest: boolean;
  smoke: number;
  size: number;
}

const MAX_PIECES = 140;

/**
 * Restos de los objetivos destruidos: el modelo se rompe en sus piezas, que salen despedidas
 * ennegrecidas, giran, caen, rebotan y dejan humo; en tierra queda la marca de la explosión.
 */
export class Debris {
  private pieces: Piece[] = [];
  private decals: THREE.Mesh[] = [];
  private charred = new Map<THREE.Material, THREE.Material>();
  private tmp = new THREE.Vector3();
  private col = new THREE.Color(0x2b2826);
  private zero = new THREE.Vector3();

  constructor(
    private scene: THREE.Scene,
    private smoke: Effects,
    private kind: 'land' | 'sea' | 'space',
  ) {}

  private burn(m: THREE.Material): THREE.Material {
    let c = this.charred.get(m);
    if (!c) {
      const s = (m as THREE.MeshStandardMaterial).clone();
      s.color.multiplyScalar(0.3).lerp(new THREE.Color(0x0c0b0a), 0.45);
      s.roughness = 1;
      s.metalness = 0.1;
      s.emissive?.set(0x000000);
      c = s;
      this.charred.set(m, c);
    }
    return c;
  }

  shatter(model: THREE.Object3D, origin: THREE.Vector3, impulse: THREE.Vector3, power: number) {
    model.updateWorldMatrix(true, true);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.Material).type === 'MeshStandardMaterial') meshes.push(m);
    });
    for (const mesh of meshes) {
      this.scene.attach(mesh);
      mesh.scale.multiplyScalar(0.7);
      mesh.material = this.burn(mesh.material as THREE.Material);
      mesh.getWorldPosition(this.tmp);
      const dir = this.tmp.sub(origin);
      const d = dir.length() || 1;
      dir.multiplyScalar(1 / d);
      const sp = power * (0.5 + Math.random()) * (1 / (1 + d * 0.04));
      const v = new THREE.Vector3(dir.x * sp + impulse.x * 0.35 + (Math.random() - 0.5) * 8, Math.abs(dir.y) * sp * 0.6 + power * (0.4 + Math.random() * 0.7), dir.z * sp + impulse.z * 0.35 + (Math.random() - 0.5) * 8);
      if (this.kind === 'space') v.y = dir.y * sp + (Math.random() - 0.5) * power * 0.6;
      mesh.geometry.computeBoundingSphere();
      const size = (mesh.geometry.boundingSphere?.radius ?? 1) * mesh.getWorldScale(new THREE.Vector3()).x;
      this.pieces.push({
        mesh, v, size,
        w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9),
        life: 4.5 + Math.random() * 2,
        rest: false,
        smoke: Math.random() < 0.6 ? 1.6 + Math.random() : 0,
      });
    }
    model.parent?.remove(model);
    while (this.pieces.length > MAX_PIECES) this.drop(0);
  }

  /** Marca quemada en el suelo. */
  scorch(x: number, z: number, r: number) {
    if (this.kind !== 'land') return;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false, opacity: 0.95, fog: false }),
    );
    m.scale.set(r * 4.5, 1, r * 4.5);
    m.position.set(x, 0.3, z);
    m.rotation.y = Math.random() * 3;
    m.renderOrder = -4;
    this.scene.add(m);
    this.decals.push(m);
  }

  private drop(i: number) {
    const p = this.pieces[i];
    this.scene.remove(p.mesh);
    this.pieces.splice(i, 1);
  }

  update(dt: number) {
    const g = this.kind === 'space' ? 0 : 32;
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.drop(i);
        continue;
      }
      const m = p.mesh;
      if (!p.rest) {
        p.v.y -= g * dt;
        m.position.addScaledVector(p.v, dt);
        m.rotation.x += p.w.x * dt;
        m.rotation.y += p.w.y * dt;
        m.rotation.z += p.w.z * dt;
        const floor = Math.min(1.2, p.size * 0.35);
        if (this.kind === 'land' && m.position.y < floor && p.v.y < 0) {
          m.position.y = floor;
          if (Math.abs(p.v.y) < 7) {
            p.rest = true;
          } else {
            p.v.y *= -0.32;
            p.v.x *= 0.55;
            p.v.z *= 0.55;
            p.w.multiplyScalar(0.5);
            this.smoke.burst(m.position, this.col.set(0xb7a07a), 4, 6, 1.6, 0.7, 2);
          }
        } else if (this.kind === 'sea' && m.position.y < 0) {
          // Al agua: salpica una vez y se hunde despacio.
          if (p.v.y < -4) this.smoke.burst(m.position.setY(0.2), this.col.set(0xffffff), 6, 9, 1.4, 0.7, 6);
          p.v.set(p.v.x * 0.2, -2.5, p.v.z * 0.2);
          p.w.multiplyScalar(0.3);
          p.smoke = 0;
          p.life = Math.min(p.life, 1.6);
        }
      }
      if (p.smoke > 0) {
        p.smoke -= dt;
        if (Math.random() < 0.5) this.smoke.emit(m.position, this.zero, this.col.set(0x35312e), Math.max(0.8, p.size * 0.5), 0.9 + Math.random() * 0.5, 2.4, 1);
      }
      // Al final se desvanece encogiéndose.
      if (p.life < 0.7) m.scale.multiplyScalar(Math.max(0, 1 - dt * 3.5));
    }
  }

  clear() {
    while (this.pieces.length) this.drop(0);
    for (const d of this.decals) this.scene.remove(d);
    this.decals.length = 0;
  }
}
