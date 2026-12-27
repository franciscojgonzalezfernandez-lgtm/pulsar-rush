import Phaser from 'phaser';
import { COLORS, OY, W } from '../config';
import { fmt, REWARD_MULT } from '../core/economy';
import { t } from '../core/i18n';
import { load, persist } from '../core/save';
import { ads } from '../services/ads';
import { sfx } from '../services/audio';
import { addBackground, makeButton, neonText } from '../ui/widgets';

export interface ResultData {
  outcome: 'cleared' | 'timeout' | 'destroyed';
  credits: number;
  stage: number;
  coreFraction: number;
  boosted: boolean;
}

export class ResultScene extends Phaser.Scene {
  private bg!: ReturnType<typeof addBackground>;

  constructor() {
    super('Result');
  }

  create(data: ResultData) {
    this.bg = addBackground(this);
    this.cameras.main.setScroll(0, -OY);
    this.cameras.main.fadeIn(250);
    const win = data.outcome === 'cleared';
    const color = win ? COLORS.green : data.outcome === 'timeout' ? COLORS.yellow : COLORS.red;
    if (win) sfx.win();
    else sfx.lose();

    neonText(this, W / 2, 250, `${t.stage} ${data.stage}`, 36, COLORS.violet);
    const title = neonText(this, W / 2, 350, t[data.outcome], 50, color).setWordWrapWidth(640);
    title.setScale(0.2);
    this.tweens.add({ targets: title, scale: 1, duration: 450, ease: 'Back.out' });

    neonText(this, W / 2, 500, `${t.coreDamage}  ${Math.round(data.coreFraction * 100)}%`, 28, COLORS.cyan, false);

    neonText(this, W / 2, 620, data.boosted ? `${t.credits} · ${t.bonus}` : t.credits, 30, COLORS.yellow, false);
    const amount = neonText(this, W / 2, 710, '◆ 0', 84, COLORS.yellow);
    let earned = data.credits;
    const counter = { v: 0 };
    const count = (to: number) =>
      this.tweens.add({ targets: counter, v: to, duration: 700, ease: 'Cubic.out', onUpdate: () => amount.setText('◆ ' + fmt(counter.v)) });
    count(earned);

    const save = load();
    save.credits += earned;
    persist();

    const dbl = makeButton(this, W / 2, 900, 440, 100, t.triple, COLORS.green, async () => {
      dbl.setEnabled(false);
      if (await ads.showRewarded()) {
        save.credits += earned * (REWARD_MULT - 1);
        persist();
        earned *= REWARD_MULT;
        count(earned);
        sfx.buy();
        dbl.setVisible(false);
      } else {
        dbl.setEnabled(true);
      }
    }, 38);
    dbl.setVisible(earned > 0);

    makeButton(this, W / 2, 1050, 440, 100, t.cont, COLORS.cyan, async () => {
      sfx.click();
      await ads.maybeInterstitial();
      this.scene.start('Menu');
    }, 38);
  }

  update(_: number, delta: number) {
    this.bg.update(delta / 1000, 60);
  }
}
