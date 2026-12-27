# Diseño de juego

## Bucle
1. **Partida (~25 s):** la nave avanza sola y dispara sin parar. El jugador solo desliza a izquierda/derecha.
2. **Puertas:** en cada fila se elige entre dos. Verdes suman o multiplican potencia, amarillas suben la
   cadencia, rojas restan o dividen. Los disparos **cargan** las puertas de suma: una roja puede volverse verde.
3. **Bloques de cristal:** tienen vida; se rompen a tiros (dan créditos) o se esquivan. Chocar quita un 40 % de potencia.
   Desde la etapa 3 algunas filas se mueven de lado a lado.
4. **Evolución:** al superar umbrales de potencia la nave cambia de forma, color y número de disparos:
   Chispa → Dardo → Lanza → Cometa → Nova → Púlsar.
5. **Núcleo:** al final hay 9 s para destruir un núcleo móvil. Destruirlo supera la etapa.
6. **Mejoras:** los créditos compran Potencia inicial, Cadencia y Ganancia. Subir de etapa exige mejorar.

Las puertas nunca bajan la potencia de 1; solo chocar con bloques puede destruir la nave.
Toda partida da créditos por distancia recorrida, bloques rotos y daño al núcleo.

## Monetización (diseño)
- Recompensado al terminar: triplica los créditos de la partida.
- Recompensado en el menú: créditos ×2 durante las 3 partidas siguientes.
- Intersticial: cada 3 partidas al pulsar Continuar.
- Compra única "sin anuncios": quita los intersticiales; los recompensados siguen siendo opcionales.
- Hoy anuncios y compra son simuladores (`src/services/ads.ts`, `purchases.ts`).

## Parámetros
Todos en `src/config.ts`, `src/core/economy.ts`, `src/core/level.ts` y `src/core/evolution.ts`.

## Ideas para después del lanzamiento
Recompensa diaria, aspectos de nave, jefes con patrones, misiones, clasificaciones.
