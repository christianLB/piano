# Sprint 12B · GPS de improvisación

El GPS se abre en **Pasaje → GPS de improvisación** y desde la sala de armonía o improvisación. Funciona con el teclado de la computadora y con el piano virtual. Muestra una idea y una ruta antes de tocar. El pulso empieza al elegir **Iniciar GPS**.

## Primera vuelta

1. Dejá **Claro** y **Do mayor**. Probá las teclas A–K. El verde marca las notas del acorde, el borde dorado señala una sugerencia y el azul indica ataques generados. Para ver también la izquierda, elegí 88 teclas.
2. Elegí **Automático**, iniciá el reloj y cambiá con las teclas 1 a 4. Podés mantener una tecla durante el cambio.
3. En el primer compás de Claro, pulsá T dos veces, separadas por un instante. Fa sostenido pasa a ser la tercera de Re7. Probá también sostener H, F y A juntas para pasar por Fa. La armonía actual se conserva hasta la barra de compás.
4. Tocá un motivo de dos a cuatro ataques y elegí **Fijar motivo**. Pasale la melodía al motor. Compará el resultado al cambiar la densidad. **Soltar motivo** vuelve a la memoria reciente.
5. Probá otro destino o **Volver a casa**. La llegada da comienzo a la siguiente vuelta. **Detener** vuelve al inicio del compás actual. Cambiar de partida detiene el reloj y empieza una sesión nueva.
6. **Grabar idea** guarda tus teclas al dar nombre y confirmar la toma. Para salir con una idea pendiente se pide confirmación. La escucha de una idea guardada detiene el GPS.

| Atajo | Modo | Qué genera el GPS |
| --- | --- | --- |
| 1 | Escuchar | Sugerencias y pulso visual, sin ataques propios |
| 2 | Acompañar | Bajo y voces de la izquierda |
| 3 | Melodía | Respuesta aguda para tocar el bajo |
| 4 | Automático | Las dos manos, con prioridad para las teclas del pianista |

## Decisiones musicales

- Tres partidas libres. Con una partitura disponible, **Pasaje** toma el primer acorde reconocido y su tonalidad del material elegido. Si no hay un acorde reconocible siguen disponibles las partidas libres. El GPS usa su propio 4/4 y una armonía por compás. El modo **Improvisar con base** conserva la reproducción del pasaje.
- Los 24 destinos mayores y menores tienen una preparación de dominante y resolución. Aventura modifica el recorrido y los saltos. Tensión permite más notas de color y extensiones. Densidad determina ataques y espacios. Un gesto humano denso reduce la actividad del bajo.
- Una alteración aislada cambia la sugerencia. Una repetición de la misma clase de altura, separada al menos 55 ms y a menos de dos pulsos, puede introducir una dominante si esa nota está fuera del acorde y de la escala y el próximo acorde aún no la explica. Una tríada mayor o menor sostenida, incluso invertida, puede reemplazar el puente según su fundamental. La pantalla indica el cambio de inmediato. El destino se mantiene.
- El Explorador del [laboratorio](SPRINT-12A.md) se comparte desde [lib/explorer.mjs](lib/explorer.mjs). Aprende movimientos locales construidos con las notas del acorde, opciones de color y el contorno reciente. La frase usa los intervalos y la separación de ataques cuantizada a corcheas. Elige un final alcanzable y ancla los tiempos fuertes al acorde. Al cabo de dos compases sin nuevos ataques deja de citar el motivo salvo que esté fijado.
- El teclado y el GPS tienen voces independientes. Un único reloj de Web Audio gobierna las dos manos automáticas. Comprueba la siguiente corchea cada 16 ms con hasta 36 ms de anticipación. Las manos nuevas se habilitan al pulso, las salientes se apagan y se cancelan los ataques pendientes. Una tecla humana suprime ataques coincidentes. Al ocultar la página se detiene el motor.

## Integración y datos

El [planificador](lib/gps-clock.mjs) pide la melodía del compás actual y el siguiente a un trabajador web incluido en el paquete sin conexión. Descarta respuestas obsoletas o duplicadas. Si falta una respuesta al emitir un ataque solo sigue la base autorizada. Si el trabajador falla o se agota el plazo de 500 ms, se calcula localmente la misma función. No se requiere Python, LLM, servicio de música ni descarga de modelos.

La sesión, el recorrido y el motivo fijo viven en memoria. Las ideas guardadas usan el almacén, la validación y el respaldo existentes. Las notas generadas quedan fuera de la captura y la evaluación de práctica. No se escribe MusicXML. Sin migraciones, cambios de esquema ni nuevas dependencias.

## Verificación reproducible

Con Node 24, dependencias del proyecto, Edge y los archivos de prueba locales disponibles, ejecutar desde la raíz del proyecto.

```powershell
npm.cmd run build
npm.cmd run build:check
npm.cmd test
npm.cmd run test:real
npm.cmd run test:harmony
node scripts/check-gps.mjs
npm.cmd run test:e2e -- --workers=2
npm.cmd --prefix lab/12a test
```

- [Pruebas musicales y de reloj](lib/gps.test.mjs) sobre los 24 destinos, las 576 combinaciones de inicio y destino a densidad mínima, registración, silencios, cambios de mano, desvíos y planes vencidos.
- [Control de audio](scripts/check-gps.mjs) con Edge sin red. Compara 240 respuestas del trabajador compilado con el cálculo local y mide tiempos de ida y vuelta. Renderiza muestras en OfflineAudioContext para verificar liberación y silencio al cancelar antes del ataque. Los tiempos dependen del equipo y de la carga.
- [Pruebas de navegador](tests/gps.spec.js) con osciladores de Web Audio, atajos, nota sostenida, controles, memoria, pasaje de Bach, grabación, recarga, modo de respaldo y preparación sin conexión en anchos de 390, 768 y 1440 px. Se actualizan dos referencias de escritorio por el acceso en Pasaje, visible también detrás de Biblioteca.

## Límites de esta entrega

El GPS escucha únicamente la entrada virtual. El micrófono de la práctica a tempo sigue separado. Quedan para validación con instrumentos físicos MIDI, pedal, aislamiento del acompañamiento acústico y seguimiento de rubato. El motor propone rutas con reglas y memoria corta. No infiere cualquier modulación, métrica o intención musical. Una prueba de eventos o de muestras no mide la latencia hasta el altavoz ni la calidad musical percibida. El respaldo conserva las ideas guardadas, sin reanudar automáticamente una improvisación en curso.

Entrega privada para revisión sobre Sprint 12A. El despliegue compartido, la fusión en main y la autorización de distribución del catálogo quedan fuera de esta entrega.
