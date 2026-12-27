export type GateKind = 'add' | 'mul' | 'div' | 'rate';
export interface Gate {
  kind: GateKind;
  /** add: valor con signo · mul/div: factor · rate: % de cadencia */
  value: number;
}

export function applyGate(power: number, g: Gate): number {
  switch (g.kind) {
    case 'add':
      return Math.max(0, power + g.value);
    case 'mul':
      return Math.floor(power * g.value);
    case 'div':
      return Math.floor(power / g.value);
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
export function chargeGate(g: Gate, step: number): boolean {
  if (g.kind !== 'add') return false;
  g.value += step;
  return true;
}
