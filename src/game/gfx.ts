/**
 * Ajustes gráficos del juego. TODO lo que se puede retocar del aspecto está aquí:
 * cambia un número, recarga y mira el resultado. Explicación de cada técnica en docs/GRAPHICS.md.
 */
export const GFX = {
  /** Calidad general: resolución de render y ajuste automático si el dispositivo no llega. */
  quality: {
    /** Resolución máxima y mínima (1 = píxeles CSS; 2 = retina). */
    maxPixelRatio: 2,
    minPixelRatio: 1,
    /** Si está activo, baja la resolución poco a poco cuando un fotograma tarda más de `targetMs`. */
    adaptive: true,
    targetMs: 26,
  },

  /** 1 · Geometría procedural: relieve real (vértices desplazados) a los lados del recorrido. */
  terrain: {
    /** Tamaño de la malla que acompaña a la cámara (m) y de cada celda (m). Menos celda = más detalle y más coste. */
    width: 3000,
    length: 3600,
    cell: 12,
    /** El pasillo de vuelo queda llano hasta `laneFlat` m del centro; el relieve sube del todo `laneRise` m después. */
    laneFlat: 115,
    laneRise: 420,
    /** Altura máxima de las colinas (m) y tamaño de sus formas (más bajo = colinas más anchas). */
    height: 150,
    frequency: 0.0021,
    /** Capas de ruido sumadas (detalle) y cuánto se afilan las crestas (0 = lomas, 1 = aristas). */
    octaves: 5,
    ridge: 0.65,
    /** Montañas y asteroides: detalle de la malla base y fuerza de la deformación. */
    mountainDetail: 3,
    mountainRough: 0.3,
  },

  /** 2 · Texturas PBR: color, normales y rugosidad generados por código. */
  pbr: {
    /** Lado de cada textura en píxeles (potencia de 2). */
    size: 256,
    /** Relieve del mapa de normales por material (0 = liso). */
    normal: { panel: 1.6, camo: 0.8, rock: 3.2, concrete: 2.0 },
    /** Rugosidad: valor en las zonas claras de la textura y en las oscuras (juntas, grietas, suciedad). */
    roughness: { panel: [0.42, 0.9], camo: [0.6, 0.85], rock: [0.82, 1.0], concrete: [0.8, 1.0] } as Record<string, [number, number]>,
    /** Filtro anisótropo: nitidez de las texturas vistas de lado. */
    anisotropy: 8,
    /** Cuánto se reflejan el cielo y el sol en los materiales (0–1). */
    envIntensity: 0.85,
  },

  /** 3 · Dispersión atmosférica: cielo calculado con dispersión Rayleigh (color) y Mie (bruma y halo del sol). */
  atmosphere: {
    /** Fuerza de la dispersión Rayleigh: más = cielo más saturado y horizonte más teñido. */
    rayleigh: 1.25,
    /** Bruma (Mie): cantidad y lo concentrada que está alrededor del sol (g: 0 = difusa, 0.95 = halo cerrado). */
    mie: 0.22,
    mieG: 0.8,
    /** Brillo general del cielo y del disco solar. */
    sunIntensity: 1.0,
    sunDisc: 3.2,
    /** Mezcla entre el degradado de arte de cada mundo (0) y el cielo físico (1). */
    mix: 0.8,
    /** Perspectiva aérea: densidad de la niebla por tipo de mundo y cuánto se tiñe hacia el sol. */
    fogLand: 0.00036,
    fogSea: 0.0004,
    fogSpace: 0.00009,
    fogSunTint: 0.1,
  },

  /** 4 · Olas de Gerstner: el mar es una malla que se mueve de verdad; los barcos flotan con la misma fórmula. */
  waves: {
    /** Cada ola: dirección (grados), longitud (m), pendiente (0–1; la suma no debe pasar de 1) y velocidad relativa. */
    list: [
      { angle: 15, length: 150, steepness: 0.2, speed: 1.0 },
      { angle: -32, length: 92, steepness: 0.18, speed: 1.1 },
      { angle: 64, length: 58, steepness: 0.15, speed: 1.2 },
      { angle: -75, length: 36, steepness: 0.12, speed: 1.35 },
    ],
    /** Multiplicador de altura de todo el oleaje. */
    amplitude: 1,
    /** Rizado fino sobre las olas (solo afecta a la luz) y su tamaño. */
    ripple: 0.55,
    rippleScale: 0.09,
    /** Espuma en las crestas: a partir de qué altura relativa (0–1) aparece y su intensidad. */
    foamStart: 0.72,
    foam: 0.55,
    /** Transparencia del agua mirando hacia abajo (deja ver los submarinos) y color/alcance de la profundidad. */
    clarity: 0.5,
    depthFade: 26,
    /** Cuánto se hunden y se inclinan los barcos con el oleaje. */
    floatHeight: 1,
    floatTilt: 0.8,
  },

  /** Vista submarina (mundos de mar): lo que se ve cuando la cámara entra en el agua con el misil. */
  underwater: {
    /** Color del agua y densidad de su niebla (más = menos visibilidad; 0.02 ≈ 100 m). */
    color: 0x0b5c6e,
    fog: 0.016,
    /** Color de la superficie vista desde abajo dentro de la "ventana" de luz. */
    surface: 0x7fe0e6,
    /** Rayos de luz que bajan desde la superficie, ondulación de la imagen y oscurecimiento hacia el fondo. */
    rays: 0.32,
    wobble: 0.0045,
    darken: 0.5,
    /** Cuánto rojo se pierde bajo el agua (0 = nada, 1 = todo). */
    absorb: 0.5,
  },

  /** 5 · Nubes volumétricas: capa de nubes recorrida rayo a rayo en el shader del cielo. */
  clouds: {
    /** Pasos por rayo (calidad/coste) y pasos de luz hacia el sol (sombras propias). */
    steps: 16,
    lightSteps: 3,
    /** Altura de la base y de la cima de la capa (m). */
    base: 1100,
    top: 2300,
    /** Tamaño de las nubes (más bajo = nubes más grandes) y cantidad de detalle fino. */
    scale: 0.00042,
    detail: 0.35,
    /** Densidad (opacidad), y multiplicador de la cobertura propia de cada mundo. */
    density: 0.03,
    coverage: 1,
    /** Velocidad del viento (m/s). */
    wind: 14,
    /** Luz: absorción hacia el sol, borde luminoso (silver lining) y luz ambiente en la base. */
    absorption: 0.9,
    silver: 0.6,
    ambient: 0.3,
  },

  /** 6 · Bloom emisivo: resplandor de lo que emite luz (motor, explosiones, balizas, sol). */
  bloom: {
    strength: 0.3,
    radius: 0.55,
    /** Brillo mínimo para que algo resplandezca (más bajo = brilla más cosas). */
    threshold: 0.93,
    /** Exposición general de la imagen. */
    exposure: 0.9,
    /** Intensidad del fuego del motor y de las balizas. */
    engineGlow: 1.6,
  },

  /** 7 · Partículas por GPU: el movimiento de cada partícula lo calcula la tarjeta gráfica. */
  particles: {
    /** Máximo simultáneo de chispas/fuego y de humo/agua. */
    maxFire: 6000,
    maxSmoke: 5000,
    /** Multiplicador de cuántas partículas se emiten (1 = normal; bájalo en móviles lentos). */
    amount: 1.6,
    /** Gravedad sobre las chispas y flotación del humo (m/s²). */
    sparkGravity: 16,
    smokeRise: 2.2,
    /** Tamaño en pantalla y turbulencia del humo. */
    sizeScale: 320,
    turbulence: 1.4,
  },

  /** 8 · Desenfoque de movimiento: estela radial en los bordes de la pantalla según la velocidad. */
  motionBlur: {
    /** Muestras por píxel (calidad/coste). 0 lo desactiva. */
    samples: 10,
    /** Longitud máxima del desenfoque (fracción de pantalla). */
    strength: 0.085,
    /** Velocidad (km/h) a la que empieza y a la que llega al máximo. */
    speedStart: 220,
    speedFull: 900,
    /** Radio central que queda nítido (0–1) para que el misil no se emborrone. */
    clearRadius: 0.22,
  },
};
