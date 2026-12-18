# 02 · Arquitectura y recuperación del estudio

**Propuesta para decidir, sin servicios creados ni migraciones ejecutadas.** Una persona debe poder volver a cuatro compases de Bach con su digitación, aunque haya cerrado el navegador o dejado de pagar una suscripción. Primero se demuestra la recuperación entre perfiles mediante un archivo. Después se permite sincronizar, con cuenta opcional.

## Fronteras del sistema

**Ampliación posterior al Sprint 9.** El diagrama describe el recorrido del atril. Para incorporar aprendizaje, improvisación y composición, aplicar la [separación entre material musical, sesión y modo](10-modos.md). Las claves por edición se conservan para el estudio de MusicXML. Una sesión libre o un boceto pueden existir sin edición.

```mermaid
flowchart TD
  UI[Atril, biblioteca y cuaderno] --> D[Casos de uso musicales]
  I[Teclado virtual, micrófono y futuro MIDI] --> D
  D --> T[Cronología, práctica y digitación]
  T --> R[Adaptador OSMD y SVG]
  T --> A[Web Audio y reloj]
  D --> L[Repositorio de estudio local]
  L --> B[Archivo de respaldo y restauración]
  L --> O[Operaciones pendientes]
  O -. con cuenta y permiso .-> S[API transaccional de sincronización]
  S --> P[PostgreSQL y políticas de acceso]
  S --> F[Archivos privados opcionales]
  U[Autenticación] --> S
  C[Distribución estática versionada] --> UI
```

| Decisión | Motivo y costo | Cuándo reconsiderarla |
|---|---|---|
| D1 · Una app estática modular, mantener React, OSMD y procesamiento local | Se conserva el trabajo probado y la red queda fuera del reloj de audio. Los adaptadores deben ocultar SVG, Web Audio y almacenamiento al dominio. | Cambiar de lector sólo si se demuestran fallos musicales que no se resuelven en el adaptador y el candidato supera la batería de anclajes. |
| D2 · IndexedDB para el estado durable del dispositivo, preferencias visuales prescindibles fuera | Permite guardar registro y operación pendiente en una transacción. Sigue expuesto a cuotas y borrado. Un archivo exportado da independencia del navegador. | SQLite local para un futuro cliente nativo que necesite archivos grandes o mejor integración con el sistema. |
| D3 · PostgreSQL administrado con Supabase Auth y RPC transaccionales | Una misma transacción puede verificar propietario, revisión e idempotencia. Facilita exportar tablas y aplicar políticas por fila. A cambio se operan políticas, cuotas, restauraciones e identidad. [Alternativas](04-costos.md). | Volver a medir con carga y retención reales. Una API propia sobre D1 resulta atractiva si el equipo puede mantener permisos y migraciones en SQLite. |
| D4 · Sincronización incremental por operaciones y revisiones | El caso actual es un pianista con varios dispositivos. Dos dedos para la misma nota requieren una decisión musical. Sobrescribir todo el cuaderno por fecha pierde información. | Considerar edición colaborativa en tiempo real cuando haya evidencia de profesor y alumno modificando simultáneamente la misma obra. |
| D5 · Cuenta opcional, archivos privados por separado | Una cuenta puede llevar marcadores y resúmenes sin transferir el XML. Para una obra personal, otro dispositivo pide el mismo archivo o una copia privada previamente autorizada. | Habilitar subida sólo después de verificar permisos, costo, consentimiento y recuperación de objetos. |

## Qué hay que migrar

En la tabla, `H` es SHA-256 hexadecimal del texto XML decodificado y vuelto a codificar en UTF-8. `id` es el identificador de biblioteca. Una misma edición puede aparecer en las dos clases de entrada, catálogo e importación personal. Conservar ambas referencias aunque apunten al mismo contenido.

| Fuente v1 | Contenido que se debe recuperar | Destino propuesto |
|---|---|---|
| [IndexedDB piano-library-v1 / scores](../../lib/library.mjs) | Objeto por `id`, XML, hash, metadatos, informe, origen y última apertura. Para MXL se guarda el XML extraído. | Separar archivo de edición y ficha de biblioteca. No prometer recuperar el contenedor MXL original ni adjuntos que nunca se guardaron. |
| [piano-practice:v1:H](../../lib/score-practice.mjs) | Marcadores, regiones, anotación de mano, estado, etiqueta, color, símbolo, notas, objetivo y dedos personales o sugerencias aceptadas. | Anotación de la edición y revisiones. Rescatar el valor bruto antes de resolver destinos. |
| [piano-session:v1:H](../../lib/library.mjs) | Posición escrita e interpretada, tempo, región activa, bucle, canal, zoom y asignación de manos. | Punto de reanudación por dispositivo. Ofrecer el de otro equipo sin reemplazar una sesión en curso. |
| [piano-attempts:v1:H](../../lib/practice-progress.mjs) | Hasta los últimos 50 intentos a mi ritmo por edición, contexto y resultados. | Intento, resumen y detalle. Conservar el ID de los intentos pausados al reanudar. |
| [piano-tempo:v1:H](../../lib/tempo.mjs) | Últimas 12 tomas por edición, objetivos, eventos tocados, tolerancia, fuente y resumen. | Resumen sincronizable y eventos locales para repetir la toma. El audio del micrófono no forma parte del respaldo. |
| [piano-library:last y piano-library:favorites](../../components/piano/Library.js), [piano-library:collections:v1](../../lib/repertoire.mjs) | Último ID, favoritos e integrantes de listas por ID. | Biblioteca por persona y relaciones de pertenencia. Reservar las referencias a ediciones todavía ausentes. |
| [finger-profiles:v2](../../components/piano/PhraseFingers.js), [tempo-options:v1](../../components/piano/useTempo.js) | Alcance por mano, estilo y experiencia, metrónomo, tolerancia, compensación y atajos. | Preferencias por clave. La compensación de latencia se conserva por dispositivo. |
| [piano-reading:v1:id](../../components/piano/Facsimile.js), [piano-ui:notebook](../../pages/lab.js) | Página del facsímil y panel abierto. | Preferencias locales incluidas en la copia. No sincronizar el estado del panel. |

**Límite histórico.** Sólo se puede rescatar lo que aún existe. Los intentos desplazados por los topes, las sugerencias sin aplicar y los datos borrados por el navegador no se reconstruyen. No examinar otras aplicaciones ni respaldar tokens, datos arbitrarios de origen, permisos o identificadores de micrófono.

## Identidad musical

Separar obra conceptual, edición inmutable, entrada de biblioteca, nota escrita y aparición temporal. El nombre «Preludio en Do» no identifica una edición. El hash del texto cambia incluso si sólo se alteraron saltos de línea. Mantener el hash anterior como clave de compatibilidad. Si se agrega una huella musical aproximada, usarla exclusivamente para proponer coincidencias.

- **Ancla escrita v2**. Guardar revisión de esquema, edición, parte, índice original de compás contando anacrusa, pentagrama, voz, inicio racional reducido en negras, altura escrita con alteración y octava, ordinal entre unísonos y, si existe, identificador estable de la fuente validado. Los ordinales provienen del orden del XML. Registrar también la altura sonora y la dirección v1.
- **Destino**. Una nota señala una cabeza escrita. Un acorde referencia sus notas ordenadas. Una región guarda ancla inicial, ancla terminal y la regla que produce un intervalo semiabierto. El intervalo derivado se recalcula. Distinguir segmentos atados del único ataque sonoro y las distintas pasadas de una repetición.
- **Resolución**. Resolver por edición y alias exacto, luego por tupla completa única. Si falta o hay dos candidatas, conservar la anotación sin colocar y ofrecer revisión. Nunca saltar a la nota «más cercana» ni aplicar automáticamente a otra versión. Al moverla, guardar la referencia original y el motivo.
- **Ejemplo**. En el Nocturno op. 9 n.º 2, el [test existente](../../tests/repertoire.spec.js) fija el alias `m/1/s/1/t/3_8/v/5/e/0/n/51/1`. La prueba de actualización debe localizar la misma voz y cabeza, también tras cambiar de sistema o zoom. No deducir la nueva tupla sólo de esa cadena. El entero del tiempo puede haberse separado de la fracción en OSMD.

## Esquema lógico propuesto

Especificación previa al DDL. Identificadores UUID salvo claves naturales acotadas. Todas las filas privadas llevan `owner_id`. Usar claves foráneas compuestas por propietario e identificador, incluso en tablas de unión. Impedir que una fila de A pueda referenciar un padre privado de B. El catálogo público tiene tablas aparte de sólo lectura.

| Tabla o grupo | Claves y restricciones | Carga útil |
|---|---|---|
| `account`, `identity`, `device` | Cuenta interna estable. Identidad única por emisor y sujeto. Dispositivo único por propietario. | Estado, preferencias de sincronización, última revisión confirmada, generación de sesión y revocación. No usar el email como clave. |
| `work`, `catalog_edition` | Obra opcional, edición pública con identificador versionado y hash. | Compositor, fuente, licencia, disponibilidad y versión del lector comprobada. Cambiar XML crea otra edición. |
| `edition`, `asset` | Único `(owner_id, xml_hash)`. Referencia pública opcional. Objeto privado con clave aleatoria y estado de verificación. | Hash y tipo de texto, tamaño, origen y metadatos. El XML reside localmente o en almacenamiento privado. Sin deduplicación observable entre cuentas. |
| `library_entry`, `collection`, `membership` | Unicidad por propietario e ID de origen. Una pertenencia por pareja de colección y entrada. | Alias, favorito, orden, última apertura. Eliminar una lista conserva los cuadernos. |
| `annotation`, `annotation_revision` | ID por edición y anotación. Una digitación personal activa por nota y capa. Revisión creciente y referencia al cambio anterior. | Tipo, anclas, mano, dedo 1–5, etiqueta, estado, símbolo, objetivo y comentario. Las capas editorial, sugerida y personal permanecen separadas. |
| `attempt`, `attempt_detail` | ID estable, modo libre o a tempo, referencia a edición. Versión de evaluación explícita. | Contexto de manos y región congelado, BPM, inicio, resumen. Eventos y objetivos detallados locales en la primera versión. Distinguir error de altura, retardo e incertidumbre. |
| `resume_point`, `preference` | Por edición y dispositivo, o clave y ámbito. | Última posición válida, mano, tempo y preferencias tipadas. Guardar en pausa y al cerrar, agrupar cambios frecuentes antes de sincronizar. |
| `sync_head`, `change`, `receipt`, `conflict` | Un contador por cuenta. Únicos `(owner_id, seq)` y `(owner_id, op_id)` en sus registros respectivos. | Secuencia confirmada, operación, hash del contenido, revisión, respuesta reproducible y conflicto pendiente. |
| Sólo cliente · `outbox`, `cursor`, `migration_run`, `unresolved` | Por espacio local de invitado o cuenta. | Cola durable, última secuencia aplicada, manifiesto del traspaso y originales pendientes de vincular. |

Indexar las consultas reales por propietario y última apertura, edición y fecha de intento, edición y destino de anotación, y secuencia. Medir filas y tamaño por cuenta antes de ampliar retención. El costo base de [04](04-costos.md) presupone resúmenes acotados, no un registro perpetuo de notas o revisiones.

## Contrato de sincronización

1. **Guardar**. El cliente escribe el cambio y su operación en una única transacción IndexedDB. Sólo al confirmar muestra «Guardado en este dispositivo». Si falta espacio, conservar lo posible en memoria, avisar y ofrecer exportación de emergencia. Jamás borrar partituras personales para liberar caché.
2. **Enviar**. Con cuenta activa, agrupar hasta 50 operaciones o 256 KiB por pedido como límites iniciales. Cada una lleva `schema, op_id, device_id, entity, entity_id, action, base_rev, payload`. Ordenar altas de edición antes de hijos. Serializar por entidad. Validar tamaños y versión en servidor. La identidad proviene de la sesión verificada.
3. **Confirmar**. En una transacción por operación, [bloquear la fila](https://www.postgresql.org/docs/current/explicit-locking.html) del contador de esa cuenta. Consultar recibo. Una repetición con el mismo contenido devuelve el resultado previo. Reutilizar ID con otra carga se rechaza. Si coincide la revisión, actualizar entidad, versión, secuencia y recibo juntos. Devolver resultados por operación y retirar sólo las confirmadas. Nunca saltar el cursor de lectura hasta la secuencia de una escritura.
4. **Leer**. Solicitar cambios posteriores al cursor, en orden, con límite y cota superior estable. Aplicar cada página y mover el cursor en la misma transacción local. El contador por cuenta evita que una transacción demorada quede detrás de un cursor ya visto. Un [número de secuencia SQL](https://www.postgresql.org/docs/current/functions-sequence.html) por sí solo no garantiza ese orden. La representación remota se mantiene separada de las modificaciones locales pendientes.
5. **Recuperar**. Reintento con espera creciente y variación aleatoria para desconexión, límite temporal o error de servidor. Autorización vencida pausa sin vaciar la cola. Error de formato se aísla. Una revisión incompatible conserva ambas versiones. Acordar 90 días iniciales para bajas y recibos, sujetos a mediciones. Un cliente más viejo descarga una instantánea coherente antes de conciliar sus pendientes. Las operaciones antiguas se revisan contra el estado actual, sin reejecución ciega.
6. **Cambiar cuenta**. Suspender sincronización, cancelar lecturas y separar el espacio local de cada cuenta. Antes de salir, ofrecer sincronizar o exportar los pendientes. En equipos compartidos purgar los datos privados al cerrar sesión tras confirmar el destino de los cambios pendientes. Una sesión anónima sólo se asigna a una cuenta tras revisar su manifiesto.

| Choque real | Resultado esperado |
|---|---|
| Dos dispositivos cambian la misma digitación de 2 a 3 y de 2 a 4 | Mostrar 3 y 4 sobre la misma nota, con procedencia. Resolver explícitamente y conservar la variante descartada en historial. |
| Uno edita el nombre de una región y otro el objetivo | Fusionar sólo si se conoce la base común y los campos son independientes. Registrar la revisión resultante. Tratar cambios en límites o manos como una unidad musical. |
| Se borra una región mientras otro equipo la edita offline | Conservar la baja y el cambio pendiente como conflicto recuperable. Restaurar crea una revisión explícita. Los intentos pasados conservan su propio contexto. |
| Dos equipos terminan intentos distintos o reenvían el mismo | Unir por ID. Un reenvío idéntico no duplica estadísticas. Si bifurcan un intento pausado, preservar las dos ramas como intentos relacionados. |
| Llegan preferencias o posiciones simultáneas | Guardar por dispositivo lo dependiente del hardware. Para valores globales prescindibles usar la revisión del servidor, sin confiar en relojes de pared. No mover un cursor activo desde otro dispositivo. |

## Preparación para web instalable y clientes nativos

Versionar la aplicación, la base local y el protocolo de forma independiente. La PWA descargará recursos mínimos, fragmentos diferidos de OSMD y JSZip, estilos y módulo del detector. Cada edición marcada para uso offline tendrá una lista con hash. Verificarla antes de mostrar disponibilidad. Las seis muestras externas requieren primera descarga autorizada. Mantener la versión previa hasta cerrar la sesión musical y activar el reemplazo en un punto seguro. Excluir sesiones, respuestas privadas de API y enlaces firmados de la caché HTTP compartida. [Ciclo del service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

Para una app nativa, mantener el dominio puro y contratos de reloj monotónico, entrada de notas, repositorio, archivos y render. Un evento normalizado contiene ataque o liberación, altura, instante monotónico, fuente, confianza y velocidad opcional. Convertir unidades una vez por adaptador. Validar con la misma traza sintética en navegador y en el futuro cliente. Evaluar primero una vista web con puentes mínimos a MIDI, audio y archivos. Reescribir el render sólo si las mediciones de latencia, memoria o accesibilidad lo justifican. Evitar que cuenta, analítica o red participen de la ruta crítica del audio.

[Formato de respaldo y migración paso a paso](09-respaldo.md) · [Seguridad y recuperación operativa](03-seguridad.md)
