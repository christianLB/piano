# Ciclo de estudio · 18 de noviembre de 2026

Base conservada: `c974965`, rama nueva `sprint/practice-workflow`. No se modifica main, el MusicXML, los IDs musicales, las claves del cuaderno ni el motor de reproducción.

## Entrega

- Progreso por obra, mano y región; recuperación de posición y acordes parciales después de recargar.
- Historial de 50 intentos, errores y omisiones diferenciados, compases problemáticos con acción directa de repaso; exportación JSON.
- Panel inferior más compacto, teclado plegable sin finalizar práctica, rango visible, atajos Z/X y cambio explícito a octava pendiente.
- Cursor centrado en las notas aún pendientes; recálculo al cambiar el tamaño del atril. Reinicio del verde también cuando una repetición vuelve al mismo ataque escrito.
- Investigación cualitativa en `RESEARCH-PRACTICE-2026-11.md`, con fuentes originales y límites.

## Verificación

Antes de modificar: 22 pruebas unitarias y 4 de partituras reales pasaron. De 43 E2E, 41 pasaron y 2 agotaron la espera de 5 segundos al cargar obras grandes. Se amplió la espera de expectativas a 15 segundos y de cada prueba a 60; se mantienen sus aserciones musicales.

La entrega añade pruebas de restauración de acordes, aislamiento de cuadernos, corrupción y fallo de almacenamiento, resúmenes, repaso de regiones, exportación, teclado plegado y móvil. Bach cubre las tres opciones de mano y ligaduras; Clementi cubre acordes entre pentagramas y una región en un sistema posterior. Se conservan las pruebas previas de menús, selección, biblioteca, reproducción, bucles y sonido real mediante Web Audio.

Resultado: 27 pruebas unitarias y 4 de obras reales aprobadas. De los 50 E2E, 48 pasaron en la ejecución completa; dos esperaban el antiguo rótulo genérico de región y se actualizaron al nombre del pasaje. La ejecución posterior de esos casos y las vistas afectadas dio 9/9 aprobados, con los 50 casos distintos verificados. Siete referencias visuales de escritorio/móvil, biblioteca, cuaderno y progreso se comprobaron; las que cambian por el panel compacto se revisaron visualmente y volvieron a pasar sin actualizar capturas. `npm run build` genera correctamente las seis páginas. No se probaron teclado MIDI ni micrófono físico; la entrada usada es virtual.

## Próximas etapas acordadas

1. Digitación: mostrar primero las indicaciones que traiga el MusicXML; permitir anotaciones personales vinculadas al ID estable de nota. Luego sugerir alternativas para una mano y una frase corta, con cruces, acordes, comodidad y nivel. Aceptar, editar o descartar propuestas; nada de escritura sobre el XML. No implementado en este sprint.
2. Práctica a tempo: evaluar altura y tiempo por separado, con calibración de latencia y una definición explícita de simultaneidad.
3. Micrófono: primero monofonía y grabaciones etiquetadas de piano acústico; medir demora, falsos positivos y omisiones con ruido, pedal y acompañamiento. Acordes después; una detección incierta no equivale a un error del pianista.

## Alkan · «20 ans»

Solicitud añadida durante el sprint. [IMSLP, Grande sonate Op. 33](https://imslp.org/wiki/Grande_Sonate_%27Les_Quatre_Ages%27,_Op.33_(Alkan,_Charles-Valentin)) ofrece PDF separado del movimiento I, «20 ans», archivo #309093, 13 páginas, declarado Public Domain. La ficha no ofrece archivos fuente.

[Edición MuseScore de chihaya_](https://musescore.com/user/9882726/scores/20922367): 530 compases, 17 páginas y licencia declarada Creative Commons copyright waiver. La disponibilidad de una descarga MusicXML no se pudo verificar sin sesión. La [edición de ClassicMan](https://musescore.com/classicman/scores/333756) declara All rights reserved; no se reutilizó su transcripción.

Se descargó el [PDF público de IMSLP](http://conquest.imslp.info/files/imglnks/usimg/d/d6/IMSLP309093-PMLP07477-Alkan_-_Grande_Sonate_20_ans_Op.33.pdf) en `outputs/Alkan-Op33-I-20-ans.pdf`, fuera del repositorio de la aplicación. Se verificó cabecera PDF y tamaño de 1.468.281 bytes. No se añadió una entrada reproducible ficticia al catálogo ni se convirtió el PDF en un XML sin validar.
