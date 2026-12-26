# Licencias del laboratorio 12A

Inventario técnico para decidir integraciones. Una distribución comercial requiere revisar los artefactos y territorios de esa distribución. El inventario comercial previo de Piano sigue pendiente por separado.

## Qué se comprobó

* [Continuator 2.0.0](https://github.com/fpachet/continuator/blob/ec17dfd43f706938e97c28f3df592d1db4ebb4cc/LICENSE) · MIT, © 2025 Ynosound. [Declaración de dependencias](https://github.com/fpachet/continuator/blob/ec17dfd43f706938e97c28f3df592d1db4ebb4cc/pyproject.toml). Se ejecutaron SequenceModel y Continuator2. La reimplementación pública es la que se midió.
* [VO-Regular-BP 0.1.1](https://github.com/fpachet/vo-regular-bp/blob/ae05b8799a9698d986afbe2b010194b32aa2c678/LICENSE) · MIT, © 2026 Francois Pachet. Revisión exacta fijada por el motor anterior. Los dos textos se leyeron en las revisiones indicadas.
* [Mido 1.3.3](https://pypi.org/project/mido/1.3.3/) · MIT. [Packaging 26.4](https://pypi.org/project/packaging/26.4/) · Apache-2.0 o BSD-2-Clause según su metadato. [NumPy 2.3.5](https://pypi.org/project/numpy/2.3.5/) · BSD de tres cláusulas y avisos adicionales en su distribución. La rueda de Windows declara, entre otros, OpenBLAS, LAPACK y el runtime de GCC bajo GPL-3.0-or-later con GCC-exception-3.1. Si se empaqueta Python, inventariar también el intérprete, bibliotecas nativas, excepciones y avisos de cada plataforma. [Licencia de NumPy](https://numpy.org/doc/stable/license.html).
* [Tonal](https://github.com/tonaljs/tonal) · @tonaljs/chord-detect 4.12.2, @tonaljs/voicing 5.4.7 y módulos instalados. [markov-chains 1.0.2](https://github.com/bdchauvette/markov-chains) y javascript-stringify 1.6.0. [music-tempo 1.0.3](https://github.com/killercrush/music-tempo). El cierre npm del laboratorio tiene 20 paquetes. En todos se comprobaron metadato MIT y archivo LICENSE o LICENCE. [Inventario de versiones y titulares](results.json), campo js.licenses. [Bloqueo de dependencias](package-lock.json). Las pruebas usan las herramientas de compilación y navegador existentes del proyecto.
* [Impro-Visor](https://github.com/Impro-Visor/Impro-Visor) declara GPL-2.0 y contiene otros avisos. Se revisó su documentación como alternativa de diseño. Se excluyeron su código, gramáticas, partituras y recursos de esta integración. Evaluar por separado las obligaciones de cada componente si cambia el alcance.

## Condiciones antes de distribuir

La [licencia MIT](https://opensource.org/license/mit) permite uso comercial con conservación del aviso de copyright y del permiso en las copias o porciones sustanciales. Si se traslada código a Piano, incorporar los textos completos de cada dependencia efectivamente incluida al generador de avisos y verificarlos en la compilación. El listado de nombres no sustituye los textos. Una licencia de software no demuestra la autorización sobre MIDI, grabaciones, repertorio o conjuntos de datos.

En esta entrega el código de terceros del laboratorio se descarga para ensayos y queda excluido de Git, del producto y del HTML de escucha. El HTML usa solo la lógica de comparación, síntesis del navegador y resultados precalculados de ejercicios sintéticos. No se distribuyen los módulos Python, sus pesos o repertorios ni paquetes npm. Se revisó el cierre instalado de npm con npm audit --omit=dev, sin alertas en esa consulta. Esto no es una auditoría de seguridad ni de los paquetes Python.

Por separado, la salida de Piano conserva exactamente su inventario del Sprint 11. No se modificaron las aprobaciones ni la política de publicación existente.
