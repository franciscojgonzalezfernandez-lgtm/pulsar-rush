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
  /** Velocidad de vaivén lateral (rad/s); 0 o ausente = fila fija. */
  drift?: number;
}
export type Row = GateRow | BlockRow;

export interface Stage {
  stage: number;
  rows: Row[];
  coreHp: number;
}

function goodGate(rng: Rng, e: number, allowMul: boolean): Gate {
  const r = rng.next();
  if (allowMul && r < 0.3) return { kind: 'mul', value: rng.chance(0.3) ? 2 : 1.5 };
  if (r < 0.42) return { kind: 'rate', value: rng.pick([10, 15, 20]) };
  return { kind: 'add', value: Math.max(2, Math.round(e * rng.range(0.08, 0.22))), step: Math.max(1, Math.round(e * 0.01)) };
}

function badGate(rng: Rng, e: number): Gate {
  if (rng.chance(0.25)) return { kind: 'div', value: 2 };
  return { kind: 'add', value: -Math.max(1, Math.round(e * rng.range(0.1, 0.3))), step: Math.max(1, Math.round(e * 0.01)) };
}

const CORE_SLOPE = 0.3;

export function generateStage(stage: number, cols = 5): Stage {
  const rng = makeRng(stage * 7919 + 13);
  const rows: Row[] = [];
  const count = 10 + Math.min(stage, 6);
  let e = basePower(stage);
  // Límites por etapa para que ninguna semilla salga injusta o trivial.
  let mulLeft = 3;
  let badRowsLeft = 1;

  for (let i = 0; i < count; i++) {
    if (i % 3 === 2) {
      const hp: number[] = [];
      const gaps = rng.int(0, 2);
      for (let c = 0; c < cols; c++) hp.push(Math.max(1, Math.round(e * rng.range(1.2, 3.5))));
      for (let g = 0; g < gaps; g++) hp[rng.int(0, cols - 1)] = 0;
      // Siempre hay una columna asequible.
      const easy = rng.int(0, cols - 1);
      if (hp[easy] > 0) hp[easy] = Math.max(1, Math.round(e * 0.8));
      const drift = stage >= 3 && rng.chance(0.4) ? rng.range(1.4, 2.4) : 0;
      rows.push({ kind: 'blocks', hp, drift });
      continue;
    }
    const r = rng.next();
    let a: Gate;
    let b: Gate;
    if (r >= 0.85 && i > 0 && badRowsLeft > 0) {
      badRowsLeft--;
      a = badGate(rng, e);
      b = badGate(rng, e);
    } else if (i === 0 || r < 0.6) {
      a = goodGate(rng, e, i > 0 && mulLeft > 0);
      b = badGate(rng, e);
    } else {
      a = goodGate(rng, e, mulLeft > 0);
      b = goodGate(rng, e, false);
    }
    if (a.kind === 'mul') mulLeft--;
    const [left, right] = rng.chance(0.5) ? [a, b] : [b, a];
    rows.push({ kind: 'gates', left, right });
    const best = Math.max(applyGate(e, left), applyGate(e, right));
    e = Math.max(1, Math.round(best * 0.85));
  }
  // La cadencia y los disparos múltiples crecen con las mejoras: el núcleo escala con la etapa.
  return { stage, rows, coreHp: Math.round(e * 40 * (1 + CORE_SLOPE * (stage - 1))) };
}
