# 8B y 9 · Atril sin conexión para la demo privada

Para estudiar sin internet, abrí **Biblioteca → Sin conexión → Preparar este equipo** con conexión en el navegador o app que vayas a usar. Hacelo sólo en un equipo personal. Al terminar aparecen el número de obras disponibles y los accesos para retomar las últimas. Desde **Atril preparado** podés consultar la lista y quitar la descarga.

## Prueba al piano

1. Si ya tenés un cuaderno, exportalo desde **Biblioteca → Respaldo**. Guardá el ZIP privado. La caché sin conexión y el respaldo del estudio cumplen funciones diferentes.
2. En la biblioteca abrí las muestras externas que quieras llevar. Son seis y necesitan conexión para su primera apertura. El resto de la biblioteca integrada incluye 88 obras y ejercicios, contando el primer sistema interactivo de Alkan con su facsímil.
3. En el panel sin conexión prepará el dispositivo y esperá la confirmación. Si el navegador ofrece la instalación, podés usar su botón o menú. Si al abrir desde la pantalla de inicio aparece un perfil distinto, preparalo allí y restaurá tu copia.
4. Cerrá el navegador, desconectá la red y volvé a abrir el atril en la misma dirección y perfil. Elegí **Ver disponibles**, abrí una obra, probá una mano, dejá un marcador y retomá después de recargar. Podés exportar sin red.
5. Al recuperar la red, una versión nueva del servicio espera a que cierres las pestañas de Piano. Al quitar la descarga primero se retiran los recursos de la app. El navegador puede demorar la desactivación del servicio. Conservá el perfil si querés mantener el cuaderno y los XML importados.

El modo sin conexión es voluntario. El navegador puede liberar espacio y borrar almacenamiento. No se agregó una cuenta, envío de partituras, sincronización entre equipos ni una solicitud de micrófono al iniciar.

## Distribución y pruebas

El atril se compila como React estático con esbuild. Sólo se usa la entrada [atril.jsx](pages/atril.jsx). Se mantienen la raíz y `/lab`. Las pantallas viejas `/piano`, `/piano2` y las rutas de servidor quedan fuera del artefacto. El lector sigue en OSMD 1.8.4. Las fuentes históricas de Next siguen en Git para consultar el prototipo.

Usar [Node 24](https://nodejs.org/en/about/previous-releases) en la versión de [.node-version](.node-version) y npm 11.6.2. En Windows con Edge, dentro del proyecto, ejecutar en orden

```sh
npm ci --omit=optional --ignore-scripts
npm audit --omit=optional
npm run fetch:scores
npm test
npm run test:real
npm run build
npm run build:check
node node_modules/@playwright/test/cli.js test --workers=1 --reporter=dot
npm start
```

El servidor sólo escucha en las direcciones de bucle local del equipo. Abrir **http://localhost:3000/**. `npm run dev` compila y sirve sin recarga en caliente. La dirección del sitio privado y localhost tienen almacenes distintos. El [flujo de integración](.github/workflows/atril.yml) añade la comprobación de las 79 ediciones empaquetadas. El resultado de GitHub Actions debe comprobarse por separado.

### Identidad y compatibilidad

- El perfil por defecto de `npm run build` conserva byte por byte los XML de la versión privada 17. El Laboratorio de repeticiones de ese sitio se distribuyó con CRLF y la copia de desarrollo con LF. La compilación comprueba la huella exacta del perfil. Para un entorno de desarrollo histórico con LF usar `node scripts/build.mjs --local-lf` y `node scripts/build.mjs --local-lf --check`. Conservar su dirección y su copia anterior. No se fusionan automáticamente cuadernos entre XML con huellas diferentes.
- La escritura de un cuaderno v2 guarda temporalmente la edición pendiente en la pestaña mientras confirma IndexedDB. Una recarga sólo la reaplica si el valor previo coincide. Si hay divergencia se conserva la versión comprometida y el borrador se incluye entre los pendientes del respaldo. Esta protección depende de la disponibilidad y cuota de sessionStorage y no reemplaza exportar. No cubre el cierre definitivo de la pestaña durante una escritura.
- [Servicio sin conexión](scripts/offline-worker.js) con lista cerrada de archivos por versión, comprobación SHA-256 antes de la activación y borrado limitado a su prefijo de caché. El HTML de emergencia se genera durante la compilación. No se almacena el HTML de una sesión autenticada. Las solicitudes externas, parámetros, importaciones y audio personal quedan fuera de esa caché. La navegación consulta la red primero. Una respuesta de acceso denegado no activa la página local de emergencia.
- La descarga deja una copia local que se puede abrir sin volver a validar una sesión. El alcance es un dispositivo personal y una demo privada. Comprobar la política de sesión y los encabezados del alojamiento antes de habilitar distribución a terceros. [Ciclo del servicio](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) y [criterios de instalación](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

### Controles de 8B

- Instalación limpia con 48 paquetes añadidos. En el entorno probado `npm audit --omit=optional` informó cero avisos. Al incluir las dependencias opcionales se detectaron nueve, uno crítico, dos altos y seis moderados. El grupo procede de la ruta nativa opcional de OSMD por `gl`, `node-gyp`, `cacache` y `tar`. El perfil de navegador omite paquetes opcionales y scripts de instalación. La compilación falla si detecta `gl` o `node-gyp` instalados. Reabrir esa revisión antes de cambiar de lector o usar renderizado nativo. El audit no cubre por sí solo todos los componentes preempaquetados.
- [Catálogo](scripts/catalog.mjs) coteja los miembros de los dos ZIP, cada huella y las declaraciones de las 85 ediciones de Noctave. `creditos.txt` y `avisos.txt` están enlazados desde la app. `ediciones.json` enumera las 94 fichas. `inventario.json` añade gráficos, facsímil, índice y avisos. Se limitan también la profundidad del XML, el tamaño del directorio MXL y las redirecciones de la importación HTTPS.
- El comando `npm run build:restricted` comprueba [evidencias por huella](docs/industrializacion/permisos.json). Se probó el rechazo con 112 registros pendientes. La salida privada existente no se convierte en comercial. El registro requiere ID, huella, alcance, evidencia, responsable y territorio. La revisión de [derechos](docs/industrializacion/05-licencias.md), la validación del índice y los avisos de fuentes y componentes incluidos siguen pendientes. El control técnico no otorga permisos.

## Verificación de la entrega

- Dos directorios de compilación produjeron los mismos 44 archivos. Huella del inventario de salida `f3a81a89aeb138427afd94813a7a7d0e7c776e666bf8a2e5ed9ad47b8e8aac54`.
- 155 pruebas de lógica y repertorio y 27 con las muestras reales. [Pruebas del atril sin conexión](tests/offline.spec.js) y [recuperación del cuaderno](tests/reload.spec.js).
- 101 escenarios distintos de navegador cubiertos en varias pasadas. En la tanda de 96, 94 pasaron directamente y dos tras reintento. Los casos de recarga inmediata de una anotación y cambio de obra durante la apertura se revisaron después. La comprobación final de 13 escenarios sensibles pasó en serie sin reintentos, incluidos los dos nuevos de recuperación, las seis pruebas de desconexión, las capturas de biblioteca y las 13 tomas de Joplin. No fue una pasada única de los 101 sobre el último cambio.
- En una simulación local con el artefacto anterior de la versión 17 se crearon marcadores, un favorito y un intento. Tras pasar al nuevo atril en el mismo origen se mantuvieron los valores y las huellas. Un perfil separado restauró el ZIP original y reprodujo la obra. No se inspeccionó el estudio personal del titular.
- Edge de Windows en perfiles de prueba. Se comprobaron anchos de 390, 768 y 1024 píxeles además del escritorio. Sin verificación en iPad o Android físicos, instalación nativa desde el menú del sistema o funcionamiento en la dirección privada de producción.

## Vuelta atrás

Antes del cambio de versión, conservar el ZIP del estudio y el artefacto v17. Para retirar esta entrega, quitar la descarga en la app, esperar a que el navegador confirme y cerrar todas las ventanas de Piano. Volver a servir v17 en la misma dirección. Si no está disponible la opción de quitar la descarga, desregistrar sólo el servicio del atril y eliminar únicamente las cachés con prefijo `piano-atril-v1-`. Conservar IndexedDB y el almacenamiento local. Verificar el inventario antes de restaurar cualquier ZIP.
