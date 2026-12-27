# Registro de decisiones

| # | Fecha | Decisión | Motivo | Quién |
|---|-------|----------|--------|-------|
| 1 | 2026-12-27 | Juego original del género, no una recreación de un título existente | Evita infringir derechos y rechazos de las tiendas por copia | Claude |
| 2 | 2026-12-27 | Web (TypeScript + Phaser) + Capacitor | Lo más automatizable: se compila, prueba y captura sin editor ni ordenador del dueño | Dueño |
| 3 | 2026-12-27 | Estética neón sci-fi | Elegida por el dueño; vistosa con arte 100 % generado por código | Dueño |
| 4 | 2026-12-27 | Monetización: anuncios recompensados + intersticiales + compra "sin anuncios" | Modelo habitual del género | Dueño |
| 5 | 2026-12-27 | Phaser 3.90 en vez de Phaser 4 | API estable y muy documentada; menos riesgo | Claude |
| 6 | 2026-12-27 | Sin imágenes ni audio externos | Cero licencias de terceros, app ligera, estilo coherente | Claude |
| 7 | 2026-12-27 | Solo vertical, resolución lógica 720×1280 con escalado FIT | Juego a una mano; un único layout | Claude |
| 8 | 2026-12-27 | Reglas de juego en `src/core` sin dependencia del motor | Permite tests unitarios y reequilibrar sin tocar gráficos | Claude |
| 9 | 2026-12-27 | Anuncios tras una interfaz con simulador | El juego se desarrolla y prueba sin cuentas; AdMob se conecta al final | Claude |
| 10 | 2026-12-27 | Nombre provisional "Pulsar Rush", `appId` `com.pulsarrush.game` | Hace falta uno para avanzar; **pendiente de que el dueño compruebe disponibilidad y marca** | Claude |
| 11 | 2026-12-27 | Capacitor 9 (requiere Node 24) | Versión actual, alineada con los requisitos de SDK de las tiendas | Claude |
| 12 | 2026-12-27 | Intersticial cada 3 partidas, nunca antes de la 3.ª | Equilibrio entre ingresos y retención; ajustable en `ads.ts` | Claude |
| 13 | 2026-12-27 | Las puertas nunca bajan la potencia de 1 y toda partida da créditos por distancia | El simulador mostró que, si no, un jugador rezagado quedaba bloqueado para siempre | Claude |
| 14 | 2026-12-27 | Mejora de potencia exponencial (×1,13 por nivel) y puertas pequeñas respecto a la potencia propia | Antes las puertas igualaban a todos y las mejoras no importaban | Claude |
| 15 | 2026-12-27 | Carga de puertas limitada a 10 impactos | Sin tope, la cadencia alta disparaba la potencia sin control | Claude |
| 16 | 2026-12-27 | Web de pruebas en GitHub Pages | Permite probar en iPhone y Android sin cuentas de desarrollador | Claude |
| 17 | 2026-12-27 | Alto lógico variable (1280–1600) | Aprovecha pantallas 19,5:9 sin bandas negras | Claude |
| 18 | 2026-12-27 | Sin tutorial: la primera vez la app abre directamente en la partida | Petición del dueño | Dueño |
| 19 | 2026-12-27 | Bonus por anuncio: ×3 créditos al terminar la partida y ×2 durante 3 partidas desde el menú | El dueño quiere multiplicadores de dinero a cambio de ver anuncios | Dueño / Claude (valores) |
| 20 | 2026-12-27 | Compra "sin anuncios" en el menú: quita los intersticiales; los recompensados siguen siendo opcionales | Petición del dueño | Dueño |
| 21 | 2026-12-27 | Un vídeo de referencia del género sirve para ritmo y sensaciones, no para copiar arte, interfaz ni niveles | Mantener el juego original (decisión 1) | Claude |

## Decisiones abiertas (del dueño)
- Nombre definitivo y `appId` (antes de la primera subida a tienda).
- Titular de las cuentas de desarrollador: persona física o empresa (afecta a impuestos y a cómo aparece el vendedor).
- Precio de "sin anuncios" (propuesta: 2,99 €).

## 22. Cambio de concepto: juego 3D de lanzamiento y distancia
Tras ver el vídeo de referencia del dueño, el juego 2D de puertas se sustituye por un juego 3D:
lanzar, propulsar manteniendo pulsado, girar deslizando, llegar lejos y mejorar. Se reescribe con
three.js (se elimina Phaser). La referencia se usa solo para mecánicas y ritmo; modelos,
escenarios, interfaz y niveles son propios.

## 23. Estética realista por temáticas (se abandona el neón)
Petición del dueño: mundos realistas que cambian de temática (1 tierra, 2 mar/submarinos,
3 espacio, y así), cada uno con su misil y sus objetivos (tanques, torres, aviones aparcados,
radares, antenas, barcos, submarinos, naves). Meta a 5.000 m, +500 m por mundo.

## 24. Cuatro mejoras: motor, combustible, planeo y beneficio
"Planeo" es la "flotabilidad" pedida por el dueño. El misil se reinicia en cada mundo.

## 25. Todo procedural
Modelos con primitivas y superficies por shader: cero archivos de arte, build de ~170 kB gzip.

## 26. Tanda de requisitos R9–R22 (27-12-2026)
Detalle en `docs/REQUIREMENTS.md`. Decisiones tomadas al implementarla:
- **Inclinación**: el dedo arriba/abajo cambia el cabeceo (con motor) o cambia velocidad por altura (planeando).
- **Espacio aéreo**: techo a 140 m y 4 s para volver; si no, el misil se pierde (el vuelo cuenta y paga la distancia).
- **Ruleta**: 20 casillas repartidas 10/6/3/1 → ×2 50 %, ×3 30 %, ×6 15 %, ×10 5 % (valor medio ×3,3, parecido al ×3 fijo anterior). Multiplica el total del vuelo, objetivos incluidos.
- **Dinero de objetivos**: se cobra y se guarda en el momento del impacto; al final del vuelo solo se cobra la distancia.
- **Objetivos destruidos**: se guardan por mundo y no reaparecen. Efecto: el dinero por objetivos es finito en cada mundo; la distancia sigue pagando siempre.
- **Volver a mundos superados**: flechas junto al nombre del mundo; cada mundo conserva su misil, récord y objetivos destruidos.
- **Sin mejora de planeo**: quedan cohete, combustible y beneficio; el planeo sube con el nivel del cohete. El misil evoluciona cada 6 niveles sumados de cohete y combustible.
- **Progresión más lenta**: cada nivel aporta alrededor de la mitad que antes; un mundo pide unos 13–45 vuelos según el simulador.
- **Meta**: 5.000 m + 500 m por mundo, con tope en 8.000 m.
- **Música y sonido**: tres temas orquestales originales sintetizados (marcha militar, épica naval, fanfarria espacial) y efectos basados en ruido filtrado. Se evoca el estilo del cine bélico y espacial sin copiar melodías con derechos. Si se quiere calidad de grabación real, habrá que licenciar pistas.
- **Iconos**: modelos 3D renderizados a imagen al arrancar; ningún emoji en la interfaz.

## 27. Tanda de requisitos R23–R33 (28-12-2026, tras la primera prueba en móvil)
- **Techo del espacio aéreo**: de 140 m a 220 m.
- **Eje vertical invertido**: dedo hacia abajo sube el morro, como una palanca de vuelo.
- **Menos planeo sin combustible**: con el depósito vacío la sustentación máxima baja del 88 % al 55 % del peso (algo más con el cohete mejorado). Se compensó subiendo lo que aporta cada nivel para mantener 16–41 vuelos por mundo.
- **Impactar un objetivo destruye el misil**: el vuelo termina en el impacto. Interpretación de la frase del dueño, confirmada por su captura de referencia (un único "objetivo destruido" por vuelo). Consecuencia: cada vuelo destruye como mucho un objetivo, y para llegar a la meta hay que esquivarlos o haberlos destruido antes.
- **Más dinero por objetivo**: premio base de 30 a 170 por unidad de valor (un tanque paga casi como 500 m de vuelo; una fragata, el triple).
- **Billetes**: iconos de billete y fajo, y sonido de roce de papel en lugar de tintineo.
- **Medidor de multiplicador** en vez de ruleta: barra ×2 ×3 ×6 ×10 ×6 ×3 ×2 con cursor que la recorre; se ve desde que aparece el panel, junto al "hasta cuánto" se puede ganar, y el botón del anuncio muestra el multiplicador en vivo. Al pulsar se fija el tramo donde está el cursor. El cursor pasa el 44 % del tiempo en ×2, 30 % en ×3, 18 % en ×6 y 8 % en ×10.
- **Gemas**: moneda de pago (packs de 80/250/700 por 1,99/4,99/9,99 €, precios provisionales). Compran cuatro aspectos del misil (60–120 gemas) y el último mundo, Isla Volcánica (300 gemas), que equivale en dificultad al mundo 8. Los packs de dinero del juego siguen existiendo aparte.
- **Panel de fin de vuelo**: estructura tomada de la referencia del dueño (distancia, multiplicador, ingreso, objetivo destruido, total, medidor, anuncio), con diseño propio.

## 28. Vuelo balístico, techo alto y sorteo del multiplicador (R34–R37)
- **Techo del espacio aéreo**: 700 m, con 5 s para volver. Un misil de nivel medio subiendo a tope llega a unos 440 m, así que el aviso solo aparece con misiles muy mejorados que suben en vertical.
- **Planeo**: la sustentación máxima baja al 50 % del peso con motor y al 20 % sin combustible (antes 88 % y 55 %). El vuelo es un arco: se gana distancia eligiendo el ángulo de subida, no planeando.
- **Controles**: recorrido del dedo a la mitad (11 % del ancho para girar a tope, 7 % del alto para inclinar a tope), giro casi el doble de rápido y más rango de inclinación.
- **Mejoras**: cada nivel aporta algo más (empuje +1,3, combustión +0,38 s) para mantener 15–33 vuelos por mundo con la física nueva.
- **Multiplicador del anuncio**: sorteo puro (×2 45 %, ×3 30 %, ×6 18 %, ×10 7 %). La barra se ve antes; tras el anuncio el cursor frena hasta el tramo sorteado. Sustituye al cursor de habilidad de la decisión 27.

## 29. Lanzamiento vertical en los mundos marinos (R38)
- El dueño lo pidió para "el segundo mapa". Se aplica a todos los mundos de tipo mar (2, 5, 8…), para que cada temática tenga su forma de volar; si solo debe ser el mundo 2, es cambiar una condición en `specFor`.
- El misil sale recto hacia arriba desde una mesa de lanzamiento. Con el motor encendido y el dedo quieto sigue subiendo en vertical y no avanza; deslizar el dedo hacia arriba tumba el morro hacia delante (mismo sentido que en el resto de mundos). El morro responde algo más lento que en rampa para que la maniobra tenga peso.
- Es más difícil a propósito: el piloto simulado necesita unos 50 vuelos para completar el mundo 2 (unos 30 en los de rampa).

## 30. Dinero separado por mundo (R39)
- Cada mundo guarda su propio saldo junto a su misil, récord y objetivos. Al estrenar un mundo se empieza con 0; al volver a uno anterior se recupera su saldo.
- Las gemas, los aspectos y "sin anuncios" son comunes a todos los mundos.
- Los packs de dinero y el dinero gratis por anuncio se ingresan en el mundo en el que estás.
- Partidas ya empezadas: el saldo actual se queda en el mundo actual; los mundos archivados antes de este cambio vuelven con 0.

## 31. Gráficos avanzados, mar con física propia y vertical solo en el mundo 2 (R40–R52)
- Todos los parámetros gráficos viven en `src/game/gfx.ts`; la explicación y las tablas, en `docs/GRAPHICS.md`.
- **Lanzamiento vertical** solo en el mundo 2 (`VERTICAL_LEVEL` en `src/core/worlds.ts`).
- **El misil se hunde** en los mundos de mar: al tocar el agua ya no explota ni rebota; sigue 2,2 s bajo el agua frenándose y hundiéndose. Si en ese trayecto toca un submarino, lo destruye.
- **Submarinos sumergidos**: todos van 2,5 m bajo la superficie con un marcador rojo flotando encima. Solo se alcanzan cayendo al agua sobre ellos; volando rasante se pasa por encima sin tocarlos.
- **Barcos que flotan**: lancha, fragata y boya siguen el oleaje (misma fórmula que el shader). La plataforma está anclada. El oleaje no cambia la física del misil: la superficie de juego sigue siendo y = 0.
- **Resolución adaptativa**: si el dispositivo no llega a ~38 fps se baja la resolución de render hasta 1x.
- El cielo físico conserva la paleta de cada mundo (el tinte del aire sale de su color de cenit) para no perder el ambiente de tundra, atardecer o planeta rojo.

## 32. Caída sin combustible, misil por mundo y vista submarina (R53–R55)
- **Sin combustible** la sustentación máxima baja al 4 % del peso (antes 20 %), el aire frena un 70 % más y el mando sobre la caída queda en un 25 %. Con combustible no cambia nada. Para compensar, cada nivel aporta algo más (empuje +1,42, combustión +0,43 s): 15–41 vuelos por mundo.
- **Familias de misil** (`STYLES` en `src/game/rocket.ts`, asignadas en `src/core/worlds.ts`): crucero táctico (desierto), balístico de submarino (océano), lanzador orbital con cofia y paneles (órbita), interceptor de aguja con canards y ala delta (tundra), antibuque con toma de aire (atardecer), sonda de iones facetada con anillos luminosos (planeta rojo) y pesado (isla volcánica). Cada una gana piezas distintas al evolucionar. Los aspectos de pago cambian los colores, no la silueta.
- **Vista submarina** (`GFX.underwater`): cuando la cámara entra en el agua siguiendo al misil cambian la niebla y el color, la superficie se ve desde abajo con su ventana de luz y un posprocesado añade ondulación, rayos de luz y penumbra.

## 33. Anuncios y compras reales: preparación (R56)
- **AdMob** vía `@capacitor-community/admob` y **RevenueCat** vía `@revenuecat/purchases-capacitor`, ambos cargados solo en la app nativa (`initMonetization`); la web de pruebas sigue con simuladores.
- Se usan los identificadores de prueba de Google hasta tener cuenta de AdMob.
- Un anuncio recompensado solo cuenta si se ve entero; si no hay anuncio disponible, no se da premio y el botón vuelve a estar activo.
- Sin claves de RevenueCat las compras siguen simuladas para poder probar; `simulatePurchases: false` cierra la tienda en lugar de regalar.
- La firma de Android se lee de variables de entorno en la CI; sin secretos, el AAB sale sin firmar.
