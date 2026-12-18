# Sprint 11 · Del atril a la improvisación

## Un recorrido de cinco minutos

1. Abrí el preludio BWV 846 de Bach. En el mapa arrastrá entre los compases 1 y 4. En **Pasaje**, cambiá **Sin cifrado** por **Acordes**. La lectura esperada es C → Dm7/C → G7/B → C. En **Grados** se lee I → ii⁴₂ → V⁶₅ → I. Probá también seleccionar notas y elegir **Explorar selección**.
2. Pulsá **G7/B**. En **Avanzado**, compará las notas reales con la propuesta. El bajo es Si. Escuchá el acorde, luego el pasaje y la reducción. En el selector de acompañamiento elegí **Solo bajo**. Volvé al original antes de comparar tonalidades.
3. Activá **Desafío auditivo**. Escuchá la reducción del tercer compás y cantá la fundamental. La respuesta para esa lectura es Sol. El ejemplo de las dos voces al pie es un ejercicio fijo que podés usar como referencia independiente.
4. Elegí **Improvisar**, bajá el tempo y arrancá el bucle con **Izquierda original**. Sobre Sol7, tocá Si y Fa. Cuando aparezca Do, probá Do y Mi. Podés usar J y F, luego K y D. Activá o quitá la guía. Cada tecla tocada se escucha aunque sea cromática. El ejercicio queda fuera de las estadísticas de práctica.
5. Con **Sin partitura** elegí ii–V–I, blues de doce compases o una progresión propia. Por ejemplo, escribí `Dm7 G7 Cmaj7/E Cmaj7`. Iniciá la base y pulsá **Grabar idea**. Tocá una frase, finalizala, escuchala y guardala con un nombre. La vas a encontrar en **Mis ideas**. **Biblioteca → Respaldo** permite llevarla a otro perfil.

## Cómo se obtiene la lectura

[El lector](lib/musicxml.js) conserva la armadura de cada compás. [La sesión](lib/music-session.mjs) delimita primero los extremos de la selección, después la región o, en ausencia de ambas, el compás actual. Toma todas las voces que suenan entre esos límites, aunque se esté estudiando una sola mano. Se incluyen ligaduras que vienen de antes. **Compases completos** amplía el contexto dentro del laboratorio. El atril conserva los límites originales.

[El análisis](lib/harmony.mjs) se ejecuta en el navegador sobre el tiempo escrito. Estima la tonalidad a partir de la armadura, el modo declarado, las duraciones y el bajo final. Evalúa tríadas, acordes suspendidos, sextas, séptimas y algunas novenas por su cobertura temporal, bajo, notas ausentes y relación con la escala. Compara la lectura de un compás con posibles divisiones en ataques internos. Un arpegio puede formar un solo acorde. Los cambios de armadura y ciertas resoluciones apoyadas por el acorde siguiente pueden sugerir cambios de centro.

El cifrado señala el bajo más grave observado en el intervalo. La reducción lo lleva a un registro cómodo y reúne las demás notas en posición cerrada. La inversión se determina por la nota del bajo. Los enlaces auténticos, plagales o evitados describen la sucesión local. Para confirmar una cadencia hay que escuchar también la frase. Los movimientos del profesor se calculan buscando el sonido más cercano del acorde siguiente. La detección de notas de paso, bordaduras y otros adornos utiliza vecinos en la misma voz escrita.

**Cómo leer la confianza.** Alta, media y baja comparan la cobertura y la distancia entre alternativas. La cobertura se calcula sumando las duraciones de las notas del acorde sobre el tiempo acumulado de todas las voces. Esa cifra mide presencia, no probabilidad de acierto. Un signo de pregunta avisa de competencia entre lecturas o evidencia débil. Con menos de tres alturas distintas o sin suficiente apoyo aparece **Sin definir**. En esos casos, ampliá el fragmento o escuchá el original. La reducción puede conservar solo el bajo.

## Tiempo, sonido y datos

- [Acompañamientos](lib/improv.mjs) ofrece siete opciones según el material. La izquierda requiere una mano identificada. La reproducción original del pasaje mantiene el mapa de tempo. Las bases se reproducen con pulso regular entre 30 y 240 negras por minuto. El transporte admite hasta doce semitonos en cada dirección y solo afecta al laboratorio. El cifrado libre acepta hasta 64 compases, un acorde por compás, con letras A–G, alteraciones y bajos separados por barra. Los modos libres usan la tonalidad elegida como contexto.
- La guía presenta acorde, posibles tensiones escalares, demás notas de la escala y cromatismos. El pentagrama de ayuda cubre Do4–Do5. El teclado puede extenderse a 88 teclas. Para empezar hay que terminar una toma a tempo o desconectar el micrófono. La práctica a ritmo propio se suspende mientras está abierta la ventana.
- [Ideas](components/piano/Ideas.js) registra hasta 4096 ataques del teclado virtual, sus duraciones y los solapamientos, a partir de la primera tecla. Al finalizar se cierran las notas aún sostenidas. La reproducción recupera la frase sola. Se guarda el nombre, fecha, referencia de edición cuando corresponde, contexto breve, tempo y notas. La base, la señal de micrófono y el MusicXML quedan fuera de ese registro.
- Las ideas utilizan `piano-ideas:v1` en el espacio de estudio activo. [La copia](lib/study-archive.mjs) agrega `library/ideas.json` y la marca de esquema `ideas:1` cuando hay datos. Las copias anteriores siguen siendo legibles. Para restaurar una copia con ideas hace falta la versión 11 o posterior. [La conciliación](lib/study-data.mjs) valida límites, conserva registros distintos y presenta conflictos de identidad. La interfaz pide confirmación si se abandona una toma pendiente.
- El análisis y las capas son transitorios. Abrir la lección mantiene montado el atril. Los archivos MusicXML, las digitaciones y las regiones de práctica no se modifican al transportar, ensayar o responder.

## Comprobaciones y alcance

En Node 24, con los archivos de prueba de `npm run fetch:scores` y Edge, ejecutá

```sh
npm test
npm run test:real
npm run test:harmony
npm run build
npm run build:check
npm run test:e2e -- --workers=2
```

[El recorrido de catálogo](scripts/check-harmony.mjs) verifica continuidad y límites de la base en 94 ediciones, 4136 compases y 5460 intervalos. En esta versión hubo 208 intervalos sin acorde definido y 1293 lecturas de confianza baja. Las referencias de regresión cubren nueve tonalidades de obra y 22 acordes con sus grados en Bach, Clementi, Mozart, Beethoven, Chopin, Debussy, Schumann, Satie y Burgmüller. Son ejemplos de desarrollo, no una evaluación independiente de precisión sobre las obras completas.

[Pruebas musicales y de datos](lib/harmony.test.mjs) y [recorridos de navegador](tests/harmony.spec.js) complementan la regresión del atril. El ejemplo de Bach verifica arpegios, inversiones, escucha y vuelta a la reproducción. El escenario de improvisación comprueba ciclo, captura, persistencia y traslado por respaldo. La referencia de escritorio cambia solo en el panel de pasaje. La prueba de la nota fantasma conserva la tolerancia inferior a un píxel.

La lectura tonal puede fallar en contrapunto denso, cromatismo, cambios de tonalidad sin armadura y escrituras enarmónicas. Las etiquetas usan una preferencia simplificada de sostenidos o bemoles. El profesor funciona con reglas locales. Para medir calidad musical general queda pendiente un corpus distinto, anotado por músicos, con alternativas admisibles.
