# Pulsar Rush — memoria del proyecto

## Objetivo
Publicar en App Store y Google Play un arcade casual **original** en 3D del género "lanza el misil,
llega cada vez más lejos y mejóralo". Se inspira en el género, no copia ningún juego concreto:
nombre, modelos, escenarios, interfaz, niveles y sonido son propios. Mantenerlo así.

El dueño del proyecto quiere **interacción mínima**: decidir por defecto, documentar la decisión
en `docs/DECISIONS.md` y preguntar solo lo que nadie más puede responder (cuentas, pagos, marca).

## El juego en una frase
Mantén pulsado para propulsar (combustible limitado), desliza a los lados para girar y abajo/arriba
para subir/bajar el morro (sin pasar del techo del espacio aéreo), destruye objetivos (el impacto
termina el vuelo)
(tanques, torres, radares, barcos, submarinos, satélites…) para ganar dinero, compra mejoras
(cohete, combustible, beneficio; el planeo mejora con el cohete) y llega a la meta (5.000 m, +500 m por mundo). Cada mundo
cambia de temática realista (tierra → mar → órbita → …), de misil y de dificultad, y el misil
empieza de cero. Detalle en `docs/GAME_DESIGN.md`.

## Estado
**Leer siempre `docs/REQUIREMENTS.md`**: lista numerada de todo lo que ha pedido el dueño; cada
petición nueva se apunta ahí antes de implementarla. Ver también `docs/PLAN.md` (fases, qué está hecho y qué depende del dueño).

## Stack
- TypeScript + three.js + Vite. Interfaz en HTML/CSS sobre el lienzo. Empaquetado nativo con
  Capacitor 9 (`android/`, `ios/`).
- Sin assets externos: modelos con primitivas (`src/game/models.ts`), cielo/terreno/mar por
  shader (`src/game/environment.ts`), sonido sintetizado (`src/services/audio.ts`).
  Fuente Orbitron (OFL) vía `@fontsource/orbitron`.
- Node >= 24 (lo exige la CLI de Capacitor 9). Vite y los tests funcionan con Node 22.

## Comandos
- `npm run dev` — servidor de desarrollo
- `npm test` — tests unitarios (Vitest) de `src/core`
- `npm run build` — typecheck + build a `dist/`
- `npm run sync` — build + `cap sync` (copia la web a android/ e ios/)

## Arquitectura
- `src/core/` — lógica pura y testeada, sin three.js: física de vuelo (`physics.ts`), recorrido
  determinista (`course.ts`), vuelo y colisiones (`flight.ts`), economía, mundos/temáticas
  (`worlds.ts`), simulador de equilibrio (`sim.ts`), guardado, textos es/en.
  **Toda regla de juego va aquí.**
- `src/game/` — render 3D: `gfx` (ajustes), `stage` (renderer, bloom, desenfoque), `waves` (olas de Gerstner), `environment`, `models`, `textures`
  (texturas generadas), `rocket`, `effects` (partículas), `debris` (restos de objetivos),
  `game` (bucle, entrada táctil, cámara).
- `src/ui/` — `ui.ts` (hangar, HUD, resultados, ruleta, tienda, pausa), `icons.ts` (iconos 3D
  renderizados a imagen; **no usar emojis**) y `style.css`.
- `src/services/` — `ads.ts` y `purchases.ts` (interfaz + simulador), `monetization.ts` (AdMob y
  RevenueCat reales, solo en la app nativa; identificadores y claves ahí; ver `docs/RELEASE.md`), audio, haptics.

## Convenciones
- Sin tutorial: el primer arranque va directo al hangar listo para lanzar (decisión del dueño).
- Estética **realista** por temática, no neón (decisión del dueño).
- Idioma del código y commits: comentarios en español, identificadores en inglés.
- Cualquier cambio de equilibrio se hace en `src/core/economy.ts` / `physics.ts` / `course.ts` y
  debe pasar `tests/core.test.ts` (cada mundo se supera en 10–60 vuelos según `sim.ts`).
- La CLI de Capacitor aquí se ejecuta con `npx -y node@24 node_modules/@capacitor/cli/bin/capacitor sync`
  si el Node del entorno es 22.
- Los cambios se suben directamente a `main` (sin pull request), por indicación del dueño.
- Verificar cambios visuales jugando en navegador (Playwright con swiftshader + `window.__game`,
  que expone `debug.setInput(pulsando, giro, inclinación)`).
- Web de pruebas: https://franciscojgonzalezfernandez-lgtm.github.io/pulsar-rush/ (se despliega
  sola al subir a `main`).
- Monedas: dinero (billetes, se gana jugando; cuenta separada por mundo) y gemas (solo con dinero real; aspectos y último mundo).
- Gráficos: todos los parámetros en `src/game/gfx.ts`, explicados en `docs/GRAPHICS.md` (mantener ambos al día).
- Música y efectos: originales y sintetizados en `src/services/audio.ts`; se evoca un estilo, nunca
  se copian melodías con derechos.
- Nunca commitear keystores, certificados ni claves (ver `.gitignore`).
- `appId` (`com.pulsarrush.game`) y nombre son **provisionales** hasta que el dueño confirme
  la marca; el `appId` no se puede cambiar tras publicar.
