# 07 · De laboratorio privado a beta comercial

**Decisión propuesta** · Empezar por recuperar el estudio completo en otro equipo. Ofrecer luego un atril instalable, con cuenta opcional. Probar si retomar una obra es suficientemente mejor para que un pianista vuelva a usarlo. Autorizar precios, pagos o expansión sólo con evidencia de retención, derechos y costo.

## Orden y dependencias

```mermaid
flowchart LR
  A[8A Respaldo y migración local] --> C[8C Cuentas y sincronización]
  B[8B Plataforma y derechos] --> C
  A --> D[9 Atril instalable]
  B --> D
  D --> F[11 Instrumentos y precisión]
  A --> E[10 Progreso explicable]
  C --> G[12 Operación de beta]
  D --> G
  E --> G
  F --> G
  G --> H[13 Piloto y decisión]
```

Los números agrupan objetivos. Cada fila puede requerir varias entregas y cada entrega debe poder revertirse. Con una sola persona priorizar 8A, 8B, 9 y después 8C. Probar el valor de volver a estudiar aun sin cuenta. Si se abre una beta estrictamente local, sustituir el requisito 8C por exportación manual verificada y quitar las promesas de sincronización.

| Tramo y responsable propuesto | Entrega concreta | Condición de aceptación y evidencia |
|---|---|---|
| **8A · Datos y calidad** | [Inventario, exportación integral, vista previa, restauración y reversión](09-respaldo.md). Mantener lectura de cuaderno y progreso v1. | En dos perfiles y dos orígenes, trasladar biblioteca, digitaciones, objetivos, sesión, preferencias y tomas. Cero pérdida silenciosa o destino incorrecto. Reimportar sin duplicados. Adjuntar informe y ensayo de vuelta atrás. |
| **8B · Plataforma y contenidos** | Fijar toolchain LTS, pruebas continuas y artefacto reproducible. Revisar rutas heredadas. Resolver avisos de seguridad y derechos por archivo. | Instalación limpia y compilación, origen estático, pruebas de biblioteca, audio y capturas. Cero avisos altos o críticos pendientes de clasificación o explotables en el destino. Cada activo con autorización o excluido del artefacto, incluso dentro de ZIP. |
| **8C · Datos e identidad** | Piloto interno de cuenta optativa, perfil invitado, anclas versionadas, cola de operaciones y sincronización de metadatos. Subida de XML en una entrega separada y opcional. | Dos cuentas y dos equipos por cuenta. Cero filas cruzadas. Reintento sin duplicar, conflictos de dedos visibles, desconexión prolongada, cuenta revocada y reanudación. Restaurar copias de base y, antes de habilitarlos, de objetos. Medir volumen real y costo. |
| **9 · Producto y accesibilidad** | Atril instalable, biblioteca disponible sin red, ajustes de manos, reanudación y primera experiencia. Validar nombre, legibilidad y uso sobre un piano. | Arranque en frío sin red con la app instalada, apertura de obra marcada, práctica, guardado y vuelta a la red. Recorrer biblioteca y práctica por teclado y tacto. Sin solapamientos ni saltos de scroll en tablet vertical y horizontal. Informe por navegador y dispositivo. |
| **10A · Contexto musical** | [Preparar los modos del estudio](10-modos.md). Separar selección, reloj y entrada de la evaluación. Mantener el atril inicial. | Comparar el modo Practicar antes y después. Probar un cambio de actividad en un prototipo local con y sin partitura. Volver al mismo pasaje sin mover la vista, duplicar intentos ni mezclar datos. |
| **10B · Pedagogía** | Historial por pasaje, mapa de errores explicable y propuesta de próximo repaso con objetivo de tempo. Primero con reglas locales. | Cargar trazas conocidas de manos, repeticiones y regiones. Totales reproducibles por versión. No penalizar posiciones sin correspondencia o detección incierta. Abrir la evidencia desde cada sugerencia y poder descartarla. |
| **Exploración tras 10A** | [Aprender, improvisar y componer](10-modos.md#orden-de-validación). Probar una sola pregunta de armonía vinculada al pasaje antes de ampliar el menú. | Cada modo se habilita al validar un recorrido útil y reversible. Estas exploraciones son independientes de la salida de la beta de práctica. |
| **11 · Instrumento y fidelidad** | Adaptador MIDI en el atril actual, medición de latencia, corpus acústico consentido, validación de digitación y resolución de las 25 posiciones dudosas. | Publicar resultados separados por entrada, registro y polifonía. Cero dedos personales reemplazados sin permiso. Toda posición sin resolver se señala y queda fuera de evaluación automática. Repetir pruebas de Bach, Clementi, Chopin, Debussy y Schumann. |
| **12 · Operación y distribución** | Dominio definitivo con puente de migración, entornos separados, alertas, soporte, privacidad, exportación y baja. Administración mínima con permisos auditados. | Ensayo de indisponibilidad, reversión y restauración en entorno aislado. Verificar manifiesto legal, política de datos, presupuestos y matriz de cuentas. No redirigir el dominio anterior hasta demostrar el traslado. |
| **13 · Producto y pianistas** | [Beta de dos semanas](06-mercado.md) con 12 personas adultas, obras propias y comparación cruzada. | 9 de 12 preparan un pasaje sin ayuda en 3 minutos, 9 de 12 lo retoman a las 48 h en menos de un minuto, 6 vuelven de forma espontánea en dos días distintos, 12 de 12 restauran su trabajo. Informar abandonos. No extrapolar un piloto pequeño al mercado. |

## Probar el núcleo musical antes de prometer resultados

1. **Partituras.** Guardar una matriz por edición y versión con hash, compases, grupos esperados, destinos únicos, manos y recorrido hasta el final. Añadir casos breves de anacrusa, voces cruzadas, acorde con unísono, ligadura, 12/8, final alternativo y cambio de clave. Para los tres casos abiertos, listar compás, voz, inicio y altura de cada discordancia antes de modificar el algoritmo. Un arreglo que sólo hace desaparecer el aviso no alcanza.
2. **Tiempo y entrada.** Reproducir trazas sintéticas con reloj conocido. En piano real etiquetar a mano ataques y alturas, separar calibración de evaluación, repetir con auriculares y parlantes, registrar ruido, dispositivo, afinación y distancia. Comparar MIDI digital con la misma ejecución cuando se disponga de salida acústica y MIDI. Informar precisión, cobertura, falsos ataques por minuto, incertidumbre, latencia mediana y p95. Publicar el tamaño de la muestra por estrato.
3. **Umbrales iniciales para validar, todavía sin medir.** Para ofrecer corrección automática monofónica, proponer al menos 95 % de precisión y 90 % de cobertura de ataques en cada combinación anunciada, con 100 ataques etiquetados como mínimo por combinación. Separar coincidencia de altura de error temporal. Para acordes informar además coincidencia del conjunto completo. Mantener experimental cualquier modo que no alcance su objetivo. Registrar eventos tardíos aunque la marca de tiempo corregida sea correcta.
4. **Digitación.** Dos pianistas evalúan pasajes con acordes, sustituciones, dedos fijados y cambios de posición. Medir cuántas sugerencias conservan, cuántas corrigen y si aparece algún salto físicamente imposible. No presentar una digitación alternativa como error de interpretación. Probar ambas manos y perfiles diferentes.
5. **Interfaz.** En Edge y Chromium de escritorio, Safari en iPad y Chrome en Android, documentar tamaño, orientación y versión. Proponer p95 menor de 150 ms para seleccionar una nota ya renderizada y abrir el menú, con 30 repeticiones por dispositivo de referencia. Medir apertura en frío y caliente por separado. Fijar el presupuesto de apertura después de la primera línea base. Comprobar navegación, foco, contraste y señales comprensibles sin distinguir rojo y verde.

## Cómo llegar a producción sin perder el prototipo

- **Código.** Revisar las PR [1](https://github.com/christianLB/piano/pull/1), [2](https://github.com/christianLB/piano/pull/2) y [3](https://github.com/christianLB/piano/pull/3) en orden de dependencia. Antes de cualquier integración confirmar los árboles y volver a ejecutar la batería sobre la combinación final. Si se compacta una PR, revisar la base de las siguientes y evitar reintroducir cambios. Esta propuesta no autoriza merges.
- **Cambios pequeños.** Separar el exportador de sólo lectura, el nuevo lector de datos y la activación del repositorio. Una PR por riesgo. Probar actualizado y anterior con la misma obra. No combinar migración de dominio, cambio de identificadores y nueva versión del lector.
- **Decisión comercial.** Si falla la restauración, parar altas y reparar. Si falta repertorio importable, medir la demanda de conversión externa antes de construir OCR. Si falla la reanudación, observar el recorrido con músicos. Si vuelve menos de la mitad, investigar motivos antes de agregar cobro. Si se cumplen los objetivos, probar una oferta y medir disposición a pagar incluyendo soporte y licencias.
- **Después de la beta.** Suscripciones mediante proveedor de pagos alojado, derechos de acceso administrados desde servidor y notificaciones idempotentes. Una cancelación conserva exportación y acceso al trabajo personal. Evaluar cliente nativo sólo por necesidades de audio, archivos o MIDI demostradas. Profesores, menores, IA generativa, editor de símbolos y back office editorial quedan para decisiones independientes.

## Decisiones que requieren al titular

Antes de **8C**, acordar qué categorías salen del dispositivo y qué países se atenderán. Antes de **12**, aprobar presupuesto recurrente, condiciones de privacidad, derechos de distribución, nombre y dominio. Antes de **13**, definir quién atiende incidentes y quién puede invitar participantes. Ninguna de esas decisiones impide comenzar el respaldo local.
