# CER · Corrección de módulos

## Estado

Corrección publicada en https://proyecto-cer.vercel.app desde la revisión funcional `ea88f46`. La migración se aplicó sin modificar módulos existentes.

## Alcance autorizado

Publicar solamente la corrección de creación y eliminación de módulos. No recuperar, eliminar ni cambiar el estado de los módulos existentes. La recuperación que se había propuesto fue retirada de la migración antes de aplicarla.

## Diagnóstico confirmado

Se inspeccionaron los fotogramas del video de 58 segundos y el estado real de Supabase. Alrededor de 00:14 aparece «Módulo guardado». Cerca de 00:22 se muestra un editor de formulario cuyo selector de plantillas enumera módulos. Entre 00:50 y 00:56 se intenta eliminar «1612**», que permanece visible.

Los nuevos elementos sí se insertaban como módulos. El servidor copiaba la definición de «Otros mantenimientos», incluyendo su estado archivado. Después de archivar esa plantilla, los módulos nuevos quedaban ocultos desde su creación. El selector de plantillas seguía enumerándolos y contribuía a confundirlos con formularios.

Los cuatro módulos detectados son `test2812`, `28/12 testing`, `ejemplo` y `GAEL`. No se clasificaron como datos descartables y se dejaron con sus estados originales, según la indicación del usuario.

«1612**» tiene una programación ya archivada. Al eliminar el módulo, el cliente enviaba un comando de archivo y una edición redundante de esa programación. El servidor rechazaba la segunda operación, revirtiendo el lote completo. La auditoría atribuye su creación a Gael. No se eliminó ni modificó ese módulo.

## Corrección

- Crear un módulo copia los campos de plantilla sin heredar `archived`, `archivedAt`, `archiveReason` ni responsables.
- La eliminación de un módulo o formulario envía solo el comando de archivo correspondiente. El servidor procesa sus dependencias, incluyendo programaciones ya archivadas.
- Se conservan los históricos y las fechas previas de archivo.
- La administración distingue «Módulo» y «Formulario» y muestra el módulo recién guardado.
- Los módulos vacíos informan que están guardados y que necesitan su primer formulario.
- La copia de campos enumera formularios reales activos, sin cambiar el módulo, el nombre ni la frecuencia del formulario de destino.
- Los roles y permisos no cambian.

## Migración

`20261228211109_module_creation_lifecycle.sql` reemplaza únicamente la función privada de escritura. No contiene recuperación de módulos, creación de una tabla de reparaciones ni modificación de filas existentes al aplicarse.

La migración final se ensayó en Supabase dentro de una transacción con rollback. Se compararon todas las definiciones de módulos antes y después y se comprobó que no cambiaban. También se probó crear un módulo activo con la plantilla archivada y se preservaron los registros históricos.

## Verificaciones anteriores a la publicación

- Lint, TypeScript y build aprobados. Permanece el aviso previo de paquetes mayores a 500 kB.
- 145 pruebas automáticas aprobadas. 59 Vitest y 86 Node.
- Integración con todas las migraciones. Creación con plantilla archivada, estados anteriores intactos, enfermería sin permiso de eliminación, archivo con programación previa archivada e históricos conservados.
- Playwright local a 1440 × 900 y 390 × 844. Guardado como módulo, persistencia al recargar, copia de campos reales, jerarquía módulo/formulario y eliminación con una programación ya archivada. Sin errores JavaScript en esos recorridos.
- Respaldo previo `52387115639` aprobado. Respaldo final `52392691478` aprobado, después de limpiar las pruebas y comprobar que los módulos existentes permanecían intactos.

## Evidencia y estado de producción

La publicación y la comprobación real se registran en `docs/evidence/module-lifecycle-production-2026-12-28.json` y `docs/evidence/module-lifecycle-live-2026-12-28.json`. Las pruebas reales crearon un módulo y un formulario de origen y otro de destino para cada tamaño de pantalla. Solo esas entidades y la cuenta técnica temporal se limpiaron al terminar. El recorrido pasó en ambos tamaños, sin errores JavaScript. Se verificaron los comandos enviados por la web: crear un módulo envía solamente `module` y eliminarlo envía solamente `archive-module`, incluso con una programación previamente archivada.

Se verificaron las huellas de módulos, formularios, programaciones, históricos y permisos antes y después de la prueba y coincidieron exactamente. Los conteos también volvieron a sus valores iniciales. 18 módulos, 15 formularios, 13 programaciones, 7 registros y 6 perfiles y cuentas Auth. No se aplicó recuperación de datos ni cambió el estado de los módulos existentes. La auditoría de seguridad no mostró advertencias nuevas. Conserva el aviso previo de protección contra contraseñas filtradas desactivada, cuya política no fue modificada. Las capturas se conservan en `output/playwright/module-lifecycle/`.

Las pruebas móviles usan Chromium con tamaño móvil, sin teléfono físico. No se ejecuta una nueva restauración completa de respaldos.

## Archivos principales

- `supabase/migrations/20261228211109_module_creation_lifecycle.sql`
- `src/infrastructure/supabase/commands.ts` y su prueba
- `src/features/modules/archive.ts`
- `src/features/modules/ArchiveDialog.tsx`
- `src/features/modules/ModulesPage.tsx`
- `src/features/modules/ControlFormEditor.tsx`
- `src/features/modules/FormDefinitionEditor.tsx`
- `src/styles/workflows.css`
- `tests/module-lifecycle.test.mjs`
- `scripts/qa/module-lifecycle-browser.mjs`
- `scripts/qa/module-lifecycle-local.mjs`
- `scripts/qa/module-lifecycle-live.mjs`
