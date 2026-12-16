# Práctica interactiva sobre la partitura

## Entrega de Sol

En el atril, pasá el mouse por una cabeza de nota para ver su nombre escrito arriba. En una pantalla táctil, tocá la nota. La etiqueta usa la grafía de la partitura, por ejemplo Re♭4.

Al reproducir, el cursor sigue mostrando la posición y las notas que suenan se resaltan en ámbar. Las notas silenciadas por la mezcla de manos quedan fuera del resaltado. Las notas ligadas se reproducen como un solo ataque y se resalta el segmento escrito correspondiente a cada instante. El resaltado se limpia al pausar, detener o cambiar de obra.

Abrí **Teclado virtual** desde la barra de reproducción. Las teclas muestran la letra para tocarlas desde la computadora. Podés mantener varias pulsadas a la vez, tocar con mouse o pantalla táctil y cambiar de octava con los botones − y +.

## Encargo para Astra

Partir de la rama `sprint/interactive-score`. Implementar primero **Practicar a mi ritmo** con el teclado virtual sobre una región y una mano seleccionada. Luego comprobar ambas manos y acordes. Mantener la reproducción normal como modo de escucha y conservar cuadernos, selecciones, bucles y los MusicXML.

`VirtualKeyboard` admite un callback `onNote` con eventos `{ type, pitch, time, source }`. `type` es `noteon` o `noteoff`, `pitch` usa numeración MIDI y `time` usa milisegundos de `performance.now()`. Los eventos ya pueden alimentar el evaluador. Hoy el teclado reproduce el sonido y muestra las teclas pulsadas.

Usar los ataques del pasaje para decidir qué se espera en cada posición. Las continuaciones de ligadura son segmentos visuales, sin un ataque nuevo. Para acordes, conservar los aciertos parciales y avanzar al completar el grupo. Saltar silencios en el modo a mi ritmo y ofrecer un control para avanzar si una posición no se puede resolver.

Marcar el acierto en verde sobre la nota escrita. Para un error, dibujar una nota fantasma roja como capa visual a la altura de la nota tocada, sobre el instante y pentagrama de práctica. Dar también una indicación breve de nota esperada y recibida. Definir qué pentagrama usar si ambas manos están activas y la entrada no indica mano. Probar Do4 frente a Re4, una alteración, un cambio de octava, un acorde parcial y una ligadura en una repetición. Verificar en Playwright con el teclado de pantalla y el de computadora.

Una vez validado el modo a mi ritmo, agregar práctica a tempo con evaluación independiente de altura y timing. Luego probar el micrófono como una segunda fuente de entrada, primero con notas individuales y un corpus de grabaciones etiquetadas. Antes de recomendarlo para piano acústico, medir latencia, falsos positivos y omisiones con un piano real, y documentar qué ocurre con acordes, pedal y sonido de acompañamiento. Una detección incierta debe poder expresarse sin marcar un error de ejecución.
