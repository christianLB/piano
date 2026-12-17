# 06 · Mercado y prueba de valor

**Recomendación de Astra para Sprint 0 · 17 de diciembre de 2026**

Probá primero con pianistas que leen en dos pentagramas, ya tienen MusicXML de una edición que quieren estudiar y vuelven al mismo pasaje durante varios días. La pregunta decisiva es si el lunes pueden marcar una digitación, aislar cuatro compases y ensayarlos, y el jueves volver a las mismas notas sin reconstruir el trabajo. Compará ese recorrido con Soundslice y con el método que cada pianista usa hoy, incluso si es lápiz y papel.

**La ventaja está por demostrar.** Soundslice ya reúne importación, digitación y espera por mano. Hand Solver anuncia sugerencias sin conexión. Lesson One anuncia restauración de la biblioteca. Apostaría por reducir el tiempo entre abrir la edición y retomar una decisión musical propia. Antes de cobrar por conservar ese trabajo, demostraría que se puede recuperar.

## Qué ofrece cada alternativa

Revisión documental de productos, fichas de sus desarrolladores y código local. Sin pruebas de laboratorio comparativas ni compras. «Sin verificar» indica un límite de las fuentes consultadas. Una función anunciada tampoco demuestra precisión con polifonía, calidad de lectura o fidelidad al exportar.

| Alternativa | Entrada y práctica | Digitación | Sin conexión y portabilidad |
|---|---|---|---|
| **Piano Marvel** | Su [guía de carga](https://pianomarvel.com/uploads/documentation) explica un flujo con XML y MIDI. [Practice](https://pianomarvel.com/en/feature/practice-mode) espera al intérprete y [Play](https://pianomarvel.com/en/feature/play-mode) evalúa notas y ritmo. | La guía enseña a preparar digitaciones. Edición personal por nota dentro de la sesión sin verificar. | [Requiere conexión estable](https://support.pianomarvel.com/portal/en/kb/articles/requirements). Permite compartir cargas. Respaldo integral del estudio sin verificar. |
| **Soundslice** | [Importa MusicXML](https://www.soundslice.com/plans/) en el plan gratuito. La [espera MIDI](https://www.soundslice.com/help/en/player/notebook/349/wait-mode/) permite elegir uno o ambos pentagramas en planes pagos. | [Editor de dedos por nota](https://www.soundslice.com/help/en/creating/notations/112/fingerings/). | [Retiró su modo sin conexión original](https://www.soundslice.com/blog/29/introducing-soundslice-offline-mode/). [Exporta las partituras propias](https://www.soundslice.com/help/en/creating/slice-manager/161/exporting/) en varios formatos con plan pago. Historial recuperable fuera del servicio sin verificar. |
| **[Lesson One para Android](https://play.google.com/store/apps/details?id=jp.albos.pianolesson)** | MusicXML, MXL y MIDI. Manos separadas, espera, prueba por compás y teclado MIDI. | Sin verificar. | Declara almacenamiento local, copia ZIP de partituras y práctica, restauración y exportación de grabaciones. Arranque sin red sin verificar. Contiene anuncios. |
| **[Hand Solver](https://play.google.com/store/apps/details?id=com.aetheric.handsolverpiano)** | MusicXML o MIDI, bucle, espera con micrófono o MIDI. | Sugiere dedos según un modelo de mano adulta. | Anuncia uso gratuito sin conexión ni cuenta. Exportación de decisiones personales sin verificar. |
| **[flowkey](https://www.flowkey.com/)** | Catálogo, video del intérprete, partitura y espera. Importación de MusicXML propio sin verificar. | El video permite observar las manos. Edición por nota sin verificar. | Uso sin conexión y traslado del historial sin verificar. |
| **[forScore](https://forscore.co/developers-file-types/)** | Atril centrado en PDF. El XML de listas 4SS sirve para organizar obras. No figura MusicXML como partitura interactiva. | Se pueden anotar los dedos gráficamente. | PDF local y 4SC con anotaciones y metadatos. La [guía de respaldo](https://forscore.co/backups/) distingue los archivos musicales de los datos de la app. |
| **[Newzik](https://newzik.com/en)** | PDF y MusicXML. [LiveScore](https://newzik.com/en/app) convierte PDF en lectura guiada con reproducción. | Anotación gráfica. Sugerencias por frase sin verificar. | Exporta MusicXML y MIDI de LiveScores. Fidelidad de marcas personales en ese intercambio y operación completa sin red sin verificar. |

**Referencias de precio en dólares estadounidenses.** La [tienda de Piano Marvel](https://store.pianomarvel.com/) publica USD 129,99 por un código Premium de 12 meses para una cuenta. [Soundslice Plus](https://www.soundslice.com/plans/) publica USD 5 mensuales o USD 50 anuales. Son ofertas distintas, sujetas a cambios por fecha y canal. La existencia de alternativas gratuitas y de pago deja abierta la disposición a pagar por Lab.

## Qué se puede demostrar en Lab

Inspección del Sprint 7 (`86ab213` en GitHub). Los enlaces señalan implementación y casos de prueba existentes. La [verificación de ingeniería](08-evidencia.md) incluye las pruebas automatizadas de Lab. La comparación comercial no incluyó instrumentos físicos.

| Tarea | Evidencia actual | Límite para la beta |
|---|---|---|
| Abrir una edición | [Biblioteca](../../components/piano/Library.js) y [lector](../../lib/repertoire.mjs) aceptan XML, MusicXML y MXL, por archivo, lote o enlace. Para un archivo local no hace falta preparar un MIDI adicional. | Cronometrar hasta que se escuche el compás correcto. Registrar por separado archivos rechazados, compases deformados y errores musicales silenciosos. |
| Ensayar por mano | [A mi ritmo](../../tests/pace.spec.js) admite completar acordes por partes. [A tempo](../../components/piano/Tempo.js) distingue adelantos, retrasos y detección dudosa. Hay teclado simulado y micrófono. | Los acordes por micrófono son experimentales. No encontré entrada Web MIDI en el flujo revisado. Medir aparte a quienes dependen de su piano digital. |
| Decidir los dedos | [Casos de digitación](../../tests/fingering.spec.js) distinguen edición y marca personal ligada a una nota. [Sugerencias](../../components/piano/PhraseFingers.js) para 2 a 64 notas de una mano con alcance y prioridad ajustables. | Probar acordes, voces superpuestas y dedos fijados. La sugerencia requiere criterio del pianista. |
| Volver o cambiar de equipo | [Biblioteca local](../../lib/library.mjs), [cuaderno JSON](../../components/piano/Practice.js) e [historial exportable](../../pages/lab.js) con intentos y tomas. | El [cuaderno exige la misma partitura](../../lib/score-practice.mjs). No encontré restauración integral de obras, progreso, perfiles y sesión. Guardar en el navegador tampoco garantiza arrancar sin red. |

## Dos advertencias de usuarios

- En [r/PianoMarvel, enero de 2026](https://www.reddit.com/r/PianoMarvel/comments/1qnz07l/how_do_uploads_work/), alguien con un libro impreso pregunta cómo conseguir XML y MIDI. Las respuestas mezclan transcripción manual y conversión automática con resultados dispares. Preguntá por el archivo disponible **antes** de mostrar la demo. Contá cuántos candidatos quedan afuera porque sólo tienen papel o PDF.
- En [r/forScore, marzo de 2025](https://www.reddit.com/r/forScore/comments/1j16usl), una persona relata que trabajaba con dos capas y perdió anotaciones después de un cierre inesperado. Probá una restauración en otro perfil y pedile al pianista que identifique las marcas recuperadas. Un mensaje de descarga exitosa deja esa cuestión abierta.

Son relatos individuales, sin diagnóstico independiente ni estimación de frecuencia. Complementan la [revisión anterior sobre espera y reconocimiento](../../RESEARCH-PRACTICE-2026-11.md). Para el estado actual de A tempo y del micrófono prevalece el código revisado.

## Beta propuesta de dos semanas

Reclutá 12 lectores con obra propia, seis habituales de piano digital MIDI y seis de acústico. Registrá también el total de personas entrevistadas y sus formatos de partida. Pedí permiso para observar las sesiones. Alcanzan tiempos, conteos y motivos de abandono, sin conservar archivos ni audio personal. Los umbrales siguientes son decisiones propuestas para un piloto pequeño.

| Hipótesis | Prueba y umbral para seguir | Si falla |
|---|---|---|
| La preparación ahorra tiempo | Cada participante abre dos pasajes comparables, uno por herramienta, alternando orden. Medir hasta repetir cuatro compases de una mano. Al menos 9 de 12 lo logran en Lab sin ayuda en 3 minutos. Entre quienes completan ambos recorridos, mediana del ahorro individual de al menos 20 %. Informar abandonos aparte. | Separar fallas de importación, orientación y controles. Si falla la fidelidad musical, corregirla primero. |
| Vale la pena conservar decisiones propias | Marcar dos dedos en un acorde, probar una sugerencia y cambiar el zoom. Al menos 10 de 12 identifican qué viene de la edición y qué eligieron. Ninguna marca puede saltar de nota. | Corregir anclaje y distinción visual antes de ampliar sugerencias. |
| El estudio continúa entre días | Tras 48 horas, al menos 9 de 12 recuperan obra, pasaje, mano y dedos en menos de 60 segundos sin guía. Al día 14, al menos 6 de 12 volvieron por iniciativa propia en dos días distintos, excluidas las citas. | Distinguir pérdida de contexto de falta de utilidad mediante una entrevista breve. |
| Se puede confiar en el respaldo | Ensayar 12 restauraciones en perfiles limpios con el original y el cuaderno. Exigir 12 de 12 con dedos correctos y rechazo claro de una edición distinta. Inventariar aparte todo lo que quedó atrás. | Suspender cualquier promesa de migración completa. Priorizar una copia verificable y volver a probar con historial y sesión incluidos. |

En paralelo, probá cierre total, corte de red, reapertura, reproducción y guardado en cada combinación de dispositivo y navegador que se vaya a ofrecer. Publicá sólo las combinaciones que pasen todo el recorrido. Si al menos 4 de los 6 usuarios MIDI abandonan por falta de conexión directa al instrumento, priorizá un prototipo MIDI antes de ampliar el reconocimiento acústico.

## Qué dejar afuera

Por ahora, postergá el catálogo licenciado, el curso progresivo, los rankings, el escáner propio y la sincronización colaborativa. Si predomina el PDF, ensayá primero una conversión externa con material autorizado y medí cuántos minutos de corrección exige. Si la mayoría vuelve al papel aun con una importación fiel, revisá el valor del recorrido antes de sumar funciones o fijar precio.
