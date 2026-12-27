import Phaser from 'phaser';
import { COLORS, H, W, hex } from '../config';

export function neonText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size: number,
  color: number = COLORS.white,
  glow = true,
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, str, {
    fontFamily: 'Orbitron, sans-serif',
    fontStyle: 'bold',
    fontSize: size + 'px',
    color: '#ffffff',
    align: 'center',
    padding: { x: 14, y: 14 },
  });
  t.setOrigin(0.5).setResolution(2);
  if (glow) {
    t.setStroke(hex(color), Math.max(2, size / 14));
    t.setShadow(0, 0, hex(color), size / 2.2, true, true);
  } else {
    t.setColor(hex(color));
  }
  return t;
}

export interface Button extends Phaser.GameObjects.Container {
  label: Phaser.GameObjects.Text;
  setEnabled(on: boolean): void;
}

export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  color: number,
  onClick: () => void,
  fontSize = 34,
): Button {
  const c = scene.add.container(x, y) as Button;
  const glow = scene.add.image(0, 0, 'glow').setTint(color).setAlpha(0.35).setBlendMode('ADD');
  glow.setDisplaySize(w * 1.5, h * 2.6);
  const g = scene.add.graphics();
  const draw = (alpha: number) => {
    g.clear();
    g.fillStyle(color, alpha);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    g.lineStyle(4, color, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
  };
  draw(0.18);
  const label = neonText(scene, 0, 0, text, fontSize, color);
  c.add([glow, g, label]);
  c.label = label;
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  let enabled = true;
  c.on('pointerdown', () => {
    if (!enabled) return;
    draw(0.45);
    scene.tweens.add({ targets: c, scale: 0.95, duration: 60, yoyo: true });
  });
  c.on('pointerup', () => {
    if (!enabled) return;
    draw(0.18);
    onClick();
  });
  c.on('pointerout', () => draw(0.18));
  c.setEnabled = (on: boolean) => {
    enabled = on;
    c.setAlpha(on ? 1 : 0.4);
  };
  return c;
}

/** Fondo neón compartido: degradado, estrellas con paralaje y rejilla en movimiento. */
export function addBackground(scene: Phaser.Scene) {
  const base = scene.add.image(W / 2, H / 2, 'bg');
  const far = scene.add.tileSprite(W / 2, H / 2, W, H, 'stars').setAlpha(0.55);
  const near = scene.add.tileSprite(W / 2, H / 2, W, H, 'stars').setAlpha(0.9).setTileScale(1.7);
  const grid = scene.add.tileSprite(W / 2, H / 2, W, H, 'grid').setAlpha(0.3).setBlendMode('ADD');
  const haze = scene.add.image(W / 2, H + 80, 'glow').setTint(COLORS.violet).setAlpha(0.35).setBlendMode('ADD');
  haze.setDisplaySize(W * 2.2, 900);
  // El fondo no se mueve con la cámara (los menús se centran desplazándola).
  [base, far, near, grid, haze].forEach((o) => o.setScrollFactor(0));
  return {
    update(dt: number, speed: number) {
      far.tilePositionY -= speed * dt * 0.08;
      near.tilePositionY -= (speed * dt * 0.2) / 1.7;
      grid.tilePositionY -= speed * dt;
    },
  };
}
