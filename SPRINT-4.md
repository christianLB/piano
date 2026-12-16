# Sprint 4 — Atril y práctica por manos

## Resultado

Rama `sprint/score-first-studio`, basada en `7170b2f`. El objetivo es trabajar sobre la partitura desde el primer momento, con controles estables y manos separadas. Main permanece intacta.

La pantalla funciona como un atril. La partitura ocupa el área central y tiene su propio desplazamiento, mientras reproducción, tempo y elección de manos permanecen visibles abajo. La cabecera muestra la obra actual. Se eliminaron las tarjetas y títulos grandes que desplazaban la música hacia abajo.

La biblioteca es un panel modal accesible desde la cabecera. Conserva las cinco obras reales, ejemplos, favoritos, búsqueda, archivos propios y procedencia. Permite importar archivos también desde pantallas pequeñas. El cuaderno se abre a la derecha cuando hace falta y se puede cerrar. En escritorio el atril se adapta a su anchura; en pantallas pequeñas el cuaderno aparece sobre la partitura. La selección conserva sus IDs al redimensionar.

Las acciones de marcador y región aparecen al seleccionar. Se mantienen clic, Shift+clic, selección múltiple, arrastre, menú contextual, marcadores, regiones y copia de seguridad. El modo enfoque oculta las barras secundarias. Espacio reproduce o pausa, y Escape permite salir del enfoque o cerrar los diálogos. El seguimiento del cursor desplaza únicamente el área de la partitura.

## Manos separadas

- Controles directos de Ambas, Derecha e Izquierda.
- La mano no elegida queda atenuada en sus notas, manteniendo el contexto musical.
- La guía de la parte elegida, el acompañamiento de la otra mano y las otras partes tienen volúmenes independientes.
- «Escuchar mi parte» reproduce la parte elegida y silencia el resto.
- «Yo toco · la otra acompaña» silencia la guía de la mano elegida y reproduce la contraria. Se puede reducir su volumen.
- Elegir otra mano durante la reproducción pausa en la posición actual. Se reanuda con la nueva elección sin cambiar el pasaje preparado.
- La asignación y los volúmenes se guardan por obra, en metadatos independientes del MusicXML.
- La escucha avanzada de un pentagrama concreto sigue disponible. Mientras está activa, sustituye la mezcla de manos; elegir una mano vuelve a la mezcla normal.

La asignación inicial reconoce un piano de dos pentagramas y partes nombradas explícitamente como derecha/izquierda. El modelo admite tanto el gran pentagrama de Bach como las partes distintas de Clementi. En Schumann mantiene la voz como «Otra parte», sin confundirla con la mano derecha.

Una parte única o ambigua no se asigna arbitrariamente a una mano. «Sonido y manos» permite corregir cada pentagrama y guarda la elección. La separación usa la parte y el pentagrama codificados, nunca un umbral de altura. Los cruces de pentagrama y varias manos dentro de un mismo pentagrama necesitan revisión: esta versión no infiere automáticamente la mano ejecutante de cada nota en esos casos.

La inspiración funcional es el trabajo de pasajes con manos separadas y posterior unión descrito por [Piano Marvel](https://pianomarvel.com/en/article/what-is-practice-mode). La interfaz y la implementación de Playback Lab son propias. No se afirma equivalencia con sus funciones de evaluación o detección MIDI.

## Comprobación

- `npm test` — 20 pruebas unitarias aprobadas.
- `npm run test:real` — 4 pruebas musicales sobre archivos reales aprobadas.
- `npx playwright test --workers=2` — 28 escenarios aprobados en Microsoft Edge.
- Catálogo en vivo — prueba adicional de las cinco obras con descargas reales, sin sustituir las respuestas de red.
- `npm run build` — exportación de producción aprobada.
- Producción servida por HTTP — Clementi descargado desde su fuente, mano derecha elegida, acompañamiento de izquierda al 65%, reproducción, recarga con ajustes conservados y creación de región en bucle. Sin errores de ejecución en la página.

Las pruebas de audio observan osciladores y envolventes nativos de Web Audio, sin sustituir el motor. En el ejemplo de cuatro compases se comprueban 16 ataques de la derecha y 6 de la izquierda. En la práctica con guía silenciada y acompañamiento al 40% se comprueban los 6 ataques de la izquierda y una amplitud de 0.034, proporcional al nivel base 0.085.

Los escenarios nuevos verifican la separación visual y sonora, la asignación de Clementi y Schumann, corrección manual de una parte ambigua, recuperación de preferencias, controles visibles al desplazar partituras largas, foco de los diálogos, teclado, importación móvil y tamaño del área musical. Se mantienen las pruebas anteriores de selección, persistencia entre pestañas, copias del cuaderno, ligaduras, repeticiones y límites de bucles.

Se revisaron cinco referencias visuales —atril de escritorio, atril a 390 px, biblioteca en ambos tamaños y cuaderno— y capturas de producción con una obra real. Las referencias anteriores se actualizaron por el rediseño intencional y luego pasaron en la suite completa. La comprobación a 390 px se realizó en Edge de escritorio, no en un teléfono físico.

## Qué se conserva y qué queda pendiente

Se conservan los MusicXML, los identificadores musicales y los cuadernos anteriores. No se añade edición de partituras ni back office. El sonido sigue siendo sintetizado. No hay detección de lo que toca el usuario, evaluación MIDI, modo de espera por nota, metrónomo ni cuenta de entrada en esta entrega.

Siguen vigentes las limitaciones musicales de Sprint 2: D.C./D.S./Coda, pedal interpretado, ornamentos, transposición instrumental y repeticiones a mitad de compás requieren más trabajo. La mezcla por manos no resuelve esas limitaciones. Los cambios de tempo siguen comprobados con un ejemplo controlado, pendiente ampliar esa cobertura con una obra real que los incluya.

Los archivos y ajustes se guardan en este navegador. No hay sincronización entre dispositivos. La exportación del cuaderno contiene marcadores y regiones; la asignación de manos y los volúmenes permanecen en los ajustes locales de la obra.

La publicación conserva el acceso privado existente. El PR público sigue pendiente de autorización expresa para publicar el código recuperado del prototipo privado, bloqueado anteriormente por la revisión automática. No se realizó merge en main.
