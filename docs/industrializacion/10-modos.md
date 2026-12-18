# 10 · Un estudio de piano con varias formas de trabajar

El atril de práctica sigue siendo la pantalla de entrada. El [Sprint 10](../../SPRINT-10.md) implementa el contexto musical, una primera lección de armonía y un plan local de repaso. El resto de este documento describe la dirección de producto, incluidas las futuras herramientas de improvisación y composición.

## El recorrido que queremos permitir

Un pianista selecciona los cuatro compases Do – Lam – Rem7 – Sol7. Quiere entender por qué el último acorde pide volver al primero. En **Aprender** escucha Si y Fa y luego su resolución en Do y Mi. En **Improvisar** mantiene el bajo, silencia la guía y prueba otra melodía. Elige dos compases de su toma y abre una copia en **Componer**. Al volver a **Practicar** encuentra su selección, tempo, mano, zoom, pasada y posición de lectura originales. Nada de lo que tocó explorando cuenta como fallo.

Otro día empieza directamente en un teclado vacío, sin importar archivos. Puede guardar un motivo y más tarde convertir una copia en ejercicio.

## Decisiones de interfaz

- Dejar la música en el centro. Un único selector de actividad con el nombre actual en la cabecera. Accesos contextuales sobre la selección, por ejemplo «Entender este acorde». Mostrar sólo modos que ya sirvan para algo.
- Conservar la superficie compartida si sigue siendo útil. Puede ser partitura, teclado, secuencia de acordes o línea de tiempo. Cambiar las herramientas y una sola capa de ayuda. En pantalla chica abrir la ayuda en una hoja plegable. El foco vuelve al control de origen al cerrarla.
- Mantener en el mismo sitio reproducción, pausa, tempo y bucle cuando correspondan. Una sola acción principal contextual. Mostrar qué material suena y distinguir el original, la toma y un borrador con texto además de color.
- Permitir volver al punto anterior en una acción. Durante una toma activa, ofrecer terminar y conservar o cancelar el cambio. Si falla el guardado, mantener la toma recuperable. Cambiar de modo nunca inicia el micrófono.

| Actividad | Pregunta del pianista | Ayuda del asistente | Qué queda al salir |
|---|---|---|---|
| Practicar | ¿Dónde me trabo? | Comparar ataques confiables con un objetivo explícito, explicar la evidencia y proponer un repaso | Intento, digitación y objetivos de práctica |
| Aprender | ¿Qué estoy escuchando? | Aislar voces, proponer más de una lectura armónica cuando corresponda y pedir una predicción antes de revelar la respuesta | Concepto, ejemplo y respuesta voluntaria |
| Improvisar | ¿Qué puedo probar sobre esto? | Acompañar, dar espacio y sugerir una consigna musical. Dejar tocar libremente o con pulso | Sólo tomas que se decida conservar |
| Componer | ¿Qué pasa si cambio este motivo? | Proponer variantes, escucharlas A/B y permitir aceptar o deshacer sobre una copia | Boceto con revisiones propias y procedencia |

Un asistente puede ser una regla local, una demostración audible o un ejercicio. Toda sugerencia debe poder escucharse o examinarse, descartarse y, si modifica algo, aceptarse explícitamente. Un eventual servicio generativo sería opcional y quedaría fuera del reloj de audio. No enviar XML, notas ni grabaciones a terceros por defecto.

## Fronteras para implementar de a poco

1. **Material musical.** Una referencia identifica su clase, ID y revisión. Una edición MusicXML sigue siendo inmutable y mantiene sus anclas. Un patrón, una toma y un boceto tienen identidad propia. Una sesión vacía admite material ausente. Nunca fabricar un XML para poder empezar. Una copia guarda el vínculo al origen y suficiente material propio para sobrevivir sin él.
2. **Contexto de sesión.** Mantener una selección musical opcional, la pasada, el tempo y la vista de retorno. Referirse a notas escritas por [anclas de edición](02-arquitectura.md#identidad-musical), a patrones por pulso racional y a tomas libres por tiempo monotónico relativo. Conservar ataques originales y silencios aunque se derive una versión cuantizada. Si no se puede traducir una selección, ofrecer abrir sin ella y conservar la anterior al volver.
3. **Motor compartido.** Un solo dueño del transporte y las entradas. Separar reproducción, guía y eventos del intérprete. Conservar fuente, ataque o liberación, altura, tiempo y confianza. Al cambiar de actividad, detener voces, soltar notas sostenidas, cancelar tareas del modo anterior y descartar respuestas tardías. Sólo Practicar puede convertir eventos en intentos puntuados. Una nota fuera de la escala es material expresivo en improvisación.
4. **Herramientas de cada modo.** Recibir contexto y capacidades disponibles, declarar las acciones y ayudas propias, devolver resultados explícitos. Evitar que una herramienta lea el SVG de OSMD, controle directamente el micrófono o escriba en el cuaderno de otra. Empezar con módulos locales y dependencias explícitas. Extraer lo común cuando lo use un segundo recorrido.
5. **Persistencia.** El espacio de [workspace.mjs](../../lib/workspace.mjs) identifica la generación activa de datos. Cambiar de modo no debe cambiar esa generación. Mantener las claves actuales por edición. Antes de guardar una nueva clase de objeto, definir versión, propietario local, revisión, exportación, restauración y conflictos. Probar el [respaldo](09-respaldo.md) anterior y rechazar formatos futuros desconocidos antes de escribir. Distinguir la captura de eventos de la grabación de audio.

## Orden de validación

**10A · Primer corte.** En [lab.js](../../pages/lab.js), aislar la construcción del contexto de selección y el envío de eventos a [práctica](../../lib/practice-session.mjs) y [tempo](../../lib/tempo.mjs). Mantener sus algoritmos. Usar un segundo consumidor experimental de sólo lectura con un ejemplo armónico preparado. Sin cambio de formato, cuentas ni botones vacíos. En paralelo, probar un contexto sin edición. Después, construir el progreso explicable de 10B sobre intentos de práctica.

**Aprender.** Validar primero escuchar Sol7 → Do, ocultar la respuesta y aislar las voces guía. Distinguir una explicación preparada de un análisis automático. Para extender a repertorio, contemplar notas de paso, inversiones, modulaciones y lecturas ambiguas. Admitir «no determinado».

**Improvisar.** Probar un ciclo de cuatro compases y una entrada libre sin pulso. Alternar guía y silencio, conservar una toma de eventos y volver a escucharla. Medir estabilidad del bucle y latencia antes de incorporar acompañamiento reactivo.

**Componer.** Crear un boceto desde silencio o una toma. Variar un motivo, comparar versiones, deshacer y recuperar desde una copia. Mantener separado el futuro editor de símbolos MusicXML.

## Pruebas que condicionan cada entrega

- Bach, mano derecha, con desplazamiento y zoom. Ir a Aprender y volver deja el cursor, el pasaje, la pasada y el cuaderno sin cambios. Repetir con teclado, tacto y pantalla angosta.
- Inyectar la misma traza al practicar y al improvisar. Sólo el intento de práctica modifica el mapa de errores. Una entrada de baja confianza queda sin puntuar. Al cambiar no quedan sonidos sostenidos, oyentes duplicados ni respuestas del asistente anterior.
- Empezar sin partitura y sin red. Crear una toma, derivar un boceto, modificarlo y comprobar que la toma y cualquier edición referenciada mantienen sus valores.
- Recuperar un respaldo de 8A y otro con los nuevos objetos en un perfil limpio. Simular falta de espacio, conflicto entre pestañas y una referencia ausente. Conservar el trabajo y explicar qué falta.
