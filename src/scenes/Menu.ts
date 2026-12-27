import Phaser from 'phaser';
import { COLORS, OY, SAFE_TOP, W } from '../config';
import { BOOST_RUNS, UPGRADE_IDS, fmt, upgradeCost, startPower, type UpgradeId } from '../core/economy';
import { tierFor } from '../core/evolution';
import { t } from '../core/i18n';
import { load, persist } from '../core/save';
import { ads } from '../services/ads';
import { music, sfx } from '../services/audio';
import { purchases } from '../services/purchases';
import { addBackground, makeButton, neonText, type Button } from '../ui/widgets';

const UP_COLOR: Record<UpgradeId, number> = { power: COLORS.cyan, rate: COLORS.yellow, earn: COLORS.green };

export class MenuScene extends Phaser.Scene {
  private bg!: ReturnType<typeof addBackground>;
  private creditsText!: Phaser.GameObjects.Text;
  private cards: { id: UpgradeId; lvl: Phaser.GameObjects.Text; btn: Button }[] = [];
  private ship!: Phaser.GameObjects.Image;
  private shipGlow!: Phaser.GameObjects.Image;

  constructor() {
    super('Menu');
  }

  create() {
    const s = load();
    this.cards = [];
    this.bg = addBackground(this);
    this.cameras.main.setScroll(0, -OY);
    this.cameras.main.fadeIn(250);

    neonText(this, W / 2, 190, 'PULSAR', 104, COLORS.cyan);
    neonText(this, W / 2, 296, 'RUSH', 104, COLORS.magenta);

    this.shipGlow = this.add.image(W / 2, 520, 'glow').setBlendMode('ADD').setScale(1.6).setAlpha(0.7);
    this.ship = this.add.image(W / 2, 520, 'ship0').setScale(1.7);
    this.tweens.add({ targets: [this.ship, this.shipGlow], y: 500, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    neonText(this, W / 2, 660, `${t.stage} ${s.stage}`, 40, COLORS.violet);
    this.creditsText = neonText(this, W / 2, 722, '', 36, COLORS.yellow);

    UPGRADE_IDS.forEach((id, i) => {
      const x = 126 + i * 234;
      const color = UP_COLOR[id];
      const g = this.add.graphics();
      g.fillStyle(color, 0.08);
      g.fillRoundedRect(x - 108, 780, 216, 220, 20);
      g.lineStyle(3, color, 0.7);
      g.strokeRoundedRect(x - 108, 780, 216, 220, 20);
      neonText(this, x, 818, t[id], 22, color, false);
      const lvl = neonText(this, x, 874, '', 34, color);
      const btn = makeButton(this, x, 950, 184, 64, '', color, () => this.buy(id), 26);
      this.cards.push({ id, lvl, btn });
    });

    const play = makeButton(this, W / 2, 1090, 420, 112, t.play, COLORS.magenta, () => {
      sfx.click();
      music.start();
      this.scene.start('Game');
    }, 56);
    this.tweens.add({ targets: play, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Bonus por anuncio y compra para quitar anuncios.
    const boost = makeButton(this, 190, 1222, 320, 72, '', COLORS.green, async () => {
      if (s.boostRuns > 0) return;
      boost.setEnabled(false);
      if (await ads.showRewarded()) {
        s.boostRuns = BOOST_RUNS;
        persist();
        sfx.buy();
      }
      paintExtras();
    }, 26);
    const noAds = makeButton(this, 530, 1222, 320, 72, '', COLORS.violet, async () => {
      if (s.noAds) return;
      noAds.setEnabled(false);
      if (await purchases.buyNoAds()) sfx.buy();
      paintExtras();
    }, 24);
    const paintExtras = () => {
      boost.label.setText(s.boostRuns > 0 ? `${t.boostOn} · ${s.boostRuns}` : t.boost);
      boost.setEnabled(s.boostRuns === 0);
      noAds.label.setText(s.noAds ? t.noAdsOn : t.noAds);
      noAds.setEnabled(!s.noAds);
    };
    paintExtras();

    const mute = neonText(this, W - 60, 64 + SAFE_TOP - OY, s.muted ? '♪̸' : '♪', 44, COLORS.cyan).setInteractive({ useHandCursor: true });
    mute.setAlpha(s.muted ? 0.4 : 1);
    mute.on('pointerup', () => {
      s.muted = !s.muted;
      persist();
      mute.setText(s.muted ? '♪̸' : '♪').setAlpha(s.muted ? 0.4 : 1);
      sfx.click();
    });

    this.refresh();
  }

  private buy(id: UpgradeId) {
    const s = load();
    const cost = upgradeCost(id, s.upgrades[id]);
    if (s.credits < cost) return;
    s.credits -= cost;
    s.upgrades[id]++;
    persist();
    sfx.buy();
    this.refresh();
    this.cameras.main.flash(120, 60, 255, 200);
  }

  private refresh() {
    const s = load();
    this.creditsText.setText(`◆ ${fmt(s.credits)}`);
    for (const c of this.cards) {
      const lvl = s.upgrades[c.id];
      const cost = upgradeCost(c.id, lvl);
      c.lvl.setText(`${t.level} ${lvl + 1}`);
      c.btn.label.setText(`◆ ${fmt(cost)}`);
      c.btn.setEnabled(s.credits >= cost);
    }
    const tier = tierFor(startPower(s.upgrades.power));
    this.ship.setTexture('ship' + tier.id);
    this.shipGlow.setTint(tier.color);
  }

  update(_: number, delta: number) {
    this.bg.update(delta / 1000, 120);
  }
}
