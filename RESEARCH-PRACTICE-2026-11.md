# Investigación de práctica: decisiones para Piano Playback Lab

Consulta: 18 de noviembre de 2026. Alcance: Piano Marvel, flowkey, Simply Piano y Synthesia. Revisión cualitativa acotada de comentarios originales públicos y documentación oficial; no es una encuesta representativa ni una prueba comparativa de los productos.

## Qué conservar y mejorar primero

La oportunidad más sólida para este proyecto es que cada intento sea comprensible y recuperable: ver qué se esperaba, qué se tocó, dónde ocurrió y cómo volver a practicarlo. Los testimonios consultados sugieren fricción en reconocimiento, seguimiento de la posición, visibilidad de la partitura y repetición de pasajes. No permiten calcular cuántos usuarios sufren cada problema ni declarar una aplicación superior.

| Prioridad | Decisión para este sprint | Criterio observable |
| --- | --- | --- |
| P0 | Preservar el motor de reproducción y el MusicXML; separar metadatos de estudio. | Abrir obras existentes conserva cuadernos, regiones, posición y reproducción. |
| P0 | Alinear nota esperada, cursor y error con el mismo ataque musical. | Derecha, izquierda y ambas manos funcionan con acordes, ligaduras, cambios de sistema, zoom y scroll. Un error no mueve la lectura inesperadamente. |
| P0 | Explicar el alcance del modo «A mi ritmo». | Indica que evalúa alturas y permite completar acordes por partes; no presenta el resultado como evaluación de ritmo, duración o técnica. |
| P1 | Guardar un resumen accionable por obra, mano y pasaje. | Muestra errores y omisiones separados, permite volver a un compás problemático y retomar tras recargar. |
| P1 | Dar más espacio a la partitura mediante controles plegables. | El teclado puede plegarse sin perder la sesión; los controles de práctica siguen accesibles. |
| P1 | Hacer visible la octava y el rango del teclado simulado. | Cambiar de octava es explícito; el usuario reconoce qué nota está tocando. Se explican los acordes por partes. |
| Posterior | Añadir práctica a tempo y entrada por micrófono como capacidades diferenciadas. | Se miden tiempos y confianza; una detección dudosa no se presenta automáticamente como error del pianista. |

Las decisiones y criterios de la tabla son propuestas de diseño nuestras, no conclusiones científicas de las fuentes.

## Evidencia por producto

### Piano Marvel: modos útiles, con expectativas distintas

Un usuario describe que el modo de espera deja de seguirlo al omitir una nota, mientras el modo a tempo lo obliga a alcanzar el acompañamiento. Las respuestas discrepan: varios consideran que esos comportamientos cumplen objetivos diferentes de estudio. El valor del hilo es mostrar una confusión de expectativas; no demuestra que el diseño cause malos hábitos. [Discusión original, agosto de 2026](https://www.reddit.com/r/PianoMarvel/comments/1vpnkvd/piano_marvel_practice_and_play_mode_is_leading_to/).

Piano Marvel documenta que Practice Mode sigue el ritmo del intérprete y da información inmediata sobre notas, mientras Play Mode evalúa notas y ritmo. Conviene conservar esa separación conceptual, con nombres y explicación visibles. [Practice Mode](https://pianomarvel.com/en/feature/practice-mode), [Play Mode](https://pianomarvel.com/en/feature/play-mode).

Otro usuario informa que el acompañamiento produce puntuaciones aun sin tocar, y que silenciarlo mejora la detección. Es un solo caso, repetido por el mismo autor en varios subreddits: no contarlo como tres testimonios independientes. [Comentario original, agosto de 2026](https://www.reddit.com/r/piano/comments/1vzxhtm/best_way_to_use_piano_marvel_with_microphone/).

La página oficial de micrófono recomienda auriculares o metrónomo sin acompañamiento para evitar que el micrófono capture la pista. Sus porcentajes publicados corresponden a condiciones ideales declaradas por el fabricante, sin un protocolo independiente revisado aquí. Para nuestro futuro micrófono, medir silencio, ruido, acompañamiento y piano real antes de prometer precisión. [Microphone Assessment](https://pianomarvel.com/en/feature/microphone-assessment).

### flowkey: conservar contexto y facilitar el acceso a los modos

Una reseña de Google Play de Lauren Jackson, del 23 de junio de 2024, valoraba los arreglos pero criticaba ver pocos compases y no una página completa. La respuesta del desarrollador de julio de 2024 reconocía el formato de scroll disponible entonces. Es evidencia histórica, no una descripción válida de todas las versiones actuales. La ficha consultada ahora anuncia partitura completa en tablet vertical, selección de mano, bucles, Wait Mode y Just Play, que sigue la interpretación incluso con algunas notas omitidas. [Ficha y reseñas originales de Google Play](https://play.google.com/store/apps/details?id=com.flowkey.app).

Un hilo de 2021 muestra a una persona que no encontraba el modo de espera hasta recibir instrucciones para seleccionar las manos. Es una anécdota antigua sobre descubrimiento de controles, útil para probar nuestros rótulos, no para juzgar su interfaz actual. [Discusión original](https://www.reddit.com/r/pianolearning/comments/lvmeis/thoughts_on_flowkey/). Las funciones de bucles, velocidad reducida y manos separadas también están descritas por flowkey. [Funciones oficiales](https://www.flowkey.com/en).

Aplicación al proyecto: mantener contexto de varios compases, hacer evidente qué mano y qué pasaje están activos, y permitir pasar de escucha a práctica sin buscar opciones ocultas.

### Simply Piano: el feedback debe permitir entender un bloqueo

Un usuario de piano acústico relata que una nota concreta no se reconoce y le impide progresar; pide calibración. Otros participantes aportan hipótesis, pero el hilo no establece la causa. No diagnosticar desafinación ni un fallo general de reconocimiento a partir de esto. [Comentario original consultado en noviembre de 2026](https://www.reddit.com/r/simplypiano/comments/1ws4pn2/simply_piano_app_cant_recognize_a_note_on_my_piano/).

La ayuda oficial distingue notas recibidas y notas correctas sugeridas mediante colores y un teclado visual. Esa separación respalda una interfaz donde «esperado» y «tocado» sean observables, además del color sobre la partitura. [Guía oficial, septiembre de 2026](https://piano-help.hellosimply.com/en/articles/7943490-learning-with-simply-piano-the-basics).

Su soporte recomienda auriculares conectados al dispositivo para evitar que el acompañamiento llegue al micrófono y advierte sobre la demora de Bluetooth. Es una restricción práctica de la entrada acústica, no una razón para atribuir cada desacierto al usuario. [Reconocimiento de notas: ayuda oficial](https://piano-help.hellosimply.com/en/articles/6210608-ways-to-improve-note-recognition-in-simply-piano-for-ios-keyboard-electronic-piano).

Aplicación al proyecto: conservar «Omitir posición», mostrar siempre la altura recibida y separar más adelante «no pude reconocer el sonido» de «reconocí otra nota».

### Synthesia: repetir errores y dar una vista amplia de la partitura

Un usuario pide registrar errores y repetir los compases con mayor dificultad, con algo de contexto previo. Otra respuesta pide reinicio automático y recibe indicaciones para configurarlo. Es una solicitud concreta de mejora, no prueba de que ninguna app tenga esa función. Tampoco verificamos la afirmación del autor de que el producto no se mantiene. [Discusión original, junio de 2025](https://www.reddit.com/r/synthesia/comments/1l2q6wx/error_tracking_and_auto_repeat/).

Synthesia documenta una vista de partitura que ocupa varias líneas al ocultar las notas descendentes. No debe describirse como una aplicación que sólo muestra barras. [Guía oficial de partitura](https://www.synthesiagame.com/support/guide/displaySheetMusic). También documenta archivos de metadatos separados del archivo musical para manos e indicaciones. Es un precedente compatible con nuestra decisión de trabajar sobre el MusicXML sin modificarlo. [Guía oficial de contenido](https://www.synthesiagame.com/support/guide/contentCreators).

Aplicación al proyecto: el resumen debe ofrecer una acción de estudio sobre los compases difíciles; una puntuación aislada no basta. La repetición automática debería ser optativa, para no interrumpir inesperadamente la lectura.

## Límites y siguiente validación

- Las búsquedas se orientaron a problemas relevantes para este proyecto: hay sesgo de selección. No se compararon tasas de fallos, valoraciones agregadas ni resultados de aprendizaje.
- Reddit y las reseñas contienen experiencias autodeclaradas, configuraciones incompletas y posibles problemas de versiones anteriores. Las fechas relativas del índice y de algunas páginas difieren; cuando no coinciden, se indica consulta en vez de inferir una fecha exacta.
- Las funciones actuales se contrastaron con fuentes del propio producto. Eso confirma lo que se ofrece públicamente, no su calidad bajo todos los dispositivos.
- No se realizaron entrevistas, pruebas de las cuatro apps ni ensayos de micrófono. No se contactó a usuarios ni se enviaron mensajes externos.
- El teclado de computadora sirve para probar el flujo y estudiar alturas. No debe confundirse su resultado con dominio del piano acústico o digital.
- Validación siguiente: observar una sesión de Bach y otra de Clementi sin ayuda; comprobar si se puede elegir una mano, preparar un pasaje, reconocer un error, repetir y retomar al día siguiente. Registrar los puntos de confusión antes de ampliar controles o añadir gamificación.
