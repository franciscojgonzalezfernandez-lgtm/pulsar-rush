# Requisitos del dueño

Lista viva de lo que ha pedido el dueño del proyecto. Cada punto se marca cuando está hecho y
verificado. No borrar puntos: si uno cambia, se anota el cambio.

Leyenda: ✅ hecho · 🔜 en curso · ⏳ pendiente

## Base (ya acordado)
- ✅ R1. Juego 3D original de lanzar un misil, llegar lejos y mejorarlo; publicable en App Store y Google Play.
- ✅ R2. Sin tutorial: se empieza directamente listo para lanzar.
- ✅ R3. Control táctil: mantener pulsado propulsa; deslizar a los lados gira.
- ✅ R4. Mundos realistas que cambian de temática (1 tierra, 2 mar/submarinos, 3 espacio, y así), con misil y dificultad propios. El misil empieza de cero en cada mundo.
- ✅ R5. Meta a unos 5.000 m, 6.000 m, y creciendo.
- ✅ R6. El atractivo es destruir objetivos propios de cada temática (tanques, torres de vigilancia, aviones aparcados, radares, antenas, barcos, submarinos, naves…).
- ✅ R7. Mejoras: motor, combustible, flotabilidad (planeo) y beneficio. *(Cambiado por R20.)*
- ✅ R8. Anuncios de vez en cuando, bonus por ver anuncios, compras de dinero y pago para quitar anuncios (simulados hasta tener cuentas).

## Tanda del 27-12-2026
- ✅ R9. **Inclinación con el dedo**: subir o bajar el dedo en vertical cambia la inclinación del misil para volar más plano o más alto.
- ✅ R10. **Espacio aéreo**: si se vuela demasiado alto aparece "Has salido del espacio aéreo" y hay unos segundos para volver; si no, el vuelo termina.
- ✅ R11. **Mejores gráficos**: terreno y materiales con mejor estilo 3D y mejores texturas.
- ✅ R12. **Progresión más lenta**: que 2 o 3 mejoras no disparen tanto la distancia.
- ✅ R13. **Ruleta de anuncio**: al ver el anuncio no se da ×3 fijo; gira una ruleta con ×2, ×3, ×6 y ×10, con probabilidad decreciente (×10 muy raro).
- ✅ R14. **Menús realistas sin emojis**: iconos generados gráficamente en 3D realista.
- ✅ R15. **Dinero al destruir un objetivo**: se cobra en el momento, con animación del dinero yendo a la banca; la misma animación al terminar el vuelo.
- ✅ R16. **Objetivo destruido no reaparece** en vuelos posteriores.
- ✅ R17. **Explosiones y desaparición del objetivo más realistas**; en general, animaciones más realistas.
- ✅ R18. **Línea verde del récord anterior** bien visible en el recorrido, y **línea de meta** bien visible.
- ✅ R19. **Volver a mundos superados** con el misil de ese mundo para destruir objetivos que quedaron.
- ✅ R20. **Sin mejora de "planeo"** (sustituye a parte de R7): solo se mejoran cohete, combustible y beneficio. El combustible alarga el impulso; mejorar el cohete mejora también el planeo.
- ✅ R21. **Banda sonora imponente, no de 8 bits**, propia por temática: militar en tierra, épica naval en el mar, sinfónica espacial en órbita. Se compone música original en ese estilo de cine (no se copian melodías con derechos).
- ✅ R22. **Efectos de sonido realistas y que enganchen**: explosiones que suenen a explosión, impulso de cohete real, dinero que suene a dinero, etc. Pensados para generar engagement (rachas de monedas, premios con fanfarria, ruleta con tic-tac).

## Estado de verificación
- R9–R20: comprobados con un bot en navegador de escritorio (capturas de tierra, mar y órbita) y con tests de `src/core`.
- R21–R22 (música y sonido): el código se ejecuta sin errores, pero **nadie lo ha escuchado todavía**; falta el oído del dueño.
- Nada de esta tanda se ha probado aún en un teléfono real.
