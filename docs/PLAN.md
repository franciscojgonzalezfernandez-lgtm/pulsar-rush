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
- ⏳ Curva de dificultad: simular 50 etapas con un bot y ajustar costes/recompensas
- ⏳ Tutorial de primera partida y pausa al salir de la app
- ⏳ Música, vibración háptica, más variedad (obstáculos móviles, puertas que se desplazan)
- ⏳ Zonas seguras (notch / isla dinámica) y prueba en pantallas 18:9–21:9 y tablet
- ⏳ Rendimiento en gama baja (objetivo 60 fps)

## Fase 3 — Identidad y material de tienda
- 👤 Confirmar nombre y `appId` (comprobar que no existe en las tiendas ni como marca)
- ⏳ Icono y pantalla de carga (generados por código)
- ⏳ Capturas automáticas para todas las medidas de tienda (Playwright)
- ⏳ Ficha: descripción es/en, palabras clave, política de privacidad (página pública)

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
