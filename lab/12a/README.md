# Laboratorio del GPS

[Decisiones](../../SPRINT-12A.md) · [Licencias](LICENCIAS.md) · [Datos de la corrida](results.json)

Todos los comandos se ejecutan en esta carpeta salvo el primer paso. La prueba a ciegas se puede abrir sin instalar motores. Para reconstruirla con los datos guardados basta Node 24 y el siguiente comando.

```sh
node report.mjs --saved
```

Abrí `dist/Piano-12A.html` en el navegador. El botón A y el botón B alternan entre una continuación precalculada de Continuator y otra del Explorador. El motor de cada letra se sortea al abrir la página para cada pareja. El audio se activa al pulsar y se puede detener. La comparación funciona sin red. Las respuestas se conservan hasta recargar o cerrar.

## Repetir las mediciones

Desde la raíz de la copia de Piano instalá primero las herramientas ya fijadas por el proyecto. Corrida de referencia en Windows x64, Node 24.24.0, npm 11.6.2, Python 3.12.16 y Edge 159. Usá un Python 3.12 disponible en el equipo.

```powershell
npm.cmd ci --omit=optional --ignore-scripts
Set-Location lab/12a
npm.cmd ci --ignore-scripts
python -m venv .venv
$python = './.venv/Scripts/python.exe'
& $python -m pip install --only-binary=:all: -r requirements.txt
& $python -m pip check
& $python sources.py
node emit.mjs
& $python bench.py
& $python ingress.py
& $python listening.py
npm.cmd test
npm.cmd run bench
npm.cmd run browser
npm.cmd run report
node check-listen.mjs
```

El primer acceso de instalación necesita red. [sources.py](sources.py) usa las revisiones de Git de Continuator y su dependencia, valida los identificadores de los archivos y obtiene únicamente los módulos necesarios, sus manifiestos y licencias. No descarga archivos MIDI, la interfaz de Gradio ni los ejemplos. Una vez instaladas las dependencias se puede empezar en `node emit.mjs` sin acceso externo. En sistemas Unix se puede sustituir el ejecutable del entorno por `.venv/bin/python` y usar npm. Las pruebas de navegador requieren Edge instalado.

El informe sin el argumento `--saved` reemplaza results.json con datos de la ejecución local. Los tiempos son observaciones, no aserciones de velocidad. Las salidas transitorias, capturas, paquetes y módulos externos se ignoran en Git. La carpeta de escucha queda fuera del paquete de Piano.

## Guía de revisión

- [Generador de casos](cases.mjs) y [exportador](emit.mjs). Mismas listas y pedidos en ambos lenguajes. Las semillas son fijas, los generadores pseudoaleatorios de cada lenguaje difieren.
- [Continuator](bench.py), [adaptación MIDI](ingress.py) y [muestras](listening.py). El ensayo de entrada mantiene la temporización original en el llamador y ordena ataques. Se excluyen hardware, pedal y audio acústico.
- [Navegador local](navigator.mjs), [Markov fijo](markov.mjs) y [métrica común](trial.mjs). La tasa de llegada se mide sobre todos los intentos incluidos los descartes. La diversidad cuenta respuestas distintas con éxito. Las coincidencias buscan subsecuencias contiguas de ocho notas.
- [Teoría y disposiciones](theory.mjs), [rendimiento, pulso, tamaño y licencias](bench.mjs). Se informa p95 de solicitudes individuales, incluido el coste de intentos fallidos. Los tamaños se calculan como módulos independientes.
- [Trabajador](worker.mjs) y [prueba en Edge](browser.mjs). Una ráfaga comprueba que las respuestas que ya no corresponden al pedido vigente se ignoran. El ensayo evalúa admisión de eventos, sin salida acústica ni reloj de audio.
- [Especificación](spec.mjs) y [prueba de escucha](check-listen.mjs). La segunda verifica cada frecuencia programada contra las dos muestras previstas y comprueba la navegación y el diseño en tres anchos. No sustituye una valoración humana.
