# Accesos del personal CER

## Crear un integrante sin depender del correo

1. Ingresar como Administrador en https://proyecto-cer.vercel.app.
2. Administración → Personas y permisos → Agregar integrante.
3. Dejar seleccionada **Generar contraseña temporal**.
4. Completar nombre, correo, rol y módulos. Confirmar que el correo identifica a la persona correcta.
5. Pulsar **Crear acceso**. La pantalla muestra el correo y una contraseña temporal, oculta inicialmente. Se puede mostrar o copiar.
6. Entregar esa contraseña únicamente a su titular, por un canal privado. No compartir la cuenta administradora ni usar una contraseña común.
7. La persona ingresa con su correo y esa clave. La aplicación le pide elegir una contraseña personal de al menos seis caracteres.

No necesita recibir una invitación ni completar la configuración de Gmail. La alternativa **Enviar invitación por correo** sigue disponible y requiere un servicio de envío operativo.

## Recuperar el acceso de alguien ya creado

1. Administración → Personas y permisos → Editar el integrante.
2. Comprobar el correo y el estado del perfil.
3. Si está inactivo y corresponde habilitarlo: marcar **Perfil activo**, pulsar **Guardar perfil** y volver a editarlo.
4. Pulsar **Generar contraseña temporal**, revisar el aviso y confirmar.
5. Copiar y entregar la nueva clave al titular. La contraseña anterior deja de servir para nuevos ingresos.

Generar una contraseña no activa perfiles ni cambia sus roles o módulos. Primero deben guardarse los cambios pendientes del perfil. La propia contraseña administradora no se restablece desde esta opción.

## Precauciones operativas

La clave se muestra solamente al generarla. Al cerrar esa pantalla no puede recuperarse: si se pierde, generar otra y entregar la última. No se guarda en documentos, historial de mantenimiento ni repositorio. Las claves privilegiadas de Supabase permanecen en el servidor.

Si falla la creación del perfil después del alta en Auth, la operación informa que requiere soporte y no entrega una contraseña como si el acceso estuviera completo. No crear otra cuenta con un correo distinto para ocultar ese problema.

El cambio inicial se solicita mediante el flujo de incorporación de la aplicación. Los permisos operativos se verifican por perfil en el servidor; la marca de incorporación no sustituye esas restricciones.
