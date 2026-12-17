# 08 · Evidencia reproducible

**Fecha de revisión** · 17 de diciembre de 2026. Ejecución local sobre una copia aislada de la entrega 7. Las pruebas utilizaron perfiles temporales. Ninguna leyó el perfil personal del pianista, modificó el sitio publicado o alteró sus datos.

## Línea base

- [Commit de GitHub](https://github.com/christianLB/piano/commit/86ab21368027aac9eac20879271816796c54b692) `86ab21368027aac9eac20879271816796c54b692`. Commit local equivalente `44cfc7de04c1d0a200d464d1961d18c0cdbae79e`. Árbol compartido `f67ddc10042cded4ef7087870b538a1a96fab6bd`, 160 archivos. Los commits tienen historiales diferentes. Se comparó el árbol al publicar Sprint 7 y se volvió a verificar la cabeza de la PR #3 para esta auditoría.
- Las tres PR previas seguían abiertas como borradores, encadenadas sobre `main`. Sitio privado activo, última versión 16, misma URL de la última publicación completada. Comprobación de metadatos y del registro de empaquetado anterior. No se volvió a descargar ni auditar el binario servido en producción.
- Windows, Node 20.18.0, npm 10.8.2, Edge 158.0.4370.33, Playwright 1.65.0. Next 13.5.3, React 18.2.0, OSMD 1.8.4 y JSZip 3.10.1. Blob Git del bloqueo `b716891f99db6a3f8be06fbf665fdaf87735b019`. Entorno reproducido para medir el estado recibido. [Actualización pendiente](03-seguridad.md).

## Resultados de esta corrida

| Control | Resultado | Alcance |
|---|---|---|
| Instalación aislada | 489 paquetes instalados desde caché, con advertencias de motor | Copia de archivos versionados mediante `git archive`, sin .next ni directorio de repertorio de trabajo. Se desactivaron scripts de instalación. El bloqueo contempla también otras plataformas. |
| `npm test` | 135 aprobadas | Incluye análisis de audio, lectura de XML, manos, regiones, contactos, reproducción, planes de tempo y hashes de ediciones. |
| `npm run test:real` | 27 aprobadas | Archivos de prueba disponibles previamente en el equipo. Sin probar la disponibilidad actual de cada descarga remota. |
| `npm run build` | Correcto | 59 archivos en `out`, 8.127.748 bytes sin comprimir. Mayor archivo, PDF de Alkan de 1.468.281 bytes. Mayor JS, 1.147.896 bytes. Next estima 160 kB de JS inicial para la portada, 382 kB para piano y 446 kB para piano2. Son medidas de artefacto, no de interacción o descarga completa. |
| [Control del catálogo empaquetado](../../scripts/check-local-scores.mjs) | 79 de 79 sin fallo de apertura. Tres fichas con avisos | Edge sobre exportación estática con red externa bloqueada. Revisa enlace de posiciones, IDs únicos, inicio y avance del transporte y entrada a práctica libre. No escucha cada obra completa. |
| [Playwright](../../playwright.config.js) | 82 de 82 aprobadas en una sola corrida de dos procesos, 7,2 minutos | 16 archivos de pruebas, referencias visuales de Windows y pantallas estrechas emuladas. El servidor de desarrollo advierte que las rutas API son incompatibles con la exportación. La ruta de ejemplo queda fuera de `out`. |
| [Control de dependencias](03-seguridad.md) | 25 paquetes señalados sin desarrollo y 32 en total | Instantánea del registro. La lista de avisos puede cambiar sin cambiar el código. |

### Correspondencia gráfica

Las 79 fichas suman 25.435 posiciones escritas en el manifiesto. El lector dejó 25 sin correspondencia exacta. Cada posición puede agrupar varias notas. El control comprueba destino gráfico y pulso del cursor, sin distinguir por sí solo cuál de los dos falló. Los restantes 76 archivos pasaron ese control completo.

| Edición | Sin vínculo exacto | Total de posiciones |
|---|---:|---:|
| Chopin · Nocturno en do menor, B. 108 | 21 | 556 |
| Debussy · Claro de luna | 3 | 773 |
| Schumann · Presque trop sérieux, op. 15 n.º 10 | 1 | 121 |

Las 79 se cuentan dentro de las 94 entradas de biblioteca. Una entrada puede ser un solo movimiento, variación o estudio. En Alkan se practica únicamente el primer sistema. Las seis muestras externas y las nueve entradas locales anteriores tienen cobertura distinta. No extender el resultado de 79 a 94.

### Persistencia y desconexión

Se sirvió `out` en la interfaz local con `Cache-Control: no-store`. En una ventana temporal se creó una región de los compases 2–3 de la demo, se recargó la página y se localizó esa misma región. El cuaderno descargado contenía un registro y los campos `format, version, scoreKey, exportedAt, records`. Figuraban la base `piano-library-v1`, las claves locales del cuaderno y sesión, el último ID y el panel de cuaderno.

Un segundo perfil limpio en el mismo origen mostró cero claves de cuaderno. En el primero se encontraron cero registros de service worker. Tras desconectar la red, una recarga sin caché HTTP devolvió `ERR_INTERNET_DISCONNECTED`. Esta prueba exige arranque en frío. El [caso offline existente](../../tests/repertoire.spec.js) sí vuelve a abrir una obra guardada dentro de una aplicación ya cargada. Ambos resultados son compatibles.

## Experimento de tamaño y cuota

Se simuló una ejecución completa por cada edición nueva a 90 BPM, ambas manos, ataques puntuales y duración de tecla de 200 ms. Se usaron el plan y el evaluador de la app. Cada resumen quita únicamente `targets` y `played`. Los tamaños corresponden a serialización JSON UTF-8 compacta. El navegador contabiliza su cuota con sus propias unidades.

| Medida en 79 ediciones | Mediana | Máximo | Suma |
|---|---:|---:|---:|
| XML en bytes | 92.053 | 469.589 | 11.532.510 |
| Objetivos de altura y tiempo | 554 | 2.623 | 58.235 |
| Toma completa en bytes | 106.078 | 509.306 | 11.207.945 |
| Resumen en bytes | 352 | 353 | 27.466 |

**La cuota puede agotarse antes del límite lógico.** En un perfil de Edge vacío se pudieron guardar 38 tomas distintas, una por edición en el orden de `shelf.json`. La siguiente escritura, correspondiente a Debussy, lanzó `QuotaExceededError`. En otro perfil se guardaron 10 tomas completas de *The Entertainer*. La undécima falló aun cuando el [límite del historial](../../lib/tempo.mjs) es 12. La app [avisa y conserva la toma en memoria](../../components/piano/useTempo.js#L220-L221) en ese caso. Una recarga puede perder ese intento.

El ensayo escribe directamente en el almacenamiento temporal el formato de la app y aísla así la cuota. Otras preferencias, errores musicales, tamaño de las regiones y límites del navegador cambian el resultado. No se midió cuándo se agotará el perfil de una persona. Los resúmenes de ejecuciones con errores incluyen más datos. No convertir la mediana perfecta en una garantía de almacenamiento.

### Repetir las mediciones

Usar una copia desechable del commit indicado y la versión de Edge disponible. La corrida auditada reutilizó las siete muestras de prueba ya presentes y la caché npm. En un equipo nuevo quitar `--offline` y preparar los archivos con `npm run fetch:scores`, que comprueba las huellas. Instalar Edge si falta y dejar libre el puerto 3000 para que Playwright no reutilice otro sitio.

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run fetch:scores
npm test
npm run test:real
npm run build
node scripts/check-local-scores.mjs out
npm run test:e2e -- --workers=2 --reporter=dot
npm audit --omit=dev --package-lock-only --json
npm audit --package-lock-only --json
```

Para la medición de cuota, guardar el fragmento como `medir.mjs` en la raíz de la copia desechable y ejecutar `node medir.mjs`. Cada prueba crea un contexto de Edge independiente y sirve en memoria una página local sin acceder al servicio en producción.

```js
import {readFileSync} from "node:fs"
import {DOMParser} from "linkedom"
import JSZip from "jszip"
import {inferHands} from "./lib/hands.mjs"
import {describeXml} from "./lib/repertoire.mjs"
import {createPlan,defaults,newTake,registerAttack,summarizeTake} from "./lib/tempo.mjs"
globalThis.DOMParser=DOMParser
const samples=[],rows=[],volumes=new Map(),length=x=>Buffer.byteLength(JSON.stringify(x))
for(const item of JSON.parse(readFileSync("lib/shelf.json")).filter(e=>e.volume)){
  if(!volumes.has(item.volume)) volumes.set(item.volume,await JSZip.loadAsync(readFileSync("public"+item.volume)))
  const xml=await volumes.get(item.volume).file(item.path).async("string")
  const {score}=describeXml(xml)
  const context={mode:"both",mapping:inferHands(score.staffChannels),region:null}
  const plan=createPlan(score,context,90,defaults)
  const take=newTake(plan,context,90,defaults,"virtual")
  for(const n of take.targets) registerAttack(take,plan.groups,{pitch:n.pitch},n.at).length=200
  take.summary=summarizeTake(take)
  const {targets,played,...summary}=take
  samples.push([item.id,item.hash,take])
  rows.push([item.id,Buffer.byteLength(xml),targets.length,length(take),length(summary)])
}
const cols=[1,2,3,4].map(i=>rows.map(r=>r[i]).sort((a,b)=>a-b))
console.log("totals",cols.map(c=>c.reduce((x,y)=>x+y,0)),"median",cols.map(c=>c[39]),"max",cols.map(c=>c[78]))
console.log(rows.sort((a,b)=>b[3]-a[3]).slice(0,4))
console.log(rows.find(r=>r[0]==="chopin-nocturne-op9-2"))
import {chromium} from "@playwright/test"
const browser=await chromium.launch({channel:"msedge"})
try {
  for(const list of [samples,samples.filter(([id])=>id==="joplin-the-entertainer")]){
    const page=await browser.newPage()
    await page.route("http://localhost/**",route=>route.fulfill({contentType:"text/html",body:"<p>Prueba</p>"}))
    await page.goto("http://localhost/")
    console.log(await page.evaluate(data=>{
      let n=0
      for(const [id,hash,take] of data){
        const values=[]
        for(let i=0;i<(data.length===1?12:1);i++){
          values.push({...take,id:crypto.randomUUID()})
          try { localStorage.setItem("piano-tempo:v1:"+hash,JSON.stringify(values)) }
          catch(error) { return {n,id,error:error.name} }
          n++
        }
      }
      return {n}
    },list))
    await page.close()
  }
} finally { await browser.close() }
```

## Qué queda por probar

Esta auditoría no midió iPadOS, Safari, Android real, Firefox, MIDI físico, pedal, micrófono en un ambiente real ni una semana normal de estudio. Tampoco se realizaron carga de un servidor multiusuario, simulacros de recuperación de nube, pruebas con clientes, certificación de licencias ni migración de datos personales. Esos sistemas y procedimientos son propuestas con [criterios de aceptación](07-roadmap.md).
