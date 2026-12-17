# 04 · Cuánto cuesta sincronizar la práctica

**Recomendación de Astra para Sprint 0** · Mantener la práctica local y publicar la exportación estática. Para una prueba interna de sincronización, usar Supabase Free. Al ofrecer cuentas persistentes, presupuestar **USD 25 al mes** por un proyecto Supabase Pro Micro. Arrancar con progreso y preferencias. Habilitar partituras privadas sólo cuando haya demanda, permisos sobre el contenido y recuperación probada. Mantener el audio y las grabaciones en el dispositivo.

La alternativa con Cloudflare y Firebase arranca en **USD 5 al mes**. Ahorrar USD 20 mensuales equivale a 30 minutos de ingeniería a una tarifa ilustrativa de USD 40/h. Si mantener la API y las reglas de acceso propias lleva más que eso, se pierde el ahorro. Con PostgreSQL, Auth y políticas por fila en un solo servicio hay menos integraciones que operar. Ambas opciones requieren pruebas de aislamiento entre cuentas.

## Presupuesto mensual

Precios públicos en USD consultados el 17 de diciembre de 2026, sin impuestos, descuentos ni servicios adicionales. Se supone una cuenta por proveedor sin otros consumos. Son escenarios de planificación, sin mediciones de tráfico real ni garantía de capacidad. MAU cuenta personas autenticadas distintas en el mes. Una persona que sólo practica en modo local no genera consumo de sincronización.

| MAU | Sólo app estática | A · Supabase Pro | B · Workers Paid + D1 + Firebase Auth | A con archivos | B con archivos R2 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 25 | 5 | 25 | 5 |
| 100 | 0 | 25 | 5 | 25 | 5 |
| 1.000 | 0 | 25 | 5 | 25 | 5 |
| 10.000 | 0 | 25 | 5 | 25 | 5,45 |

Cada columna es un total independiente. Para nuevas altas de R2 desde enero de 2027, el último valor pasa a USD 5,56 con el cambio publicado. Las columnas con archivos incluyen almacenamiento primario y descargas, sin una segunda copia independiente.

## Qué se cuenta

En las dos opciones, Cloudflare Workers Static Assets entrega directamente la exportación de [Next.js](../../next.config.js). Los archivos públicos no pasan por funciones ni por la base. [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) no cobra esas solicitudes estáticas directas. Verificar en cada compilación el [límite](https://developers.cloudflare.com/workers/platform/limits/) de 25 MiB por archivo y 20.000 archivos en Free o 100.000 en Paid. Publicar sólo material que se pueda redistribuir. Cualquier servicio externo de muestras de piano requiere una evaluación aparte.

Modelo de un mes estable, con unidades decimales y valores medios supuestos. Reemplazar cada parámetro con mediciones del piloto.

- **N** es MAU. Hay **R = 2 × N** cuentas con datos guardados, incluidas las inactivas. Si la audiencia se estanca y crece el histórico, actualizar R por separado.
- **Base de datos** · Reservar 100 MB fijos y 100 kB por cuenta con índices, resúmenes y preferencias. Se conservan resúmenes acotados, sin eventos por nota. Tamaño estimado en GB `D = 0,1 + 0,0001 × R`.
- **Sincronización** · 20 sesiones por MAU, con dos lecturas y una escritura agrupada por sesión. Salida de datos de 50 kB por sesión en total, incluidas respuestas auxiliares. Sin sondeo continuo ni suscripciones en tiempo real.
- **Archivos opcionales** · 2 MB guardados por cuenta, una subida y cuatro descargas de 1 MB por MAU al mes. Son reemplazos dentro de la cuota media. Almacenamiento en GB `F = 0,002 × R`. Salida total en GB `E = 0,001 × N` sin archivos o `0,005 × N` con archivos. Se supone que ninguna descarga privada aprovecha caché.
- **API de B** · 60 solicitudes por MAU o 65 con archivos. Estimar 15 ms de CPU por solicitud, 50 filas leídas y 4 escritas por sesión contando índices. Los accesos opcionales a archivos validan la identidad y operan sobre la carpeta de la cuenta sin consultas extra a D1.

| MAU | D en GB | F en GB | E sin / con archivos en GB | Solicitudes con archivos | CPU en millones de ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0,1002 | 0,004 | 0,001 / 0,005 | 65 | 0,000975 |
| 100 | 0,12 | 0,4 | 0,1 / 0,5 | 6.500 | 0,0975 |
| 1.000 | 0,30 | 4 | 1 / 5 | 65.000 | 0,975 |
| 10.000 | 2,10 | 40 | 10 / 50 | 650.000 | 9,75 |

## A · Supabase

[Tarifas de Supabase](https://supabase.com/pricing). El cliente usa Auth con acceso social, la API de datos y PostgreSQL con políticas por propietario. Si se habilitan archivos, usar un contenedor privado con políticas equivalentes.

**Prueba gratuita** · Hasta 50.000 MAU, 500 MB de base, 1 GB de archivos y 5 GB de salida sin caché. Los proyectos pueden pausarse tras una semana inactivos. En este modelo se alcanza 1 GB de archivos a los 250 MAU y 500 MB de base a los 2.000. A 1.000 MAU con archivos ya se excede la cuota de almacenamiento. Sin archivos, a 10.000 se exceden base y transferencia. No planificar continuidad de producción sobre este nivel.

**Producción** · Los USD 25 de Pro incluyen USD 10 de crédito de cómputo, suficientes para un Micro. Para recalcular con excedentes habilitados, usar `x(v) = máximo(0, v)`, C como costo total de cómputo y P como GB de disco aprovisionado, que puede superar D. Para el cuadro se supone P = 8 y C = 10.

```text
USD A = 25 + x(C − 10) + 0,00325 × x(N − 100.000)
      + 0,125 × x(P − 8) + 0,0213 × x(F − 100)
      + 0,09 × x(E − 250)
```

Un segundo Micro para pruebas suma unos USD 10 mensuales. Cambiar el único Micro por Small lleva el total base a USD 30, y por Medium a USD 75. Las [copias diarias de Pro](https://supabase.com/docs/guides/platform/backups) cubren siete días de base de datos. Para recuperar archivos hace falta copiarlos aparte. Si se habilita acceso por correo, contratar o configurar [SMTP externo](https://supabase.com/docs/guides/auth/auth-smtp) antes de invitar personas ajenas al equipo.

## B · Cloudflare con Firebase Auth

[Firebase Authentication](https://firebase.google.com/pricing) con proveedor social estándar queda dentro de 50.000 MAU gratuitos en los cuatro casos. El Worker debe validar los tokens, determinar la cuenta desde la identidad verificada, restringir cada consulta a esa cuenta y controlar el acceso a R2. [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) incluye [D1](https://developers.cloudflare.com/d1/platform/pricing/). Esta alternativa implica mantener una API propia y adaptar las migraciones a SQLite.

**Prueba gratuita** · Workers Free permite 100.000 solicitudes dinámicas diarias y 10 ms de CPU por invocación. El supuesto de 15 ms ya supera ese límite. D1 Free permite 5 millones de filas leídas y 100.000 escritas por día, con [500 MB por base](https://developers.cloudflare.com/d1/platform/limits/). No extrapolar un promedio mensual a un pico diario.

**Producción** · Usar Q para millones de solicitudes, T para millones de ms de CPU, L y W para millones de filas leídas y escritas. A 10.000 MAU con archivos, Q = 0,65, T = 9,75, L = 10 y W = 0,8. D1 admite hasta 10 GB por base paga, aun pagando excedentes por encima de los 5 GB incluidos por cuenta.

```text
USD B = 5 + 0,30 × x(Q − 10) + 0,02 × x(T − 30)
      + 0,001 × x(L − 25.000) + 1 × x(W − 50)
      + 0,75 × x(D − 5) + USD R2
```

[R2 Standard](https://developers.cloudflare.com/r2/pricing/) no cobra salida. Con un objeto por operación, 10.000 subidas y 40.000 descargas entran en el millón de operaciones A y los diez millones B incluidos al mes. Por encima, sumar USD 4,50 y USD 0,36 respectivamente por cada millón adicional iniciado. Para almacenamiento estable, redondear F hacia arriba al GB y restar 10 GB gratuitos. A 40 GB se pagan `30 × 0,015 = 0,45`. La tarifa anunciada de USD 0,0185/GB-mes aplica desde el 1 de enero de 2027 para altas nuevas y desde el 15 de marzo para suscripciones anteriores.

## Qué cambia al guardar cada nota

El [ensayo con 79 tomas sintéticas](08-evidencia.md) dio una mediana de 106.078 bytes por interpretación completa y 352 bytes al retirar objetivos y eventos tocados. Con 20 tomas de tamaño mediano por usuario y mes, a 10.000 MAU se agregarían unos **21,2 GB por mes** antes de compresión, índices y retención. Sólo los resúmenes de esas ejecuciones perfectas sumarían unos 70 MB por mes. Los errores reales aumentan el volumen. Las tarifas anteriores suponen que los detalles quedan en el dispositivo y que el historial de resúmenes se acota.

Medir también el costo de recibos, revisiones y operaciones pendientes. Una hipótesis de 20 cambios mensuales por MAU, con 1 kB por cambio incluyendo recibo y 90 días de retención, agrega 0,6 GB a los 10.000 MAU si no se incluyó en los 100 kB por cuenta. A 200 cambios mensuales agrega 6 GB. En ese caso D sube a 8,1 GB antes de añadir otros índices. Medir cambios por sesión e implementar agrupación antes de dar por válido el presupuesto.

## Qué puede cambiar la decisión

| Prueba a 10.000 MAU | Consecuencia mensual | Acción |
| --- | --- | --- |
| 20 MB guardados por cuenta y 40 MB descargados por MAU | F = 400 GB y E = 410 GB. A cuesta USD 45,79. B cuesta USD 10,85 a tarifa de diciembre, con igual número de operaciones y CPU | Medir tamaño y descargas por separado. Evaluar pasar sólo los archivos a R2 si el ahorro cubre integrar y operar permisos |
| 100.000 cuentas conservadas con 100 kB por cuenta | D = 10,1 GB. A necesita ampliar disco. B supera el máximo de una base D1 | Definir retención y exportación antes de acumular historial. En B habría que dividir la base o migrar |
| 1.000 personas sincronizan al terminar una clase en 10 segundos | Sólo una escritura por persona ya exige 100 escrituras/s durante el pico | Probar esa ráfaga con datos sintéticos, registrar latencia p95, errores y reintentos. Escalonar reintentos y comprobar que no duplican sesiones |

**Límites del presupuesto** · Se excluyen dominio, correo, SMS, soporte, monitoreo adicional, compilaciones, entornos extra, restauración a un instante concreto, copias externas, licencias, impuestos y horas de desarrollo y operación. Antes de abrir el piloto, medir cuentas retenidas, disco real, bytes por sesión, CPU y filas por consulta. Revisar semanalmente y avisar al 70 % y al 90 % de cada cuota. Si se agota el presupuesto, detener primero nuevas cargas opcionales y preservar práctica local, exportación y datos pendientes de sincronizar.

**Salida del proveedor** · Mantener un identificador de cuenta propio y formatos versionados para progreso, preferencias y partituras. Ensayar una exportación de PostgreSQL o D1, más un manifiesto de archivos con tamaño y suma de verificación. Restaurar en un entorno aislado, comparar recuentos por cuenta, validar permisos y probar el nuevo inicio de sesión. Prever revincular identidades y volver a iniciar sesión. Mantener el origen hasta conciliar los cambios pendientes y probar la vuelta atrás.

Con 10.000 MAU y archivos, sacar una copia de 42,1 GB desde A, además de los 50 GB mensuales, sigue dentro de 250 GB si se factura como salida ordinaria. En el escenario intensivo, con la franquicia ya agotada, 402,1 GB extra costarían unos USD 36,19 a USD 0,09/GB. Sumar almacenamiento de destino, trabajo de migración y el período de coexistencia. Un mes completo de ambas plataformas en el escenario base con archivos ronda USD 30,45 a tarifas de diciembre.
