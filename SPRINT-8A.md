# Sprint 8A · Respaldo y restauración del estudio

La entrada está en **Biblioteca → Respaldo**. Se puede usar sin cuenta. Los cambios se guardan en este perfil y en esta dirección de la app. Para llevarlos a otro equipo hace falta transferir la copia. Las partituras y los apuntes pueden ser privados. **El ZIP queda sin cifrar.** Guardalo en un lugar seguro.

## Primera migración

1. Abrí el navegador, el perfil y la dirección donde estudiabas. Usá la versión 8A o posterior en esa misma dirección. Cerrá las otras pestañas de Piano y terminá la toma en curso.
2. En **Biblioteca → Respaldo**, mirá los recuentos y desplegá **Ver ediciones y archivos necesarios**. Un perfil con datos anteriores los sigue leyendo en su ubicación original. Un perfil nuevo empieza directamente en el espacio nuevo.
3. Elegí **Exportar todo**. Esperá la verificación y pulsá **Descargar** para cada parte. La app puede verificar la copia generada en memoria. Para comprobar el archivo guardado en disco, elegilo en **Revisar copia** y cancelá la revisión después de mirar los recuentos.
4. Si aparece **Migrar este navegador**, elegí **Revisar migración**. Revisá las ediciones pendientes antes de **Activar migración**. El original sigue disponible.
5. Probá un pasaje conocido. Revisá mano, dedos, objetivo, notas, bucle e historial. Exportá otra vez tras estudiar. Conservá una copia fuera de este dispositivo.

## Otro equipo o dominio

- Abrí **Biblioteca → Respaldo → Revisar copia** en destino. Seleccioná el ZIP completo o todas sus partes juntas, sin descomprimir ni volver a empaquetar. También podés importar, de a uno, un JSON de cuaderno o de progreso v1 con la edición exacta abierta.
- Revisá incorporaciones, duplicados, conflictos, archivos ausentes y marcas sin destino. Elegí qué valor conservar para cada conflicto. **Activar restauración** combina los datos en un espacio nuevo. Cancelar deja el estudio activo como estaba.
- Dos obras con el mismo título y distinto XML mantienen cuadernos separados. Las fichas con el mismo XML comparten la huella y un único cuerpo en el ZIP. Un cambio de un solo espacio en el XML puede cambiar la huella.
- La casilla de descarga de muestras externas empieza desactivada. Si falta una de esas ediciones, podés recuperarla después abriéndola desde la biblioteca. Sus marcas esperan la misma huella. Las preferencias de una sesión y la última obra pueden generar conflictos aun en un perfil que sólo abrió el ejemplo.
- Si el origen anterior todavía sirve una versión sin exportador integral, conservá el perfil original. Para trasladar todo, primero hay que publicar el exportador en ese origen. El almacenamiento de localhost es independiente. Los dos JSON v1 y el MusicXML original permiten recuperar por obra lo que contienen.

## Qué viaja

| Categoría | Cobertura |
|---|---|
| Biblioteca | Fichas abiertas e importadas, última apertura, obras personales, favoritos y colecciones. Los nombres simples de archivos personales se conservan. Se omiten rutas locales y enlaces de importación. |
| Partituras | MusicXML personal, incluido el extraído de MXL, y ediciones integradas autorizadas con `edition`. Las muestras externas y los recursos propios de la app viajan por referencia. El PDF del facsímil y el contenedor MXL original no se duplican. |
| Cuaderno | Marcadores, regiones, anotaciones, estado, símbolos, colores, objetivo, mano, digitaciones guardadas y sugerencias aceptadas. El MusicXML permanece intacto. |
| Práctica | Intentos disponibles, pausa guardada, objetivos, eventos y resúmenes de tomas a tempo. Los registros ya descartados por las versiones anteriores son irrecuperables. El nuevo espacio deja de recortar por cantidad a 50 intentos y 12 tomas. La cuota del navegador sigue vigente. |
| Sesión y ajustes | Posición, zoom, canal, tempo, bucle, región activa, asignaciones y mezcla de manos. También perfiles de digitación, opciones de tempo, última obra, página de lectura y apertura del cuaderno. |
| Pendientes | Los valores ilegibles de las claves de estudio quedan separados. Las anclas musicales sin destino se conservan sin asignarlas a otra nota. Revisá tanto el informe como el inventario antes de dar una copia por completa. |

Se leen sólo las [claves admitidas](lib/study-keys.mjs) y la biblioteca de partituras. No se captura el audio del micrófono ni se exporta el almacenamiento general del navegador. La copia sí puede contener texto personal y metadatos dentro del XML.

## Recuperación

- **Escritura pendiente.** Si aparece el aviso de datos sólo en memoria, exportá antes de cerrar o recargar. Comprobá la copia en otro perfil. No actives una restauración sobre cambios sin guardar.
- **Preparación interrumpida.** La biblioteca anterior sigue activa. Repetí la misma operación con los mismos datos para continuar si las huellas siguen coincidiendo. Si cambió el origen, descartá sólo la preparación y revisá de nuevo.
- **Volver atrás.** Elegí **Revisar vuelta atrás → Exportar cambios actuales**, descargá y confirmá la copia. Se exige una copia completa que incluye los cambios posteriores. Al volver al espacio anterior, podés recuperar esos cambios con **Revisar copia** y resolver las diferencias. La interfaz permite volver al espacio inmediatamente anterior. Los espacios anteriores ocupan cuota y no se purgan automáticamente.
- **Volver a una versión del programa anterior a 8A.** Esa versión desconoce los cambios del nuevo espacio. Guardá la copia y conservá acceso al lector 8A. Volver de espacio desde la app y reemplazar el programa son operaciones distintas.

## Implementación y límites

- [Adaptador](lib/workspace.mjs) para `piano-library-v1/scores` y claves locales v1, más `piano-study-v2` en IndexedDB. El almacén `rows` usa espacio, clase e ID. `meta` guarda espacio activo, anterior, revisión y preparación. La activación escribe lotes de 16, relee y compara el contenido y cambia el puntero en una transacción. Las lecturas del atril siguen el puntero.
- Las escrituras del perfil nuevo comprueban espacio y valor previo. La captura coteja revisiones y huellas. En el perfil anterior se lee dos veces porque LocalStorage e IndexedDB no tienen una transacción común. BroadcastChannel permite detectar pestañas colaboradoras. Cerrá los clientes antiguos y las pestañas suspendidas antes de activar.
- [Contenedor](lib/study-archive.mjs) `piano-lab-backup` v1. ZIP sin compresión, UTF-8, manifiesto con esquemas, fecha UTC, generación, recuentos, rutas, tamaños y SHA-256 por carga. Los hashes permiten detectar alteraciones accidentales. Sólo importá archivos de confianza, ya que el manifiesto carece de firma.
- Límites de lectura de 5 MiB por partitura, 32 MiB para JSON v1, 256 MiB y 5.000 entradas por volumen, hasta 64 partes. El generador reserva margen y divide entre archivos. Un historial individual superior a 250 MiB requiere otro formato. El proceso usa memoria y puede alcanzar el límite del equipo antes que estos máximos.
- [Conciliación](lib/study-data.mjs) por ID y contenido. Los favoritos se unen. Las colecciones con el mismo ID y contenido distinto requieren decisión. Los recuentos de altas y duplicados incluyen fichas y preferencias. Las advertencias de destino son diagnósticos sobre esos datos y no deben sumarse como altas independientes.
- Queda fuera del sprint la sincronización entre dispositivos, la cuenta, el borrado automático de generaciones, la edición de MusicXML y el almacenamiento de audio.

## Validación reproducible

Con Node.js y Edge, instalar con `npm ci` y obtener las muestras de prueba con `npm run fetch:scores`. Luego ejecutar `npm test`, `npm run test:real` y `npm run build`. Para repetir los recorridos usar `npm run test:e2e -- --workers=2`. Playwright reutiliza un servidor en el puerto 3000 o inicia el de desarrollo. Para probar la compilación estática, servir `out` en localhost y 127.0.0.1 en ese puerto. Usar perfiles desechables.

| Prueba | Evidencia verificable |
|---|---|
| [Archivo y migración](lib/study-archive.test.mjs) | Dos fichas y un XML, dos XML con el mismo título y cuadernos distintos, 50 intentos y 12 tomas, tres importaciones sin duplicados, volúmenes separados, daño, versión futura, archivos desconocidos y datos inválidos. |
| [Bach en dos orígenes](tests/backup.spec.js) | BWV 846 personal, 35 compases. Mano derecha, región 2–3 a 72, estado de trabajo, texto «Sin tensión», un dedo, un marcador, bucle y primera posición. Tras volver a practicar, el segundo ZIP contiene una región, un dedo, un marcador, dos intentos y cero pendientes. Su revisión da cero altas y cero conflictos. |
| [Recuperación en Edge](tests/backup.spec.js) | Dos ediciones personales de igual título y un espacio de diferencia migradas desde IndexedDB v1 y LocalStorage con marcadores separados. Segunda pestaña abierta, aborto de una escritura y del cambio de puntero, descarte tras el primer lote, vuelta atrás y recuperación del marcador «Tras migrar». Muestra externa ausente sin solicitudes automáticas y recuperación del marcador tras abrir esa edición. |
| [Historial](tests/backup.spec.js) | Progreso v1 en vista móvil. Toma a tempo con entrada virtual, exportación, restauración y escucha. Trece tomas sintéticas completas sobre The Entertainer superan 6 MiB y se comparan evento por evento tras recargar y exportar. |

Resultados en Windows y Edge sobre la compilación local del 17 de diciembre de 2026

- 154 pruebas unitarias y de repertorio más 27 con las muestras reales, todas aprobadas.
- Compilación estática completada, con el aviso de datos de Browserslist desactualizados.
- 93 pruebas de navegador aprobadas. La pasada de 90 pruebas incluyó las comparaciones visuales. Luego se ejecutaron los tres casos adicionales de referencia externa, interrupción a mitad de lote y migración conjunta de las dos fuentes v1.
- `node scripts/check-local-scores.mjs out` verificó apertura, IDs de notas, arranque de reproducción y entrada a práctica en las 79 ediciones por volumen. Persisten los [25 desvíos conocidos](docs/industrializacion/08-evidencia.md) de posición del lector. Corresponden a 21 de 556 posiciones del Nocturno B. 108 de Chopin, 3 de 773 de Claro de luna de Debussy y 1 de 121 de Presque trop sérieux de Schumann. Este recorrido no evalúa una ejecución completa de cada obra.

Estos ensayos usan datos de prueba. Faltan pruebas físicas en Safari/iPad, con una cuota real agotada, cortes de energía y archivos cercanos al máximo de memoria. El cambio de dominio se simuló con dos orígenes locales y perfiles independientes. No se migraron datos de usuarios ni se modificó el sitio publicado.

[Plan de aceptación de 8A](docs/industrializacion/09-respaldo.md) · [Inventario y arquitectura](docs/industrializacion/02-arquitectura.md)
