# CER — Eliminación y clasificación de módulos y formularios

Alcance limitado al pedido nuevo. Se conservan los permisos, los datos del cliente y los comportamientos ajenos a módulos, formularios y su archivo.

## Diagnóstico comprobado

La interfaz antigua pasaba `Module[]` al editor de formularios y los ofrecía bajo «Usar una plantilla». Esto mezclaba los conceptos en el catálogo de copia. La corrección anterior ya había reemplazado ese origen por formularios reales, aunque seguía mostrando el nombre del módulo unido al del formulario. Esta entrega separa ambos tipos mediante un catálogo específico `FormCopySource`, con encabezados de módulos no seleccionables y opciones que representan exclusivamente formularios. Solo se copian los campos del formulario elegido.

En Supabase, `29_12_26` está correctamente guardado en `cer_modules`; `ejemplo` está en `cer_forms`, vinculado por su identificador de módulo. No se encontró una conversión del módulo en formulario ni una asociación perdida. Tiene una programación activa, sin ejecuciones registradas. No corresponde reclasificar, recuperar ni borrar estas filas.

Las eliminaciones individuales de los dos módulos y sus tres formularios funcionaron en la base actual mediante pruebas con reversión. Sí se reprodujo un fallo de compatibilidad de las solicitudes antiguas: un lote `archive-module`/`archive-form` seguido de una edición redundante `task` fallaba con `INVALID_FORM`. El primer comando archivaba el formulario y el segundo exigía que siguiera activo. Toda la operación se revertía. Este mecanismo explica un bloqueo reproducible; no se dispone de la solicitud original del navegador del cliente para afirmar que haya sido exactamente su caso.

## Dependencias reales

| Módulo | Formularios | Programaciones activas | Programaciones archivadas | Registros realizados | Auditoría | Referencias de acceso |
| --- | --- | --- | --- | --- | --- | --- |
| `1612**` | 1, `Control general` | 0 | 1 | 0 | 4 eventos | 1 perfil |
| `TEST_26_12` | 2, `FORM_1` y `FORM_2` | 0 | 2 | 0 | 7 eventos | 1 perfil |
| `29_12_26` | 1, `ejemplo` | 1 | 0 | 0 | 3 eventos | 0 perfiles explícitos |

Ninguno de los tres tiene archivos adjuntos, equipos legados ni contextos de ejecución asociados. No se encontraron formularios huérfanos, programaciones con una relación formulario/módulo inválida ni registros con esa relación inválida. Las referencias de auditoría y acceso se conservan.

El cliente tiene razón sobre la ausencia de programaciones activas en los dos primeros módulos. Aun así, existen programaciones archivadas. No se clasificó ninguno de estos módulos como prueba ni se retiraron de producción.

## Cambios

- Catálogo tipado de copia basado en formularios independientes. Los módulos aparecen solo como encabezados del grupo correspondiente; el valor enviado es el identificador del formulario.
- Se conserva la separación de guardado y consulta existente entre `cer_modules` y `cer_forms`, con la relación validada en servidor. Crear un módulo vacío no crea automáticamente un formulario.
- Migración `20261229171929_archive_cascade_compatibility.sql`, que reemplaza únicamente una función y no actualiza filas existentes al aplicarse. Reconoce las tareas ya archivadas en el mismo lote y acepta únicamente la repetición de su archivo. Rechaza cambios de nombre, responsables, identidad, formulario o activación, así como tareas inexistentes.
- La eliminación mantiene el mecanismo existente de archivado lógico, también para elementos vacíos. Se retiran del uso habitual sin borrar físicamente las definiciones, los controles anteriores ni la auditoría. Las programaciones vinculadas quedan inactivas.
- La ventana de eliminación informa los formularios, las programaciones activas/archivadas y los registros históricos asociados. Los errores del servidor se muestran dentro de esa ventana, con mensajes específicos para referencias relacionadas o un lote incompatible.
- Se mantienen la validación de roles del servidor, la revisión de concurrencia, la idempotencia y la auditoría de archivo. La función interna sigue inaccesible directamente a los usuarios de la aplicación.

## Verificación

| Prueba | Resultado |
| --- | --- |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm test` | 149 pruebas aprobadas, 62 Vitest y 87 Node |
| `npm run build` | Correcto; continúa el aviso existente de archivos JavaScript mayores a 500 kB |
| Crear módulo vacío, crear/asociar formulario, copiar campos reales y recargar | Aprobado en 1440×900 y 390×844 |
| Archivar formulario sin dependencias y mantener el módulo | Aprobado en ambos tamaños |
| Archivar módulo vacío y módulo con programación previamente archivada | Aprobado en ambos tamaños |
| App local conectada a Supabase, persistencia y comandos enviados | Aprobado en ambos tamaños |
| Archivo con historial de ejecuciones | Aprobado en PostgreSQL local, conservando exactamente las filas históricas y sus definiciones |
| API manipulada y usuario sin permiso | Rechazados; no modifican los datos |
| Dos módulos reales y tres formularios reales con el lote antiguo corregido | Aprobado en una transacción de Supabase íntegramente revertida |
| Huellas de datos originales antes/después de la integración real | Iguales; cuenta y datos técnicos eliminados al terminar |

La prueba reversible también conservó las fechas originales de archivo de las programaciones. Se reprodujo primero `INVALID_FORM` con la función anterior, se comprobó la corrección temporal y se revirtieron tanto los datos como la función. La migración definitiva se verifica por separado al publicar.

Evidencia inicial: [investigación](evidence/module-classification-investigation-2026-12-29.json), [navegador local](evidence/module-lifecycle-local-2026-12-29.json), [integración Supabase](evidence/module-lifecycle-supabase-local-2026-12-29.json). Las capturas se guardan en `output/playwright/module-lifecycle/` con fecha 2026-12-29.

## Estado de publicación

Implementación preparada y comprobada. Respaldo previo y publicación de la corrección en curso. Este apartado se actualizará con el resultado real, el commit y la verificación posterior. Los módulos del cliente permanecen intactos.
