# CER · Ejecución de controles vinculada a su formulario

## Corrección

La versión anterior abría «Nuevo control» con el primer formulario del módulo y conservaba selectores dentro de la ejecución. El nuevo flujo elige el control previamente y abre directamente su formulario. La ejecución muestra su identificación como información de lectura y permite completar fecha realizada, verificaciones, resultado, observaciones y archivos.

- Desde pendientes o planificación, el formulario y la fecha prevista proceden del control seleccionado. No se vuelve a elegir módulo, formulario ni tarea.
- Desde un módulo, se elige un control programado o un formulario claramente separado como «Fuera de programación». Una ejecución no programada conserva la tarea y la instancia vacías.
- El módulo y formulario de una programación guardada quedan fijos, incluso si todavía no tiene registros. Para asociar otro formulario corresponde crear otra programación. Los responsables, fechas y otras opciones conservan sus permisos anteriores.
- Al guardar se cierra exclusivamente la instancia elegida y se conserva la identidad real del autor. La próxima fecha se actualiza de acuerdo con la regla existente.

## Servidor e integridad

`cer_begin_control` deriva y autoriza la asociación antes de abrir el formulario. Devuelve un identificador generado por el servidor, ligado al usuario, módulo, formulario, tarea y fecha prevista. El identificador se guarda en una tabla privada sin permisos de lectura o escritura para los usuarios de la aplicación.

`cer_apply_changes` exige ese identificador para nuevos registros y rechaza cambios de asociaciones, uso por otro usuario o reutilización para otra ejecución. Conserva el bloqueo transaccional, la revisión global, la idempotencia y las validaciones originales. La función anterior de escritura ya no puede ser invocada directamente por los usuarios.

Una apertura vence a las 24 horas. Si cambia la definición del formulario mientras está abierto, el servidor rechaza el guardado para evitar registrar respuestas bajo una definición diferente. El formulario continúa abierto con sus respuestas y muestra el error. Se debe conservar lo ingresado y reabrir la versión vigente.

Los registros históricos no se modifican. Las rectificaciones mantienen sus asociaciones y utilizan la definición histórica original, incluyendo registros remotos con vínculos nulos. Los tres roles y sus permisos de operación no cambian.

## Migraciones

- `20261216221205_bound_control_execution.sql` agrega aperturas privadas, validación de asociaciones y bloqueo del formulario de la programación.
- `20261216222415_private_control_opening.sql` mantiene la misma API pública con una función invocadora y mueve la operación privilegiada al esquema privado.

Ambas están aplicadas en el proyecto CER `pnqsvmtmkceznoswpgfz`. La primera se ensayó en ese servidor dentro de una transacción con rollback. El ensayo ejecutó controles diarios, semanales y mensuales, rechazó un cambio de tarea, comprobó el flujo sin programación y conservó los registros originales.

## Pruebas

- Lint, TypeScript y build aprobados. El build conserva el aviso anterior de paquetes mayores a 500 kB.
- Regresión completa aprobada con 54 pruebas Vitest y 83 pruebas Node. Tras agregar el caso de vínculos remotos nulos también pasaron las 48 pruebas frontend y las nueve pruebas de integración de esta corrección.
- Integración SQL con todas las migraciones. Apertura autorizada, módulo/formulario/tarea/instancia manipulados, actor incorrecto, contexto falso o faltante, idempotencia, cierre por frecuencia, control sin programación, formulario fijo, contexto vencido y conservación de las definiciones históricas.
- Dos sesiones reales en un PostgreSQL temporal. Solo una completó la instancia compartida. La segunda recibió conflicto de revisión.
- Playwright local en 1440 × 900 y 390 × 844. Creación de tres formularios, programación y ejecución diaria/semanal/mensual, ausencia de los selectores durante la ejecución, control sin programación, historial después de recargar, permisos y eliminación auditada. Capturas en `output/playwright/bound-execution/weekly-1440.png` y `weekly-390.png`.

## Publicación y evidencia remota

Versión funcional publicada en https://proyecto-cer.vercel.app desde la revisión `1f84572`. Las funciones de invitaciones y archivos no requirieron cambios.

Respaldo previo de base `49919098933` aprobado. Respaldo posterior `49921118844` aprobado, una vez retirados los datos técnicos de la prueba. El ensayo remoto se revirtió antes de aplicar las migraciones definitivas. Las pruebas remotas utilizan cuentas y entidades técnicas únicas y limpian exclusivamente esos datos.

Las comprobaciones remotas de API y navegador terminaron aprobadas. En ambos tamaños se ejecutaron las tres frecuencias, se comprobó la ausencia de selectores, se guardó un control fuera de programación sin modificar tareas y se verificó el historial después de recargar. No hubo errores de JavaScript ni desbordamiento horizontal durante esos recorridos.

La limpieza técnica requirió incluir los identificadores generados por el navegador, además del prefijo utilizado en las llamadas de API. Se corrigió el script y se completó la limpieza en transacción, restringida al módulo y los autores temporales.

La comprobación HTTP final de la URL pública y del código servido está en `docs/evidence/bound-execution-production-2026-12-16.json`. El HTML y el JavaScript respondieron 200 y el código servido contiene la apertura protegida y la validación de asociaciones.

Los conteos después de la limpieza coinciden con los previos. 6 cuentas y perfiles, 14 módulos, 15 formularios, 13 programaciones, 7 registros y 1 archivo.

El resultado final del recorrido real se registra en `docs/evidence/bound-execution-live-2026-12-16.json`, incluyendo conteos antes y después, manipulación por API y recorridos de navegador en escritorio y móvil.

## Límites

No se probó en un iPhone físico ni se ejecutó una nueva restauración completa de respaldos. Los recorridos de navegador utilizan Chromium. La verificación de seguridad mantiene la advertencia previamente conocida de detección de contraseñas filtradas desactivada. No se cambió la política de acceso temporal acordada con CER.

Si una pestaña quedó abierta con la versión anterior durante la publicación, debe recargarse para usar la nueva apertura de controles.

## Archivos principales

- `src/App.tsx`
- `src/features/records/ControlSelection.tsx`
- `src/features/records/OperationalRecordForm.tsx`
- `src/features/records/executionContext.ts` y su prueba
- `src/features/records/application/registerRecord.ts` y su prueba
- `src/features/planning/TaskForm.tsx`
- `src/infrastructure/supabase/beginControl.ts`
- `src/infrastructure/supabase/client.ts`
- `src/types.ts`
- Las dos migraciones indicadas
- `tests/bound-execution.test.mjs`
- `scripts/qa-control-forms.mjs`
- `scripts/qa-control-concurrency.sh`
- `scripts/qa/bound-execution-live.mjs`
- `scripts/qa/control-forms-live.mjs`
- `package.json`
