const es = {
  play: 'JUGAR',
  stage: 'ETAPA',
  power: 'POTENCIA',
  rate: 'CADENCIA',
  earn: 'GANANCIA',
  level: 'NV',
  evolve: 'EVOLUCIÓN',
  core: 'NÚCLEO',
  cleared: 'ETAPA SUPERADA',
  timeout: 'EL NÚCLEO RESISTE',
  destroyed: 'PULSO EXTINGUIDO',
  credits: 'CRÉDITOS',
  double: 'DUPLICAR  ▶',
  cont: 'CONTINUAR',
  hint: 'DESLIZA PARA MOVERTE',
  coreDamage: 'DAÑO AL NÚCLEO',
};
type Dict = typeof es;
const en: Dict = {
  play: 'PLAY',
  stage: 'STAGE',
  power: 'POWER',
  rate: 'FIRE RATE',
  earn: 'INCOME',
  level: 'LV',
  evolve: 'EVOLUTION',
  core: 'CORE',
  cleared: 'STAGE CLEARED',
  timeout: 'THE CORE HOLDS',
  destroyed: 'PULSE EXTINGUISHED',
  credits: 'CREDITS',
  double: 'DOUBLE  ▶',
  cont: 'CONTINUE',
  hint: 'SWIPE TO MOVE',
  coreDamage: 'CORE DAMAGE',
};

export const lang: 'es' | 'en' =
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
export const t: Dict = lang === 'es' ? es : en;
