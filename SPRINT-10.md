# Sprint 10A y 10B · Escuchar, entender y volver a practicar

Versión privada. La primera pantalla sigue siendo el atril. La aplicación funciona sin cuenta. Las reglas se ejecutan en el dispositivo y se pueden inspeccionar.

## Recorrido corto

1. Abrí **Primeros pasos**, seleccioná la mano derecha y ajustá el tempo a 72. Entrá en **Practicar a mi ritmo**. Tocá W y después A, D, G. El primer acorde queda resuelto con una tecla incorrecta.
2. En **Pasaje → Aprender · Armonía** escuchá el compás. Desde una selección de notas también podés usar **Explorar selección**. El fragmento incluye las voces que suenan entre la primera y la última nota seleccionada, incluidas las sostenidas. La vista del atril permanece montada.
3. Probá las dos voces del ejemplo y luego el bajo. La lección sobre Sol7 y Do es preparada, independiente de la obra. **Sin partitura** abre un teclado libre. Volvé al atril y terminá la práctica. Las notas del ensayo libre quedan fuera del intento.
4. En **Mi progreso** elegí mano y tipo de práctica. Si hay una región activa, podés acotar el mapa. En el ejemplo, con historial vacío al empezar, la propuesta es el primer compás a 68 BPM. **Ver evidencia** muestra el motivo y las visitas. **Preparar repaso** fija mano, pasaje y tempo sin comenzar una toma. Elegí escuchar, practicar a tu ritmo o a tempo.
5. Cada casilla muestra posiciones limpias sobre evaluadas. Hacé clic para abrir los antecedentes por pasada. Los colores complementan las cifras. Descartar oculta la sugerencia para esa evidencia y filtro durante la sesión de la obra. Se puede recuperar. Las listas de intentos y tomas originales siguen disponibles debajo de los filtros del mapa.

## 10A · Fronteras

- [Sesión musical](lib/music-session.mjs) separa edición opcional, selección por anclas, posición, pasada, manos, región, zoom y tempo. El adaptador de práctica conserva el formato anterior. Un plan común elige la cronología interpretada de la obra o la escrita de una región para los dos relojes y el diagnóstico.
- El enrutador entrega cada evento de una fuente a un solo consumidor. La modalidad a tempo necesita recibir la marca de incertidumbre para evitar un falso fallo. En el ejercicio libre el observador muestra las últimas notas y no dispone del guardado de intentos.
- [Armonía](components/piano/Lesson.js) usa el transporte de audio y teclado existentes, detiene el ejemplo al salir y no pide permisos. Pausa la escucha del atril. Se puede explorar durante un ejercicio virtual a mi ritmo. Para una toma a tempo o con micrófono, primero hay que terminarla. La navegación a Aprender no finaliza una toma en curso.
- [Evolución prevista](docs/industrializacion/10-modos.md). Improvisación y composición quedan como consumidores futuros. No se agregó un editor, grabador ni servicio de generación.

## 10B · Cómo leer la evidencia

[Regla local v1](lib/learning.mjs). La unidad es una posición de ataque, incluso en un acorde. Se agrupa por edición, distribución de manos, mano, compás escrito e intento con pasada. Los filtros temporales operan sobre el pulso escrito y respetan regiones parciales. Una visita es una pasada de un intento por ese compás. Los intentos incompletos aportan sólo lo observado.

- A mi ritmo se usan teclas incorrectas y posiciones omitidas. Un acorde incompleto sin error aún no puntúa. En tomas a tempo se distinguen notas omitidas, incorrectas, tempranas y tardías. La evaluación original del motor permanece en el historial.
- Si falta la posición del cursor, un vínculo gráfico único o hay incertidumbre se descarta esa posición completa en el diagnóstico. Si no se puede reconstruir el intento se conserva aparte. Los registros históricos a mi ritmo sólo contienen las alturas aceptadas, errores, estado y orden. Se valida lo disponible contra el plan de la edición. No se deduce el ritmo de esos intentos.
- La prioridad por compás suma las fracciones de posiciones con dificultad de las tres visitas evaluables más recientes, ponderadas por 3, 2 y 1. Un empate se decide por fecha y luego número de compás. La evidencia antigua permanece visible. La franja del atril señala incidencias acumuladas, mientras la propuesta de repaso privilegia las recientes.
- El punto de partida es la última velocidad a tempo de esas visitas o el tempo de guía actual. Con dificultades se restan 4 BPM. Tres visitas limpias a la misma velocidad en tres tomas distintas, sin posiciones excluidas, permiten sumar 4 BPM. En los demás casos se conserva el tempo. Se aplica el intervalo 30–220. Son pautas de estudio revisables, sin validación pedagógica con pianistas todavía.
- Los datos de origen y el respaldo mantienen su esquema. El mapa se reconstruye. Los intentos a mi ritmo comparten la recuperación temporal por pestaña del cuaderno para recargas entre escritura y confirmación. Una versión distinta no se sobrescribe. La recuperación depende del espacio disponible y no sustituye al respaldo integral.

## Verificación

Con Node 24, las dependencias y las muestras reales preparadas según la [guía del atril](SPRINT-9.md), ejecutar `npm test`, `npm run test:real`, `npm run build`, `npm run build:check`, `npm run test:e2e -- --workers=2` y `node scripts/check-local-scores.mjs out`. Las pruebas nuevas están en [lógica](lib/learning.test.mjs) y [recorridos de Edge](tests/learning.spec.js). Las referencias visuales renovadas corresponden al botón de armonía en el panel del atril y al resumen de progreso.
