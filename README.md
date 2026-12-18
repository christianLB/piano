# Piano Playback Lab

Atril privado para estudiar piano con partituras MusicXML y OpenSheetMusicDisplay. Permite trabajar por manos, marcar regiones y digitaciones, escuchar, practicar a tu ritmo o a tempo y revisar tus tomas. Las anotaciones se guardan separadas de la partitura.

El [Sprint 11](SPRINT-11.md) incorpora análisis del pasaje, profesor de armonía, improvisación y respaldo de ideas. Para empezar, seleccioná varios compases y abrí **Pasaje → Aprender · Armonía**.

## Probar la app

Usá Node 24.24.0 y npm 11.6.2. Desde la carpeta del proyecto, ejecutá

```sh
npm ci --omit=optional --ignore-scripts
npm run dev
```

Abrí [localhost en el puerto 3000](http://localhost:3000/). El comando compila el atril y sirve la salida estática. Para probar cambios de código volvé a compilar. Con una compilación existente podés ejecutar `npm start`.

1. Abrí una obra desde Biblioteca o importá tu MusicXML o MXL.
2. Elegí la mano y usá Reproducir, A mi ritmo o A tempo. El teclado virtual permite practicar sin instrumento conectado.
3. En **Biblioteca → Sin conexión** podés preparar el equipo para estudiar sin internet.
4. En **Biblioteca → Respaldo** podés guardar una copia portátil y restaurarla en otro perfil. El ZIP contiene datos personales sin cifrar.
5. Desde **Pasaje → Aprender · Armonía** o **Explorar selección** podés escuchar un fragmento, probar la lección de Sol7 y tocar sin puntaje.
6. Abrí **Mi progreso** para elegir mano y tipo de práctica. Cada compás con datos muestra su historial. **Ver evidencia** explica la propuesta y **Preparar repaso** lleva el compás y el tempo al atril.

## Guías

- [Contexto musical, aprendizaje y repaso por compás](SPRINT-10.md)

- [Instalación, compilaciones, pruebas y límites de la versión privada](SPRINT-9.md)
- [Respaldo integral y migración](SPRINT-8A.md)
- [Repertorio e importación](SPRINT-7.md)
- [Auditoría y roadmap de industrialización](docs/industrializacion/README.md)
- [OpenSheetMusicDisplay](https://opensheetmusicdisplay.github.io/)

Para contribuir, creá una rama desde la base correspondiente y enviá un pull request con las pruebas. Las pantallas anteriores de Next quedan en el repositorio como referencia histórica.

## Licencia

MIT para el código del proyecto. Las partituras, materiales editoriales y dependencias conservan sus licencias respectivas. Consultá [el inventario de derechos](docs/industrializacion/05-licencias.md) antes de redistribuirlos.
