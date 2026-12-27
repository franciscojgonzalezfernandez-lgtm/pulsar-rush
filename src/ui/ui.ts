import {
  AD_BAR,
  BONUS_LEVEL,
  BONUS_WORLD_GEMS,
  BOOST_RUNS,
  CRATE_COOLDOWN_MS,
  MAX_LEVEL,
  UPGRADE_IDS,
  crateCash,
  finishDistance,
  fmt,
  incomeMult,
  barMult,
  barPosFor,
  rollAdMult,
  upgradeCost,
  worldMult,
  type UpgradeId,
} from '../core/economy';
import { generateCourse } from '../core/course';
import { lang, t } from '../core/i18n';
import { AIRSPACE_GRACE } from '../core/physics';
import { FREE_CASH_PER_DAY, advanceWorld, load, persist, switchWorld } from '../core/save';
import { SKINS, TIER_NAMES, VERTICAL_LEVEL, tierFor, worldFor } from '../core/worlds';
import type { FlightSummary, Game, HudData } from '../game/game';
import { ads } from '../services/ads';
import { music, sfx } from '../services/audio';
import { purchases } from '../services/purchases';
import { SVG, ic, type IconName } from './icons';

const ICONS: Record<UpgradeId, IconName> = { engine: 'engine', fuel: 'fuel', income: 'income' };
const CLS: Record<UpgradeId, string> = { engine: 'e', fuel: 'f', income: 'i' };
const PACKS = [
  { id: 'cash_s', mult: 2500, price: '0,99 €' },
  { id: 'cash_m', mult: 9000, price: '2,99 €' },
  { id: 'cash_l', mult: 30000, price: '6,99 €' },
];
const GEM_PACKS = [
  { id: 'gems_s', gems: 80, price: '1,99 €' },
  { id: 'gems_m', gems: 250, price: '4,99 €' },
  { id: 'gems_l', gems: 700, price: '9,99 €' },
];
const BAR_COLORS: Record<number, string> = { 2: '#a8392f', 3: '#c9812a', 6: '#b9a52c', 10: '#2fa866' };
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

const h = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild as HTMLElement;
};
const coinHtml = () => ic('coin', 'coin');

/** Interfaz en HTML sobre el lienzo 3D: hangar, HUD de vuelo, resultados, ruleta, tienda y pausa. */
export class UI {
  private root = document.getElementById('ui')!;
  private game!: Game;
  private hangar!: HTMLElement;
  private hud!: HTMLElement;
  private els: Record<string, HTMLElement> = {};
  private shownCash = 0;
  private cashAnim = 0;
  private targetCounts = new Map<number, number>();

  attach(game: Game) {
    this.game = game;
    this.build();
    this.shownCash = load().cash;
    this.showHangar();
  }

  private build() {
    this.root.innerHTML = '';
    const top = h(`<div class="top">
      <div class="cash glass" data-k="bank">${coinHtml()}<span data-k="cash">0</span></div>
      <button class="cash gems glass" data-k="gembank">${ic('gem', 'coin')}<span data-k="gems">0</span></button>
      <button class="icon glass nav" data-k="prev">${SVG.prev}</button>
      <div class="pill glass" data-k="world"></div>
      <button class="icon glass nav" data-k="next">${SVG.next}</button>
      <div class="spacer"></div>
      <button class="icon glass" data-k="pause">${SVG.pause}</button>
      <button class="icon glass" data-k="mute"></button>
    </div>`);
    const progress = h(`<div class="progress glass">
      <div class="row"><span data-k="dist">0 m</span><span class="fin">${ic('flag', 'mini')}<span data-k="finish"></span></span></div>
      <div class="track"><i data-k="bar" style="width:0%"></i><b data-k="bestmark" style="left:0%"><em>${t.recordMark}</em></b><u></u></div>
    </div>`);
    this.hangar = h(`<div id="hangar">
      <div class="side">
        <div>
          <button class="chip glass" data-k="shop">${ic('shop')}<span>${t.shop}</span></button>
          <button class="chip glass go" data-k="boost"></button>
        </div>
        <div>
          <button class="chip glass pink" data-k="crate"></button>
          <button class="chip glass" data-k="noads"></button>
        </div>
      </div>
      <div class="title">PULSAR RUSH</div>
      <div class="tier" data-k="tier"></div>
      <div class="status" data-k="status"></div>
      <div class="launch"><div class="big">${t.hold}</div><div class="sub" data-k="sub">${t.holdSub}</div></div>
      <div class="upgrades" data-k="upgrades"></div>
    </div>`);
    this.hud = h(`<div id="hud" class="hidden">
      <div class="airspace hidden" data-k="airspace"><div class="msg">${t.airspace}</div><div class="count" data-k="aircount">4</div><div class="sub">${t.airspaceBack}</div><div class="airbar"><i data-k="airfill"></i></div></div>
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
    this.root.append(top, progress, this.hangar, this.hud, h('<div class="vignette" data-k="vignette"></div>'));
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (this.els[e.dataset.k!] = e));

    this.els.mute.onclick = () => {
      const s = load();
      s.muted = !s.muted;
      persist();
      this.paintTop();
      sfx.click();
    };
    this.els.pause.onclick = () => this.pause();
    this.els.shop.onclick = () => this.openShop();
    this.els.gembank.onclick = () => this.openShop();
    this.els.noads.onclick = () => this.openNoAds();
    this.els.crate.onclick = () => this.openCrate();
    this.els.prev.onclick = () => this.goWorld(-1);
    this.els.next.onclick = () => this.goWorld(1);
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

  // ---------- dinero ----------

  /** Anima el contador hasta el dinero real. */
  private syncCash(delay = 0) {
    const to = load().cash;
    const from = this.shownCash;
    if (from === to) {
      this.els.cash.textContent = fmt(to);
      return;
    }
    const id = ++this.cashAnim;
    const t0 = performance.now() + delay;
    const tick = (now: number) => {
      if (id !== this.cashAnim) return;
      const k = Math.max(0, Math.min(1, (now - t0) / 500));
      this.shownCash = from + (to - from) * k;
      this.els.cash.textContent = fmt(this.shownCash);
      if (k < 1) requestAnimationFrame(tick);
      else this.shownCash = to;
    };
    requestAnimationFrame(tick);
  }

  /** Monedas que vuelan desde un punto de la pantalla hasta la banca. */
  private flyCoins(x: number, y: number, count: number) {
    const bank = this.els.bank.getBoundingClientRect();
    const tx = bank.left + 18;
    const ty = bank.top + bank.height / 2;
    for (let i = 0; i < count; i++) {
      const c = h(coinHtml());
      c.classList.add('fly');
      document.body.append(c);
      const sx = x + (Math.random() - 0.5) * 70;
      const sy = y + (Math.random() - 0.5) * 50;
      const midX = (sx + tx) / 2 + (Math.random() - 0.5) * 120;
      const midY = Math.min(sy, ty) - 40 - Math.random() * 60;
      const anim = c.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 0 },
          { transform: `translate(${sx}px, ${sy}px) scale(1.1)`, opacity: 1, offset: 0.18 },
          { transform: `translate(${midX}px, ${midY}px) scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.45)`, opacity: 1 },
        ],
        { duration: 620 + i * 55, delay: i * 35, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' },
      );
      anim.onfinish = () => {
        c.remove();
        this.els.bank.classList.remove('bump');
        void this.els.bank.offsetWidth;
        this.els.bank.classList.add('bump');
        if (i % 2 === 0) sfx.coin();
      };
    }
    this.syncCash(600);
  }

  /** Dinero cobrado en pleno vuelo al destruir un objetivo. */
  onCash(amount: number, x: number, y: number) {
    const el = h(`<div class="pop">+${fmt(amount)}</div>`);
    el.style.left = `${Math.max(50, Math.min(window.innerWidth - 50, x))}px`;
    el.style.top = `${Math.max(120, y - 30)}px`;
    document.body.append(el);
    window.setTimeout(() => el.remove(), 1000);
    this.flyCoins(x, y, 5);
  }

  // ---------- pintado ----------

  private targetsLeft(level: number): number {
    let total = this.targetCounts.get(level);
    if (total === undefined) {
      total = generateCourse(level).items.filter((i) => i.kind === 'target').length;
      this.targetCounts.set(level, total);
    }
    return total - load().destroyed.length;
  }

  private paintTop() {
    const s = load();
    this.syncCash();
    this.els.world.textContent = s.level === BONUS_LEVEL ? worldFor(s.level).name[lang] : `${s.level} · ${worldFor(s.level).name[lang]}`;
    this.els.gems.textContent = String(s.gems);
    this.els.sub.textContent = s.level === VERTICAL_LEVEL ? t.holdVertical : t.holdSub;
    this.els.mute.innerHTML = s.muted ? SVG.mute : SVG.sound;
    const fin = finishDistance(s.level);
    this.els.finish.textContent = `${fin} m`;
    this.els.bestmark.style.left = `${Math.min(100, (s.best / fin) * 100)}%`;
    this.els.bestmark.classList.toggle('hidden', s.best < 30);
    document.documentElement.style.setProperty('--c1', '#' + worldFor(s.level).ui.toString(16).padStart(6, '0'));
    document.documentElement.style.setProperty('--c2', '#' + worldFor(s.level).ui2.toString(16).padStart(6, '0'));
  }

  private paintHangar() {
    const s = load();
    this.paintTop();
    const worlds = this.worldList();
    const at = worlds.indexOf(s.level);
    this.els.prev.classList.toggle('hidden', worlds.length < 2);
    this.els.next.classList.toggle('hidden', worlds.length < 2);
    this.els.gembank.classList.remove('hidden');
    (this.els.prev as HTMLButtonElement).disabled = at <= 0;
    (this.els.next as HTMLButtonElement).disabled = at >= worlds.length - 1;
    this.els.dist.textContent = `${t.best} ${s.best} m`;
    this.els.bar.style.width = `${Math.min(100, (s.best / finishDistance(s.level)) * 100)}%`;
    this.els.tier.textContent = TIER_NAMES[tierFor(s.upgrades)][lang];
    const cleared = s.level < s.maxLevel && s.level !== BONUS_LEVEL;
    this.els.status.innerHTML = `${cleared ? `<b>${t.cleared}</b> · ` : ''}${this.targetsLeft(s.level)} ${t.targetsLeft}`;
    this.els.boost.innerHTML = `${ic('boost')}<span>${s.boostRuns > 0 ? `×2 · ${s.boostRuns} ${t.flights}` : t.boost}</span>`;
    this.els.noads.innerHTML = `${ic('noads')}<span>${s.noAds ? t.noAdsOn : t.noAds}</span>`;
    this.paintCrate();
    const box = this.els.upgrades;
    box.innerHTML = '';
    for (const id of UPGRADE_IDS) {
      const lvl = s.upgrades[id];
      const maxed = lvl >= MAX_LEVEL;
      const cost = upgradeCost(id, lvl, s.level);
      const pips = Array.from({ length: 6 }, (_, i) => `<i class="${i < lvl % 6 || (lvl > 0 && lvl % 6 === 0) ? 'on' : ''}"></i>`).join('');
      const card = h(`<div class="card glass ${CLS[id]}">
        <div class="name">${t[id]}</div>
        <div class="ico">${ic(ICONS[id])}</div>
        <div class="lvl">${t.level} ${lvl + 1}</div>
        <div class="pips">${pips}</div>
        <button class="cost" ${maxed || s.cash < cost ? 'disabled' : ''}>${maxed ? t.max : coinHtml() + fmt(cost)}</button>
      </div>`);
      card.querySelector('button')!.onclick = () => this.buy(id);
      box.append(card);
    }
  }

  private paintCrate() {
    if (!this.els.crate) return;
    const left = load().crateAt - Date.now();
    let label = t.crateReady;
    if (left > 0) {
      const m = Math.floor(left / 60000);
      const sec = Math.floor((left % 60000) / 1000);
      label = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }
    const span = this.els.crate.querySelector('span');
    if (span) span.textContent = label;
    else this.els.crate.innerHTML = `${ic('crate')}<span>${label}</span>`;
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

  /** Mundos a los que se puede ir: los desbloqueados y, si se compró, el último mundo. */
  private worldList(): number[] {
    const s = load();
    const list = Array.from({ length: s.maxLevel }, (_, i) => i + 1);
    if (s.bonusWorld) list.push(BONUS_LEVEL);
    return list;
  }

  private goWorld(dir: number) {
    const s = load();
    const worlds = this.worldList();
    const to = worlds[worlds.indexOf(s.level) + dir];
    if (to === undefined) return;
    switchWorld(s, to);
    persist();
    sfx.click();
    this.game.loadWorld();
    music.setTheme(worldFor(s.level).kind);
    this.paintHangar();
  }

  // ---------- estados ----------

  showHangar() {
    this.hangar.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.els.pause.classList.add('hidden');
    this.els.vignette.style.opacity = '0';
    this.paintHangar();
  }

  onLaunch() {
    music.setTheme(worldFor(load().level).kind);
    music.start();
    this.hangar.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.els.pause.classList.remove('hidden');
    this.els.prev.classList.add('hidden');
    this.els.next.classList.add('hidden');
    this.els.gembank.classList.add('hidden');
    this.els.airspace.classList.add('hidden');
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
    const out = d.airspace !== null;
    this.els.airspace.classList.toggle('hidden', !out);
    this.els.vignette.style.opacity = out ? '1' : '0';
    if (out) {
      this.els.aircount.textContent = String(Math.ceil(d.airspace!));
      this.els.airfill.style.width = `${(d.airspace! / AIRSPACE_GRACE) * 100}%`;
    }
  }

  toast(key: string, tone: 'good' | 'bad' | 'cash', parent: HTMLElement = this.els.toasts) {
    const text = (t as Record<string, string>)[key] ?? key;
    const el = h(`<div class="toast ${tone}">${text}</div>`);
    if (parent === this.hangar) el.style.cssText = 'position:absolute;left:0;right:0;top:34%;text-align:center';
    parent.append(el);
    window.setTimeout(() => el.remove(), 1300);
  }

  onEnd(r: FlightSummary) {
    const s = load();
    this.els.airspace.classList.add('hidden');
    this.els.vignette.style.opacity = '0';
    const clearedNow = r.finished && !r.replay;
    let total = r.cash + r.targetCash;
    const mult = incomeMult(s.upgrades.income) * (r.boosted ? 2 : 1);
    const maxMult = Math.max(...AD_BAR.map((b) => b.mult));
    const segs = AD_BAR.map((b) => `<i style="flex:${b.width};background:${BAR_COLORS[b.mult]}">×${b.mult}</i>`).join('');
    const title = clearedNow ? t.worldCleared : r.lost ? t.airspaceLost : t.flightReward;
    const wrap = h(`<div class="overlay"><div class="panel glass reward">
      <div class="kicker">${t.world} ${r.level === BONUS_LEVEL ? '' : r.level} · ${worldFor(r.level).name[lang]}</div>
      <h2 class="${r.finished ? 'win' : ''}">${title}</h2>
      <div class="line"><span>${t.distance}</span><span>${Math.round(r.distance)} m${r.record ? `<em class="tag">${t.newRecord}</em>` : ''}</span></div>
      <div class="line"><span>${t.multiplier}</span><span>×${mult.toFixed(2)}</span></div>
      <div class="incomebox"><small>${t.cashDistance}</small><b>${coinHtml()}${fmt(r.cash)}</b></div>
      ${r.targetCash > 0 ? `<div class="targetbox"><small>${t.boom}</small><b><span class="reticle"></span>+${coinHtml()}${fmt(r.targetCash)}</b></div>` : ''}
      <div class="line total"><span>${t.total}</span><span class="gold" data-r="box">${coinHtml()}<span data-r="total">0</span></span></div>
      ${clearedNow ? `<div class="note">${t.newRocket}</div>` : ''}
      <div class="meter" data-r="meter">
        <div class="cursor" data-r="cursor"></div>
        <div class="segs">${segs}</div>
        <div class="hint">${t.stopBar}</div>
      </div>
      <div class="upto" data-r="upto">${coinHtml()}${fmt(total)} → ${coinHtml()}<b>${fmt(total * maxMult)}</b></div>
      <button class="btn ok" data-r="ad">${ic('ad', 'mini')}${t.watchFor} <b>×2 – ×${maxMult}</b><span data-r="live" hidden></span></button>
      <button class="btn ${clearedNow ? 'pink' : 'ghost'}" data-r="ok">${clearedNow ? t.nextWorld : t.cont}</button>
    </div></div>`);
    const q = <T extends HTMLElement>(k: string) => wrap.querySelector<T>(`[data-r=${k}]`)!;
    const totalEl = q('total');
    const box = q('box');
    const count = (from: number, to: number) => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / 700);
        totalEl.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const billsFromBox = (n: number) => {
      const b = box.getBoundingClientRect();
      this.flyCoins(b.left + b.width / 2, b.top + b.height / 2, n);
    };
    count(0, total);
    this.root.append(wrap);
    // El dinero del vuelo viaja a la banca nada más mostrarse.
    window.setTimeout(() => billsFromBox(10), 750);

    // Medidor: el cursor recorre la barra de lado a lado hasta que se pulsa el anuncio.
    const cursor = q('cursor');
    const live = q('live');
    const adBtn = q<HTMLButtonElement>('ad');
    let pos = 0;
    let running = true;
    let lastMult = 0;
    const t0 = performance.now();
    const move = (now: number) => {
      if (!running || !wrap.isConnected) return;
      const ph = (((now - t0) / 1150) % 2 + 2) % 2;
      pos = ph < 1 ? ph : 2 - ph;
      cursor.style.left = `${pos * 100}%`;
      const m = barMult(pos);
      if (m !== lastMult) {
        lastMult = m;
        live.textContent = `×${m}`;
        live.style.color = m >= 6 ? '#fff36b' : '';
      }
      requestAnimationFrame(move);
    };
    requestAnimationFrame(move);

    adBtn.onclick = async () => {
      if (adBtn.disabled) return;
      adBtn.disabled = true;
      if (!(await ads.showRewarded())) {
        adBtn.disabled = false;
        return;
      }
      // El premio se sortea: no depende de cuándo se pulse.
      const m = rollAdMult(Math.random());
      const stop = barPosFor(m, Math.random());
      running = false;
      s.cash += total * (m - 1);
      persist();
      adBtn.remove();
      // El cursor da unas pasadas frenando hasta el tramo sorteado.
      const from = pos;
      const path = 2 + (stop - from);
      const t1 = performance.now();
      let lastTick = -1;
      const settle = (now: number) => {
        if (!wrap.isConnected) return;
        const k = Math.min(1, (now - t1) / 2200);
        const u = from + path * (1 - Math.pow(1 - k, 3));
        const ph = ((u % 2) + 2) % 2;
        const p = ph < 1 ? ph : 2 - ph;
        cursor.style.left = `${p * 100}%`;
        const seg = barMult(p);
        if (seg !== lastTick) {
          lastTick = seg;
          sfx.tick();
        }
        if (k < 1) return requestAnimationFrame(settle);
        cursor.style.left = `${stop * 100}%`;
        q('meter').classList.add('locked');
        count(total, total * m);
        total *= m;
        q('upto').innerHTML = `<b class="won">×${m}</b>`;
        sfx.win(m >= 10 ? 3 : m >= 6 ? 2 : m >= 3 ? 1 : 0);
        window.setTimeout(() => billsFromBox(8 + m * 2), 400);
      };
      requestAnimationFrame(settle);
    };
    q<HTMLButtonElement>('ok').onclick = async () => {
      sfx.click();
      running = false;
      wrap.remove();
      await ads.maybeInterstitial();
      if (clearedNow) {
        // Mundo nuevo con misil nuevo; el anterior queda guardado para volver.
        advanceWorld(s);
        persist();
        this.game.loadWorld();
        music.setTheme(worldFor(s.level).kind);
      } else {
        this.game.toHangar();
      }
      this.showHangar();
    };
    if (!r.finished && r.targetCash <= 0) sfx.lose();
  }

  // ---------- paneles ----------

  private modal(title: string, body: string) {
    const wrap = h(`<div class="overlay"><div class="panelwrap"><div class="panel glass">
      <h2>${title}</h2>${body}</div><button class="icon glass close">${SVG.close}</button></div></div>`);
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
    const swatch = (k: { hull: number; nose: number; band: number }) =>
      `<span class="swatch" style="background:linear-gradient(90deg, ${hex(k.nose)} 0 22%, ${hex(k.hull)} 22% 46%, ${hex(k.band)} 46% 54%, ${hex(k.hull)} 54% 100%)"></span>`;
    const skinBtn = (id: string, gems: number) => {
      const owned = id === '' || s.skins.includes(id);
      if (s.skin === id) return `<button class="btn" disabled>${t.inUse}</button>`;
      return owned ? `<button class="btn ok" data-skin="${id}">${t.use}</button>` : `<button class="btn pink" data-skin="${id}">${ic('gem', 'mini')}${gems}</button>`;
    };
    const wrap = this.modal(
      t.shop,
      `<div class="sect">${t.gems} · ${ic('gem', 'coin')}<b data-p="gemcount">${s.gems}</b></div>
       <div class="shopgrid three">${GEM_PACKS.map((p) => `<div class="pack">${ic('gem')}<b class="gemtxt">${p.gems}</b><button class="btn" data-p="${p.id}">${p.price}</button></div>`).join('')}</div>
       <div class="note">${t.gemsDesc}</div>
       <div class="sect">${t.skins}</div>
       <div class="skinlist">
         <div class="skin">${swatch(worldFor(s.level))}<b>${t.skinDefault}</b>${skinBtn('', 0)}</div>
         ${SKINS.map((k) => `<div class="skin">${swatch(k)}<b>${k.name[lang]}</b>${skinBtn(k.id, k.gems)}</div>`).join('')}
       </div>
       <div class="sect">${t.bonusWorld}</div>
       <div class="pack wide">${ic(s.bonusWorld ? 'flag' : 'lock')}<b class="plain">${worldFor(BONUS_LEVEL).name[lang]}</b><button class="btn pink" data-p="bonus" ${s.bonusWorld ? 'disabled' : ''}>${s.bonusWorld ? t.unlocked : ic('gem', 'mini') + BONUS_WORLD_GEMS}</button></div>
       <div class="sect">${t.cashPacks}</div>
       <div class="pack wide">${ic('boost')}<b>${fmt(free)}</b><button class="btn ok" data-p="free">${ic('ad', 'mini')}${t.free} ${s.freeCashLeft}/${FREE_CASH_PER_DAY}</button></div>
       <div class="shopgrid" style="margin-top:8px">${PACKS.map((p, i) => `<div class="pack">${ic(i === 0 ? 'coin' : i === 1 ? 'income' : 'shop')}<b>${fmt(p.mult * wm)}</b><button class="btn" data-p="${p.id}">${p.price}</button></div>`).join('')}
       <div class="pack">${ic('noads')}<b class="plain">${t.noAds}</b><button class="btn pink" data-p="noads" ${s.noAds ? 'disabled' : ''}>${s.noAds ? t.noAdsOn : '3,99 €'}</button></div></div>
       <button class="btn ghost" data-p="restore">${t.restore}</button>
       <div class="note">${t.simulated}</div>`,
    );
    wrap.querySelector<HTMLButtonElement>('[data-p=restore]')!.onclick = async () => {
      const ok = await purchases.restore();
      this.toast(ok ? 'restored' : 'nothingToRestore', ok ? 'good' : 'bad', this.hangar);
      if (ok) reopen();
    };
    const reopen = () => {
      const top = wrap.querySelector('.panel')!.scrollTop;
      wrap.remove();
      this.paintTop();
      this.openShop();
      this.root.querySelector('.overlay:last-of-type .panel')!.scrollTop = top;
    };
    const lacking = (btn: HTMLElement) => {
      this.toast('needGems', 'bad', this.hangar);
      wrap.querySelector('.panel')!.scrollTop = 0;
      btn.blur();
    };
    for (const p of GEM_PACKS) {
      wrap.querySelector<HTMLButtonElement>(`[data-p=${p.id}]`)!.onclick = async () => {
        if (!(await purchases.buyGems(p.id))) return;
        s.gems += p.gems;
        persist();
        sfx.buy();
        reopen();
      };
    }
    wrap.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.skin!;
        const skin = SKINS.find((k) => k.id === id);
        if (skin && !s.skins.includes(id)) {
          if (s.gems < skin.gems) return lacking(btn);
          s.gems -= skin.gems;
          s.skins.push(id);
          sfx.buy();
        } else sfx.click();
        s.skin = id;
        persist();
        this.game.refreshRocket();
        reopen();
      };
    });
    const bonusBtn = wrap.querySelector<HTMLButtonElement>('[data-p=bonus]')!;
    bonusBtn.onclick = () => {
      if (s.gems < BONUS_WORLD_GEMS) return lacking(bonusBtn);
      s.gems -= BONUS_WORLD_GEMS;
      s.bonusWorld = true;
      persist();
      sfx.win(3);
      reopen();
    };
    const grant = (amount: number, from: HTMLElement) => {
      s.cash += amount;
      persist();
      sfx.buy();
      const b = from.getBoundingClientRect();
      this.flyCoins(b.left + b.width / 2, b.top, 10);
    };
    const freeBtn = wrap.querySelector<HTMLButtonElement>('[data-p=free]')!;
    freeBtn.disabled = s.freeCashLeft <= 0;
    freeBtn.onclick = async () => {
      if (s.freeCashLeft <= 0 || !(await ads.showRewarded())) return;
      s.freeCashLeft--;
      grant(free, freeBtn);
      freeBtn.innerHTML = `${ic('ad', 'mini')}${t.free} ${s.freeCashLeft}/${FREE_CASH_PER_DAY}`;
      freeBtn.disabled = s.freeCashLeft <= 0;
    };
    for (const p of PACKS) {
      const btn = wrap.querySelector<HTMLButtonElement>(`[data-p=${p.id}]`)!;
      btn.onclick = async () => {
        if (await purchases.buyCashPack(p.id)) grant(Math.round(p.mult * wm), btn);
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
      t.noAds,
      `<div class="bigicon">${ic('noads')}</div>
       <div class="note" style="font-size:12px">${t.noAdsDesc}</div>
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
      t.crateTitle,
      `<div class="bigicon">${ic('crate')}</div>
       <div class="totalbox"><small>${t.total}</small><b>${coinHtml()}${fmt(amount)}</b></div>
       <button class="btn ok" data-p="x2">${ic('ad', 'mini')}${t.watch}  ×2</button>
       <button class="btn ghost" data-p="claim">${t.claim}</button>`,
    );
    const claim = (mult: number) => {
      s.cash += amount * mult;
      s.crateAt = Date.now() + CRATE_COOLDOWN_MS;
      persist();
      sfx.buy();
      const b = wrap.querySelector('.totalbox')!.getBoundingClientRect();
      wrap.remove();
      this.els.crate.innerHTML = '';
      this.paintHangar();
      this.flyCoins(b.left + b.width / 2, b.top + b.height / 2, 12);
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
