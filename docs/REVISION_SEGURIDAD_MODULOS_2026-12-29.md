# Revisión de permisos e integridad — módulos y formularios

Revisión limitada a la corrección de clasificación y archivo del 29/12/2026. Complementa el informe de QA `CORRECCION_MODULOS_FORMULARIOS_2026-12-29.md`.

- Se comparó la función nueva con la migración anterior. El cambio se limita a registrar los padres archivados durante el lote y validar estrictamente las ediciones redundantes de tareas. Se conserva la comprobación inicial de identidad, perfil activo, permisos, revisión e idempotencia.
- `tests/module-lifecycle.test.mjs` confirma que Enfermería no puede archivar, tampoco mediante un lote compatible. La llamada directa a la función interna continúa rechazada por los permisos de PostgreSQL.
- Se rechazan las tareas inexistentes y los cambios de identificador de formulario, responsables, título, activación y metadatos de archivo inválidos. El rechazo revierte también el archivo del padre dentro de la misma operación.
- Se verificó la igualdad completa de los registros históricos antes y después del archivo, incluida la definición del formulario utilizada. Se mantienen las fechas anteriores de archivo de las tareas y el evento de auditoría del archivo del módulo.
- Las pruebas generales de formularios, ejecución vinculada, autorización, concurrencia e idempotencia siguen aprobadas. No se modificaron perfiles, roles, políticas RLS ni privilegios de las funciones.
- La migración contiene una definición de función y no modifica filas operativas al aplicarse. El ensayo real en Supabase revierte tanto esa definición temporal como las operaciones probadas; se verificó la igualdad de huellas de los datos originales.
- Las pruebas de integración utilizan una cuenta técnica y nombres únicos. La limpieza se limita a esa cuenta y a los módulos creados por ella. Los informes confirman la igualdad de los datos originales al finalizar.
- No se añadieron dependencias, claves al navegador ni credenciales al repositorio. Los informes contienen conteos, identificadores operativos y huellas de integridad; no contienen contraseñas ni tokens.

Resultado: no se detectó una regresión de permisos o integridad en los escenarios ejecutados. Esta revisión no constituye una garantía de ausencia de cualquier defecto del sistema ni amplía el alcance a funcionalidades ajenas al pedido.
