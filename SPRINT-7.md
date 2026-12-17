# Sprint 7 · Biblioteca y repertorio

Desde **Biblioteca**, buscá «Chopin op 9 2» o «Para Elisa». La búsqueda admite palabras en distinto orden y nombres con o sin acentos. Cada tarjeta usa las primeras alturas de la melodía como dibujo. Para leer la notación real elegí **Ficha**. Allí se carga la edición en un atril independiente y se comparan las posiciones de práctica con las notas y el cursor del lector.

Hay 94 entradas en Repertorio. Se conservan las 15 anteriores, incluido el primer sistema interactivo de Alkan con su facsímil. Las 79 nuevas son piezas, estudios, movimientos y variaciones de piano solo. Cada uno tiene un MusicXML diferente. No son 79 ciclos completos. Las ediciones nuevas se sirven con la app. Las seis muestras de OSMD siguen requiriendo conexión para abrirse por primera vez.

- **Recientes** recupera las últimas obras abiertas, con manos, tempo, posición y región de trabajo.
- **Favoritos** conserva las estrellas anteriores. **Colecciones** permite reunir ediciones sin mover sus archivos. Pulsá el signo más de una tarjeta para agregarla o quitarla. Eliminar una colección conserva las partituras y el cuaderno.
- **Mis archivos** filtra las ediciones importadas. Se puede seleccionar más de un archivo, elegir una carpeta o soltar archivos sobre la biblioteca.
- **Importar lote** revisa cada entrada por separado. Detecta duplicados por SHA-256 del texto descomprimido dentro de los archivos personales. Dos ediciones distintas de una obra pueden convivir. Los originales permanecen en IndexedDB, separados del cuaderno, el progreso y las colecciones. Cancelar conserva lo ya importado.
- **Más ediciones** busca en una copia local del índice de Noctave, excluyendo las ediciones incluidas. El enlace abre la fuente. Descargá el MXL y arrastralo a la biblioteca. La importación por enlace requiere HTTPS y permiso de lectura desde otra web (CORS). No se envían credenciales ni se usa un servidor intermediario.

## Alcance del control

El lector admite MusicXML de tipo score-partwise en UTF-8 y [MXL con contenedor estándar](https://www.w3.org/2021/06/musicxml40/tutorial/compressed-mxl-files/). El límite es de 5 MB por partitura, también tras descomprimir. Un ZIP de archivos sueltos no es un MXL. Para importar una carpeta de partituras comprimidas, cada MXL debe tener su propio contenedor. Los PDF y los archivos nativos de MuseScore requieren una conversión previa.

La ficha verifica que el cursor alcance el final, busca las cabezas de nota por compás, pentagrama, pulso y altura, y muestra los símbolos con limitaciones conocidas. Una posición vinculada indica que se encontró su destino gráfico. No garantiza una interpretación de los adornos, el pedal o el fraseo. La tonalidad usa la edición o la indicación del archivo. Cuando falta el modo, «armadura» identifica la referencia mayor de esa armadura. Los niveles proceden de Noctave y son orientativos.

## Fuentes y atribución

Se consultó el [catálogo de Noctave](https://noctavepiano.com/partitions/) con 235 fichas. Para piano solo se priorizaron las ediciones con MusicXML, identificación de la fuente, licencias explícitas y ataques para las dos manos. Se mantuvo la atribución de cada edición en el XML y en [el índice de la app](lib/shelf.json). El campo `credit` reproduce la declaración de la edición, con el responsable de la transcripción, la procedencia y el enlace a los detalles cuando están indicados. Cada ficha incluye la fuente. Se tradujeron títulos para el buscador y se agruparon los archivos en dos volúmenes ZIP sin editar las notas.

| Licencia de la edición añadida | Archivos |
| --- | ---: |
| [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 41 |
| [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 27 |
| [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 11 |

Por ejemplo, el [Nocturno Op. 9 n.º 2](https://noctavepiano.com/partitions/chopin-nocturne-op9-2/) usa la edición de Noctave basada en la transcripción de Renato Biolcati Rinaldi para Mutopia. [Mutopia Project](https://www.mutopiaproject.org/) ofrece fuentes editables en LilyPond. [OpenScore Lieder](https://github.com/OpenScore/Lieder) es otra referencia para el estudio de repertorio vocal. Esta selección usa los archivos de Noctave. La búsqueda adicional es un índice estático y no consulta esos repositorios en vivo.

## Comprobar y reconstruir

1. Con las dependencias instaladas, prepará las seis muestras externas y las pruebas anteriores con `npm run fetch:scores`.
2. Ejecutá `npm test` y `npm run test:real`. Los controles comprueban hashes, créditos, lectura, mapeo de manos y planes de tempo para cada edición empaquetada.
3. Ejecutá `npm run test:e2e -- --workers=2` en Edge. Para compilar en la misma carpeta, detené primero el servidor de desarrollo y ejecutá `npm run build`.
4. Ejecutá `node scripts/check-local-scores.mjs out` para recorrer las 79 ediciones en la exportación, sin descargar contenido externo. Se pueden indicar identificadores después de `out` para repetir solo algunas.
5. Para reconstruir los volúmenes, usá `node scripts/pack-repertoire.mjs`. En una copia limpia toma los originales de los volúmenes usando los hashes del índice. Para renovar la selección se usa una carpeta de trabajo `public/repertoire` con los originales nombrados según el identificador de Noctave. El índice de fuentes está en [lib/noctave-index.json](lib/noctave-index.json). La variable opcional `NOCTAVE_INDEX` acepta la ruta a una copia HTML actualizada del catálogo.
