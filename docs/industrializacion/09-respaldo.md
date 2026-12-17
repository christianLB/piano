# 09 · Sprint 8A listo para implementar

**Historia del pianista.** Tengo dos ediciones de una misma obra. Hice anotaciones distintas en cada una. Quiero apagar esta máquina, abrir la aplicación en otra y recuperar mi estudio sin confundirlas. El primer incremento termina cuando otra persona puede demostrarlo con un archivo y un navegador vacío.

## Lo que se puede hacer hoy

En el perfil donde se estudió, abrir cada edición importante. Conservar su XML original. Usar **Cuaderno → Exportar cuaderno** y **Exportar progreso** del historial. Guardar cada par en una carpeta identificada por edición. El primer JSON permite importar en esa misma edición y conserva los registros locales con ID coincidente. El segundo es una exportación de consulta. Faltan la restauración de progreso, las colecciones y un respaldo conjunto. Mantener el sitio y el perfil originales hasta comprobar la migración. No enviar los archivos personales a soporte como procedimiento habitual.

## Entregables del próximo incremento

| Trabajo en orden | Salida revisable y criterio |
|---|---|
| 8A.1 · Inventario de sólo lectura | Leer únicamente las fuentes de [la tabla de migración](02-arquitectura.md). Mostrar obras disponibles, obras sin archivo, elementos por categoría, descartes históricos imposibles de reconstruir y espacio estimado. No mutar las fuentes. |
| 8A.2 · Crear copia portátil | Ofrecer «Exportar todo» sin cuenta. Crear un archivo versionado, verificarlo al terminar y ofrecer descarga. Distinguir copia íntegra, parcial y fallida. No anunciar éxito por el mero clic en descargar. |
| 8A.3 · Inspección y restauración en paralelo | Abrir la copia sin escribir sobre datos activos. Mostrar altas, duplicados, discrepancias de contenido, ediciones ausentes, anotaciones sin destino y espacio adicional. Admitir los dos formatos JSON v1 por separado, con validación estricta. |
| 8A.4 · Activar y volver atrás | Restaurar en un espacio nuevo de IndexedDB que lea el atril mediante un adaptador. Alternar el espacio activo de forma atómica después de verificar. Conservar originales y copia anterior. Un fallo a mitad de camino deja la sesión activa intacta. |
| 8A.5 · Prueba independiente | Otro perfil restaura, toca el pasaje, vuelve a exportar y compara el inventario semántico. Adjuntar recuentos, aviso de privacidad, trazas de pruebas sintéticas y reversión. |

### Formato propuesto, todavía inexistente

Un archivo ZIP con extensión `.pianolab.zip`. JSON en UTF-8. Rutas generadas por la aplicación mediante identificadores internos seguros. Sin nombres de usuario, directorios de origen o URLs con parámetros de acceso. Los hashes verifican integridad, no autenticidad. La primera versión debe avisar claramente si el archivo queda sin cifrar. No guardarlo automáticamente en servicios externos.

```text
manifest.json
library/entries.json
library/collections.json
library/favorites.json
scores/<xmlHash>.musicxml
study/<xmlHash>/annotations.json
study/<xmlHash>/attempts.json
study/<xmlHash>/takes.json
study/<xmlHash>/resume.json
preferences.json
unresolved/<id>.json
```

El manifiesto identifica formato `piano-lab-backup`, versión de contenedor, versión de cada esquema, ID de copia, fecha UTC, versión de la app, generaciones de origen y recuentos por tipo y edición. Incluye la ruta, clase, longitud descomprimida y SHA-256 de cada carga. Excluir el manifiesto de su propia lista. Diferenciar `embedded`, `catalog-reference` y `missing`. Para obras del catálogo sólo empaquetar el contenido cuya redistribución esté habilitada. Conservar referencia, licencia y hash aunque falten los bytes. Mostrar cuáles exigen otra descarga. Nunca incluir sesiones de autenticación ni señales de audio.

### Flujo transaccional y casos difíciles

1. **Capturar.** Avisar a otras pestañas, pausar escrituras y asignar ID al intento. En v1 no existe una transacción que cubra LocalStorage e IndexedDB. Leer claves autorizadas sin pasar por filtros que descarten entradas y copiar el inventario de obras. Volver a cotejar claves y huellas al salir. Si hubo cambios, repetir o avisar. Exigir cerrar clientes antiguos que no colaboren. No exportar el almacenamiento completo del origen.
2. **Validar sin confiar en el archivo.** Rechazar versiones futuras desconocidas, tipos no permitidos, rutas ambiguas o duplicadas, ficheros fuera del manifiesto, referencias cruzadas y hashes incorrectos. Limitar archivos, profundidad, bytes totales, duración y salida descomprimida real antes de construir el DOM. Mantener el máximo de 5 MiB por partitura. Para el piloto proponer 256 MiB totales descomprimidos y 5.000 entradas por volumen, con partición explícita si se excede. Probar memoria en tablet antes de fijar límites. Si faltan partes, no activar una restauración completa.
3. **Conciliar.** Verificar `SHA-256(UTF8(xml))`, sin normalizar saltos de línea o espacios. Mismo ID y cuerpo idéntico cuenta una vez. Mismo ID y distinto cuerpo queda en conflicto con ambas versiones. Mantener por separado favoritos y membresías de IDs que comparten XML. Un registro ilegible de origen local se guarda en cuarentena tipada y se informa. Datos de una copia externa inválida no se ejecutan ni sustituyen datos válidos.
4. **Preparar.** Escribir por lotes bajo `workspace_id` nuevo, marcando el último lote confirmado. Repetir el mismo trabajo no duplica filas. Validar conteos, integridad de referencias y equivalencia de resúmenes. No recalificar una toma antigua con un nuevo motor. Si no alcanza el espacio, ofrecer archivo parcial identificado o una restauración en otro dispositivo. Nunca purgar el origen para hacer lugar.
5. **Activar.** Registrar un puntero al espacio nuevo y otro al anterior en una transacción. Invalidar lectores viejos. Reabrir al menos una obra personal, una de catálogo y una con repeticiones si existen. Conservar el informe de los elementos que necesitan atención. La confirmación del usuario se refiere a activar el resultado, nunca a borrar datos automáticamente.
6. **Revertir.** Si hubo cambios tras la activación, exportar primero el delta y bloquear escrituras mientras se vuelve al puntero anterior. Probar la recuperación de ese delta. Volver al ejecutable v1 requiere mantener el origen v1 legible y un puente de retorno o una versión de rescate con lector v2. Una versión antigua que ignora los registros nuevos no constituye un rollback seguro.
7. **Cambiar de dominio.** Publicar primero el exportador en el origen actual. Comprobar la copia desde el nuevo con un perfil limpio. Ofrecer un período de coexistencia del origen anterior con exportación accesible, sin redirección obligatoria. El sitio nuevo no puede leer por su cuenta el IndexedDB del anterior. Para cuentas futuras, mostrar un inventario antes de vincular el trabajo local y no apropiarse del perfil de un equipo compartido.

## Juego de aceptación

Realizar con datos sintéticos, la demo y ediciones autorizadas. Guardar como referencia IDs, huellas, anclas, tiempos y valores esperados. Una copia que pierde un solo cambio sin aviso bloquea la entrega.

| Caso | Qué comprobar |
|---|---|
| Bach, mano derecha, compases 2–3, tempo objetivo 72 | Misma región, mano, dedo, marcador, estado, nota, tempo, bucle y primera posición esperada. Verificar también el compás de entrada de la mano derecha y el scroll. |
| Dos XML con mismo título, uno con un espacio extra | Dos hashes, cuadernos separados y cero reasignaciones automáticas. Con XML idéntico bajo dos fichas, restaurar ambas fichas y un solo cuerpo. |
| Acorde, ligadura, anacrusa, unísono y 12/8 | Cada dedo mantiene nota y voz después de zoom, recarga y cambio de sistema. Si el destino ya no existe, el informe indica el huérfano sin descartarlo al volver a guardar. |
| Máximos y datos parciales | Conservar 50 intentos y 12 tomas disponibles por obra, con los últimos eventos y sus resúmenes, más pausa recuperable. Validar progreso v1 de forma independiente. |
| Importación repetida y divergente | Importar tres veces produce el mismo conjunto. Editar en destino y reimportar nunca revierte una digitación sin decisión. Una colección ausente no destruye una entrada. |
| Archivo truncado, cuota agotada, versión futura, cierre en cada fase | Mantener el estado activo, explicar el fallo y ofrecer reanudación o descarte del área temporal. Probar todas las transiciones antes y después del cambio de puntero. |
| Dos pestañas y dos perfiles | Detectar edición concurrente durante la copia. Activar en otro origen, restaurar sin red si los recursos están presentes y mostrar referencias faltantes en caso contrario. |
| Reversión con estudio nuevo | Anotar después de la migración, volver al espacio anterior y recuperar la anotación nueva desde el delta. Comparar IDs y destinos. |

**Regla de cierre.** Las sumas por clase del origen tienen que coincidir con restaurados, duplicados identificados, conflictos y pendientes sin pérdida. Los cuatro conjuntos son excluyentes. Una copia que requiere reparación se etiqueta como parcial. Para declarar restauración completa, conflictos y pendientes deben ser cero. Comparar los objetos canónicos, no los bytes del ZIP, que cambian por fecha y orden.
