# Sprint 3 — Biblioteca y espacio de práctica

## Resultado

Rama `sprint/practice-workspace`, basada en `3951f38`. La rama main permanece intacta.

La demo permite elegir las cinco partituras reales usadas durante las pruebas, además del ejemplo inicial y un estudio breve de repeticiones y tempo. La biblioteca muestra compositor, obra, características musicales, procedencia y disponibilidad local. Incluye búsqueda por obra o compositor y favoritos.

Los archivos propios se guardan en IndexedDB. Al volver a la aplicación se abre la última obra y se recuperan posición, pasada, tempo, zoom, pentagrama elegido, región y bucle. Los metadatos siguen separados del MusicXML original y asociados a su SHA-256. La posición se guarda aproximadamente cada segundo durante la reproducción y al pausar o salir de la página.

La navegación permite avanzar o retroceder un compás e ir directamente a uno. El conteo empieza en 1 e incluye la anacrusa. El selector de escucha distingue parte y pentagrama, sin asumir que toda partitura tenga exactamente una mano derecha y otra izquierda.

El cuaderno admite regiones por intervalo de compases, estado pendiente/en práctica/lista, tempo objetivo y notas de hasta 2000 caracteres. Practicar una región aplica su objetivo de tempo si existe. Se conservan selección de notas/acordes/compases, arrastre, menú contextual, marcadores, nombres, eliminación y deshacer.

El cuaderno se exporta como JSON independiente. La importación verifica formato, versión, identidad exacta del MusicXML, referencias musicales, estados y límites. Añade entradas nuevas sin duplicarlas ni reemplazar las existentes. El archivo exportado contiene anotaciones, no el MusicXML, favoritos ni los ajustes de escucha.

## Cómo probarlo

1. Abrir la biblioteca y elegir Clementi.
2. En el cuaderno, abrir «Crear región por compases», elegir 2–5 y guardar un nombre.
3. Abrir «Objetivo y notas», fijar un tempo y anotar lo que se quiere mejorar.
4. Pulsar «Practicar», activar el bucle y elegir el pentagrama que se desea escuchar.
5. Pausar y recargar. Comprobar que la obra y los ajustes se recuperan.
6. Exportar el cuaderno. Para restaurarlo en otro navegador, abrir exactamente el mismo MusicXML e importar el JSON.

## Partituras y almacenamiento

Los enlaces apuntan a la revisión fija `3344d0ba3f8f810cd0dee1979b80279d88c5012b` del conjunto de ejemplos de OSMD. Antes de abrir una descarga se verifica su SHA-256 contra el catálogo. Una respuesta cambiada o incompleta no sustituye la obra activa.

| Obra | Contenido del catálogo |
|---|---|
| Clementi — Sonatina Op. 36 n.º 1, I | 38 compases, repeticiones |
| Bach — Preludio en Do mayor BWV 846 | 35 compases, ligaduras |
| Mozart — An Chloe K. 524 | Fragmento de 18 compases, voz y piano |
| Schumann — Im wunderschönen Monat Mai | 27 compases, anacrusa, voz y piano |
| Saltarello — Anónimo | 22 compases, primera y segunda casilla |

Las obras externas se descargan directamente desde su fuente al elegirlas y se almacenan sin modificar en el navegador. No se incorporan sus archivos al paquete estático ni al repositorio. Se mantienen los créditos y las declaraciones de derechos de cada edición. La página de [ejemplos MusicXML](https://www.musicxml.com/music-in-musicxml/example-set/) describe los fragmentos y sus características; las versiones usadas están enlazadas individualmente desde la biblioteca.

Con la aplicación ya cargada se puede volver a abrir una partitura guardada sin conexión. No se implementó un service worker: no se garantiza arrancar toda la aplicación desde cero sin red. El almacenamiento no se sincroniza entre dispositivos y puede desaparecer al borrar los datos del navegador. Una cuota llena o un almacenamiento bloqueado se informa al usuario.

## Comprobación realizada

- `npm test` — 16 pruebas unitarias aprobadas.
- `npm run test:real` — 4 pruebas musicales con obras reales aprobadas.
- `npx playwright test --workers=2` — 20 escenarios aprobados en Microsoft Edge.
- `LIVE_CATALOG=1 npx playwright test tests/library.spec.js --grep "all five real scores" --workers=1` — las cinco obras se descargaron desde Internet, se dibujaron y se reprodujeron sin sustituir la red.
- `npm run build` — exportación de producción aprobada.
- Comprobación adicional sobre `out/` servido por HTTP: descarga real de Clementi, creación y reproducción de una región, escucha por pentagrama y recuperación tras recarga. Sin errores de ejecución en la página.

Los escenarios E2E verifican búsqueda, favoritos, reapertura sin conexión con la aplicación cargada, archivos propios tras recarga, aislamiento de cuadernos entre obras, objetivos, estado, importación/exportación, rechazo de otro MusicXML, descargas alteradas y errores de lectura. Se verifican las frecuencias programadas en osciladores reales para el pentagrama aislado, además de los ataques ligados y los tiempos entre vueltas ya cubiertos.

Se revisaron capturas de escritorio y de un ancho de 390 px. Hay tres referencias visuales: espacio de práctica, biblioteca de escritorio y biblioteca móvil. Se actualizaron por el cambio intencional de interfaz y luego pasaron en la suite completa.

## Correcciones encontradas al integrar

El ejemplo sintético heredado tenía elementos `direction` sin `direction-type`. OSMD omitía notas al procesarlos. Se corrigió exclusivamente ese ejemplo de nuestra autoría, añadiendo indicaciones de metrónomo completas. La prueba ahora exige las cuatro notas visibles y localiza el cursor por el ID del compás, además de comprobar los tres ataques sonoros. No se transforma el MusicXML importado.

La aplicación detecta errores de lectura de OSMD que pueden dejar notas fuera del dibujo y evita reproducir un resultado incompleto. Las discrepancias de duración que OSMD señala en anacrusas se muestran como aviso y permiten practicar con la duración codificada. También se avisa de ornamentos y pedal todavía no interpretados.

Se corrigió el cierre prematuro del menú contextual cuando el navegador terminaba de desplazar la página para mostrar una nota. El enfoque del menú conserva la posición de desplazamiento.

## Límites y siguiente avance

El sonido sigue siendo sintetizado; no se comprobó fidelidad tímbrica mediante escucha humana. Las comprobaciones se realizaron con Edge, no con Safari, Firefox ni dispositivos móviles físicos. El ancho móvil se probó en navegador de escritorio.

Continúan pendientes las funciones musicales enumeradas en Sprint 2, entre ellas D.C./D.S./Coda, pedal, ornamentos, transposición instrumental y repeticiones a mitad de compás. Los cambios de tempo siguen comprobados con un ejemplo controlado; falta una obra real con cambios explícitos de tempo para ampliar esa cobertura. No hay evaluación del piano del usuario por MIDI ni micrófono.

El próximo bloque coherente sería sonido de piano muestreado, metrónomo y cuenta de entrada, seguidos por entrada MIDI y evaluación de precisión, con pruebas musicales específicas para cada uno. La edición MusicXML y el back office siguen fuera del alcance actual.

La demo se publica conservando su acceso privado. El PR público continúa pendiente de autorización expresa para publicar el código recuperado del prototipo privado, cuya publicación anterior fue rechazada por la revisión automática. No se realizó merge en main.
