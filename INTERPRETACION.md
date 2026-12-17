# Interpretación y técnica

## Recorrido corto

1. Abrí el Preludio de Bach. Elegí la mano derecha y los dos primeros compases en el mapa.
2. Pulsá **A tempo** o P. Empezá lento, con cuatro pulsos de entrada. El pulso de referencia es la negra. El acompañamiento regula la otra mano cuando está asignada.
3. Elegí teclado o micrófono. En el teclado, Z y X cambian de octava. El selector amplía el tramo visible hasta 88 teclas. A–K conservan su correspondencia con la octava indicada.
4. Dejá correr la toma hasta el final para guardarla. Q o Escape la cancelan. El reloj avanza durante los silencios y los errores. **A mi ritmo** sigue esperando a que completes la posición.
5. En **Mi progreso** podés comparar intentos del mismo pasaje y mano, escuchar lo tocado con síntesis o practicar un compás difícil. El botón de repetición inmediata usa teclado. Para volver a escuchar el piano, elegí **Configurar entrada** y activá el micrófono.
6. Para probar acordes y digitación, abrí **Primeros pasos**, elegí mano derecha, compás 1 y **Sugerir digitación**. Ajustá tu alcance y fijá cualquier dedo antes de aplicar una alternativa. La comodidad se evalúa con una heurística. Verificá cada sugerencia al piano.

## Cómo se evalúa

Un reloj de audio programa preparación, subdivisiones, acompañamiento y cursor. Una obra completa usa las repeticiones y los cambios de tempo del archivo. Una región recorre el intervalo escrito. Las ligaduras no generan ataques extra. La entrada a mitad de una ligadura sí requiere tocar.

Cada ataque se asigna a la altura pendiente más cercana dentro de una ventana de 220 ms o dos tolerancias, lo que sea mayor. Las notas acertadas se dividen en anticipadas, a tiempo y tardías. La proporción de notas usa aciertos sobre aciertos, omisiones y extras. El ritmo usa aciertos a tiempo sobre alturas acertadas. El desfase es positivo si llegaste tarde. La dispersión es la desviación estándar de los desfases. No se puntúan duración, dinámica, pedal ni técnica.

El mapa distingue compases con desvíos de ritmo mediante una marca rayada. La velocidad adaptativa suma 4 BPM tras tres tomas limpias a la misma velocidad y resta 4 con al menos dos omisiones o extras si hubo entrada. Se aplica al repetir.

## Micrófono y privacidad

Se solicita permiso al pulsar **Micrófono**. Usá auriculares para no volver a captar el metrónomo o el acompañamiento. Medí el ruido ambiente en silencio y tocá un La4 para ajustar la afinación. La medición por pulsaciones estima el retraso combinado con tu reacción, sin medir por separado el retardo del hardware.

El detector local compara picos espectrales, sus armónicos y el inicio de cada sonido. El modo predeterminado se orienta a líneas de una sola nota. En una toma a tempo, si reconoce una voz de un acorde, deja las otras sin evaluar hasta detectar más ataques. El modo experimental admite hasta cuatro candidatos. En las mezclas de Do3 con Do4 y de Do4 con Do6 solo identificó la nota más grave. La resonancia, el pedal, el ruido, las notas muy graves y los ataques rápidos también pueden confundirlo. En **A mi ritmo** se pueden tocar las voces de un acorde por separado.

El laboratorio analiza los primeros 15 segundos del primer canal de un archivo de hasta 15 MB. Las muestras de prueba y sus créditos están en [tests/fixtures/acoustic](tests/fixtures/acoustic/CREDITOS.txt). Falta validar en una sala con un piano y micrófono físicos.

Las últimas 12 tomas por partitura quedan en el navegador, separadas del cuaderno y del MusicXML. Se guardan eventos musicales y resultados. El audio del micrófono permanece en memoria durante el análisis. La escucha posterior sintetiza los eventos reconocidos. La exportación JSON de progreso incluye las tomas.

## Verificación

Con las dependencias instaladas, ejecutá `npm test`. Para las ediciones externas, prepará las copias con `npm run fetch:scores` y ejecutá `npm run test:real`. La prueba de navegador usa Edge y se ejecuta con `npm run test:e2e -- --workers=2`. Las pruebas de micrófono inyectan audio en un flujo del navegador, ejercitan el procesador de audio y comprueban que se libere la entrada. Para la compilación, usá `npm run build` sin compartir la carpeta de salida con el servidor de desarrollo.
