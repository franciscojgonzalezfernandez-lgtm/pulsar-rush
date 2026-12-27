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

let engineGain: GainNode | null = null;
let engineOsc: OscillatorNode | null = null;
/** Rugido continuo del motor: `power` 0..1. */
export function engineSound(power: number, speed = 0) {
  const c = ac();
  if (!c) {
    if (engineGain) engineGain.gain.value = 0;
    return;
  }
  if (!engineGain) {
    engineOsc = c.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = c.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(c.destination);
    engineOsc.start();
  }
  engineGain.gain.setTargetAtTime(power * 0.07, c.currentTime, 0.05);
  engineOsc!.frequency.setTargetAtTime(55 + speed * 0.5, c.currentTime, 0.1);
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

/**
 * Música generativa propia: un bajo y un arpegio secuenciados con WebAudio.
 * No usa archivos ni melodías ajenas.
 */
const BASS = [110, 110, 87.31, 87.31, 130.81, 130.81, 98, 98];
const ARP = [0, 7, 12, 15, 12, 7, 19, 12];
let timer: number | undefined;
let step = 0;
let nextTime = 0;

function note(c: AudioContext, freq: number, t0: number, dur: number, type: OscillatorType, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const music = {
  start() {
    if (timer !== undefined) return;
    const stepDur = 0.16;
    timer = window.setInterval(() => {
      const c = ac();
      if (!c || document.hidden) return;
      if (nextTime < c.currentTime) nextTime = c.currentTime + 0.05;
      while (nextTime < c.currentTime + 0.3) {
        const bar = Math.floor(step / 8) % BASS.length;
        const root = BASS[bar];
        if (step % 4 === 0) note(c, root, nextTime, 0.5, 'sawtooth', 0.035);
        note(c, root * 2 * Math.pow(2, ARP[step % 8] / 12), nextTime, 0.14, 'square', 0.012);
        if (step % 8 === 4) note(c, root * 4, nextTime, 0.3, 'triangle', 0.02);
        nextTime += stepDur;
        step++;
      }
    }, 80);
  },
  stop() {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
  },
};
