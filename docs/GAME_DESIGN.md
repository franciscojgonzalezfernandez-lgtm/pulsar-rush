# Diseño del juego

## Bucle
1. **Hangar**: el misil espera en la rampa. Abajo, cuatro mejoras; a los lados, tienda, ×2 por
   anuncio, cápsula de suministros y quitar anuncios.
2. **Vuelo**: mantener pulsado = motor (gasta combustible); deslizar el dedo = girar. Sin
   combustible el misil planea hasta caer. Un impacto rasante y rápido rebota (máx. 3).
3. **Recompensa**: dinero por distancia y por objetivos destruidos × multiplicador de beneficio.
   Opción de ×3 viendo un anuncio. Cada 3 vuelos, anuncio intersticial (salvo "sin anuncios").
4. **Mejorar** y repetir hasta cruzar la meta → mundo siguiente con misil nuevo desde cero
   (el dinero se conserva; los precios escalan ×2,5 por mundo).

## Mejoras (40 niveles cada una)
| Mejora | Efecto |
|---|---|
| Motor | Más empuje y velocidad de salida |
| Combustible | Más segundos de motor |
| Planeo | Más sustentación: cae más despacio |
| Beneficio | +15 % de dinero por nivel |

Cada 9 niveles sumados de motor+combustible+planeo el misil evoluciona (MK I → MK VI): propulsores
laterales, alas, etc.

## Mundos
Rotan tres temáticas con paletas realistas distintas; la meta empieza en 5.000 m y sube 500 m por
mundo (tope 10.000 m). Con el nivel suben los obstáculos y bajan los bidones de combustible.

| Temática | Mundos | Objetivos | Obstáculos |
|---|---|---|---|
| Tierra | Desierto, Tundra | tanques, camiones, torres de vigilancia, radares, antenas, aviones aparcados, helicópteros | peñascos |
| Mar | Océano, Mar al atardecer | patrulleras, fragatas, submarinos, boyas, plataformas, helicópteros | islotes |
| Espacio | Órbita, Planeta rojo | satélites, cazas, estaciones, sondas | asteroides |

Los objetivos valen distinto (una fragata o una estación ×3, una boya ×0,7). Atravesarlos los
destruye sin apenas frenar; los obstáculos quitan el 65 % de la velocidad. Los bidones dan
combustible (+22 %) y un empujón.

## Monetización (simulada hasta la fase 4)
- Intersticial cada 3 vuelos. Recompensados: ×3 al terminar, ×2 durante 3 vuelos, dinero gratis
  3 veces al día, ×2 en la cápsula (cada 2 h).
- Compras: packs de dinero y "sin anuncios" (quita intersticiales, mantiene los recompensados).
