# CER · Formularios y permisos

## Estado

Versión publicada en https://proyecto-cer.vercel.app. Migración aplicada en el proyecto Supabase `pnqsvmtmkceznoswpgfz`, con funciones `cer-invite` y `cer-evidence` actualizadas. Se ensayó primero la migración dentro de una transacción con rollback y después se ejecutaron pruebas con Auth, RPC, RLS y Storage reales. Evidencia en `docs/evidence/control-forms-live-2026-12-16.json`.

## Cambios

- Los módulos contienen formularios independientes, con campos editables y frecuencia habitual propia. La repetición se configura en cada programación.
- Planificación permite varios responsables activos para una misma instancia. El servidor registra al autor real y controla las revisiones bajo bloqueo transaccional.
- Inicio, planificación, historial, búsqueda y exportaciones utilizan módulos y formularios. Se retiraron las pantallas y selectores de equipos. Las referencias históricas se conservan en tablas de legado restringidas.
- Eliminar un registro lo retira del historial operativo mediante anulación auditada. Eliminar módulos, formularios y programaciones los archiva y conserva sus registros. Las operaciones piden confirmación y motivo.
- Se mantienen las cuentas de Supabase Auth. El administrador conserva la gestión de usuarios y la asignación de responsables. El supervisor prepara programaciones sin asignar personas. Una programación nueva creada por un supervisor queda pendiente de asignación hasta que un administrador la habilite.
- Las asignaciones conceden al responsable acceso al módulo mientras la programación no esté archivada. Esto permite completar el control aun si el módulo no estaba incluido previamente en su perfil.

## Roles definitivos

| Acción | Administrador | Supervisor | Enfermero |
| --- | --- | --- | --- |
| Consultar módulos y formularios | Todos | Todos | Según acceso y asignación |
| Ver pendientes | Todos | Todos | Asignados |
| Realizar controles | Sí | Sí | Sí, en módulos habilitados |
| Consultar historial | Todos | Todos | Según acceso |
| Eliminar registros realizados | Sí | Sí | Según acceso |
| Crear, editar y archivar módulos/formularios | Sí | Sí | No |
| Crear, editar y archivar programaciones | Sí | Sí | No |
| Asignar o quitar responsables | Sí | No | No |
| Consultar reportes anuales | Sí | Sí | No |
| Administrar usuarios y roles | Sí | No | No |
| Preferencias y materiales de capacitación | Sí | No | No |

La rectificación está limitada a supervisores, administradores o al autor del registro vigente. Todos los roles mantienen su identidad de acceso.

La migración conserva los roles Administrador y Supervisor. Convierte Enfermería y Operador a Enfermero. Los administradores existentes quedan protegidos frente a degradación, desactivación y restablecimiento de contraseña por otro administrador desde la aplicación. Se marcan todos los administradores anteriores porque la base no identifica por sí sola al propietario único. Antes de producción conviene revisar esa lista. La propiedad de Supabase, Vercel y otros servicios queda intacta.

## Base de datos

La migración `20261216120000_control_forms_three_roles.sql` agrega formularios y referencias compuestas, conserva los formularios originales como una ficha general por módulo y mantiene las definiciones históricas de los registros. Migra el responsable anterior a una lista y preserva las referencias de equipos en `cer_legacy_equipment` y columnas de legado. No borra controles ni archivos.

Las funciones transaccionales validan roles, asignaciones, formulario, instancia y autoría. RLS restringe las lecturas de programaciones a las asignadas para enfermería y las escrituras pasan por la función autorizada. Las funciones de invitación y evidencia se actualizaron para los permisos nuevos.

## Verificaciones

- `npm run lint` aprobado. Analizador local de TypeScript y JSX para reglas estáticas básicas.
- `npm run typecheck` aprobado.
- `npm test` aprobado. 51 pruebas Vitest y 73 de Node en la regresión completa. Después se añadió y aprobó una prueba de compatibilidad de respaldos, junto con las otras 18 pruebas de respaldos, Drive y R2.
- `npm run build` aprobado. Vite avisa que algunos paquetes superan 500 kB minificados.
- `scripts/qa-control-forms.mjs` aprobado en Chromium a 1440 × 900 y 390 × 844. Se probó con Vite en modo demo e IndexedDB aislado. Incluyó tres perfiles, dos formularios, borrador de supervisor, asignación por administrador, ejecución y eliminación por enfermero y recarga.
- `bash scripts/qa-control-concurrency.sh` aprobado con PostgreSQL 16 en un contenedor temporal sin red. Dos sesiones intentaron completar la misma instancia. Una confirmó y la otra recibió `VERSION_CONFLICT`. Quedó un registro vigente.

### Escenarios solicitados

| N.º | Escenario | Evidencia local |
| --- | --- | --- |
| 1 | Crear módulo | Navegador y SQL |
| 2 | Dos formularios del mismo módulo | Navegador y SQL |
| 3 | Formularios diario y semanal independientes | SQL valida campos y snapshots; navegador ejecutó el semanal |
| 4 | Un responsable | SQL |
| 5 | Múltiples responsables | Navegador y SQL |
| 6 | Una instancia compartida | Navegador y SQL |
| 7 | Concurrencia | Dos sesiones PostgreSQL reales |
| 8 | Eliminación por enfermero | Navegador y SQL |
| 9 | Eliminación por supervisor | SQL |
| 10 | Eliminar programación | SQL |
| 11 | Archivar formulario con historial | SQL conserva registros vigentes y anulados |
| 12 | Archivar módulo con dependencias | SQL conserva registros y referencias |
| 13 | Enfermero sin programación | Navegador, RPC y escritura directa denegada |
| 14 | Permisos del supervisor y administrador | SQL y navegador, incluida asignación exclusiva del administrador |
| 15 | Retiro de equipos | Sin pantallas ni selectores operativos; legado preservado |
| 16 | Historial y reportes | Pruebas de reportes, snapshots SQL e historial en navegador |
| 17 | Móvil y escritorio | Chromium con dos tamaños |
| 18 | Persistencia tras recarga | Navegador con IndexedDB |

## Riesgos y límites

- Se probó Chromium contra producción en escritorio y móvil con cuentas técnicas temporales. Pasaron acceso, recarga y consulta del módulo remoto. Las pruebas de permisos, formularios, concurrencia, anulaciones y archivos se ejecutaron mediante la API real. No se enviaron correos a personas. No se probó cada flujo con Safari o iOS físico.
- La migración cambia el contrato de la API. La versión anterior del frontend y las Edge Functions anteriores no son compatibles con todos los cambios. Coordinar una ventana de mantenimiento.
- Revisar usuarios y permisos heredados antes de aplicar. En particular, confirmar administradores protegidos y responsables inactivos.
- El bloqueo global de revisión evita sobrescrituras y dobles cierres. Una modificación simultánea de otro usuario puede exigir recargar y reintentar.
- Respaldo automático previo de base aprobado en el reintento y respaldo de Storage aprobado. También se conservaron copias privadas locales de esquema y datos con conteos y SHA-256. No se ejecutó una nueva restauración completa remota.
- Auditor de seguridad sin errores críticos. Advierte que la detección de contraseñas filtradas está desactivada, compatible con la contraseña temporal acordada. Rendimiento advierte dos políticas de lectura permisivas en capacitaciones.
- Se conservaron todos los datos previos, incluyendo perfiles técnicos anteriores a esta entrega. La limpieza retiró exclusivamente las cuatro cuentas y entidades de la prueba nueva. Los administradores anteriores continúan protegidos, incluyendo un perfil técnico ya existente.

## Publicación y comprobación real

- Publicación funcional en Vercel confirmada para `d5c471f` y actualización de herramientas para `04954de`.
- Ensayo transaccional remoto aprobado y revertido antes de aplicar.
- Pruebas remotas aprobadas, con un cierre entre dos peticiones HTTP simultáneas y conflicto de versión para la segunda.
- Se conservaron los conteos previos al ensayo operativo después de la limpieza. 6 perfiles y cuentas Auth, 13 módulos, 13 formularios, 11 programaciones, 7 registros y 1 archivo. La consulta real de recuperación dio cero referencias huérfanas en autores, formularios, registros y programaciones.
- Respaldo previo de base `49872437543` y Storage `49872447995`, ambos aprobados. Respaldo posterior del esquema nuevo `49874314634` y monitoreo `49874325823`, aprobados. Los respaldos SQL requirieron reintento de la CLI. La ejecución `49874960025`, con los reintentos automáticos incorporados, también terminó aprobada.
- La limpieza técnica requirió corregir el orden de eliminación de su auditoría y reintentar una conexión. Se verificó después sin cambiar información previa.
- Se agregó compatibilidad de recuperación con formularios y equipos de legado, además de reintentos limitados para dumps fallidos.
- Alta real de enfermero mediante `cer-invite` aprobada en modo temporal. Inicio con `123456`, metadata de cambio obligatorio y cambio de contraseña personal verificados. Se limpiaron ambas cuentas técnicas, sin enviar correos. Evidencia en `docs/evidence/access-live-2026-12-16.json`.
- Motor real de imágenes aprobado. Se cargó un PNG, se convirtió a WebP de 951 × 820, se descargó desde Storage privado y se limpió junto con su cuenta técnica. Evidencia en `docs/evidence/photo-live-2026-12-16.json`.

## Procedimiento utilizado para despliegue

1. Obtener respaldo verificado de base y Storage, revisar propietarios y probar restauración en staging.
2. Confirmar el proyecto Supabase de destino. Revisar migraciones pendientes con la CLI antes de ejecutar `supabase db push` en staging.
3. Desplegar `cer-invite` y `cer-evidence` desde este código en staging. Configurar las variables existentes sin exponer claves.
4. Publicar el frontend de ensayo con `VITE_DATA_MODE=supabase` y las variables públicas del proyecto de ensayo.
5. Probar acceso de los tres roles, asignación, cierre concurrente, archivos, historial y reportes. Verificar que el administrador propietario conserva acceso.
6. Con aprobación expresa y ventana de mantenimiento, repetir en producción y publicar la versión compatible. Vigilar errores y conservar el respaldo.
7. Ante un fallo, detener escrituras y usar el procedimiento de recuperación validado. Una reversión de código por sí sola no revierte el esquema.

## Archivos

La lista siguiente incluye los archivos de esta entrega. Los archivos de evidencia previos se conservaron.
- `README.md`
- `docs/ENTREGA_FORMULARIOS_ROLES_2026-12-16.md`
- `package.json`
- `scripts/lint.mjs`
- `scripts/qa-control-concurrency.sh`
- `scripts/qa-control-forms.mjs`
- `src/App.tsx`
- `src/app/actions.ts`
- `src/demo/createDemoWorkspace.ts`
- `src/domain.test.ts`
- `src/domain.ts`
- `src/export.ts`
- `src/features/dashboard/ModuleDashboard.tsx`
- `src/features/equipment/EquipmentForm.tsx`
- `src/features/equipment/EquipmentPage.tsx`
- `src/features/modules/ArchiveDialog.tsx`
- `src/features/modules/ControlFormEditor.tsx`
- `src/features/modules/ModuleForm.tsx`
- `src/features/modules/ModulesPage.tsx`
- `src/features/modules/moduleResponsibility.ts`
- `src/features/modules/modules.test.ts`
- `src/features/planning/PlanningPage.tsx`
- `src/features/planning/TaskForm.tsx`
- `src/features/planning/calendarEvents.ts`
- `src/features/planning/cancelSchedule.test.ts`
- `src/features/records/OperationalRecordForm.tsx`
- `src/features/records/RecordDetail.tsx`
- `src/features/records/RecordsPage.tsx`
- `src/features/records/RecordsTable.tsx`
- `src/features/records/application/registerRecord.test.ts`
- `src/features/records/application/registerRecord.ts`
- `src/features/records/application/voidRecord.test.ts`
- `src/features/records/application/voidRecord.ts`
- `src/features/records/domain/recordValidation.test.ts`
- `src/features/records/domain/recordValidation.ts`
- `src/features/records/recordIntegrity.test.ts`
- `src/features/records/recordIntegrity.ts`
- `src/features/reports/ReportsPage.tsx`
- `src/features/reports/annualReport.test.ts`
- `src/features/reports/annualReport.ts`
- `src/features/settings/AdministrationPage.tsx`
- `src/features/settings/SettingsPage.tsx`
- `src/features/shell/AppDialogs.tsx`
- `src/features/training/TrainingPage.tsx`
- `src/features/training/TrainingWorkspace.tsx`
- `src/features/users/UserForm.tsx`
- `src/features/users/UsersPage.tsx`
- `src/infrastructure/supabase/SupabaseWorkspaceRepository.ts`
- `src/infrastructure/supabase/client.ts`
- `src/infrastructure/supabase/commands.test.ts`
- `src/infrastructure/supabase/commands.ts`
- `src/layout/AppChrome.tsx`
- `src/modules/controlForms.ts`
- `src/navigation.ts`
- `src/readability.css`
- `src/routing.test.ts`
- `src/routing.ts`
- `src/store.tsx`
- `src/styles.css`
- `src/styles/workflows.css`
- `src/types.ts`
- `src/workspace.test.ts`
- `src/workspace.ts`
- `supabase/functions/cer-evidence/index.ts`
- `supabase/functions/cer-invite/index.ts`
- `supabase/migrations/20261216120000_control_forms_three_roles.sql`
- `tests/control-forms.test.mjs`
- `tests/evidence-handler.test.mjs`
- `tests/invitations.test.mjs`

## Archivos adicionales de publicación

- `scripts/qa/control-forms-live.mjs`
- `scripts/backups/recovery.mjs`
- `scripts/backups/backup.mjs`
- `tests/backups.test.mjs`
- `docs/evidence/control-forms-live-2026-12-16.json`

- `docs/evidence/photo-live-2026-12-16.json`

- `docs/evidence/access-live-2026-12-16.json`
