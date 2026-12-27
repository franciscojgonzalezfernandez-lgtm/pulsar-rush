# Plan del proyecto

Leyenda: ✅ hecho · 🔜 siguiente · ⏳ pendiente · 👤 requiere al dueño

## Fase 1 — Prototipo jugable ✅
- ✅ Proyecto Vite + TypeScript + Phaser, tests y CI
- ✅ Bucle completo: menú con mejoras → partida → núcleo → resultados
- ✅ 6 evoluciones, puertas cargables, bloques, guardado local, es/en, sonido sintetizado
- ✅ Proyectos nativos Android e iOS generados con Capacitor, bloqueados en vertical
- ✅ Verificado con un bot en navegador: etapas 1 y 4 completadas sin errores
- ✅ Repositorio en GitHub con CI en verde: tests, build web y APK de depuración de Android

## Fase 2 — Pulido y equilibrio 🔜
- ✅ Simulador de equilibrio (`src/core/sim.ts`) y test de regresión: el jugador medio necesita
  1–5 partidas por etapa en las 40 primeras; nadie se queda atascado
- ✅ Las puertas ya no destruyen la nave y toda partida da créditos (evita bloqueos de progreso)
- ✅ Sin tutorial: el primer arranque abre directamente la partida. Botón de pausa y pausa automática al salir de la app
- ✅ Bonus por anuncio (×3 al terminar, ×2 durante 3 partidas) y botón "sin anuncios", ambos con simulador
- ✅ Música generativa propia, vibración háptica, filas de bloques móviles desde la etapa 3
- ✅ Pantallas alargadas (hasta 20:9) sin bandas y margen seguro para notch / isla dinámica
- ✅ Web de pruebas publicada y verificada: https://franciscojgonzalezfernandez-lgtm.github.io/pulsar-rush/
- ⏳ Suavizar picos de dificultad a partir de la etapa 50
- ⏳ Rendimiento en gama baja (objetivo 60 fps) y prueba en teléfonos reales 👤
- ⏳ Más variedad: nuevos tipos de obstáculo y núcleos con patrones

## Fase 3 — Identidad y material de tienda 🔜
- 👤 Confirmar nombre y `appId` (comprobar que no existe en las tiendas ni como marca)
- ✅ Icono y pantalla de carga generados por código (`assets/`, volcados a android/ e ios/ con `@capacitor/assets`)
- ✅ Borrador de política de privacidad en la web de pruebas (`public/privacy.html`)
- 👤 Datos del responsable para la política de privacidad (nombre o empresa y correo de contacto)
- ⏳ Capturas automáticas para todas las medidas de tienda (Playwright)
- ⏳ Ficha: descripción es/en y palabras clave

## Fase 4 — Monetización
- 👤 Crear cuenta de AdMob y dar los identificadores de app y de bloques de anuncios
- ⏳ Integrar AdMob tras `AdsProvider`, consentimiento RGPD (UMP) y ATT en iOS
- ⏳ Compra "sin anuncios" (StoreKit / Play Billing) con restauración de compras
- ⏳ Analítica básica (retención, etapa alcanzada)

## Fase 5 — Publicación
- 👤 Google Play Console: 25 USD pago único, verificación de identidad.
  Las cuentas personales nuevas deben hacer una **prueba cerrada con 12 testers durante 14 días**
  antes de poder publicar en producción: conviene crear la cuenta cuanto antes.
- 👤 Apple Developer Program: 99 USD/año. La compilación y firma de iOS necesita macOS
  (un Mac propio o un runner macOS de GitHub Actions con los certificados como secretos).
- ⏳ Firma: keystore de Android y certificados de iOS guardados como secretos de CI, nunca en el repositorio
- ⏳ Publicación automática con Fastlane desde GitHub Actions (pista interna / TestFlight)
- ⏳ Cuestionarios de tienda: clasificación por edades, seguridad de datos, etiquetas de privacidad
- ⏳ Prueba cerrada → revisión → lanzamiento

## Qué necesito del dueño (resumen, por orden)
1. Crear la cuenta de Google Play Console ya, por la espera de 14 días.
2. Confirmar el nombre.
3. Cuenta de Apple Developer y de AdMob cuando lleguemos a las fases 4–5.

## No verificado todavía
- El APK de pruebas se compila en la CI, pero no se ha instalado en ningún dispositivo.
- No se ha probado en ningún teléfono real ni se ha compilado iOS.
