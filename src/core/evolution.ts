export interface Tier {
  id: number;
  min: number;
  name: { es: string; en: string };
  color: number;
  bolts: number;
}

export const TIERS: Tier[] = [
  { id: 0, min: 0, name: { es: 'CHISPA', en: 'SPARK' }, color: 0x22e6ff, bolts: 1 },
  { id: 1, min: 15, name: { es: 'DARDO', en: 'DART' }, color: 0x3dff9a, bolts: 1 },
  { id: 2, min: 60, name: { es: 'LANZA', en: 'LANCE' }, color: 0xffe14a, bolts: 2 },
  { id: 3, min: 250, name: { es: 'COMETA', en: 'COMET' }, color: 0xff8a2b, bolts: 2 },
  { id: 4, min: 1000, name: { es: 'NOVA', en: 'NOVA' }, color: 0xff2bd6, bolts: 3 },
  { id: 5, min: 4000, name: { es: 'PÚLSAR', en: 'PULSAR' }, color: 0xffffff, bolts: 3 },
];

export function tierFor(power: number): Tier {
  let t = TIERS[0];
  for (const tier of TIERS) if (power >= tier.min) t = tier;
  return t;
}
