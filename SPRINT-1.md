# Piano Playback Lab — Sprint 1

La ruta raíz y /lab integran el prototipo privado publicado, recuperado del commit b02947d4f8a2d46a6cf2cf439e6366407acdb66a. La base GitHub es faed10975c687bc8b33c55b5b60480090a618145.

## Uso

Elegir Nota, Acorde o Compás antes de hacer clic. Shift + clic extiende por tiempo musical, incluyendo voces simultáneas. Ctrl / Cmd alterna elementos. Arrastrar selecciona los elementos que intersectan el rectángulo. El clic derecho ofrece navegación y creación de marcadores o regiones.

M crea un marcador, R una región, Enter navega a la selección y Esc limpia. Los campos de texto mantienen su comportamiento habitual. Las regiones preparan un intervalo que se reproduce al pulsar Reproducir, hasta su extremo exclusivo. La opción Repetir en bucle reinicia el intervalo automáticamente. Pausar conserva la posición dentro de la región. El motor sintetizado deja aproximadamente 60 ms al reiniciar cada vuelta.

## Identidad y almacenamiento

El espacio de nombres es SHA-256 del MusicXML original, con versión v1. Los IDs combinan índice de compás, pentagrama, fracción de tiempo, voz, entrada y nota dentro del acorde. Se recalculan desde el modelo musical después del renderizado. Las coordenadas y los IDs del SVG no forman parte de la identidad persistida.

Los marcadores y regiones se almacenan en localStorage y conservan referencias musicales. Son locales al navegador y origen. Un archivo con bytes diferentes tiene un espacio de nombres diferente. No hay migración de anotaciones entre revisiones del MusicXML. El archivo original se conserva en memoria sin escritura.

El hit-testing usa los límites actuales de las cabezas de nota en coordenadas de pantalla. La selección de compases utiliza los límites del pentagrama. El observador reconstruye los elementos después de un redimensionado. Los IDs se diseñan para el mismo documento y versión de OSMD. Obras con adornos complejos y partituras de varias páginas requieren validación adicional.

## Verificación

- npm test ejecuta doce pruebas unitarias de parser, reproducción, IDs, rectángulos, selección y persistencia.
- npm run test:e2e ejecuta cinco escenarios Playwright en Microsoft Edge sobre clic, Shift, Ctrl, arrastre, acordes, compases, redimensionado, menú, recarga, navegación, reloj de reproducción y extremos efectivos de región. Incluye bucle, renombrado, deshacer, sincronización entre pestañas, menú por teclado y una partitura de 32 compases con zoom.
- npm run build produce la exportación estática en out.
- La captura de test-results/practice.png permite inspección visual. Se incorpora una referencia visual de escritorio y se verifica con Playwright. Esta referencia corresponde a la interfaz nueva, no al prototipo original.

## Límites heredados

La reproducción conserva el sintetizador provisional del prototipo. Repeticiones, ligaduras, adornos y cambios internos de tempo siguen fuera de su parser de reproducción. La prueba del reloj de audio no certifica percepción auditiva ni fidelidad de piano. Los casos E2E usan la partitura de ejemplo de dos pentagramas, cuatro compases y veintidós notas. La persistencia entre dispositivos queda pendiente. Las operaciones entre pestañas del mismo origen usan Web Locks cuando el navegador los admite.

El export estático no sirve la antigua ruta de ejemplo /api/hello. Las pantallas originales /piano y /piano2 siguen en el repositorio, con sus dependencias externas previas.

## Revisión de calidad

El cuaderno lateral permite renombrar y eliminar anotaciones, y deshacer la última eliminación. El menú contextual admite flechas y Escape, y devuelve el foco al cerrarse. La partitura se puede recorrer con flechas y ampliar al 130%. La interfaz coloca el cuaderno debajo de la partitura en ventanas estrechas.

Se corrigió un fallo de la primera entrega que mostraba el límite de región pero no lo aplicaba al audio. Las nuevas pruebas comprueban la parada en el pulso final y el reinicio en bucle.
