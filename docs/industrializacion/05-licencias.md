# 05 · Derechos de distribución y licencias

Sprint 0 · Astra · Commit local `44cfc7d` · Commit equivalente en GitHub `86ab213` · [Evidencia](08-evidencia.md)

**Antes de distribuir** el conjunto completo, resolvé los permisos de las seis ediciones externas, la reutilización del índice de Noctave y la entrega de avisos de terceros. Si los permisos tardan, se puede preparar una selección acotada con ediciones documentadas y sin el índice externo. El cobro por la aplicación es compatible con las licencias declaradas de las 85 ediciones de Noctave, sujeto a sus condiciones. Los permisos sobre la composición, la edición digital, la grabación y los datos del catálogo se verifican por separado.

Esta revisión técnica documenta evidencia y tareas pendientes. La decisión legal por territorio y modalidad de venta corresponde al titular con su asesoría. El alcance incluye el repositorio y una salida local `out/`. Quedan fuera los contratos privados y la verificación de una publicación en producción.

## Inventario de las 94 entradas

[Detalle por obra, origen, declaración del XML y SHA-256](licencias-repertorio.csv) · [Catálogo](../../lib/shelf.json) · [Lector de créditos](../../components/piano/ScoreCheck.js)

Se comparó el SHA-256 de los bytes de cada XML con el campo `hash` del catálogo. Coincidieron los 79 documentos de los dos ZIP, los nueve XML sueltos y las seis copias locales de prueba de los archivos remotos. Estas últimas se pueden volver a obtener con [el descargador de pruebas](../../scripts/fetch-real-scores.mjs). La columna de archivo indica dónde se hizo el cotejo. En las 85 ediciones de Noctave, el primer elemento `rights` contiene la licencia indicada en la ficha respectiva. La coincidencia prueba integridad y coherencia interna. Falta validar la cadena de autorizaciones con los originales de cada transcriptor.

| Edición o grupo | Cantidad | Condición de salida |
| --- | ---: | --- |
| [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 44 | Conservar la procedencia para poder demostrar qué edición se usó. Revisar derechos de terceros que el declarante no pueda ceder. |
| [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 27 | Incluir responsables, fuente, enlace de licencia, avisos suministrados y cambios. |
| [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 14 | Aplicar también los requisitos de BY. Si se comparte una adaptación, usar la misma licencia o una compatible y evitar restricciones adicionales sobre el material. Separar las condiciones de la edición de las del software. |
| Muestras de OSMD | 6 | Retirar de una distribución comercial hasta documentar el permiso o sustituir la edición. |
| Alkan | 1 | Archivar ficha de la edición y cotejar el PDF por territorio. |
| Ejercicios de Playback Lab | 2 | Confirmar autoría y autorización de `demo.musicxml` y `repeat-tempo.musicxml`. |

### Dónde faltan créditos o permisos

- **Noctave.** Los [créditos públicos](../../public/scores/CREDITOS.txt) cubren seis obras. Esas seis fichas carecen de `licenseUrl`, aunque el XML conserva el enlace. Las 79 restantes tienen crédito y enlace en el catálogo, además del XML. Incluir un manifiesto de las 85 junto a los ZIP, accesible desde la app y cualquier copia descargable. Conservar en particular las atribuciones originales de Mutopia bajo BY-SA 2.5 y 3.0 además de la licencia de Noctave. Registrar la traducción de títulos, el cambio de nombre y el empaquetado según [Sprint 7](../../SPRINT-7.md). Verificar por separado cualquier futuro arreglo o exportación.
- **Índice.** El [directorio local](../../lib/noctave-index.json) reproduce 235 fichas con nivel, título, autor y enlace. Tras excluir las 85 incluidas quedan 150 enlaces adicionales. El [catálogo de Noctave](https://noctavepiano.com/partitions/) describe licencias por edición. No encontré ahí una autorización expresa para replicar ese índice completo. Pedir confirmación para los metadatos y niveles o enlazar al catálogo sin copiar el directorio.
- **Muestras externas.** En la [revisión fijada](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/tree/3344d0ba3f8f810cd0dee1979b80279d88c5012b/test/data), *An Chloe* y *Im wunderschönen Monat Mai* declaran copyright de Recordare LLC de 2002 y *Saltarello* de 2010. [MusicXML publica ejemplos](https://www.musicxml.com/music-in-musicxml/example-set/) pero esa página no acredita la redistribución comercial de estas versiones concretas. Las dos sonatinas de Clementi carecen de declaración útil y el preludio BWV 846 cita una edición de 1866 sin acreditar el permiso de su digitalización. Documentar visualización, descarga, caché y redistribución antes de habilitarlas. La licencia del motor no resuelve los derechos de los XML. La séptima descarga, *An die ferne Geliebte*, también cita Recordare 2002 y se usa solo en pruebas. Excluirla de paquetes de ejemplo.
- **Alkan.** [IMSLP](https://imslp.org/wiki/Grande_Sonate_%27Les_Quatre_Ages%27%2C_Op.33_%28Alkan%2C_Charles-Valentin%29) agrupa el archivo 309093 de 13 páginas bajo dominio público, Brandus, plancha B. et Cie. 4788, reimpresión Billaudot. Conservar la identificación exacta porque la página incluye otras ediciones con condiciones distintas. [El registro local](../../ALKAN.md) vincula el PDF con 13 páginas PNG, el recorte de portada y la transcripción del primer sistema. Asentar responsable de esa transcripción y comprobar las condiciones del escaneo para los mercados elegidos.
- **Importaciones personales.** Mantener los archivos del usuario separados del catálogo. Antes de agregar sincronización, publicación o intercambio, definir permisos y retiro de contenido. Tener acceso al enlace o poder abrirlo en el navegador no acredita derechos de difusión.

## Software y tipografías

[Inventario por ruta y versión](licencias-dependencias.csv) · [Dependencias declaradas](../../package.json) · [Versiones cerradas](../../package-lock.json)

Hay 498 rutas de paquetes, 16 directas y 482 transitivas. El registro marca 91 de desarrollo y 169 opcionales, con una en ambas categorías. Se usaron 23 licencias del archivo de bloqueo, 314 manifiestos instalados de igual versión, dos textos LICENSE locales de Brian White y 158 consultas a npm por versión e integridad coincidentes. Para `string_decoder@0.10.31` se verificó la integridad del archivo npm y se identificó el aviso MIT de Joyent en el paquete. La columna de archivo señala avisos encontrados, sin certificar su inclusión en el producto. Las 498 rutas incluyen variantes de plataforma y herramientas que pueden quedar fuera de la aplicación publicada.

| Paquetes directos | Tratamiento recomendado |
| --- | --- |
| Chakra UI, React, React DOM, Next, Lodash y React Font Awesome | MIT. Reunir avisos de autor y texto de licencia por versión. |
| qs y [OpenSheetMusicDisplay](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay) 1.8.4 | BSD-3-Clause. Conservar autores, condiciones, descargo y restricción de respaldo promocional. El archivo LICENSE de OSMD identifica a PhonicScore, 2019. |
| [WEBMIDI.js](https://webmidijs.org/about/) 3.1.6 | El paquete importado por [useMidi](../../hooks/piano/useMidi.tsx) incluye [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Admite uso comercial. Entregar licencia, preservar avisos aplicables y NOTICE si existe, e identificar archivos modificados. Distinguir esta biblioteca de la API del navegador. |
| [JSZip](https://stuk.github.io/jszip/) 3.10.1 | Documentar la elección MIT entre MIT y GPL-3.0-or-later. |
| [Font Awesome Free](https://fontawesome.com/license/free) 6.4.2 | Código MIT e iconos CC BY 4.0. Acreditar Fonticons, versión, enlaces y cambios. Si se incorporan archivos de fuente, incluir SIL OFL según corresponda. |
| Playwright Test, Autoprefixer, LinkeDOM, PostCSS y Tailwind CSS | Herramientas de desarrollo bajo Apache 2.0, MIT, ISC, MIT y MIT respectivamente. Volver a evaluar si se distribuye el entorno de compilación. |

Entre las transitivas, revisar especialmente `pako` (MIT y Zlib), `caniuse-lite` (CC BY 4.0 si se redistribuyen datos), `rc` y `expand-template` (opción MIT), y `jackspeak` y `path-scurry` (BlueOak-1.0.0). Revisar también código preempaquetado dentro de Next y OSMD que puede escapar al recuento por ruta.

El JavaScript de salida contiene `VexFlow-18`. VexFlow 1.2.93 lleva MIT y el motor menciona Gonville y Bravura. Una referencia de configuración no prueba que cada familia esté incluida. No se hallaron archivos WOFF, WOFF2 o TTF independientes en la salida revisada. Verificar el origen y permiso de los glifos incrustados antes de certificar el paquete. Conservar el aviso de VexFlow y agregar la licencia específica de cualquier fuente efectivamente distribuida.

## Grabaciones, imágenes y titularidad

Los [seis WAV de prueba](../../tests/fixtures/acoustic/CREDITOS.txt) corresponden a las notas MIDI 45, 48, 60, 66, 69 y 84 del [Salamander Grand Piano V3](https://sfzinstruments.github.io/pianos/salamander/) de Alexander Holm bajo [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Están fuera de `public/`. Mantener junto a ellos el crédito, el [origen fijado](https://github.com/sfzinstruments/SalamanderGrandPiano/tree/3382bf9496bba2486f5ab0de55a264d1dfc38404) y la descripción de recorte, mezcla mono, fundido y conversión. Si se usan para reproducción o demostraciones, trasladar esos avisos al producto.

Revisar el origen del favicon, `next.svg` y `vercel.svg` en la carpeta pública. Retirar los recursos de plantilla prescindibles y verificar autorización de marca para los que se conserven. Comprobar el contenido visible en la captura de GitHub y las siete referencias visuales de pruebas antes de reutilizarlas en promoción. No hay licencia general en la raíz y `private: true` regula la publicación por npm. Registrar titular, aportes de terceros y condiciones de uso del código propio antes de conceder licencias a clientes.

## Prueba de salida propuesta

1. **Contenido** guarda evidencia por obra y por conjunto de datos, con identificación, territorio, usos, versión y fecha. El catálogo publicado debe excluir cualquier entrada sin respaldo. Comprobar que tampoco queden copias accesibles en ZIP, rutas públicas o cachés nuevas.
2. **Ingeniería** genera avisos completos a partir de los componentes realmente entregados y los enlaza desde la app. En la copia local se encontraron PhonicScore y WebMidi.js en JavaScript, pero no las cadenas `Redistribution and use` y `Apache License` ni archivos LICENSE en la salida. Es una señal de cobertura incompleta. Revisar manualmente el resultado minificado y las dependencias incorporadas.
3. **Calidad** vuelve a calcular huellas, revisa créditos y enlaces con y sin conexión, abre ambos ZIP y compara sus entradas con el manifiesto. Repetir ante cualquier cambio de catálogo, compilación o dependencia. Guardar junto a cada versión el inventario final, avisos y decisión del titular sobre pendientes.
