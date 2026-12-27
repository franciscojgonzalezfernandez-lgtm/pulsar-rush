import Phaser from 'phaser';
import '@fontsource/orbitron/700.css';
import { COLORS, H, W } from './config';
import { BootScene } from './scenes/Boot';
import { MenuScene } from './scenes/Menu';
import { GameScene } from './scenes/Game';
import { ResultScene } from './scenes/Result';

async function start() {
  try {
    await document.fonts.load('700 32px Orbitron');
  } catch {
    /* se usará la fuente del sistema */
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: COLORS.bg,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
    scene: [BootScene, MenuScene, GameScene, ResultScene],
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 1 },
  });
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

void start();
