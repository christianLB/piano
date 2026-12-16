# Sprint 2 — Reproducción fiable

## Resultado

Rama sprint/reliable-playback, basada en a754f7e del Sprint 1.

El parser genera una secuencia escrita y una secuencia de reproducción con cada pasada. Las anotaciones conservan sus IDs y su espacio de nombres por MusicXML. La navegación elige la primera aparición del punto escrito. Una región practica el tramo escrito seleccionado.

Se implementaron anacrusas marcadas implicit, repeticiones por compás y casillas numeradas, ligaduras de prolongación por parte/voz/pentagrama/altura y tempos explícitos sound o metronome. El control BPM escala proporcionalmente el mapa de tempo de la obra. Pausar y reanudar conservan el punto dentro de una nota sostenida y de una pasada.

El cursor utiliza posiciones clonadas del iterador OSMD vinculadas al tiempo escrito, con acceso directo al punto de cada pasada. Las cargas del renderizador se serializan. La indexación rechaza explícitamente partituras que excedan 10000 posiciones.

El planificador Web Audio programa con 200 ms de anticipación y revisa la cola cada 25 ms. Cada vuelta comienza en el instante musical final de la anterior. La espera inicial de 60 ms se aplica únicamente al inicio de reproducción.

## Verificación

- npm test — 13 pruebas unitarias aprobadas.
- npm run fetch:scores y npm run test:real — descarga reproducible y 4 pruebas musicales con obras reales aprobadas.
- npm run test:e2e — 11 escenarios Playwright aprobados en Microsoft Edge, incluida comparación visual.
- npm run build — exportación de producción aprobada.

Las pruebas reales comprueban el orden completo de los compases de Clementi y Saltarello, el número de ataques de Bach al unir ligaduras y la duración de la anacrusa de Schumann. En navegador se verifica renderizado, reproducción y reanudación de esas cuatro obras.

Un MusicXML original de prueba combina anacrusa, dos casillas, ligaduras y un cambio de 120 a 60 BPM. Se verifican tres ataques reproducidos, posición gráfica del cursor en la segunda pasada, duración total y velocidad proporcional. Otra prueba intercepta únicamente start de los osciladores nativos para medir que cuatro vueltas se programan con intervalos de 0.25 segundos, sin simular el motor de audio.

## Procedencia del conjunto real

El script scripts/fetch-real-scores.mjs obtiene cinco archivos de opensheetmusicdisplay/opensheetmusicdisplay, revisión fija 3344d0ba3f8f810cd0dee1979b80279d88c5012b. Escribe las URLs exactas y los SHA-256 en tests/fixtures/real/manifest.json. Esa carpeta descargada se excluye de Git y de la distribución del código.

| Obra | Verificación |
|---|---|
| Clementi, Sonatina op. 36 n.º 1, primer movimiento | Compases 1–15 dos veces y 16–38 dos veces |
| Bach, Preludio en do mayor BWV 846 | Ataques después de unir los extremos de ligaduras |
| Saltarello | Casillas de primera y segunda pasada en ambos bloques |
| Schumann, Dichterliebe n.º 1 | Anacrusa de 0.25 pulsos y posición del siguiente compás |
| Mozart, An Chloe | Descarga disponible para ampliar la cobertura; sin prueba musical específica |

El sitio MusicXML describe los ejemplos de Recordare y los casos musicales de Saltarello y Schumann. Las menciones de copyright presentes en las transcripciones se conservan en las descargas. La licencia BSD del software OSMD no se toma como autorización general de redistribución de cada transcripción.

Fuentes:
- https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/tree/3344d0ba3f8f810cd0dee1979b80279d88c5012b/test/data
- https://www.musicxml.com/music-in-musicxml/example-set/
- https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/repeat/
- https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/tie/
- https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/sound/

## Alcance comprobado y pendientes

Los cambios de tempo se verificaron con un caso original controlado. Las obras reales seleccionadas tienen un solo valor de tempo explícito por obra. Queda pendiente ampliar esa validación con una obra real que cambie de tempo.

D.C., D.S., Coda, adornos, ligaduras condicionadas por pasada, pedal, transposición de instrumentos, repeticiones a mitad de compás y crescendo/ritardando expresados solo como texto requieren implementación adicional. El sonido continúa siendo sintetizado. La aplicación muestra avisos para adornos y determinados saltos o ligaduras condicionadas. La escucha humana de fidelidad tímbrica permanece pendiente.

El conjunto musical cubre los casos enumerados, sin certificar todas las combinaciones permitidas por MusicXML. La persistencia sigue siendo local al navegador. La edición MusicXML y el back office continúan en la planificación futura.

El PR público está pendiente de autorización explícita para publicar el código recuperado del prototipo privado. Cualquier merge en main requiere autorización.

