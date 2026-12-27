# Plan del proyecto

Leyenda: ✅ hecho · 🔜 siguiente · ⏳ pendiente · 👤 requiere al dueño

## Fase 1 — Prototipo jugable ✅
- ✅ Primer prototipo 2D (descartado, ver decisión 22) y base del proyecto: Vite + TypeScript, tests, CI
- ✅ Proyectos nativos Android e iOS con Capacitor, bloqueados en vertical
- ✅ Repositorio en GitHub con CI (tests, build web, APK de depuración) y web de pruebas en Pages

## Fase 2 — Juego 3D 🔜
- ✅ Reescritura en three.js: lanzar, propulsar manteniendo pulsado, girar deslizando, planear
- ✅ Mundos realistas por temática (tierra, mar, órbita; 6 paletas) con misil propio y meta a 5.000 m (+500 por mundo)
- ✅ 17 tipos de objetivo destruible con explosión y premio; obstáculos y bidones de combustible
- ✅ Mejoras cohete / combustible / beneficio; 6 evoluciones del misil; reinicio por mundo
- ✅ Recompensa de vuelo con ×3 por anuncio, ×2 durante 3 vuelos, tienda, cápsula cada 2 h, sin anuncios, intersticial cada 3 vuelos (todo simulado)
- ✅ Equilibrio medido con simulador: cada mundo se supera en 13–45 vuelos
- ✅ Verificado con un bot en navegador (tierra, mar y órbita) sin errores
- ✅ Tanda R9–R22 (`docs/REQUIREMENTS.md`): inclinación, espacio aéreo, texturas y reflejos, ruleta, iconos 3D, cobro al instante, objetivos permanentes, restos y explosiones, línea de récord, volver a mundos, banda sonora orquestal y efectos realistas
- ✅ Tanda R23–R33: eje vertical invertido, techo más alto, menos planeo, impacto que termina el vuelo, billetes, medidor de multiplicador, panel de fin de vuelo nuevo, gemas con aspectos y último mundo, más detalle en objetivos
- ⏳ Prueba del dueño en teléfono real y ajustes de control y dificultad 👤
- ⏳ Rendimiento en gama baja (objetivo 60 fps)
- ⏳ Más temáticas (ártico naval, ciudad, luna) y objetivos móviles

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
- La música y los efectos nuevos no los ha escuchado nadie todavía (se generan por código).
- No se ha probado en ningún teléfono real ni se ha compilado iOS.


El camino a las tiendas y a los anuncios reales está detallado en `docs/RELEASE.md`.
