import { applyGate, type Gate } from './gates';
import { basePower } from './economy';
import { makeRng, type Rng } from './rng';

export interface GateRow {
  kind: 'gates';
  left: Gate;
  right: Gate;
}
export interface BlockRow {
  kind: 'blocks';
  /** HP por columna; 0 = hueco */
  hp: number[];
}
export type Row = GateRow | BlockRow;

export interface Stage {
  stage: number;
  rows: Row[];
  coreHp: number;
}

function goodGate(rng: Rng, e: number, allowMul: boolean): Gate {
  const r = rng.next();
  if (allowMul && r < 0.22) return { kind: 'mul', value: rng.chance(0.2) ? 3 : 2 };
  if (r < 0.34) return { kind: 'rate', value: rng.pick([10, 15, 20]) };
  return { kind: 'add', value: Math.max(2, Math.round(e * rng.range(0.3, 0.8))) };
}

function badGate(rng: Rng, e: number): Gate {
  if (rng.chance(0.25)) return { kind: 'div', value: 2 };
  return { kind: 'add', value: -Math.max(1, Math.round(e * rng.range(0.15, 0.45))) };
}

export function generateStage(stage: number, cols = 5): Stage {
  const rng = makeRng(stage * 7919 + 13);
  const rows: Row[] = [];
  const count = 10 + Math.min(stage, 6);
  let e = basePower(stage);

  for (let i = 0; i < count; i++) {
    if (i % 3 === 2) {
      const hp: number[] = [];
      const gaps = rng.int(0, 2);
      for (let c = 0; c < cols; c++) hp.push(Math.max(1, Math.round(e * rng.range(1.2, 3.5))));
      for (let g = 0; g < gaps; g++) hp[rng.int(0, cols - 1)] = 0;
      // Siempre hay una columna asequible.
      const easy = rng.int(0, cols - 1);
      if (hp[easy] > 0) hp[easy] = Math.max(1, Math.round(e * 0.8));
      rows.push({ kind: 'blocks', hp });
      continue;
    }
    const r = rng.next();
    let a: Gate;
    let b: Gate;
    if (i === 0 || r < 0.6) {
      a = goodGate(rng, e, i > 0);
      b = badGate(rng, e);
    } else if (r < 0.85) {
      a = goodGate(rng, e, true);
      b = goodGate(rng, e, false);
    } else {
      a = badGate(rng, e);
      b = badGate(rng, e);
    }
    const [left, right] = rng.chance(0.5) ? [a, b] : [b, a];
    rows.push({ kind: 'gates', left, right });
    const best = Math.max(applyGate(e, left), applyGate(e, right));
    e = Math.max(1, Math.round(best * 0.85));
  }
  return { stage, rows, coreHp: Math.round(e * 40) };
}
