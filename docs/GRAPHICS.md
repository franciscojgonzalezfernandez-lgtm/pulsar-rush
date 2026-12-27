# Gráficos: cómo está hecho y qué se puede tocar

Todos los ajustes están en **un solo archivo: `src/game/gfx.ts`** (objeto `GFX`). Cambia un número,
guarda y recarga. No hay imágenes ni modelos externos: todo se genera por código.

Los valores de las tablas son los actuales. "Coste" indica si subirlo penaliza el rendimiento.

## 0 · Calidad general — `GFX.quality`
| Parámetro | Valor | Qué hace |
|---|---|---|
| `maxPixelRatio` / `minPixelRatio` | 2 / 1 | Resolución de render (2 = retina). **Coste alto.** |
| `adaptive` | true | Si los fotogramas tardan más de `targetMs`, baja la resolución 0,25 cada segundo hasta el mínimo. |
| `targetMs` | 26 | Umbral de fotograma lento (26 ms ≈ 38 fps). |

## 1 · Geometría procedural — `GFX.terrain`
**Cómo:** en los mundos de tierra hay una malla fija a lo largo de todo el recorrido cuyos vértices se
elevan en el shader con ruido en varias capas ("ridged": crestas afiladas). El pasillo de vuelo queda
llano y el relieve crece hacia los lados. Las normales se calculan del propio relieve, así que el
sol lo ilumina de verdad. Montañas, islas y asteroides son mallas deformadas con ruido.
Código: `GROUND_VERT` (`hill`) y `buildRelief` en `src/game/environment.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `width` / `length` | 3000 / 3600 m | Tamaño de la malla (el largo solo se usa en el mar). |
| `cell` | 12 m | Tamaño de celda. Menos = más detalle. **Coste.** |
| `laneFlat` / `laneRise` | 115 / 420 m | Dónde empieza el relieve y en cuántos metros alcanza su altura. |
| `height` | 150 m | Altura máxima de las colinas. |
| `frequency` | 0.0021 | Tamaño de las formas (más bajo = colinas más anchas). |
| `octaves` | 5 | Capas de ruido (detalle). **Coste leve.** |
| `ridge` | 0.65 | 0 = lomas suaves, 1 = aristas. |
| `mountainDetail` / `mountainRough` | 3 / 0.3 | Subdivisión y deformación de montañas y asteroides. |

## 2 · Texturas PBR — `GFX.pbr`
**Cómo:** cada material (chapa, camuflaje, roca, hormigón) parte de una función de altura. De ella salen
tres mapas: **color**, **normales** (pendiente de la altura con filtro de Sobel) y **rugosidad** (juntas,
grietas y suciedad más mates). Los materiales son `MeshStandardMaterial` (metal/rugosidad) y reflejan
el cielo real de cada mundo (mapa de entorno generado del propio cielo). Código: `src/game/textures.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `size` | 256 px | Resolución de cada textura. |
| `normal.{panel,camo,rock,concrete}` | 1.6 / 0.8 / 3.2 / 2.0 | Fuerza del relieve de cada material. |
| `roughness.*` | [claro, oscuro] | Rugosidad en zonas limpias y en juntas/grietas (0 = espejo, 1 = mate). |
| `anisotropy` | 8 | Nitidez de las texturas vistas de lado. |
| `envIntensity` | 0.85 | Cuánto reflejan el cielo los materiales. |

## 3 · Dispersión atmosférica — `GFX.atmosphere`
**Cómo:** el color del cielo se calcula por píxel: **Rayleigh** (el aire dispersa la luz; más aire
hacia el horizonte = más claro, y el sol bajo se enrojece) y **Mie** (bruma con halo alrededor del
sol, función de fase de Henyey-Greenstein). El tinte del aire sale de la paleta de cada mundo para
conservar su ambiente. La niebla de la escena (perspectiva aérea) se tiñe hacia el sol.
Código: `atmosphere()` en `SKY_FRAG`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `rayleigh` | 1.25 | Saturación del cielo. |
| `mie` / `mieG` | 0.22 / 0.8 | Cantidad de bruma y lo cerrado que es el halo solar. |
| `sunIntensity` / `sunDisc` | 1.0 / 3.2 | Brillo del cielo y del disco del sol. |
| `mix` | 0.8 | 0 = degradado de arte, 1 = cielo físico. |
| `fogLand` / `fogSea` / `fogSpace` | 0.00036 / 0.0004 / 0.00009 | Densidad de la niebla (más = menos distancia visible). |
| `fogSunTint` | 0.1 | Cuánto se tiñe la niebla al mirar hacia el sol. |

## 4 · Olas de Gerstner — `GFX.waves`
**Cómo:** el mar es una malla que sigue a la cámara. Cada vértice se mueve con la suma de 4 olas de
Gerstner (movimiento circular: crestas picudas, valles anchos) con normales analíticas. Encima va un
rizado fino, reflejo del cielo con Fresnel, brillo del sol y espuma en las crestas. La **misma fórmula**
se evalúa en la CPU (`src/game/waves.ts`) para que **los barcos floten**: suben, bajan y se inclinan
con la ola que tienen debajo. El agua es translúcida mirando hacia abajo: se ven los **submarinos
sumergidos** y el misil hundiéndose.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `list[]` | 4 olas | Cada una: `angle` (grados), `length` (m), `steepness` (0–1) y `speed`. La suma de pendientes no debe pasar de 1. |
| `amplitude` | 1 | Multiplica la altura de todo el oleaje. |
| `ripple` / `rippleScale` | 0.55 / 0.09 | Fuerza y tamaño del rizado fino. |
| `foamStart` / `foam` | 0.72 / 0.55 | Altura a la que aparece la espuma y su intensidad. |
| `clarity` | 0.5 | Transparencia del agua (0 = opaca). |
| `depthFade` | 26 m | Profundidad a la que el fondo se vuelve oscuro. |
| `floatHeight` / `floatTilt` | 1 / 0.8 | Cuánto suben y cuánto se inclinan los barcos. |

Reglas de juego relacionadas (en `src/core/physics.ts`): `SINK_TIME` 2,2 s bajo el agua, `SINK_DEPTH` 45 m;
profundidad de los submarinos `SUB_DEPTH` 2,5 m en `src/core/course.ts`.

## 4b · Vista submarina — `GFX.underwater`
**Cómo:** cuando la cámara baja del nivel del agua, la niebla de la escena pasa a ser densa y
verdeazulada, el mar se dibuja también por debajo (ventana de luz de Snell rodeada del reflejo oscuro
del fondo) y un pase de posprocesado ondula la imagen, quita rojos, añade rayos de luz y oscurece hacia
el fondo. Código: `setUnderwater` en `environment.ts` y `UnderwaterShader` en `stage.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `color` / `fog` | 0x0b5c6e / 0.016 | Color del agua y densidad (0.016 ≈ 120 m de visibilidad). |
| `surface` | 0x7fe0e6 | Color de la superficie vista desde abajo. |
| `rays` | 0.32 | Intensidad de los rayos de luz. |
| `wobble` | 0.0045 | Ondulación de la imagen. |
| `darken` | 0.5 | Penumbra hacia el fondo. |
| `absorb` | 0.5 | Rojo que se pierde. |

## 5 · Nubes volumétricas — `GFX.clouds`
**Cómo:** *ray marching*. Por cada píxel del cielo se avanza a pasos por una capa de nubes real (entre
`base` y `top`), midiendo la densidad con ruido 3D. En cada punto con nube se lanzan unos pasos hacia
el sol para saber cuánta luz llega (sombras propias) y se acumula luz y opacidad. Las nubes están
fijas en el mundo: al volar se ve el paralaje. Código: `cloud()` y el bucle de `SKY_FRAG`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `steps` | 16 | Pasos por rayo. **Coste alto** (el más caro del juego). |
| `lightSteps` | 3 | Pasos hacia el sol. **Coste alto.** |
| `base` / `top` | 1100 / 2300 m | Altura de la capa. |
| `scale` | 0.00042 | Tamaño (más bajo = nubes más grandes). |
| `detail` | 0.35 | Detalle fino en los bordes. |
| `density` | 0.03 | Opacidad. |
| `coverage` | 1 | Reservado; la cobertura real es `clouds` de cada mundo en `src/core/worlds.ts`. |
| `wind` | 14 m/s | Velocidad a la que se mueven. |
| `absorption` / `silver` / `ambient` | 0.9 / 0.6 / 0.3 | Sombra propia, borde luminoso a contraluz y luz de la base. |

## 6 · Bloom emisivo — `GFX.bloom`
**Cómo:** posprocesado (`UnrealBloomPass`). Lo que supera el umbral de brillo (motor, explosiones,
balizas, sol, reflejos) se difumina y se suma a la imagen. Código: `src/game/stage.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `strength` | 0.3 | Intensidad del resplandor. |
| `radius` | 0.55 | Lo que se extiende. |
| `threshold` | 0.93 | Brillo mínimo para resplandecer (más bajo = brilla más cosas). |
| `exposure` | 0.9 | Exposición general. |
| `engineGlow` | 1.6 | Reservado para el brillo del motor. |

## 7 · Partículas por GPU — `GFX.particles`
**Cómo:** la CPU solo escribe los datos de nacimiento de cada partícula. La trayectoria (con freno
del aire resuelto de forma exacta, gravedad o flotación y turbulencia), el tamaño y la transparencia
se calculan en el shader de vértices a partir del reloj. Código: `src/game/effects.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `maxFire` / `maxSmoke` | 6000 / 5000 | Partículas simultáneas. |
| `amount` | 1.6 | Multiplicador de emisión. Bájalo en móviles lentos. |
| `sparkGravity` / `smokeRise` | 16 / 2.2 m/s² | Caída de las chispas y ascenso del humo. |
| `sizeScale` | 320 | Tamaño en pantalla. |
| `turbulence` | 1.4 | Cuánto se retuerce el humo. |

## 8 · Desenfoque de movimiento — `GFX.motionBlur`
**Cómo:** posprocesado radial. Cada píxel se promedia con muestras tomadas hacia el centro de la
pantalla; la longitud crece con la velocidad y hacia los bordes. El centro queda nítido para que el
misil no se emborrone. Por debajo de `speedStart` el pase se apaga. Código: `src/game/stage.ts`.

| Parámetro | Valor | Qué hace |
|---|---|---|
| `samples` | 10 | Muestras por píxel. 0 lo desactiva. **Coste.** |
| `strength` | 0.085 | Longitud máxima. |
| `speedStart` / `speedFull` | 220 / 900 km/h | Dónde empieza y dónde llega al máximo. |
| `clearRadius` | 0.22 | Zona central nítida. |

## Si va lento en un móvil
Por orden de impacto: `clouds.steps` (16 → 8), `clouds.lightSteps` (3 → 2), `quality.maxPixelRatio`
(2 → 1.5), `motionBlur.samples` (10 → 6 o 0), `terrain.cell` (12 → 16), `particles.amount` (1.6 → 1).
