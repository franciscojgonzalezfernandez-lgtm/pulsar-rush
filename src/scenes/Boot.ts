import Phaser from 'phaser';
import { COL_W, COLORS, H, W } from '../config';
import { TIERS } from '../core/evolution';
import { makeRng } from '../core/rng';
import { load } from '../core/save';

/** Genera todas las texturas por código: el juego no usa imágenes externas. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.makeGlow();
    this.makeBackground();
    this.makeStars();
    this.makeGrid();
    this.makeShapes();
    TIERS.forEach((t) => this.makeShip(t.id));
    // Primera vez: directo a jugar, sin menú ni tutorial.
    this.scene.start(load().runs === 0 ? 'Game' : 'Menu');
  }

  private canvas(key: string, w: number, h: number) {
    const tex = this.textures.createCanvas(key, w, h)!;
    return { tex, ctx: tex.getContext() };
  }

  private makeGlow() {
    const { tex, ctx } = this.canvas('glow', 256, 256);
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    tex.refresh();

    const s = this.canvas('spark', 32, 32);
    const sg = s.ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    sg.addColorStop(0, 'rgba(255,255,255,1)');
    sg.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    s.ctx.fillStyle = sg;
    s.ctx.fillRect(0, 0, 32, 32);
    s.tex.refresh();
  }

  private makeBackground() {
    const { tex, ctx } = this.canvas('bg', W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#03020a');
    g.addColorStop(0.55, '#0a0524');
    g.addColorStop(1, '#1c0838');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const neb = (x: number, y: number, r: number, c: string) => {
      const n = ctx.createRadialGradient(x, y, 0, x, y, r);
      n.addColorStop(0, c);
      n.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = n;
      ctx.fillRect(0, 0, W, H);
    };
    neb(120, 260, 420, 'rgba(34,230,255,0.10)');
    neb(620, 620, 480, 'rgba(255,43,214,0.10)');
    neb(200, 1000, 520, 'rgba(138,92,255,0.12)');
    tex.refresh();
  }

  private makeStars() {
    const { tex, ctx } = this.canvas('stars', 512, 512);
    const rng = makeRng(42);
    for (let i = 0; i < 90; i++) {
      const r = rng.range(0.5, 1.8);
      ctx.fillStyle = `rgba(${rng.pick(['255,255,255', '160,230,255', '255,180,240'])},${rng.range(0.3, 1)})`;
      ctx.beginPath();
      ctx.arc(rng.range(0, 512), rng.range(0, 512), r, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.refresh();
  }

  private makeGrid() {
    const { tex, ctx } = this.canvas('grid', COL_W, COL_W);
    ctx.strokeStyle = '#8a5cff';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, COL_W, COL_W);
    tex.refresh();
  }

  private makeShapes() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    // Proyectil
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(0, 0, 12, 44, 6);
    g.generateTexture('bolt', 12, 44);
    g.clear();
    // Bloque de cristal
    const bw = COL_W - 16;
    g.fillStyle(0xffffff, 0.16);
    g.fillRoundedRect(3, 3, bw - 6, bw - 6, 16);
    g.lineStyle(5, 0xffffff, 1);
    g.strokeRoundedRect(3, 3, bw - 6, bw - 6, 16);
    g.lineStyle(2, 0xffffff, 0.5);
    g.lineBetween(18, bw - 30, bw - 30, 18);
    g.lineBetween(30, bw - 18, bw - 18, 30);
    g.generateTexture('block', bw, bw);
    g.clear();
    // Puerta
    const gw = W / 2 - 14;
    g.fillStyle(0xffffff, 0.2);
    g.fillRoundedRect(3, 3, gw - 6, 104, 14);
    g.lineStyle(5, 0xffffff, 1);
    g.strokeRoundedRect(3, 3, gw - 6, 104, 14);
    g.generateTexture('gate', gw, 110);
    g.clear();
    // Núcleo
    g.lineStyle(8, 0xffffff, 1);
    g.strokeCircle(130, 130, 120);
    g.lineStyle(4, 0xffffff, 0.7);
    g.strokeCircle(130, 130, 92);
    g.fillStyle(0xffffff, 0.22);
    g.fillCircle(130, 130, 92);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(130, 130, 34);
    g.generateTexture('core', 260, 260);
    g.clear();
    // Anillo del núcleo
    g.lineStyle(6, 0xffffff, 1);
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3;
      g.beginPath();
      g.arc(160, 160, 150, a0, a0 + 0.7);
      g.strokePath();
    }
    g.generateTexture('ring', 320, 320);
    g.clear();
    // Onda expansiva
    g.lineStyle(6, 0xffffff, 1);
    g.strokeCircle(64, 64, 58);
    g.generateTexture('wave', 128, 128);
    g.destroy();
  }

  /** Cada evolución tiene una silueta propia, más elaborada que la anterior. */
  private makeShip(tier: number) {
    const S = 140;
    const c = S / 2;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const color = TIERS[tier].color;
    const poly = (pts: number[][], fillA = 0.25) => {
      const p = pts.map(([x, y]) => new Phaser.Math.Vector2(c + x, c + y));
      g.fillStyle(color, fillA);
      g.fillPoints(p, true);
      g.lineStyle(4, color, 1);
      g.strokePoints(p, true, true);
    };
    const wings = (span: number, back: number, len: number) => {
      poly([[-14, 4], [-span, back], [-span + 10, back - len], [-14, -14]], 0.18);
      poly([[14, 4], [span, back], [span - 10, back - len], [14, -14]], 0.18);
    };
    if (tier >= 1) wings(34 + tier * 5, 36, 26 + tier * 4);
    if (tier >= 3) wings(26 + tier * 9, 12, 50);
    if (tier >= 5) {
      g.lineStyle(3, color, 0.8);
      g.strokeCircle(c, c, 64);
    }
    const nose = 34 + tier * 5;
    poly([[0, -nose], [16 + tier, 8], [10, 40], [0, 30], [-10, 40], [-16 - tier, 8]]);
    if (tier >= 2) poly([[0, -nose + 18], [7, 4], [0, 14], [-7, 4]], 0.9);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(c, c + 2, 5 + tier);
    g.generateTexture('ship' + tier, S, S);
    g.destroy();
  }
}
