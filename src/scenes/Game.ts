import Phaser from 'phaser';
import {
  BASE_FIRE_INTERVAL,
  BOLT_SPEED,
  COL_W,
  COLORS,
  CORE_TIME,
  CRASH_KEEP,
  H,
  PLAYER_Y,
  ROW_GAP,
  SAFE_TOP,
  SCROLL_SPEED,
  W,
} from '../config';
import { fireRateMult, fmt, runCredits, startPower } from '../core/economy';
import { tierFor, type Tier } from '../core/evolution';
import { applyGate, chargeGate, gateLabel, isGood, type Gate } from '../core/gates';
import { t, lang } from '../core/i18n';
import { generateStage, type Stage } from '../core/level';
import { load, persist } from '../core/save';
import { music, sfx } from '../services/audio';
import { haptics } from '../services/haptics';
import { addBackground, makeButton, neonText } from '../ui/widgets';
import type { ResultData } from './Result';

interface GateView {
  gate: Gate;
  img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}
interface BlockView {
  x: number;
  hp: number;
  c: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  alive: boolean;
}
type RowView =
  | { kind: 'gates'; y: number; c: Phaser.GameObjects.Container; gates: [GateView, GateView]; used: boolean }
  | { kind: 'blocks'; y: number; c: Phaser.GameObjects.Container; blocks: BlockView[]; drift: number; phase: number };

interface Bolt {
  img: Phaser.GameObjects.Image;
  active: boolean;
}

const MARGIN = 50;

export class GameScene extends Phaser.Scene {
  private bg!: ReturnType<typeof addBackground>;
  private stage!: Stage;
  private rows: RowView[] = [];
  private bolts: Bolt[] = [];
  private ship!: Phaser.GameObjects.Container;
  private shipImg!: Phaser.GameObjects.Image;
  private shipGlow!: Phaser.GameObjects.Image;
  private powerText!: Phaser.GameObjects.Text;
  private tierText!: Phaser.GameObjects.Text;
  private progress!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private keys!: Phaser.Types.Input.Keyboard.CursorKeys;

  private power = 0;
  private tier!: Tier;
  private rateBonus = 1;
  private fireTimer = 0;
  private travelled = 0;
  private trackLength = 0;
  private blocksDestroyed = 0;
  private phase: 'run' | 'approach' | 'core' | 'over' = 'run';

  private core?: Phaser.GameObjects.Container;
  private coreRing?: Phaser.GameObjects.Image;
  private coreHp = 0;
  private coreTime = CORE_TIME;
  private coreBar?: Phaser.GameObjects.Graphics;
  private coreTimerText?: Phaser.GameObjects.Text;
  private elapsed = 0;
  private paused = false;
  private pauseUi?: Phaser.GameObjects.Container;
  private tutorial = false;
  private tipsShown = new Set<string>();

  constructor() {
    super('Game');
  }

  create() {
    const save = load();
    this.stage = generateStage(save.stage);
    this.rows = [];
    this.bolts = [];
    this.phase = 'run';
    this.rateBonus = 1;
    this.fireTimer = 0;
    this.travelled = 0;
    this.blocksDestroyed = 0;
    this.elapsed = 0;
    this.paused = false;
    this.pauseUi = undefined;
    this.tutorial = save.runs === 0;
    this.tipsShown.clear();
    music.start();
    this.core = undefined;
    this.coreTime = CORE_TIME;
    this.coreHp = this.stage.coreHp;
    this.power = startPower(save.upgrades.power);
    this.tier = tierFor(this.power);

    this.bg = addBackground(this);
    this.cameras.main.fadeIn(200);

    this.stage.rows.forEach((row, i) => this.buildRow(row, -260 - i * ROW_GAP));
    this.trackLength = 260 + (this.stage.rows.length - 1) * ROW_GAP + PLAYER_Y;

    this.trail = this.add.particles(0, 0, 'spark', {
      speedY: { min: 200, max: 420 },
      speedX: { min: -40, max: 40 },
      lifespan: 380,
      scale: { start: 1.3, end: 0 },
      alpha: { start: 0.9, end: 0 },
      frequency: 22,
      blendMode: 'ADD',
    });
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 120, max: 520 },
      lifespan: { min: 250, max: 650 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      emitting: false,
    });

    this.shipGlow = this.add.image(0, 0, 'glow').setBlendMode('ADD').setAlpha(0.75);
    this.shipImg = this.add.image(0, 0, 'ship0');
    this.ship = this.add.container(W / 2, PLAYER_Y, [this.shipGlow, this.shipImg]);
    this.trail.startFollow(this.ship, 0, 36);
    this.powerText = neonText(this, W / 2, PLAYER_Y + 96, '', 40, COLORS.white);
    this.applyTier(false);
    this.refreshPower();

    // HUD sobre una franja oscura para que las filas no lo tapen al pasar.
    this.add.rectangle(W / 2, (104 + SAFE_TOP) / 2, W, 104 + SAFE_TOP, COLORS.bg, 0.82);
    neonText(this, 110, 60 + SAFE_TOP, `${t.stage} ${this.stage.stage}`, 26, COLORS.violet, false);
    this.tierText = neonText(this, W - 120, 60 + SAFE_TOP, this.tier.name[lang], 26, this.tier.color, false);
    this.progress = this.add.graphics();
    const hint = neonText(this, W / 2, H - 80, t.hint, 26, COLORS.cyan, false);
    this.tweens.add({ targets: hint, alpha: 0, delay: 2200, duration: 600 });

    // Entrada: arrastre relativo (el dedo no tapa la nave) y teclado en escritorio.
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.phase === 'over' || this.paused) return;
      this.ship.x = Phaser.Math.Clamp(this.ship.x + (p.x - p.prevPosition.x) * 1.25, MARGIN, W - MARGIN);
    });
    this.keys = this.input.keyboard!.createCursorKeys();

    // Pausa: botón propio y pausa automática al salir de la app.
    const pauseBtn = neonText(this, 56, H - 56, 'II', 34, COLORS.cyan).setAlpha(0.7).setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerup', () => this.setPaused(true));
    const onHidden = () => this.setPaused(true);
    this.game.events.on('hidden', onHidden);
    this.events.once('shutdown', () => this.game.events.off('hidden', onHidden));
  }

  // ---------- construcción ----------

  private gateColor(g: Gate) {
    return isGood(g) ? (g.kind === 'rate' ? COLORS.yellow : COLORS.green) : COLORS.red;
  }

  private buildRow(row: Stage['rows'][number], y: number) {
    const c = this.add.container(0, y);
    if (row.kind === 'gates') {
      const mk = (gate: Gate, x: number): GateView => {
        const img = this.add.image(x, 0, 'gate').setTint(this.gateColor(gate));
        const glow = this.add.image(x, 0, 'glow').setTint(this.gateColor(gate)).setBlendMode('ADD').setAlpha(0.3);
        glow.setDisplaySize(W / 2, 260);
        const label = neonText(this, x, 0, gateLabel(gate), 54, this.gateColor(gate));
        c.add([glow, img, label]);
        return { gate: { ...gate }, img, label };
      };
      this.rows.push({ kind: 'gates', y, c, gates: [mk(row.left, W / 4), mk(row.right, (3 * W) / 4)], used: false });
    } else {
      const blocks: BlockView[] = [];
      row.hp.forEach((hp, col) => {
        if (hp <= 0) return;
        const x = col * COL_W + COL_W / 2;
        const img = this.add.image(0, 0, 'block').setTint(COLORS.magenta);
        const label = neonText(this, 0, 0, fmt(hp), 34, COLORS.magenta);
        const bc = this.add.container(x, 0, [img, label]);
        c.add(bc);
        blocks.push({ x, hp, c: bc, img, label, alive: true });
      });
      this.rows.push({ kind: 'blocks', y, c, blocks, drift: row.drift ?? 0, phase: this.rows.length * 1.7 });
    }
  }

  private buildCore() {
    const glow = this.add.image(0, 0, 'glow').setTint(COLORS.magenta).setBlendMode('ADD').setScale(3.4).setAlpha(0.6);
    this.coreRing = this.add.image(0, 0, 'ring').setTint(COLORS.cyan);
    const body = this.add.image(0, 0, 'core').setTint(COLORS.magenta);
    this.core = this.add.container(W / 2, -220 - 0, [glow, this.coreRing, body]);
    this.coreBar = this.add.graphics();
    this.coreTimerText = neonText(this, W / 2, 150 + SAFE_TOP, '', 44, COLORS.yellow).setVisible(false);
    neonText(this, W / 2, 92 + SAFE_TOP, t.core, 24, COLORS.magenta, false);
  }

  // ---------- bucle ----------

  update(_: number, deltaMs: number) {
    if (this.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.elapsed += dt;
    const scrolling = this.phase === 'run';
    this.bg.update(dt, scrolling ? SCROLL_SPEED : 90);
    if (this.phase === 'over') return;

    if (this.keys.left.isDown) this.ship.x = Math.max(MARGIN, this.ship.x - 620 * dt);
    if (this.keys.right.isDown) this.ship.x = Math.min(W - MARGIN, this.ship.x + 620 * dt);
    this.powerText.x = this.ship.x;
    this.shipGlow.setScale(1.05 + Math.sin(this.elapsed * 9) * 0.08);

    if (scrolling) this.scrollRows(dt);
    this.updateFiring(dt);
    this.updateBolts(dt);
    this.updateCore(dt);
    this.drawProgress();
  }

  private scrollRows(dt: number) {
    const dy = SCROLL_SPEED * dt;
    this.travelled += dy;
    for (const row of this.rows) {
      row.y += dy;
      row.c.y = row.y;
      if (this.tutorial && row.y > 120 && row.y < 400) this.tutorialTip(row);
      if (row.kind === 'gates') {
        if (!row.used && row.y >= PLAYER_Y - 50) this.passGate(row);
      } else {
        if (row.drift) row.c.x = Math.sin(this.elapsed * row.drift + row.phase) * (COL_W / 2);
        if (Math.abs(row.y - PLAYER_Y) < 80) {
          for (const b of row.blocks) {
            if (b.alive && Math.abs(b.x + row.c.x - this.ship.x) < COL_W / 2 + 14) this.crash(b);
          }
        }
      }
      if (this.phase !== 'run') return;
    }
    const last = this.rows[this.rows.length - 1];
    if (last.y > H + 120) {
      this.phase = 'approach';
      this.buildCore();
      this.tweens.add({
        targets: this.core,
        y: 330 + SAFE_TOP,
        duration: 1100,
        ease: 'Cubic.out',
        onComplete: () => {
          if (this.phase === 'approach') this.phase = 'core';
          this.coreTimerText?.setVisible(true);
          if (this.tutorial) this.tip('core', t.tipCore);
        },
      });
    }
  }

  private updateFiring(dt: number) {
    const save = load();
    this.fireTimer -= dt;
    if (this.fireTimer > 0) return;
    this.fireTimer = BASE_FIRE_INTERVAL / (fireRateMult(save.upgrades.rate) * this.rateBonus);
    const n = this.tier.bolts;
    for (let i = 0; i < n; i++) this.spawnBolt(this.ship.x + (i - (n - 1) / 2) * 30, PLAYER_Y - 60);
    sfx.shoot();
  }

  private spawnBolt(x: number, y: number) {
    let b = this.bolts.find((o) => !o.active);
    if (!b) {
      b = { img: this.add.image(0, 0, 'bolt').setBlendMode('ADD'), active: false };
      this.bolts.push(b);
    }
    b.active = true;
    b.img.setPosition(x, y).setTint(this.tier.color).setVisible(true);
  }

  private killBolt(b: Bolt) {
    b.active = false;
    b.img.setVisible(false);
  }

  private updateBolts(dt: number) {
    for (const b of this.bolts) {
      if (!b.active) continue;
      const prevY = b.img.y;
      b.img.y -= BOLT_SPEED * dt;
      const { x, y } = b.img;
      if (y < -40) {
        this.killBolt(b);
        continue;
      }
      if (this.core && this.phase !== 'run' && this.coreHp > 0 && Phaser.Math.Distance.Between(x, y, this.core.x, this.core.y) < 125) {
        this.hitCore(x, y);
        this.killBolt(b);
        continue;
      }
      for (const row of this.rows) {
        // El disparo cruza la fila entre el fotograma anterior y este.
        if (row.y < y - 60 || row.y > prevY + 60 || row.y > PLAYER_Y - 90) continue;
        if (row.kind === 'gates') {
          if (row.used) continue;
          const gv = row.gates[x < W / 2 ? 0 : 1];
          if (chargeGate(gv.gate)) {
            this.refreshGate(gv);
            this.killBolt(b);
            break;
          }
        } else {
          const blk = row.blocks.find((o) => o.alive && Math.abs(o.x + row.c.x - x) < COL_W / 2 - 6);
          if (blk) {
            this.hitBlock(blk, row);
            this.killBolt(b);
            break;
          }
        }
      }
    }
  }

  private updateCore(dt: number) {
    if (!this.core || !this.coreRing) return;
    this.coreRing.rotation += dt * 1.4;
    if (this.phase !== 'core') return;
    this.core.x = W / 2 + Math.sin(this.elapsed * 1.5) * 190;
    this.coreTime -= dt;
    this.coreTimerText?.setText(Math.max(0, this.coreTime).toFixed(1));
    if (this.coreTime <= 0) this.finish('timeout');
  }

  // ---------- eventos de juego ----------

  private refreshGate(gv: GateView) {
    const color = this.gateColor(gv.gate);
    gv.img.setTint(color);
    gv.label.setText(gateLabel(gv.gate)).setStroke('#' + color.toString(16).padStart(6, '0'), 4);
    gv.label.setShadow(0, 0, '#' + color.toString(16).padStart(6, '0'), 24, true, true);
    gv.label.setScale(1.18);
    this.tweens.add({ targets: gv.label, scale: 1, duration: 90 });
  }

  private passGate(row: Extract<RowView, { kind: 'gates' }>) {
    row.used = true;
    const gv = row.gates[this.ship.x < W / 2 ? 0 : 1];
    const good = isGood(gv.gate);
    const color = this.gateColor(gv.gate);
    if (gv.gate.kind === 'rate') this.rateBonus *= 1 + gv.gate.value / 100;
    this.setPower(applyGate(this.power, gv.gate));
    this.sparks.setParticleTint(color);
    this.sparks.explode(26, this.ship.x, PLAYER_Y - 40);
    this.floatText(gateLabel(gv.gate), this.ship.x, PLAYER_Y - 120, color);
    if (good) {
      sfx.gateGood();
      haptics.light();
    } else {
      sfx.gateBad();
      haptics.medium();
      this.cameras.main.shake(140, 0.008);
    }
    this.tweens.add({ targets: row.c, alpha: 0, duration: 220 });
  }

  private hitBlock(b: BlockView, row: RowView) {
    b.hp -= this.power;
    if (b.hp <= 0) {
      this.destroyBlock(b, row);
      this.blocksDestroyed++;
      haptics.light();
      sfx.breakBlock();
    } else {
      b.label.setText(fmt(b.hp));
      b.c.setScale(0.92);
      this.tweens.add({ targets: b.c, scale: 1, duration: 80 });
      sfx.hit();
    }
  }

  private destroyBlock(b: BlockView, row: RowView) {
    const x = b.x + row.c.x;
    b.alive = false;
    b.c.setVisible(false);
    this.sparks.setParticleTint(COLORS.magenta);
    this.sparks.explode(22, x, row.y);
    this.wave(x, row.y, COLORS.magenta, 1.6);
  }

  private crash(b: BlockView) {
    const row = this.rows.find((r) => r.kind === 'blocks' && r.blocks.includes(b))!;
    this.destroyBlock(b, row);
    sfx.crash();
    haptics.heavy();
    this.cameras.main.shake(220, 0.016);
    this.cameras.main.flash(160, 255, 60, 90);
    this.setPower(Math.floor(this.power * CRASH_KEEP) - 1);
    if (this.power <= 0) this.finish('destroyed');
  }

  private hitCore(x: number, y: number) {
    this.coreHp = Math.max(0, this.coreHp - this.power);
    this.sparks.setParticleTint(COLORS.cyan);
    this.sparks.explode(4, x, y);
    sfx.hit();
    if (this.coreHp <= 0 && this.core) {
      this.sparks.setParticleTint(COLORS.yellow);
      this.sparks.explode(120, this.core.x, this.core.y);
      this.wave(this.core.x, this.core.y, COLORS.yellow, 9);
      this.cameras.main.shake(400, 0.02);
      this.cameras.main.flash(300, 255, 255, 255);
      this.core.setVisible(false);
      haptics.heavy();
      this.finish('cleared');
    }
  }

  private setPower(p: number) {
    this.power = Math.max(0, p);
    this.refreshPower();
    const next = tierFor(this.power);
    if (next.id !== this.tier.id) {
      const up = next.id > this.tier.id;
      this.tier = next;
      this.applyTier(up);
    }
  }

  private refreshPower() {
    this.powerText.setText(fmt(this.power));
    this.powerText.setScale(1.3);
    this.tweens.add({ targets: this.powerText, scale: 1, duration: 140 });
  }

  private applyTier(celebrate: boolean) {
    const tier = this.tier;
    this.shipImg.setTexture('ship' + tier.id);
    this.shipGlow.setTint(tier.color);
    this.trail.setParticleTint(tier.color);
    this.tierText?.setText(tier.name[lang]).setColor('#' + tier.color.toString(16).padStart(6, '0'));
    if (!celebrate) return;
    sfx.evolve();
    haptics.medium();
    this.wave(this.ship.x, PLAYER_Y, tier.color, 6);
    this.sparks.setParticleTint(tier.color);
    this.sparks.explode(60, this.ship.x, PLAYER_Y);
    this.cameras.main.flash(180, 255, 255, 255);
    this.shipImg.setScale(1.8);
    this.tweens.add({ targets: this.shipImg, scale: 1, duration: 420, ease: 'Back.out' });
    const banner = neonText(this, W / 2, 560, `${t.evolve}\n${tier.name[lang]}`, 56, tier.color);
    banner.setScale(0.3);
    this.tweens.add({ targets: banner, scale: 1, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: banner, alpha: 0, y: 500, delay: 900, duration: 350, onComplete: () => banner.destroy() });
  }

  private wave(x: number, y: number, color: number, scale: number) {
    const w = this.add.image(x, y, 'wave').setTint(color).setBlendMode('ADD').setScale(0.3);
    this.tweens.add({ targets: w, scale, alpha: 0, duration: 420, ease: 'Cubic.out', onComplete: () => w.destroy() });
  }

  private floatText(str: string, x: number, y: number, color: number) {
    const tx = neonText(this, x, y, str, 46, color);
    this.tweens.add({ targets: tx, y: y - 110, alpha: 0, duration: 700, ease: 'Cubic.out', onComplete: () => tx.destroy() });
  }

  // ---------- tutorial y pausa ----------

  private tutorialTip(row: RowView) {
    const i = this.rows.indexOf(row);
    if (row.kind === 'blocks') this.tip('blocks', t.tipBlocks);
    else if (i === 0) this.tip('gates', t.tipGates);
    else this.tip('charge', t.tipCharge);
  }

  private tip(id: string, text: string) {
    if (this.tipsShown.has(id)) return;
    this.tipsShown.add(id);
    const tx = neonText(this, W / 2, H * 0.52, text, 34, COLORS.white).setAlpha(0);
    this.tweens.add({ targets: tx, alpha: 1, duration: 200 });
    this.tweens.add({ targets: tx, alpha: 0, delay: 1900, duration: 300, onComplete: () => tx.destroy() });
  }

  private setPaused(on: boolean) {
    if (on === this.paused || this.phase === 'over') return;
    this.paused = on;
    if (on) {
      this.tweens.pauseAll();
      this.trail.pause();
      this.sparks.pause();
      const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x05030f, 0.78).setInteractive();
      const title = neonText(this, W / 2, H / 2 - 190, t.paused, 72, COLORS.cyan);
      const resume = makeButton(this, W / 2, H / 2, 400, 104, t.resume, COLORS.green, () => this.setPaused(false), 40);
      const quit = makeButton(this, W / 2, H / 2 + 150, 400, 104, t.quit, COLORS.red, () => this.scene.start('Menu'), 40);
      this.pauseUi = this.add.container(0, 0, [dim, title, resume, quit]).setDepth(100);
    } else {
      this.pauseUi?.destroy();
      this.pauseUi = undefined;
      this.tweens.resumeAll();
      this.trail.resume();
      this.sparks.resume();
    }
  }

  private drawProgress() {
    const g = this.progress;
    const x = 220;
    const w = W - 440;
    g.clear();
    g.fillStyle(COLORS.violet, 0.25);
    g.fillRoundedRect(x, 52 + SAFE_TOP, w, 14, 7);
    g.fillStyle(COLORS.cyan, 1);
    g.fillRoundedRect(x, 52 + SAFE_TOP, Math.max(14, w * Math.min(1, this.travelled / this.trackLength)), 14, 7);
    if (this.coreBar && this.phase !== 'run') {
      const cw = W - 160;
      this.coreBar.clear();
      this.coreBar.fillStyle(COLORS.magenta, 0.25);
      this.coreBar.fillRoundedRect(80, 110 + SAFE_TOP, cw, 16, 8);
      const f = this.coreHp / this.stage.coreHp;
      if (f > 0) {
        this.coreBar.fillStyle(COLORS.magenta, 1);
        this.coreBar.fillRoundedRect(80, 110 + SAFE_TOP, Math.max(16, cw * f), 16, 8);
      }
    }
  }

  private finish(outcome: ResultData['outcome']) {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const save = load();
    const coreFraction = 1 - this.coreHp / this.stage.coreHp;
    const cleared = outcome === 'cleared';
    const credits = runCredits(
      { stage: this.stage.stage, progress: Math.min(1, this.travelled / this.trackLength), blocksDestroyed: this.blocksDestroyed, coreFraction, cleared },
      save.upgrades.earn,
    );
    save.runs++;
    if (cleared) save.stage++;
    persist();
    if (outcome === 'destroyed') {
      sfx.crash();
      this.sparks.setParticleTint(this.tier.color);
      this.sparks.explode(80, this.ship.x, PLAYER_Y);
      this.ship.setVisible(false);
      this.powerText.setVisible(false);
      this.trail.stop();
    }
    const data: ResultData = { outcome, credits, stage: this.stage.stage, coreFraction };
    this.time.delayedCall(cleared ? 1100 : 800, () => {
      this.cameras.main.fadeOut(250);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Result', data));
    });
  }
}
