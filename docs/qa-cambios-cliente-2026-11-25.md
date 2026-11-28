# Cambios solicitados por CER — verificación local

Fecha: 25/11/2026. Fuente: indicaciones del usuario luego de la reunión y hoja «Sistema» del Excel facilitado. No se modificó el Excel.

## Comportamiento implementado

- Enfermería puede rectificar y anular sus propios registros vigentes, con acceso activo al módulo. Administración conserva las acciones existentes. Operador conserva sus permisos anteriores. La rectificación crea otra versión y la anulación conserva el historial y su motivo.
- Al anular un control vinculado a una programación, se reabre su fecha prevista si no hay otro registro vigente que la cubra ni una cancelación aplicable. Las fechas reabiertas se guardan aparte de la próxima recurrencia para no alterar controles posteriores. Los controles fuera de programación quedan anulados en el historial, sin inventarles una tarea.
- «Programar control» permite crear un módulo y un equipo/sector, regresar con la selección realizada y conservar el borrador. También se pueden agregar equipos desde Administración → Módulos.
- El módulo permite elegir una plantilla y editar secciones, campos, tipo, unidad, ayuda y obligatoriedad. Tipos disponibles: texto, número no negativo, OK/MAL, Sí/No y START/STOP. Límite técnico: 12 secciones y 100 campos. Cada registro conserva su definición original, también al rectificarlo.
- Adjuntos de cualquier formato: hasta 6 archivos por registro, cada uno de hasta 5 MiB. Las imágenes JPEG/PNG/WebP mantienen el procesamiento existente. Otros archivos se comprimen sin pérdida con gzip en el backend solo si se reduce el tamaño. La descarga recupera el contenido original. Se mantienen privados y fuera de PostgreSQL, que conserva metadatos y rutas.
- Capacitaciones: se conservó la implementación de enlaces HTTPS y se verificó su carga/consulta local. No se subieron videos.

## Pruebas ejecutadas

- `npm test`: 104 pruebas aprobadas (48 en Vitest y 56 con Node). Incluyen PostgreSQL local emulado mediante PGlite y la función de adjuntos con servicios simulados. No equivalen a una prueba del servicio alojado.
- `npm run build`: aprobado; incluye TypeScript. Vite mantiene el aviso de paquetes mayores a 500 kB.
- `npm run typecheck`: aprobado.
- `git diff --check`: aprobado. El proyecto no tiene un comando de lint configurado.
- Playwright, Chromium instalado, servidor `127.0.0.1:5173`, `VITE_DATA_MODE=demo`, datos sintéticos aislados: escritorio 1440×1000 y móvil 390×844.

| Recorrido real | Resultado |
| --- | --- |
| Programar → crear módulo y configurar texto/número → crear equipo → programar | Aprobado; conserva título del borrador y selecciona el equipo nuevo |
| Administración → habilitar el módulo para Enfermería | Aprobado |
| Enfermería → cargar formulario personalizado, adjuntar TXT y descargarlo | Aprobado |
| Rectificar registro propio y consultar nueva versión | Aprobado; valor actualizado a 61 PSI |
| Anular control único, verlo en pendientes y rehacerlo desde móvil | Aprobado; desaparece al completarlo nuevamente |
| Adjuntar PDF sintético y recargar el sitio | Aprobado; conserva valores y adjunto en IndexedDB |
| Cambiar plantilla a Grupo electrógeno y consultar el registro anterior | Aprobado; conserva el formulario histórico y 62 PSI |
| Administración de módulos y editor en móvil, foco con teclado | Aprobado; sin desborde horizontal observado |
| Cargar capacitación como enlace y verla en biblioteca local | Aprobado; conserva el enlace HTTPS |
| Consola de navegador | Sin errores ni advertencias en la revisión realizada; mensajes informativos de React DevTools |

Evidencia visual en `output/playwright/cer-2026-11-25/`: formularios con adjuntos en escritorio/móvil, pendiente reabierto, módulos, editor y biblioteca. Durante la automatización se corrigieron selectores ambiguos y un destino de navegación móvil; no se atribuyeron esos fallos a la aplicación. La compilación detectó una incompatibilidad de tipos de Blob que se corrigió antes de la verificación final.

## Pendientes antes de activar en un entorno alojado

Por instrucción del usuario, no se hizo push, publicación, despliegue, migración remota ni cambio de producción. Quedaron preparados dos archivos de migración locales: `20261125191527_client_requested_workflows.sql` y `20261125192733_evidence_files_storage.sql`, además de la actualización de `cer-evidence` y el frontend.

Falta validar el conjunto contra un entorno Supabase de prueba autorizado, con Auth y Storage reales, antes de coordinar cualquier activación. Las pruebas locales no certifican cuotas, tiempos de Edge Functions ni permisos del proyecto remoto. La restauración de copias incorpora la configuración nueva de formatos de Storage; no se ejecutaron copias ni restauraciones reales.

Los registros anteriores que no guardan fecha prevista reabren la fecha registrada como alternativa conservadora. Si se realizaron tarde, no se reconstruye una fecha prevista histórica que nunca se almacenó. La política definitiva de retención del historial sigue pendiente de CER.

La consulta de `modern-web-guidance` no estuvo disponible por falta de acceso al registro npm y ausencia de caché. Se contrastaron las API de compresión y almacenamiento con documentación oficial, y se verificó el comportamiento mediante pruebas locales.


## Actualización de entrega · 28/11/2026

El estado histórico anterior queda actualizado por [la entrega verificada](ENTREGA_CER_2026-11-28.md): servicios transferidos, últimos cambios publicados, Supabase real activo, Gael administrador y limpieza autorizada completada conservando ocho módulos. Consultar las auditorías finales de QA y seguridad enlazadas allí.
