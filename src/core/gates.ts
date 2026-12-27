export type GateKind = 'add' | 'mul' | 'div' | 'rate';
export interface Gate {
  kind: GateKind;
  /** add: valor con signo · mul/div: factor · rate: % de cadencia */
  value: number;
  /** Solo 'add': cuánto mejora por impacto y cuántos impactos admite. */
  step?: number;
  charges?: number;
}

/** Las puertas nunca destruyen la nave: la potencia mínima tras cruzarlas es 1. */
export function applyGate(power: number, g: Gate): number {
  switch (g.kind) {
    case 'add':
      return Math.max(1, power + g.value);
    case 'mul':
      return Math.floor(power * g.value);
    case 'div':
      return Math.max(1, Math.floor(power / g.value));
    case 'rate':
      return power;
  }
}

export function isGood(g: Gate): boolean {
  if (g.kind === 'add') return g.value >= 0;
  return g.kind !== 'div';
}

export function gateLabel(g: Gate): string {
  switch (g.kind) {
    case 'add':
      return (g.value >= 0 ? '+' : '−') + Math.abs(g.value);
    case 'mul':
      return '×' + g.value;
    case 'div':
      return '÷' + g.value;
    case 'rate':
      return '»+' + g.value + '%';
  }
}

/** Los disparos cargan las puertas de suma: cada impacto las mejora. */
export const MAX_CHARGES = 10;

/** Devuelve true si la puerta absorbe el disparo (solo las de suma). */
export function chargeGate(g: Gate): boolean {
  if (g.kind !== 'add') return false;
  const used = g.charges ?? 0;
  if (used < MAX_CHARGES) {
    g.value += g.step ?? 1;
    g.charges = used + 1;
  }
  return true;
}
