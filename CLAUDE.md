# Pulsar Rush — memoria del proyecto

## Objetivo
Publicar en App Store y Google Play un arcade casual **original** del género "proyectil que
evoluciona atravesando puertas", con estética neón sci-fi. Se inspira en el género, no copia
ningún juego concreto: nombre, arte, niveles, textos y sonido son propios. Mantenerlo así.

El dueño del proyecto quiere **interacción mínima**: decidir por defecto, documentar la decisión
en `docs/DECISIONS.md` y preguntar solo lo que nadie más puede responder (cuentas, pagos, marca).

## Estado
Ver `docs/PLAN.md` (fases, qué está hecho y qué depende del dueño).

## Stack
- TypeScript + Phaser 3 + Vite. Empaquetado nativo con Capacitor 9 (`android/`, `ios/`).
- Sin assets externos: texturas generadas por código en `src/scenes/Boot.ts`, sonido sintetizado
  en `src/services/audio.ts`. Fuente Orbitron (OFL) vía `@fontsource/orbitron`.
- Node >= 24 (lo exige la CLI de Capacitor 9). Vite y los tests funcionan con Node 22.

## Comandos
- `npm run dev` — servidor de desarrollo
- `npm test` — tests unitarios (Vitest) de `src/core`
- `npm run build` — typecheck + build a `dist/`
- `npm run sync` — build + `cap sync` (copia la web a android/ e ios/)

## Arquitectura
- `src/core/` — lógica pura y testeada, sin Phaser: puertas, generación de etapas (determinista
  por semilla), economía, evoluciones, guardado, textos es/en. **Toda regla de juego va aquí.**
- `src/scenes/` — Boot (texturas), Menu (mejoras), Game (partida), Result.
- `src/services/` — `ads.ts` y `purchases.ts` (interfaz + simulador; AdMob y las compras
  reales se enchufan con `setAdsProvider` / `setPurchasesProvider`), audio, haptics.
- `src/ui/widgets.ts` — texto neón, botones, fondo compartido.
- `src/config.ts` — resolución lógica 720×1280 (vertical), velocidades, colores.

## Convenciones
- Sin tutorial: el primer arranque va directo a la partida (decisión del dueño).
- Idioma del código y commits: comentarios en español, identificadores en inglés.
- Cualquier cambio de equilibrio se hace en `src/core/economy.ts` / `level.ts` / `tuning.ts` y debe
  pasar `tests/balance.test.ts` (simulador en `src/core/sim.ts`).
- La CLI de Capacitor aquí se ejecuta con `npx -y node@24 node_modules/@capacitor/cli/bin/capacitor sync`
  si el Node del entorno es 22.
- Los cambios se suben directamente a `main` (sin pull request), por indicación del dueño.
- Verificar cambios visuales jugando en navegador (Playwright + `window.__game`).
- Nunca commitear keystores, certificados ni claves (ver `.gitignore`).
- `appId` (`com.pulsarrush.game`) y nombre son **provisionales** hasta que el dueño confirme
  la marca; el `appId` no se puede cambiar tras publicar.
