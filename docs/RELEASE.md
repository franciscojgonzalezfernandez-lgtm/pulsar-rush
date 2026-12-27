# Camino a las tiendas y a los anuncios

Estado: el juego ya está empaquetado con Capacitor (`android/`, `ios/`) y la CI genera un APK de
pruebas. Anuncios y compras funcionan con simuladores detrás de una interfaz
(`src/services/ads.ts`, `src/services/purchases.ts`): conectar los reales no toca el juego.

## Qué solo puede hacer el dueño (cuentas y pagos)
| Qué | Coste | Para qué | Nota |
|---|---|---|---|
| Cuenta de Google Play Console | 25 USD, pago único | Publicar en Android | Las cuentas personales nuevas deben pasar una prueba cerrada con 12 testers durante 14 días antes de publicar en producción. |
| Apple Developer Program | 99 USD al año | Publicar en iOS | Hace falta también para firmar la app y probarla en un iPhone con TestFlight. |
| Cuenta de AdMob (Google) | Gratis | Anuncios | Pide datos fiscales y de cobro. Los pagos empiezan al llegar al umbral mínimo. |
| Cuenta de RevenueCat | Gratis hasta cierto volumen de ingresos | Compras (gemas, packs, sin anuncios) | Opcional pero recomendable: una sola integración para las dos tiendas. |
| Decidir nombre y `appId` definitivos | — | Marca | El `appId` (`com.pulsarrush.game`) no se puede cambiar tras publicar. |
| Datos del responsable para la política de privacidad | — | Requisito de ambas tiendas | Nombre o empresa y un correo de contacto. |

## Recomendación de monetización
- **Anuncios: AdMob con mediación.** AdMob como base y, dentro de su mediación, redes adicionales
  (Meta Audience Network, Unity Ads, AppLovin) para que compitan por cada impresión. Se empieza solo
  con AdMob y se añaden redes cuando haya tráfico. Plugin: `@capacitor-community/admob`.
- **Formatos que ya usa el juego:** recompensado (medidor ×2–×10, dinero gratis, caja de suministros,
  ×2 dinero) e intersticial cada 3 vuelos. No hay banners.
- **Compras: RevenueCat** (`@revenuecat/purchases-capacitor`) para gemas, packs de dinero y "sin anuncios".
- **Consentimiento:** mensaje de privacidad de Google (UMP) para Europa y permiso de seguimiento (ATT)
  en iOS. Sin consentimiento se sirven anuncios no personalizados.

## Fases
1. **Preparación sin cuentas (se puede hacer ya)**
   - Integrar AdMob con los identificadores de prueba oficiales de Google y el flujo de consentimiento.
   - Integrar RevenueCat detrás de `purchases.ts` (queda inactivo hasta tener claves).
   - Icono, pantalla de carga y orientación vertical fija en Android e iOS.
   - CI: paquete de publicación de Android (AAB) y compilación de iOS en un runner macOS.
   - Página de política de privacidad y `app-ads.txt` en la web del proyecto.
   - Medir rendimiento en teléfonos reales y fijar la calidad gráfica por defecto.
2. **Android (necesita Play Console y AdMob)**
   - Crear la app en Play Console, firma de la app gestionada por Google, subir el AAB a prueba interna.
   - Crear en AdMob la app y los bloques de anuncios (recompensado e intersticial) y poner sus identificadores.
   - Productos de compra en Play Console y en RevenueCat.
   - Prueba cerrada (12 testers, 14 días si la cuenta es personal y nueva) y después producción.
3. **iOS (necesita Apple Developer)**
   - Identificador de app, certificados y perfil; compilación firmada en CI; TestFlight.
   - Etiquetas de privacidad, ATT, productos de compra en App Store Connect.
   - Revisión de Apple.
4. **Tras publicar**
   - Añadir redes a la mediación, ajustar frecuencia de intersticiales y precios con datos reales.

## Estado de la preparación (hecho sin cuentas)
- **AdMob integrado** (`src/services/monetization.ts`): recompensados e intersticiales, mensaje de consentimiento de Google y permiso de seguimiento en iOS. Usa los **identificadores de prueba** de Google: en la app se ven anuncios de muestra y no generan ingresos.
- **RevenueCat integrado** pero inactivo: sin claves, las compras siguen simuladas (`simulatePurchases: true`).
- **Restaurar compras** en la tienda del juego (obligatorio en iOS).
- **CI**: además del APK de pruebas genera el paquete de publicación de Android (AAB), sin firmar hasta que existan los secretos; un flujo aparte, de lanzamiento manual, compila el proyecto de iOS para el simulador.
- Icono, pantalla de carga y orientación vertical ya estaban hechos.
- En la web de pruebas todo sigue simulado: los anuncios reales solo existen dentro de la app.

## Qué cambiar cuando existan las cuentas
| Dato | Dónde se pone |
|---|---|
| Identificador de aplicación de AdMob (Android) | `android/app/src/main/res/values/strings.xml` → `admob_app_id` |
| Identificador de aplicación de AdMob (iOS) | `ios/App/App/Info.plist` → `GADApplicationIdentifier` |
| Bloques de anuncios (recompensado e intersticial, por plataforma) | `MONETIZATION.admob` y `testAds: false` |
| Claves públicas de RevenueCat | `MONETIZATION.revenueCat` y `simulatePurchases: false` |
| Productos (7: sin anuncios, 3 packs de dinero, 3 de gemas) | Crear en Play Console y App Store Connect con los identificadores de `MONETIZATION.products` |
| Clave de subida de Android | Secretos de GitHub: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` |
| `app-ads.txt` | En la raíz del sitio web que figure en la ficha de la tienda, con la línea que da AdMob |
| Lista completa de `SKAdNetworkItems` | `Info.plist`, de la guía de iOS de Google (ahora solo está el de Google) |

## Sin verificar
- Los anuncios y el consentimiento no se han visto funcionar en un dispositivo: el código compila y sigue la API del plugin, pero falta instalar el APK en un teléfono.
- Los identificadores de prueba de AdMob están escritos de memoria; hay que contrastarlos con la documentación de Google al crear la cuenta.
- RevenueCat no se ha ejecutado nunca (no hay claves).
- **La compilación de iOS no está comprobada**: el primer intento en la CI se canceló porque GitHub no asignó una máquina macOS (falta de capacidad), no por un error del proyecto. El flujo `iOS` se lanza a mano.

## Riesgos a tener en cuenta
- **Clasificación por edades:** el juego trata de misiles y objetivos militares; el cuestionario de
  contenido dará una edad recomendada superior a "para todos". No hay personas ni sangre.
- **Rendimiento:** nubes volumétricas y posprocesado no están medidos en móviles de gama media.
- **Compras simuladas:** mientras `simulatePurchases` sea `true`, la app regala las compras. Hay que ponerlo a `false` antes de publicar.
- **Secretos:** claves de firma y de API van en los secretos de GitHub, nunca en el repositorio.
