# Revisión de permisos e integridad — módulos archivados

Alcance exclusivo de la separación entre opciones operativas y consulta histórica.

- La autorización de uso nuevo exige perfil activo, acceso previo permitido y módulo existente sin ninguno de los dos indicadores de archivo. Las validaciones están en el backend y no dependen de las opciones del navegador.
- El administrador sigue siendo el único que administra perfiles y responsables. No se cambiaron los roles ni las capacidades operativas de los módulos activos.
- Agregar un módulo archivado a un perfil se rechaza. Una referencia archivada que ya existía puede conservarse sin cambios como referencia histórica, sin conceder uso operativo. Las rectificaciones y anulaciones históricas conservan sus permisos anteriores y no reabren programación archivada. El historial de una asignación anterior a una programación archivada también sigue disponible cuando su módulo está archivado; esto no permite operar ni amplía el acceso a módulos activos.
- Se probaron invocaciones directas de creación y edición de tareas, formularios y perfiles, uso de contextos abiertos antes del archivo, uso de un indicador aislado `archivedAt`, lotes atómicos y tareas reabiertas de un padre archivado.
- Los rechazos no confirman parcialmente el lote. Se conservan revisión optimista, idempotencia y auditoría. La función interna de mutación permanece privada; la función de lectura de estado no expone datos de perfiles.
- Las funciones de invitaciones y archivos comprueban el estado del módulo antes de cualquier envío/creación o procesamiento. No se habilitó una política nueva para subir archivos directamente a Storage. La lectura de evidencia histórica mantiene sus restricciones anteriores.
- La migración no actualiza datos existentes. Las pruebas comparan filas históricas completas, asignaciones y auditoría. El ensayo sobre todos los módulos reales revierte tanto las operaciones como las funciones temporales.
- La prueba de navegador local utiliza datos aislados de demostración. La integración remota y la prueba pública utilizaron cuentas, módulos y archivos técnicos propios; se confirmó su limpieza acotada por identificadores y autoría y la igualdad posterior de las huellas originales.
- No se añadieron dependencias ni secretos al navegador o repositorio. Las contraseñas técnicas y las credenciales de servicio se usan únicamente en memoria durante la prueba autorizada y no se incluyen en informes ni capturas.

Resultado local y posterior a la publicación: no se detectaron regresiones de autorización o integridad en los escenarios ejecutados. Pasaron las pruebas reales de acceso antiguo, rechazos por API, historial, invitaciones, archivos e imágenes activas. Las funciones conservaron la verificación de sesión y la función interna de escritura sigue sin acceso directo para usuarios autenticados. No es una garantía de ausencia de defectos en funcionalidades ajenas a este alcance.
