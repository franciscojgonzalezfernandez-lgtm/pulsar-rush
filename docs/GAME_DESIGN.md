# Diseño del juego

## Bucle
1. **Hangar**: el misil espera en la rampa. Abajo, tres mejoras; a los lados, tienda, ×2 por
   anuncio, cápsula de suministros y quitar anuncios. Flechas para volver a mundos superados.
2. **Vuelo**: mantener pulsado = motor (gasta combustible); dedo a los lados = girar; dedo
   arriba/abajo = inclinación. Por encima de 140 m se sale del espacio aéreo: 4 s para volver
   o el misil se pierde. Sin combustible el misil planea. Un impacto rasante y rápido rebota.
3. **Objetivos**: cada uno explota, deja restos y paga al instante (las monedas vuelan a la
   banca). Destruido, no vuelve a aparecer en ese mundo.
4. **Recompensa**: dinero por distancia × beneficio. Viendo un anuncio gira una ruleta
   (×2 50 %, ×3 30 %, ×6 15 %, ×10 5 %) sobre el total del vuelo. Intersticial cada 3 vuelos.
5. **Mejorar** y repetir hasta cruzar la meta → mundo siguiente con misil nuevo desde cero
   (el dinero se conserva; los precios escalan ×2,5 por mundo). Una línea verde marca el récord.

## Mejoras (40 niveles cada una)
| Mejora | Efecto |
|---|---|
| Cohete | Más empuje, más velocidad de salida y mejor planeo |
| Combustible | Más segundos de motor |
| Beneficio | +15 % de dinero por nivel |

Cada 6 niveles sumados de cohete+combustible el misil evoluciona (MK I → MK VI).

## Mundos
Rotan tres temáticas con paletas realistas distintas; la meta empieza en 5.000 m y sube 500 m por
mundo (tope 8.000 m). Con el nivel suben los obstáculos y bajan los bidones de combustible.

| Temática | Mundos | Objetivos | Obstáculos |
|---|---|---|---|
| Tierra | Desierto, Tundra | tanques, camiones, torres de vigilancia, radares, antenas, aviones aparcados, helicópteros | peñascos |
| Mar | Océano, Mar al atardecer | patrulleras, fragatas, submarinos, boyas, plataformas, helicópteros | islotes |
| Espacio | Órbita, Planeta rojo | satélites, cazas, estaciones, sondas | asteroides |

Los objetivos valen distinto (una fragata o una estación ×3, una boya ×0,7). Atravesarlos los
destruye sin apenas frenar; los obstáculos quitan el 65 % de la velocidad. Los bidones dan
combustible (+22 %) y un empujón.

## Monetización (simulada hasta la fase 4)
- Intersticial cada 3 vuelos. Recompensados: ruleta al terminar, ×2 durante 3 vuelos, dinero gratis
  3 veces al día, ×2 en la cápsula (cada 2 h).
- Compras: packs de dinero y "sin anuncios" (quita intersticiales, mantiene los recompensados).

## Sonido
Banda sonora orquestal propia por temática (marcha militar en tierra, épica naval en el mar,
fanfarria sinfónica en órbita) y efectos sintetizados: rugido de motor, explosiones con cola de
escombros, monedas que suben de tono en racha, tic-tac de ruleta y fanfarrias de premio.
