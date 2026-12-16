# Práctica a mi ritmo

Entrega inicial basada en cc67dca; continuidad del ciclo de estudio en `sprint/practice-workflow`, desde c974965.

Elegí la mano y, opcionalmente, una región del cuaderno. Pulsá Practicar a mi ritmo. El teclado virtual se abre y el cursor espera cada ataque. Los aciertos parciales de un acorde quedan en verde. Al completar sus alturas, la práctica avanza hasta el siguiente ataque. Las notas de la mano acompañante quedan fuera de la evaluación.

Un error aparece como cabeza de nota roja con el nombre recibido, sobre la columna musical actual. En ambas manos se elige el pentagrama de la altura pendiente más cercana. Los empates favorecen el pentagrama superior. Esta elección permite usar el teclado simulado, cuya entrada no identifica mano.

El cursor de práctica se ubica con las cabezas de las notas pendientes y abarca sus pentagramas. La práctica completa comienza en el primer ataque de la mano elegida, aunque la escucha tenga una posición guardada. Una región comienza en su propio inicio. En el preludio de Bach, practicar la derecha comienza en el Sol4 que aparece después del silencio inicial. El cursor y la nota fantasma comparten esa columna, y la altura roja responde a la tecla recibida. Esta secuencia se verifica también al cambiar el zoom.

Omitir posición permite continuar y registra la omisión. Reiniciar práctica vuelve al comienzo del mismo pasaje. Las ligaduras piden un ataque por cadena. Una región que empieza dentro de una ligadura pide un ataque al comienzo de esa región. Al volver por una repetición se limpia el color de los aciertos anteriores. Los silencios se saltan.

La práctica conserva aciertos parciales aunque se suelte una tecla, por lo que admite completar acordes por partes con el mouse. Evalúa alturas y avances, con la duración y simultaneidad pendientes para la práctica a tempo. El micrófono y la evaluación a tempo son etapas futuras.

## Guardar, retomar y repasar

Cada entrada guarda el progreso del intento en este navegador. Al volver a la misma obra, mano y región, «Retomar práctica» recupera la posición y los aciertos parciales del acorde. Las teclas sostenidas y el error visual no se restauran. «Practicar a mi ritmo» inicia un intento nuevo; la posición de escucha guardada nunca salta las primeras notas de la práctica nueva. Cambiar de mano, navegar o escuchar conserva el intento pendiente. «Terminar práctica» lo cierra; «Reiniciar práctica» conserva su resumen e inicia otro en el mismo pasaje.

«Mi progreso» muestra los últimos 50 intentos de la obra: posiciones resueltas, resueltas sin error, teclas incorrectas y omisiones. No puntúa ritmo ni técnica. Una tecla equivocada sostenida cuenta una vez; volver a pulsarla cuenta otro error. Las repeticiones se contabilizan como ataques distintos, y sus dificultades se agrupan por compás escrito. «Repasar compás» prepara una región dentro de los límites del pasaje original y conserva la mano elegida. «Repetir pasaje» inicia otro intento sin borrar el anterior. «Exportar progreso» descarga el registro JSON; la importación de ese registro aún no está implementada.

El progreso usa `piano-attempts:v1:<hash-del-XML>`. Los cuadernos existentes siguen en `piano-practice:v1`, la posición de escucha en `piano-session:v1`, y los archivos en la biblioteca IndexedDB. No se migra ni modifica ningún MusicXML o cuaderno. Un almacenamiento ilegible se conserva y se informa el fallo en pantalla. No hay sincronización entre dispositivos. Dos pestañas que retoman exactamente el mismo intento pueden sobrescribir el avance de ese intento; los intentos con IDs distintos se combinan.

## Teclado y espacio de lectura

Durante la práctica, plegar el teclado conserva el intento y los atajos A–K. Z baja de octava y X sube; los campos de texto y los diálogos no capturan notas. «Octava pendiente» lleva al registro de una nota todavía pendiente, sin cambiarlo automáticamente. Las teclas pendientes tienen una indicación ámbar; los aciertos permanecen verdes sobre la partitura. Los controles de escucha secundarios se ocultan durante la práctica para dejar más espacio al atril.

Las notas fantasma usan sostenidos para las teclas negras. El nombre de una nota escrita al pasar el mouse conserva su grafía original. La altura del fantasma se calcula desde las líneas y la clave del pentagrama, con líneas adicionales cuando corresponde. Las notas fuera del área visible mantienen el aviso de la altura recibida en la barra. Una pulsación equivocada y un acierto parcial conservan el scroll manual. El seguimiento vuelve a actuar cuando la práctica avanza a otra posición.

Se comprobó el evaluador con pruebas unitarias de acordes, teclas sostenidas, omisiones, ligaduras y límites de región. Playwright comprueba el error de altura, alteración y octava, el progreso parcial, el reinicio, ambas manos, una región con ligaduras y el primer ataque de Clementi.
