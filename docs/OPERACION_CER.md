# Operar CER sin ser especialista en bases de datos

## Situación actual

Producción está conectada a Supabase y exige ingreso en https://proyecto-cer.vercel.app. Desde el 28/11/2026 admite cargas reales. Conserva los ocho módulos CER y sus formularios; se eliminaron únicamente los datos técnicos autorizados. Ver [entrega verificada](ENTREGA_CER_2026-11-28.md).

## Primer ingreso de Gael

Gael es administrador con `cerresistencia@gmail.com`. Ingresar con la contraseña inicial acordada por canal privado; el primer acceso muestra “Configurá tu contraseña”. Elegir una contraseña personal de al menos seis caracteres y guardarla. La contraseña no se conserva en esta documentación.

## Incorporar enfermeros

Desde el 09/12/2026, Administración puede crear accesos con **contraseña temporal**, sin esperar un correo. En Personas y permisos → Agregar integrante, elegir esa opción, completar rol y módulos y pulsar Crear acceso. Se mostrará una clave para entregar por un canal privado; al ingresar se pide cambiarla.

Para una cuenta existente, editar su perfil y generar una nueva contraseña temporal. Si está inactivo, primero activar y guardar el perfil; generar una clave no lo activa automáticamente. No cambiar datos de una persona sin confirmar su identidad y correo.

La invitación por correo sigue como alternativa; requiere completar el remitente. Ver [instrucciones de acceso del personal](ACCESOS_PERSONAL_CER.md).

## Administrar permisos

Solo Administración puede modificar perfiles. Desactivar a quien ya no use el sistema; no borrar su identidad ni su historial. Los permisos se verifican en PostgreSQL y Storage, aunque alguien intente llamar a la API directamente. Cambiar un permiso debe comprobarse con esa cuenta y no solo con el menú de Administración.

## Comprobar conexión y guardado

La versión real muestra “Sesión personal · Datos del centro”; la demo muestra “Demostración”. Después de un registro, actualizar la página y consultar el historial por equipo desde otra sesión autorizada. Si falla el guardado, conservar el formulario, leer el aviso y no cerrar la página ni repetir clics rápidamente.

Si aparece que otra persona modificó datos, actualizar la información, revisar el historial y confirmar el formulario antes de intentarlo otra vez. La corrección HTTP de este aviso está aplicada y verificada: una revisión desactualizada devuelve un conflicto 409 sin sobrescribir el registro confirmado.

## Respaldos y recuperación

Seguir [ACTIVACION_DRIVE.md](ACTIVACION_DRIVE.md). El responsable debe verificar cada día el estado de Actions y las fechas de las copias SQL y fotos. Verde significa que terminó ese proceso, no que ya se probó una recuperación completa. Una ejecución omitida no cuenta como backup.

Ante un incidente: detener nuevas cargas, conservar mensajes y hora del error sin contraseñas, comprobar el estado de Supabase y avisar al responsable técnico. Nunca ejecutar reset, DROP, borrar fotografías o restaurar encima del proyecto activo. Primero recuperar en un entorno aislado y comparar máquinas, usuarios, fechas, historial y fotos.

## Publicar una actualización

Desarrollar en rama, ejecutar las pruebas afectadas, revisar cambios y desplegar una Preview con las variables de su entorno. Verificar allí los flujos modificados. La rama `main` actualiza automáticamente Vercel: subirla solo con autorización expresa. Una Preview real debe exigir ingreso; la demo abierta queda separada.

Conservar compatibilidad entre frontend y migraciones. Un rollback a una versión demo no recupera los registros del servidor. Revisar [DEPLOYMENT.md](DEPLOYMENT.md) antes de actualizar.

## Mantenimiento periódico

- Revisar alertas y copias; mantener una persona responsable de responder.
- Repetir recuperación aislada de forma periódica y después de cambios importantes de esquema.
- Revisar accesos cuando alguien ingresa o se desvincula.
- Revisar actualizaciones de dependencias y límites de Supabase, Google Drive y Vercel con cambios probados y acotados.
- Conservar la identidad privada de age, la configuración de proveedores y el acceso administrativo en un gestor seguro con recuperación disponible.
