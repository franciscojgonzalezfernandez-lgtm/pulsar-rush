import {
  BOOST_RUNS,
  CRATE_COOLDOWN_MS,
  MAX_LEVEL,
  REWARD_MULT,
  UPGRADE_IDS,
  crateCash,
  finishDistance,
  fmt,
  incomeMult,
  upgradeCost,
  worldMult,
  type UpgradeId,
} from '../core/economy';
import { lang, t } from '../core/i18n';
import { FREE_CASH_PER_DAY, freshUpgrades, load, persist } from '../core/save';
import { TIER_NAMES, tierFor, worldFor } from '../core/worlds';
import type { FlightSummary, Game, HudData } from '../game/game';
import { ads } from '../services/ads';
import { music, sfx } from '../services/audio';
import { purchases } from '../services/purchases';

const ICONS: Record<UpgradeId, string> = { engine: '🔥', fuel: '⛽', glide: '🪽', income: '◆' };
const CLS: Record<UpgradeId, string> = { engine: 'e', fuel: 'f', glide: 'g', income: 'i' };
const PACKS = [
  { id: 'cash_s', mult: 2500, price: '0,99 €' },
  { id: 'cash_m', mult: 9000, price: '2,99 €' },
  { id: 'cash_l', mult: 30000, price: '6,99 €' },
];

const h = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild as HTMLElement;
};

/** Interfaz en HTML sobre el lienzo 3D: hangar, HUD de vuelo, resultados, tienda y pausa. */
export class UI {
  private root = document.getElementById('ui')!;
  private game!: Game;
  private hangar!: HTMLElement;
  private hud!: HTMLElement;
  private topCash!: HTMLElement;
  private els: Record<string, HTMLElement> = {};
  private crateTimer = 0;

  attach(game: Game) {
    this.game = game;
    this.build();
    this.showHangar();
  }

  private build() {
    this.root.innerHTML = '';
    const top = h(`<div class="top">
      <div class="cash glass">◆ <span data-k="cash">0</span></div>
      <div class="pill glass" data-k="world"></div>
      <div class="spacer"></div>
      <button class="icon glass" data-k="pause">II</button>
      <button class="icon glass" data-k="mute">♪</button>
    </div>`);
    const progress = h(`<div class="progress glass">
      <div class="row"><span data-k="dist">0 m</span><span data-k="finish"></span></div>
      <div class="track"><i data-k="bar" style="width:0%"></i><b data-k="bestmark" style="left:0%"></b></div>
    </div>`);
    this.hangar = h(`<div id="hangar">
      <div class="side">
        <div>
          <button class="chip glass" data-k="shop">🛒<br>${t.shop}</button>
          <button class="chip glass go" data-k="boost"></button>
        </div>
        <div>
          <button class="chip glass pink" data-k="crate"></button>
          <button class="chip glass" data-k="noads"></button>
        </div>
      </div>
      <div class="title">PULSAR RUSH</div>
      <div class="tier" data-k="tier"></div>
      <div class="launch"><div class="big">${t.hold}</div><div class="sub">${t.holdSub}</div></div>
      <div class="upgrades" data-k="upgrades"></div>
    </div>`);
    this.hud = h(`<div id="hud" class="hidden">
      <div class="toasts" data-k="toasts"></div>
      <div class="gauges glass">
        <div class="speed"><span data-k="speed">0</span><small>${t.speed}</small></div>
        <div class="fuel">
          <div class="row"><span>${t.fuel}</span><span data-k="fuelpct">100%</span></div>
          <div class="fuelbar" data-k="fuelbar"><i data-k="fuelfill" style="width:100%"></i></div>
        </div>
        <div class="alt"><b data-k="alt">0</b>ALT m</div>
      </div>
    </div>`);
    this.root.append(top, progress, this.hangar, this.hud);
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.els[e.dataset.k!] = e));
    this.topCash = this.els.cash;

    this.els.mute.onclick = () => {
      const s = load();
      s.muted = !s.muted;
      persist();
      this.paintTop();
      sfx.click();
    };
    this.els.pause.onclick = () => this.pause();
    this.els.shop.onclick = () => this.openShop();
    this.els.noads.onclick = () => this.openNoAds();
    this.els.crate.onclick = () => this.openCrate();
    this.els.boost.onclick = async () => {
      const s = load();
      if (s.boostRuns > 0) return;
      if (await ads.showRewarded()) {
        s.boostRuns = BOOST_RUNS;
        persist();
        sfx.buy();
        this.paintHangar();
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.hud.classList.contains('hidden')) this.pause();
    });
    window.setInterval(() => this.paintCrate(), 1000);
  }

  // ---------- pintado ----------

  private paintTop() {
    const s = load();
    this.topCash.textContent = fmt(s.cash);
    this.els.world.textContent = `${t.world} ${s.level} · ${worldFor(s.level).name[lang]}`;
    this.els.mute.style.opacity = s.muted ? '0.4' : '1';
    const fin = finishDistance(s.level);
    this.els.finish.textContent = `${t.finish} ${fin} m`;
    this.els.bestmark.style.left = `${Math.min(100, (s.best / fin) * 100)}%`;
    document.documentElement.style.setProperty('--c1', '#' + worldFor(s.level).ui.toString(16).padStart(6, '0'));
    document.documentElement.style.setProperty('--c2', '#' + worldFor(s.level).ui2.toString(16).padStart(6, '0'));
  }

  private paintHangar() {
    const s = load();
    this.paintTop();
    this.els.dist.textContent = `${t.best} ${s.best} m`;
    this.els.bar.style.width = `${Math.min(100, (s.best / finishDistance(s.level)) * 100)}%`;
    this.els.tier.textContent = TIER_NAMES[tierFor(s.upgrades)][lang];
    this.els.boost.innerHTML = s.boostRuns > 0 ? `<b>×2</b>${s.boostRuns} ${t.flights}` : `<b>▶ ×2</b>${t.boost}`;
    this.els.noads.innerHTML = s.noAds ? `🚫<br>${t.noAdsOn}` : `🚫<br>${t.noAds}`;
    this.paintCrate();
    const box = this.els.upgrades;
    box.innerHTML = '';
    for (const id of UPGRADE_IDS) {
      const lvl = s.upgrades[id];
      const maxed = lvl >= MAX_LEVEL;
      const cost = upgradeCost(id, lvl, s.level);
      const pips = Array.from({ length: 8 }, (_, i) => `<i class="${i < lvl % 8 || (lvl > 0 && lvl % 8 === 0) ? 'on' : ''}"></i>`).join('');
      const card = h(`<div class="card glass ${CLS[id]}">
        <div class="name">${t[id]}</div>
        <div class="ico">${ICONS[id]}</div>
        <div class="lvl">${t.level} ${lvl + 1}</div>
        <div class="pips">${pips}</div>
        <button class="cost" ${maxed || s.cash < cost ? 'disabled' : ''}>${maxed ? t.max : '◆ ' + fmt(cost)}</button>
      </div>`);
      card.querySelector('button')!.onclick = () => this.buy(id);
      box.append(card);
    }
  }

  private paintCrate() {
    if (!this.els.crate) return;
    const left = load().crateAt - Date.now();
    if (left <= 0) this.els.crate.innerHTML = `📦<br>${t.crateReady}`;
    else {
      const m = Math.floor(left / 60000);
      const sec = Math.floor((left % 60000) / 1000);
      this.els.crate.innerHTML = `📦<br>${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }
  }

  private buy(id: UpgradeId) {
    const s = load();
    const cost = upgradeCost(id, s.upgrades[id], s.level);
    if (s.cash < cost || s.upgrades[id] >= MAX_LEVEL) return;
    const before = tierFor(s.upgrades);
    s.cash -= cost;
    s.upgrades[id]++;
    persist();
    sfx.buy();
    this.game.refreshRocket();
    if (tierFor(s.upgrades) > before) {
      this.game.celebrateEvolution();
      this.toast(`${t.evolve}: ${TIER_NAMES[tierFor(s.upgrades)][lang]}`, 'good', this.hangar);
    }
    this.paintHangar();
  }

  // ---------- estados ----------

  showHangar() {
    this.hangar.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.els.pause.classList.add('hidden');
    this.paintHangar();
  }

  onLaunch() {
    music.start();
    this.hangar.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.els.pause.classList.remove('hidden');
    this.els.toasts.innerHTML = '';
  }

  onHud(d: HudData) {
    this.els.speed.textContent = String(Math.round(d.speed));
    this.els.fuelfill.style.width = `${d.fuel * 100}%`;
    this.els.fuelpct.textContent = `${Math.round(d.fuel * 100)}%`;
    this.els.fuelbar.classList.toggle('low', d.fuel < 0.2);
    this.els.alt.textContent = String(Math.max(0, Math.round(d.altitude)));
    this.els.dist.textContent = `${Math.round(d.distance)} m`;
    this.els.bar.style.width = `${Math.min(100, (d.distance / d.finish) * 100)}%`;
  }

  toast(key: string, tone: 'good' | 'bad' | 'cash', parent: HTMLElement = this.els.toasts) {
    const text = (t as Record<string, string>)[key] ?? key;
    const el = h(`<div class="toast ${tone}">${text}</div>`);
    if (parent === this.hangar) {
      el.style.cssText = 'position:absolute;left:0;right:0;top:34%;text-align:center';
    }
    parent.append(el);
    window.setTimeout(() => el.remove(), 1300);
  }

  onEnd(r: FlightSummary) {
    const s = load();
    this.paintTop();
    let cash = r.cash;
    const mult = incomeMult(s.upgrades.income) * (r.boosted ? 2 : 1);
    const wrap = h(`<div class="overlay"><div class="panel glass">
      <h2 class="${r.finished ? 'win' : ''}">${r.finished ? t.worldCleared : t.flightReward}</h2>
      <div class="line"><span>${t.distance}</span><span>${Math.round(r.distance)} m${r.record ? ' ★' : ''}</span></div>
      <div class="line"><span>${t.targets}</span><span>${r.targets}</span></div>
      <div class="line"><span>${t.multiplier}</span><span>×${mult.toFixed(2)}</span></div>
      <div class="totalbox"><small>${t.total}</small><b>◆ <span data-r="total">0</span></b></div>
      ${r.finished ? `<div class="note">${t.newRocket}</div>` : ''}
      <button class="btn ok" data-r="ad">▶ ${t.triple}</button>
      <button class="btn ${r.finished ? 'pink' : 'ghost'}" data-r="ok">${r.finished ? t.nextWorld : t.cont}</button>
    </div></div>`);
    const total = wrap.querySelector<HTMLElement>('[data-r=total]')!;
    const count = (from: number, to: number) => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / 700);
        total.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    count(0, cash);
    const adBtn = wrap.querySelector<HTMLButtonElement>('[data-r=ad]')!;
    adBtn.onclick = async () => {
      adBtn.disabled = true;
      if (await ads.showRewarded()) {
        s.cash += cash * (REWARD_MULT - 1);
        persist();
        count(cash, cash * REWARD_MULT);
        cash *= REWARD_MULT;
        sfx.buy();
        adBtn.remove();
        this.paintTop();
      } else adBtn.disabled = false;
    };
    wrap.querySelector<HTMLButtonElement>('[data-r=ok]')!.onclick = async () => {
      sfx.click();
      wrap.remove();
      await ads.maybeInterstitial();
      if (r.finished) {
        // Mundo nuevo: cohete nuevo desde cero.
        s.level++;
        s.upgrades = freshUpgrades();
        s.best = 0;
        persist();
        this.game.loadWorld();
      } else {
        this.game.toHangar();
      }
      this.showHangar();
    };
    this.root.append(wrap);
    if (!r.finished) sfx.lose();
  }

  // ---------- paneles ----------

  private modal(title: string, body: string) {
    const wrap = h(`<div class="overlay"><div class="panelwrap"><div class="panel glass">
      <h2>${title}</h2>${body}</div><button class="icon glass close">✕</button></div></div>`);
    wrap.querySelector<HTMLElement>('.close')!.onclick = () => {
      wrap.remove();
      this.paintHangar();
    };
    this.root.append(wrap);
    return wrap;
  }

  private openShop() {
    const s = load();
    const today = new Date().toISOString().slice(0, 10);
    if (s.freeCashDay !== today) {
      s.freeCashDay = today;
      s.freeCashLeft = FREE_CASH_PER_DAY;
      persist();
    }
    const wm = worldMult(s.level);
    const free = Math.round(300 * wm);
    const wrap = this.modal(
      `🛒 ${t.shop}`,
      `<div class="sect">${t.cashPacks}</div>
       <div class="pack"><b>◆ ${fmt(free)}</b><button class="btn ok" data-p="free">▶ ${t.free} ${s.freeCashLeft}/${FREE_CASH_PER_DAY}</button></div>
       <div class="shopgrid" style="margin-top:8px">${PACKS.map((p) => `<div class="pack"><b>◆ ${fmt(p.mult * wm)}</b><button class="btn" data-p="${p.id}">${p.price}</button></div>`).join('')}
       <div class="pack"><b>🚫</b><button class="btn pink" data-p="noads" ${s.noAds ? 'disabled' : ''}>${s.noAds ? t.noAdsOn : '3,99 €'}</button></div></div>
       <div class="note">${t.simulated}</div>`,
    );
    const grant = (amount: number) => {
      s.cash += amount;
      persist();
      sfx.buy();
      this.paintTop();
    };
    const freeBtn = wrap.querySelector<HTMLButtonElement>('[data-p=free]')!;
    freeBtn.disabled = s.freeCashLeft <= 0;
    freeBtn.onclick = async () => {
      if (s.freeCashLeft <= 0 || !(await ads.showRewarded())) return;
      s.freeCashLeft--;
      grant(free);
      freeBtn.textContent = `▶ ${t.free} ${s.freeCashLeft}/${FREE_CASH_PER_DAY}`;
      freeBtn.disabled = s.freeCashLeft <= 0;
    };
    for (const p of PACKS) {
      wrap.querySelector<HTMLButtonElement>(`[data-p=${p.id}]`)!.onclick = async () => {
        if (await purchases.buyCashPack(p.id)) grant(Math.round(p.mult * wm));
      };
    }
    wrap.querySelector<HTMLButtonElement>('[data-p=noads]')!.onclick = async (e) => {
      if (await purchases.buyNoAds()) {
        sfx.buy();
        (e.target as HTMLButtonElement).disabled = true;
        (e.target as HTMLButtonElement).textContent = t.noAdsOn;
      }
    };
  }

  private openNoAds() {
    const s = load();
    const wrap = this.modal(
      `🚫 ${t.noAds}`,
      `<div class="note" style="font-size:12px">${t.noAdsDesc}</div>
       <button class="btn pink" data-p="buy" ${s.noAds ? 'disabled' : ''}>${s.noAds ? t.noAdsOn : '3,99 €'}</button>
       <div class="note">${t.simulated}</div>`,
    );
    wrap.querySelector<HTMLButtonElement>('[data-p=buy]')!.onclick = async () => {
      if (await purchases.buyNoAds()) {
        sfx.buy();
        wrap.remove();
        this.paintHangar();
      }
    };
  }

  private openCrate() {
    const s = load();
    if (s.crateAt > Date.now()) return;
    const amount = crateCash(s.level);
    const wrap = this.modal(
      `📦 ${t.crateTitle}`,
      `<div class="totalbox"><small>${t.total}</small><b>◆ ${fmt(amount)}</b></div>
       <button class="btn ok" data-p="x2">▶ ${t.watch}  ×2</button>
       <button class="btn ghost" data-p="claim">${t.claim}</button>`,
    );
    const claim = (mult: number) => {
      s.cash += amount * mult;
      s.crateAt = Date.now() + CRATE_COOLDOWN_MS;
      persist();
      sfx.buy();
      wrap.remove();
      this.paintHangar();
    };
    wrap.querySelector<HTMLButtonElement>('[data-p=claim]')!.onclick = () => claim(1);
    wrap.querySelector<HTMLButtonElement>('[data-p=x2]')!.onclick = async () => {
      if (await ads.showRewarded()) claim(2);
    };
  }

  private pause() {
    if (this.game.paused) return;
    this.game.paused = true;
    const wrap = h(`<div class="overlay"><div class="panel glass">
      <h2>${t.paused}</h2>
      <button class="btn ok" data-p="resume">${t.resume}</button>
      <button class="btn ghost" data-p="quit">${t.quit}</button>
    </div></div>`);
    wrap.querySelector<HTMLButtonElement>('[data-p=resume]')!.onclick = () => {
      wrap.remove();
      this.game.paused = false;
    };
    wrap.querySelector<HTMLButtonElement>('[data-p=quit]')!.onclick = () => {
      wrap.remove();
      this.game.paused = false;
      this.game.toHangar();
      this.showHangar();
    };
    this.root.append(wrap);
  }
}
