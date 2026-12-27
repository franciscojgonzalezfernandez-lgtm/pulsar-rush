import { load } from '../core/save';

/** Efectos de sonido sintetizados con WebAudio: sin archivos de audio. */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (load().muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

let fxNoise: AudioBuffer | null = null;
/** Ruido marrón (grave) en bucle: base de motores, explosiones y agua. */
function brown(c: AudioContext): AudioBuffer {
  if (!fxNoise) {
    fxNoise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = fxNoise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
  }
  return fxNoise;
}

/** Ráfaga de ruido filtrado con caída: golpes, estallidos, salpicaduras. */
function burst(freq: number, dur: number, vol: number, type: BiquadFilterType = 'lowpass', delay = 0, sweepTo?: number, white = false) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = white ? noise(c) : brown(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

let engineGain: GainNode | null = null;
let engineFilter: BiquadFilterNode | null = null;
let engineSub: OscillatorNode | null = null;
/** Rugido continuo del motor cohete: ruido grave filtrado más un subgrave. `power` 0..1. */
export function engineSound(power: number, speed = 0) {
  const c = ac();
  if (!c) {
    if (engineGain) engineGain.gain.value = 0;
    return;
  }
  if (!engineGain) {
    const src = c.createBufferSource();
    src.buffer = brown(c);
    src.loop = true;
    engineFilter = c.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 500;
    engineFilter.Q.value = 0.7;
    const hiss = c.createBufferSource();
    hiss.buffer = noise(c);
    hiss.loop = true;
    const hf = c.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.value = 2600;
    const hg = c.createGain();
    hg.gain.value = 0.12;
    engineSub = c.createOscillator();
    engineSub.type = 'sine';
    engineSub.frequency.value = 48;
    const sg = c.createGain();
    sg.gain.value = 0.5;
    engineGain = c.createGain();
    engineGain.gain.value = 0;
    src.connect(engineFilter).connect(engineGain);
    hiss.connect(hf).connect(hg).connect(engineGain);
    engineSub.connect(sg).connect(engineGain);
    engineGain.connect(c.destination);
    src.start();
    hiss.start();
    engineSub.start();
  }
  engineGain.gain.setTargetAtTime(power * 0.5, c.currentTime, power ? 0.04 : 0.12);
  engineFilter!.frequency.setTargetAtTime(420 + speed * 6, c.currentTime, 0.1);
  engineSub!.frequency.setTargetAtTime(44 + speed * 0.12, c.currentTime, 0.1);
}

/** Tintineo metálico de moneda: parciales agudos inarmónicos con caída rápida. */
function clink(pitch: number, vol: number, delay = 0) {
  for (const [mult, v, d] of [[1, 1, 0.22], [1.48, 0.6, 0.16], [2.76, 0.35, 0.1]]) tone(pitch * mult, d, 'sine', vol * v, undefined, delay);
  burst(7000, 0.03, vol * 0.5, 'highpass', delay, undefined, true);
}

/** Roce de papel moneda: dos chasquidos de ruido en banda media, sin tono. */
function rustle(freq: number, vol: number, delay = 0) {
  burst(freq, 0.035, vol, 'bandpass', delay, freq * 1.6, true);
  burst(freq * 0.6, 0.05, vol * 0.7, 'bandpass', delay + 0.022, freq * 0.4, true);
  burst(180, 0.05, vol * 0.5, 'lowpass', delay);
}

let combo = 0;
let comboAt = 0;

export const sfx = {
  /** Explosión: fogonazo, estruendo grave que cae y cola de escombros. `size` ~0.6..2. */
  explosion(size = 1) {
    const v = Math.min(1, 0.55 * size);
    burst(5200, 0.07, v * 0.9, 'highpass', 0, undefined, true);
    tone(95, 0.75 * size, 'sine', v, 28);
    burst(1800, 1.3 * size, v * 1.5, 'lowpass', 0.01, 110);
    burst(700, 0.5, v * 0.9, 'bandpass', 0.03);
    // Escombros que caen
    for (let i = 0; i < 6; i++) burst(1800 + Math.random() * 2600, 0.05, v * 0.25, 'bandpass', 0.25 + Math.random() * 0.9, undefined, true);
  },
  /** Billete a la banca: roce seco de papel; cada cobro seguido suena algo más agudo, como una racha. */
  coin() {
    const c = ac();
    if (!c) return;
    combo = c.currentTime - comboAt < 0.9 ? Math.min(combo + 1, 14) : 0;
    comboAt = c.currentTime;
    rustle(2600 + combo * 160, 0.16);
  },
  /** Cobro: fajo contado a máquina y timbre de caja. */
  buy() {
    for (let i = 0; i < 9; i++) rustle(2400 + Math.random() * 1400, 0.13, i * 0.038);
    tone(1568, 0.5, 'sine', 0.06, undefined, 0.36);
    tone(2349, 0.6, 'sine', 0.04, undefined, 0.36);
  },
  /** Encendido del cohete: golpe de ignición y soplido. */
  launch() {
    tone(70, 0.5, 'sine', 0.5, 35);
    burst(300, 1.1, 0.9, 'lowpass', 0, 2400);
    burst(4000, 0.5, 0.12, 'highpass', 0.02, undefined, true);
  },
  /** Bidón recogido: válvula y carga. */
  pickup() {
    burst(3000, 0.18, 0.12, 'bandpass', 0, 6000, true);
    tone(440, 0.12, 'sine', 0.1, 880);
    tone(880, 0.2, 'sine', 0.08, undefined, 0.1);
  },
  /** Rebote o salpicadura sobre la superficie. */
  hit() {
    tone(80, 0.2, 'sine', 0.4, 40);
    burst(2400, 0.45, 0.5, 'lowpass', 0, 500);
    burst(5000, 0.3, 0.06, 'highpass', 0.02, undefined, true);
  },
  /** Golpe seco contra roca o metal. */
  crash() {
    tone(110, 0.3, 'sine', 0.5, 45);
    burst(1500, 0.5, 0.9, 'lowpass', 0, 200);
    burst(3200, 0.08, 0.2, 'bandpass', 0, undefined, true);
  },
  /** Alarma de espacio aéreo. */
  alarm() {
    for (let i = 0; i < 3; i++) tone(880, 0.16, 'square', 0.05, 660, i * 0.24);
  },
  /** Tic de la ruleta y de los botones. */
  tick() {
    burst(3500, 0.025, 0.25, 'bandpass', 0, undefined, true);
    tone(1200, 0.02, 'sine', 0.05);
  },
  click() {
    burst(2500, 0.03, 0.18, 'bandpass', 0, undefined, true);
    tone(520, 0.04, 'sine', 0.06, 380);
  },
  /** Evolución del misil: llave neumática y acorde de metales. */
  evolve() {
    burst(1200, 0.25, 0.3, 'bandpass', 0, 3000);
    [57, 64, 69, 73].forEach((m, i) => {
      const c = ac();
      if (c) section(c, m, c.currentTime + 0.12 + i * 0.05, 0.5, 0.07, 'brass');
    });
  },
  /** Premio: fanfarria de metales, más larga cuanto mayor el premio. */
  win(level = 1) {
    const c = ac();
    if (!c) return;
    const notes = [60, 64, 67, 72, 76, 79].slice(0, 3 + Math.min(3, level));
    notes.forEach((m, i) => section(c, m, c.currentTime + i * 0.1, i === notes.length - 1 ? 0.9 : 0.14, 0.09, 'brass'));
    timpani(c, 36, c.currentTime + notes.length * 0.1 - 0.1, 0.35);
    for (let i = 0; i < 8; i++) rustle(2400 + i * 150, 0.1, 0.3 + i * 0.045);
  },
  lose() {
    const c = ac();
    if (!c) return;
    section(c, 50, c.currentTime, 0.5, 0.06, 'horn');
    section(c, 45, c.currentTime + 0.45, 0.9, 0.06, 'horn');
  },
};

/**
 * Banda sonora orquestal generada por código: tres temas originales, uno por temática.
 * Cuerdas, metales, trompas, timbales y caja sintetizados, con reverberación de sala.
 */
export type MusicTheme = 'land' | 'sea' | 'space';
type Note = [bar: number, step: number, midi: number, len: number];
interface Score {
  bpm: number;
  /** Por compás: nota del bajo y acorde. */
  chords: [number, number[]][];
  melody: Note[];
}

const SCORES: Record<MusicTheme, Score> = {
  // Marcha militar en re menor: caja, metales y cuerdas graves.
  land: {
    bpm: 108,
    chords: [[38, [62, 65, 69]], [38, [62, 65, 69]], [34, [58, 62, 65]], [36, [60, 64, 67]], [38, [62, 65, 69]], [41, [60, 65, 69]], [43, [58, 62, 67]], [45, [61, 64, 69]]],
    melody: [
      [0, 0, 62, 3], [0, 3, 62, 1], [0, 4, 65, 4], [0, 8, 69, 6], [0, 14, 67, 2],
      [1, 0, 65, 4], [1, 4, 62, 8], [1, 12, 64, 2], [1, 14, 65, 2],
      [2, 0, 70, 6], [2, 6, 69, 2], [2, 8, 65, 4], [2, 12, 62, 4],
      [3, 0, 64, 4], [3, 4, 67, 4], [3, 8, 72, 8],
      [4, 0, 74, 3], [4, 3, 74, 1], [4, 4, 72, 4], [4, 8, 69, 6], [4, 14, 70, 2],
      [5, 0, 72, 4], [5, 4, 69, 4], [5, 8, 65, 8],
      [6, 0, 67, 4], [6, 4, 70, 4], [6, 8, 74, 4], [6, 12, 70, 4],
      [7, 0, 69, 12], [7, 12, 69, 2], [7, 14, 69, 2],
    ],
  },
  // Épica naval, lenta y solemne, en sol menor: trompas y cuerdas amplias.
  sea: {
    bpm: 66,
    chords: [[43, [58, 62, 67]], [39, [58, 63, 67]], [34, [58, 62, 65]], [41, [57, 60, 65]], [43, [58, 62, 67]], [39, [58, 63, 67]], [36, [55, 60, 63]], [38, [57, 62, 66]]],
    melody: [
      [0, 0, 67, 8], [0, 8, 70, 8], [1, 0, 75, 12], [1, 12, 74, 4],
      [2, 0, 74, 8], [2, 8, 70, 4], [2, 12, 69, 4], [3, 0, 65, 16],
      [4, 0, 67, 4], [4, 4, 70, 4], [4, 8, 74, 8], [5, 0, 79, 10], [5, 10, 77, 2], [5, 12, 75, 4],
      [6, 0, 72, 8], [6, 8, 75, 4], [6, 12, 72, 4], [7, 0, 74, 8], [7, 8, 69, 8],
    ],
  },
  // Fanfarria sinfónica espacial en do mayor: metales brillantes sobre cuerdas en movimiento.
  space: {
    bpm: 126,
    chords: [[36, [60, 64, 67]], [33, [57, 60, 64]], [41, [60, 65, 69]], [43, [59, 62, 67]], [36, [60, 64, 67]], [40, [59, 64, 67]], [41, [60, 65, 69]], [43, [59, 62, 67]]],
    melody: [
      [0, 0, 60, 2], [0, 2, 64, 2], [0, 4, 67, 4], [0, 8, 72, 6], [0, 14, 71, 2],
      [1, 0, 69, 6], [1, 6, 72, 2], [1, 8, 76, 8],
      [2, 0, 77, 4], [2, 4, 76, 2], [2, 6, 74, 2], [2, 8, 72, 4], [2, 12, 69, 4],
      [3, 0, 71, 6], [3, 6, 74, 2], [3, 8, 79, 8],
      [4, 0, 79, 2], [4, 2, 76, 2], [4, 4, 72, 4], [4, 8, 76, 6], [4, 14, 77, 2],
      [5, 0, 79, 8], [5, 8, 76, 4], [5, 12, 71, 4],
      [6, 0, 72, 4], [6, 4, 77, 4], [6, 8, 81, 6], [6, 14, 79, 2],
      [7, 0, 79, 12], [7, 12, 74, 4],
    ],
  },
};

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
let bus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

/** Mezcla de la música: señal directa más una sala generada (ruido con caída exponencial). */
function musicBus(c: AudioContext): GainNode {
  if (bus) return bus;
  bus = c.createGain();
  bus.gain.value = 0.55;
  const comp = c.createDynamicsCompressor();
  bus.connect(comp).connect(c.destination);
  const len = Math.floor(c.sampleRate * 2.6);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  const hall = c.createConvolver();
  hall.buffer = ir;
  const wet = c.createGain();
  wet.gain.value = 0.4;
  bus.connect(hall).connect(wet).connect(comp);
  return bus;
}

function noise(c: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** Sección de cuerdas o metales: varias sierras desafinadas pasadas por un filtro con envolvente. */
function section(c: AudioContext, midi: number, t0: number, dur: number, vol: number, kind: 'strings' | 'brass' | 'horn' | 'low' | 'spicc') {
  const cfg = {
    strings: { voices: [-9, 0, 8], attack: 0.14, release: 0.35, cut: 2200, peak: 2600 },
    brass: { voices: [-5, 5], attack: 0.035, release: 0.18, cut: 900, peak: 3400 },
    horn: { voices: [-4, 4], attack: 0.09, release: 0.3, cut: 500, peak: 1300 },
    low: { voices: [-6, 6], attack: 0.05, release: 0.2, cut: 420, peak: 800 },
    spicc: { voices: [-7, 7], attack: 0.012, release: 0.08, cut: 1500, peak: 2600 },
  }[kind];
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(cfg.cut, t0);
  f.frequency.linearRampToValueAtTime(cfg.peak, t0 + cfg.attack * 1.5);
  f.frequency.linearRampToValueAtTime(cfg.cut * 1.3, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + cfg.attack);
  g.gain.setValueAtTime(vol * 0.85, t0 + Math.max(cfg.attack, dur - 0.02));
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur + cfg.release);
  f.connect(g).connect(musicBus(c));
  for (const cents of cfg.voices) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(midi);
    o.detune.value = cents;
    // Vibrato lento en las notas largas
    if (dur > 0.5 && kind !== 'low') {
      const lfo = c.createOscillator();
      const lg = c.createGain();
      lfo.frequency.value = 5.2;
      lg.gain.value = 6;
      lfo.connect(lg).connect(o.detune);
      lfo.start(t0);
      lfo.stop(t0 + dur + cfg.release);
    }
    o.connect(f);
    o.start(t0);
    o.stop(t0 + dur + cfg.release + 0.05);
  }
}

function timpani(c: AudioContext, midi: number, t0: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(hz(midi) * 1.6, t0);
  o.frequency.exponentialRampToValueAtTime(hz(midi), t0 + 0.06);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
  o.connect(g).connect(musicBus(c));
  o.start(t0);
  o.stop(t0 + 1);
  drum(c, t0, vol * 0.5, 300, 'lowpass', 0.12);
}

function drum(c: AudioContext, t0: number, vol: number, freq: number, type: BiquadFilterType, decay: number) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
  src.connect(f).connect(g).connect(musicBus(c));
  src.start(t0, Math.random() * 0.5, decay + 0.05);
}

const SNARE_MARCH = [1, 0, 0, 0.45, 1, 0, 0.6, 0.45, 1, 0, 0, 0.45, 1, 0, 0.7, 0.55];

function scheduleStep(c: AudioContext, theme: MusicTheme, step: number, t0: number, sd: number) {
  const sc = SCORES[theme];
  const bar = Math.floor(step / 16) % sc.chords.length;
  const st = step % 16;
  const [root, chord] = sc.chords[bar];
  // Segunda vuelta: la melodía sube de intensidad con cuerdas a la octava.
  const second = Math.floor(step / (16 * sc.chords.length)) % 2 === 1;
  for (const [b, s, midi, len] of sc.melody) {
    if (b !== bar || s !== st) continue;
    const dur = len * sd * 0.92;
    if (theme === 'sea') {
      section(c, midi - 12, t0, dur, 0.1, 'horn');
      section(c, midi, t0, dur, second ? 0.075 : 0.05, 'strings');
      if (second) section(c, midi + 12, t0, dur, 0.035, 'strings');
    } else {
      section(c, midi, t0, dur, theme === 'space' ? 0.085 : 0.075, 'brass');
      section(c, midi - 12, t0, dur, 0.06, 'horn');
      if (second) section(c, midi + 12, t0, dur, 0.035, 'strings');
    }
  }
  if (st === 0) {
    // Colchón de cuerdas y contrabajos durante todo el compás
    for (const n of chord) section(c, n, t0, sd * 15.5, theme === 'sea' ? 0.04 : 0.026, 'strings');
    section(c, root, t0, sd * 15.5, 0.09, 'low');
    timpani(c, root, t0, theme === 'sea' ? 0.22 : 0.3);
  }
  if (theme === 'land') {
    if (SNARE_MARCH[st]) drum(c, t0, 0.11 * SNARE_MARCH[st], 1800, 'highpass', 0.09);
    if (st % 2 === 0) section(c, root + 12, t0, sd * 0.9, 0.06, 'spicc');
    if (st === 8) timpani(c, root + 7, t0, 0.2);
    if (bar === 7 && st >= 12) timpani(c, root, t0, 0.14 + (st - 12) * 0.04);
  } else if (theme === 'sea') {
    // Arpegio suave de cuerdas, como olas
    if (st % 2 === 0) section(c, chord[(st / 2) % 3] + (st % 8 >= 4 ? 12 : 0), t0, sd * 1.8, 0.022, 'spicc');
    if (bar % 4 === 3 && st >= 12) timpani(c, root, t0, 0.08 + (st - 12) * 0.03);
  } else {
    // Cuerdas en semicorcheas y percusión de fanfarria
    section(c, chord[[0, 1, 2, 1][st % 4]] + 12, t0, sd * 0.8, 0.02, 'spicc');
    if (st % 4 === 0) section(c, root + 12, t0, sd * 1.6, 0.05, 'low');
    if (st === 6 || st === 8) timpani(c, root + (st === 6 ? 7 : 0), t0, 0.2);
    if (st === 4 || st === 12) drum(c, t0, 0.07, 1800, 'highpass', 0.1);
    if (bar % 4 === 0 && st === 0) drum(c, t0, 0.07, 6000, 'highpass', 1.4);
  }
}

let timer: number | undefined;
let step = 0;
let nextTime = 0;
let theme: MusicTheme = 'land';

export const music = {
  setTheme(next: MusicTheme) {
    if (next === theme) return;
    theme = next;
    step = 0;
  },
  start() {
    if (timer !== undefined) return;
    timer = window.setInterval(() => {
      const c = ac();
      if (!c || document.hidden) return;
      const sd = 60 / SCORES[theme].bpm / 4;
      if (nextTime < c.currentTime) nextTime = c.currentTime + 0.08;
      while (nextTime < c.currentTime + 0.35) {
        scheduleStep(c, theme, step, nextTime, sd);
        nextTime += sd;
        step++;
      }
    }, 90);
  },
  stop() {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
  },
};
