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

export const sfx = {
  shoot: () => tone(880, 0.06, 'square', 0.015, 440),
  hit: () => tone(220, 0.05, 'triangle', 0.04, 160),
  breakBlock: () => tone(320, 0.18, 'sawtooth', 0.06, 60),
  gateGood: () => {
    tone(523, 0.1, 'triangle', 0.09);
    tone(784, 0.14, 'triangle', 0.09, undefined, 0.07);
  },
  gateBad: () => tone(200, 0.25, 'sawtooth', 0.07, 70),
  crash: () => tone(120, 0.35, 'sawtooth', 0.1, 40),
  evolve: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, undefined, i * 0.07)),
  click: () => tone(660, 0.05, 'square', 0.04),
  buy: () => {
    tone(700, 0.08, 'square', 0.05);
    tone(1050, 0.12, 'square', 0.05, undefined, 0.06);
  },
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, undefined, i * 0.09)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.06, undefined, i * 0.12)),
};
