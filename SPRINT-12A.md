# Sprint 12A · Qué reutilizar en el GPS de improvisación

**Decisión propuesta.** Probar el siguiente prototipo musical con el Explorador local en un trabajador del navegador. Mantener Continuator como referencia musical ejecutable en Python. Elegir entre ambos después de la escucha y de una prueba de diálogo con pianistas. Las mediciones por sí solas no dicen cuál acompaña mejor.

El Sprint 11 permanece intacto. Los cambios se limitan a este documento y a [lab/12a](lab/12a). El laboratorio tiene su propio archivo de dependencias, sin rutas en la aplicación, migraciones, telemetría ni cambios en el catálogo. Las entradas del laboratorio son ejercicios sintéticos. Ninguna interpretación del usuario ni obra de la biblioteca se usó para entrenar los modelos.

## Qué se puede aprovechar

| Pieza | Recomendación | Razón |
| --- | --- | --- |
| Atril, manos, teclado, transporte, armonía, regiones y respaldo del Sprint 11 | Conservar | El prototipo ya reutiliza el generador de bases, sin abrir el almacenamiento |
| [Continuator](https://www.francoispachet.fr/continuator/) y VO-Regular-BP | Banco de referencia para continuación con restricciones | Llegó a todos los destinos del ensayo y ofreció variedad. El código probado requiere Python y tiene costes de inicialización y de aprendizaje |
| [Tonal](https://github.com/tonaljs/tonal) | Evaluar solo las disposiciones de acordes que aporten una ventaja audible | Los dos analizadores ya resolvieron la batería sencilla. Tonal permite especificar bajo, inversiones y separación de voces |
| [markov-chains](https://github.com/bdchauvette/markov-chains) | Descartar como planificador de destinos | El modelo de orden fijo requiere reintentos y se queda sin camino |
| [music-tempo](https://github.com/killercrush/music-tempo) | Reservar para análisis de fragmentos terminados | Opera sobre un búfer de audio. No demostró seguimiento incremental de rubato |
| [Impro-Visor](https://github.com/Impro-Visor/Impro-Visor) | Referencia de gramáticas | Evaluación documental por su plataforma Java y las licencias. No se ejecutó ni se incorporó su código |
| Rutas, incertidumbre, reparto de voces y cambios de rol | Desarrollo propio | La última nota de una frase es una parte del problema. Quedan la función armónica, el fraseo, la memoria y la interacción |

Retiro el reparto preliminar 25/35/40 como estimación de esfuerzo. La evidencia distingue componentes reutilizables, pero aún no mide el trabajo de construir un intérprete en vivo.

## Experimento de continuación

[Resultados completos](lab/12a/results.json) · [Cómo reproducirlo](lab/12a/README.md) · [Licencias y límites](lab/12a/LICENCIAS.md)

Una misma entrada determinista para Python y JavaScript. Dos memorias de 8 y 64 secuencias de 16 notas, un vocabulario de ocho alturas y pasos pseudoaleatorios. En cada memoria se hicieron 64 peticiones con prefijo de cuatro notas y destino alternante. Cada respuesta debía tener ocho notas y terminar exactamente en la solicitada. Una batería adicional repite 64 veces el mismo pedido. Se midió tiempo de pared de cada llamada con inicialización separada y se usó el percentil por rango superior. Los tiempos dependen de la máquina y de la caché.

| Motor | Llegadas con 128 notas | Con 1.024 | Frases distintas al repetir con 1.024 | p95 al cambiar, ms | p95 tras aprender, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Continuator, orden máximo 4 | 64/64 | 64/64 | 64/64 | 15,463 | 43,909 |
| Explorador local | 64/64 | 64/64 | 62/64 | 0,028 | 0,061 |
| Local de contexto largo | 64/64 | 64/64 | 11/64 | 0,041 | 0,058 |
| Markov fijo, orden 2 | 56/64 | 59/64 | 61/64 | 0,735 | 3,854 |

Las tres últimas columnas usan la memoria grande. El p95 de actualización incluye añadir una frase de 16 notas y generar desde otro prefijo, diez veces. Con diez mediciones es el máximo observado. Se permitió al modelo fijo hasta 32 intentos por petición. Las pruebas de transición local exigen que cada par de notas consecutivas exista en la memoria. Con una única opción al mirar un contexto largo el Explorador busca otra bifurcación acortando el contexto. Comprueba hacia atrás que aún se pueda llegar al destino. No reproduce la inferencia probabilística exacta de Continuator.

En la memoria pequeña, acortar el contexto elevó la diversidad de 6 a 58 de 64 frente a 63 de Continuator. En la grande, el modelo local estricto devolvió diez coincidencias literales de ocho notas con su entrenamiento en las 64 repeticiones. Explorador y Continuator devolvieron cero en esa tanda. Ninguna de estas medidas garantiza originalidad ni buen gusto.

**Coste real de la caché.** Continuator importó sus módulos en 588 ms. La primera petición con 1.024 notas tardó 38,4 ms. El p95 de repetir fue 0,410 ms y sin caché fue 16,803 ms. El ensayo MIDI independiente usó Continuator2, entrada monofónica con mido, contexto conocido y realización de ocho notas. Primera respuesta en 12,03 ms, p95 de 1,36 ms en las 31 siguientes. El import no incluye arrancar Python. No se midió el viaje a un servicio remoto ni una versión WebAssembly.

**El caso que cambia la arquitectura.** Al sostener el bajo mientras se soltaban primero dos notas agudas, el lector de mensajes de Continuator modificó los tiempos de entrada y devolvió alturas en orden de liberación. El [adaptador de ensayo](lab/12a/ingress.py) copia los mensajes y ordena los ataques. También hubo respuesta cuando el cromatismo iniciaba el prefijo, pero no cuando lo cerraba. Los cuatro motores rechazaron el destino ausente y la entrada completamente desconocida. Si falta evidencia, el motor debe conservar la base aprobada o callar según su rol. Queda por resolver el pedal y la asignación polifónica entre manos.

## En el navegador

Edge 159 de Windows, Intel Core i5-8265U, Node 24.24.0 y Python 3.12.16. Solo se usó CPU. El ensayo de navegador se hizo sin red, con un trabajador de 5.679 bytes minificado que incluía los dos modos locales, la memoria de prueba y la base de dos compases del Sprint 11. El primer arranque y respuesta tomaron 42,4 ms. En 128 consultas, la mediana de ida y vuelta fue 0,3 ms, p95 de 0,7 ms y máximo de 6,2 ms. Se descartaron 63 respuestas antiguas cuando llegaron 64 solicitudes seguidas. Se comprobó conservación de la base con prefijo desconocido y silencio ante destino imposible.

Esta medición cubre planificación de alturas y base, sin latencia del micrófono, salida del altavoz, jitter de MIDI físico ni sistema en segundo plano en un móvil. El cambio entre escuchar, izquierda, derecha y automático se verificó como enrutamiento de datos. Queda por probar su continuidad sonora con notas sostenidas. Las bases se eligen entre tres llegadas predefinidas. El planificador de alturas todavía no obliga a respetar los acordes intermedios.

## Armonía y pulso

Tonal y el analizador actual reconocieron como primera opción 84 de 84 acordes controlados, con inversiones, posiciones abiertas y doce raíces. Las 13 disposiciones de prueba de ambos respetaron bajo y notas del acorde. La detección p95 fue de 0,420 ms con Tonal y 0,047 ms con el motor actual. Tonal trabaja sobre colecciones de notas y el analizador actual recibe un compás sintético. Las pruebas no miden el análisis de arpegios, retardos o modulaciones reales. En paquetes separados, el detector pesó 5.647 bytes gzip y voicing 22.714. No se deben sumar como estimación de una compilación conjunta.

music-tempo estimó 60, 90,021, 120 y 150 BPM a partir de impulsos regulares de 12 segundos a 44,1 kHz. Diez repeticiones por condición, p95 entre 149 y 231 ms. Con dos segundos a 120 BPM estimó 120 y con silencio lanzó un error de detección de picos. Se necesita un estado explícito de pulso desconocido. Una pista de clics no equivale a piano acústico.

## Próxima decisión de producto

1. Escuchar doce pares a ciegas con mismo prefijo, destino, pulso, duración y timbre. El orden A/B se sortea por pareja. El registro queda en memoria y se pierde al recargar. Las preferencias son personales. No se ha realizado un estudio de usuarios.
2. En 12B, probar un reloj compartido y cambios de mano en el próximo pulso, con prioridad para el músico. Descartar planes vencidos y liberar solo las notas que pertenezcan al motor.
3. Evaluar el mismo ejercicio en varias tonalidades con pedal, silencios, desvíos y cambios de tempo. Medir cortes, dobles ataques y tiempos extremos con MIDI físico y audio real. Incorporar el micrófono después de separar la señal entrante del propio acompañamiento.
4. Si el músico prefiere Continuator, evaluar su coste como proceso opcional o una implementación para navegador. Si la variante local basta, mantener el camino corto sin instalar Python en el dispositivo.

La propuesta permite evaluar navegación y sugerencias sin LLM. Sigue abierta la calidad musical de las frases, el desarrollo a largo plazo y la capacidad de acompañar una interpretación expresiva.
