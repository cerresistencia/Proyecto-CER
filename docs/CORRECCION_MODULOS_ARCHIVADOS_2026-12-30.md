# CER — Módulos archivados fuera de las opciones activas

Alcance exclusivo del pedido de módulos archivados. Se revisó `CER_261230.docx`, su texto y las cuatro capturas de habilitación de módulos, pendientes, calendario y cronograma. Coincide con este pedido y no agrega funcionalidades nuevas.

## Estado real antes de modificar el código

La consulta de Supabase encontró 21 módulos, cinco activos y 16 archivados. Se usaron `definition.archived` y `definition.archivedAt`, nunca el nombre, para clasificarlos.

Activos, conservados sin cambios: Grupo electrógeno, Ósmosis y mixer, Loop y bombas, Fumigación y Electricidad.

Archivados, conservados sin recuperar ni volver a archivar: Carro de paro, GAEL, `29_12_26`, `222222222222222222222222222222`, `1612**`, `28/12 testing`, `test`, Marcha Grupo Electrógeno, `1111111111111111111`, `TEST_26_12`, `qa-plan-9a99516b restringido`, ejemplo, `qa-plan-9a99516b operativo`, `test2812`, Otros mantenimientos y Salas.

`29_12_26` cambió después de la revisión anterior. Al iniciar este pedido ya estaba archivado, con fecha guardada `2026-12-29T22:08:20.347456+00:00` y sin programaciones activas. `1612**` y `TEST_26_12` también ya estaban archivados. Esta entrega no modifica ninguno de esos estados.

[Inventario y huellas anteriores](evidence/archived-modules-inventory-2026-12-30.json).

## Causas y correcciones por flujo

| Flujo | Causa encontrada | Corrección |
| --- | --- | --- |
| Habilitación de módulos | `UserForm` usaba `workspaceModules`, que incluye el catálogo histórico completo | Opciones exclusivamente de `activeModules`; el resumen cuenta solo módulos vigentes |
| Filtros de pendientes y calendario | `ModuleSelect` ofrecía todo el catálogo, compartido con Historial | Modo activo por defecto y modo histórico explícito solo en Historial |
| Cronograma | `ReportsPage` ofrecía el catálogo completo; `buildAnnualReport` podía incluir tareas archivadas por sus registros anteriores | Catálogo activo y modelo de tareas operativas, también al exportar |
| Eventos del calendario | Se proyectaban recurrencias y fechas reabiertas sin comprobar siempre el archivo de la tarea y del módulo padre | `operationalTasks` comprueba tarea, formulario y módulo; los controles de módulos archivados se consultan en Historial |
| Nueva programación y edición | El formulario nuevo ya filtraba módulos en condiciones normales, pero faltaban guardas para borradores abiertos y formularios con un padre archivado | Validación del estado actual, formularios activos del padre y bloqueo de edición de programaciones archivadas |
| Otros puntos de entrada | Acciones, búsqueda y detalle de tareas utilizaban el acceso histórico como habilitación operativa | Operaciones y fechas previstas solo para tareas operativas; la búsqueda histórica de registros se conserva |
| Datos incompletos | El catálogo activo podía completar módulos ausentes con definiciones estáticas de demostración | Un catálogo explícito recibido del servidor es canónico, incluso si está vacío |
| Backend | La asignación de perfiles validaba existencia; algunas escrituras solo comprobaban un indicador de archivo | `module_operable` exige autorización y ambos indicadores activos, en programación, formularios y ejecuciones nuevas |
| Invitaciones y archivos | Las funciones consultaban únicamente `id` y trataban existencia/lectura como permiso de uso | Consultan también `definition` y rechazan el archivo antes de crear el acceso o procesar el archivo |
| Sesión recargada | La aplicación vuelve a recibir el catálogo completo para permitir Historial; no era una eliminación física incompleta | Se conserva ese catálogo, con modelos operativos separados que vuelven a calcularse tras cargar datos; los filtros activos inválidos vuelven a Todos |

No se introdujeron filtros por nombres ni listas de módulos particulares.

## Historial y permisos

No se borran módulos, formularios, registros ni eventos de auditoría. Tampoco se limpian masivamente las asociaciones de acceso guardadas. Las referencias anteriores de un perfil se conservan como autorización histórica, sin habilitar operaciones nuevas.

La validación rechaza agregar una referencia archivada que el perfil no tenía. Al editar otros datos de un perfil se permite conservar una referencia histórica idéntica; esa referencia no pasa la validación operativa. Para personas cuyo acceso procedía únicamente de una programación, la lectura histórica de un módulo archivado conserva ese vínculo anterior. Los módulos activos mantienen la regla de acceso anterior.

Se mantienen los roles, la concurrencia, la idempotencia, las restricciones de identidad y la auditoría. El control abierto antes de un archivo no puede guardarse como ejecución nueva después. Una anulación histórica tampoco reabre fechas de un módulo archivado. Las lecturas de archivos históricos se mantienen; las cargas nuevas se rechazan.

La migración `20261230213005_archived_module_operations.sql` cambia definiciones de funciones, no filas operativas ni estados de módulos. Se conservó una copia local privada de las tres funciones originales para reversión. Las políticas de Storage ya impedían la escritura directa desde el navegador; no se creó una política de carga nueva.

## Verificaciones

Lint y TypeScript aprobados. `npm test` aprobó 166 pruebas, 67 Vitest y 99 Node. `npm run build` terminó correctamente, con el aviso preexistente de tamaño de JavaScript.

- Pruebas unitarias de estado real, ambos indicadores de archivo, catálogo explícito vacío, tareas activas/reabiertas de padres archivados, calendario, cronograma, historial y recarga.
- Pruebas PostgreSQL de conservación exacta durante la migración, acceso antiguo, llamadas directas, nuevas asignaciones, permisos por rol, contextos abiertos antes del archivo y escritura/lectura de evidencia.
- Lotes atómicos que crean módulo/formulario/programación y lotes que intentan asignar o crear después de archivar. Los segundos se rechazan y revierten por completo.
- Pruebas de las funciones de invitación y archivos. Las solicitudes archivadas se rechazan antes de crear cuentas, enviar invitaciones o procesar archivos.
- Navegador local en 1440×900 y 390×844: habilitación de usuarios, filtros activos, crear/editar programación, pendientes, calendario, cronograma, historial y recarga. Aprobado en ambos tamaños, sin excepciones JavaScript no controladas en esos recorridos.
- Ensayo real en Supabase, íntegramente reversible: los 16 módulos archivados rechazan operaciones nuevas, los cinco activos aceptan crear formulario, programación y abrir un control. Las huellas de módulos, formularios, tareas, registros, perfiles y auditoría coinciden al finalizar; también se revierte la definición temporal de funciones.

[Evidencia del navegador local](evidence/archived-modules-local-2026-12-30.json). La revisión de permisos e integridad se documenta separadamente en `REVISION_SEGURIDAD_ARCHIVADOS_2026-12-30.md`.

## Publicación y límites

Implementación y pruebas locales completadas. Publicación y comprobación final pendientes; este apartado se actualizará con los resultados reales. El respaldo nuevo está en cola de GitHub; existe un respaldo automático exitoso del mismo día y se conservaron las funciones originales para reversión.

No se afirma ausencia de cualquier defecto del sistema. El aviso previo de JavaScript superior a 500 kB sigue fuera del alcance de este pedido. Las pruebas de roles y datos se limitan a los escenarios indicados y se registrará por separado la comprobación de la web publicada.
