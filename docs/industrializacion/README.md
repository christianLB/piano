# Piano Playback Lab · Sprint 0 de industrialización

**Auditoría de Astra · 17 de diciembre de 2026** · [Base revisada](https://github.com/christianLB/piano/tree/86ab21368027aac9eac20879271816796c54b692) · [Roadmap](07-roadmap.md) · [Primer encargo de implementación](09-respaldo.md)

## Decisión recomendada

Mantener el atril privado y empezar por una **copia integral que se pueda restaurar en otro dispositivo**. Conservar el motor musical y la práctica local. Cuando la restauración esté probada, incorporar una cuenta opcional para sincronizar decisiones de estudio. Posponer la venta hasta resolver derechos de distribución, dependencias sin soporte y validación con músicos.

El criterio es sencillo. Si el lunes alguien marca dos dedos en un acorde, estudia cuatro compases con la izquierda y cambia el objetivo a 72 BPM, el jueves debe poder volver al mismo pasaje con todas esas decisiones, incluso tras cambiar de equipo.

### Por qué empezar por los datos

En un [ensayo reproducido dos veces](08-evidencia.md), un perfil limpio de Edge guardó diez interpretaciones simuladas completas de *The Entertainer*. La undécima superó la cuota antes del límite lógico de doce. En la app, un fallo así deja el intento en memoria. Una toma mediana de las 79 ediciones ocupó 106.078 bytes y su resumen, 352 bytes. El volumen real depende de la obra y los errores.

La consecuencia inmediata es separar el detalle de las tomas de los ajustes pequeños y permitir rescatar los datos antes de cambiar de dominio. El cuaderno y el progreso ya se exportan por separado. Sólo el cuaderno tiene restauración incorporada. La cuenta, por sí sola, tampoco rescataría datos que permanecen en otro navegador.

## Estado de salida

| Área | Comprobado | Decisión |
|---|---|---|
| Atril y repertorio | Compilación correcta, 162 pruebas de lógica y lectura y 82 de navegador aprobadas. Las 79 nuevas ediciones arrancaron reproducción y práctica. | Conservar el núcleo. Investigar 25 posiciones sin vínculo exacto en tres ediciones. |
| Continuidad | La región persistió en el mismo perfil. Un perfil nuevo arrancó sin cuaderno. La recarga sin red ni caché falló. | Primero copia verificable y almacenamiento transaccional. Después instalación offline y sincronización. |
| Infraestructura | Aplicación estática. Servidor de cuentas y base de práctica pendientes. | Evaluar Supabase con PostgreSQL, acceso por propietario y archivos privados opcionales. Mantener el audio en el dispositivo. |
| Costos | Estimación base mensual para 1, 100, 1.000 y 10.000 usuarios activos de USD 25 con Supabase Pro frente a USD 5 con Workers, D1 y Firebase Auth, sin archivos privados. | Validar uso y picos antes de comprometer capacidad. El precio excluye soporte y otros gastos. [Supuestos y tarifas](04-costos.md). |
| Seguridad y derechos | 498 rutas de paquetes y 94 fichas inventariadas. npm señala tres paquetes con severidad crítica. Hay permisos y avisos pendientes. | Mantener acceso privado. Depurar el artefacto antes de lanzar una beta externa. |
| Diferenciación | Ya existen competidores con MusicXML, práctica por manos y digitación. | Medir con 12 lectores si Lab reduce el tiempo de preparación y permite retomar mejor una obra propia. |

## Guía de revisión

| Si querés decidir… | Leé |
|---|---|
| Qué conservar, refactorizar o retirar | [01 · Auditoría técnica](01-auditoria.md) |
| Cómo representar una edición, anclar dedos, sincronizar y resolver conflictos | [02 · Arquitectura y modelo de datos](02-arquitectura.md) |
| Qué frena una salida comercial y cómo responder ante pérdida o fuga | [03 · Seguridad y operación](03-seguridad.md) y [avisos de npm](avisos-npm.csv) |
| Cuánto gastar y cuándo cambiar de proveedor | [04 · Costos con escenarios](04-costos.md) |
| Qué contenido se puede evaluar para distribución | [05 · Licencias](05-licencias.md), [dependencias](licencias-dependencias.csv) y [repertorio](licencias-repertorio.csv) |
| Qué probar frente a Piano Marvel, Soundslice y otros productos | [06 · Mercado y experimentos](06-mercado.md) |
| Qué entregar y en qué orden | [07 · Roadmap con criterios de aceptación](07-roadmap.md) |
| Cómo reproducir pruebas y entender sus límites | [08 · Evidencia](08-evidencia.md) |
| Qué encargar primero al equipo | [09 · Sprint 8A, respaldo y restauración](09-respaldo.md) |

## Alcance de esta entrega

Sólo documentación e inventarios. Las pruebas se hicieron sobre una copia aislada de la entrega 7 con perfiles desechables. No se modificaron el programa, los MusicXML, los datos personales, los permisos del sitio ni su publicación. No se contrataron servicios, crearon cuentas, enviaron invitaciones ni integraron ramas. Las cifras de uso son escenarios o mediciones sintéticas. La revisión de licencias es un inventario técnico sujeto a validación jurídica.
