# Verificación de respaldos CER — 27/11/2026

## Estado comprobado

- Google confirmó la verificación en dos pasos de cerresistencia@gmail.com.
- Con autorización expresa, CER Backups pasó de Prueba a Producción. OAuth solicitó únicamente drive.file y devolvió autorización renovable, almacenada en configuración local privada.
- Se crearon carpetas privadas Backups CER/Diarios, Mensuales, Archivos/Diarios, Archivos/Mensuales y Previos.
- Se subió la copia previa cifrada del 26/11 y se compararon sus bytes remotos mediante SHA-256.
- Copia SQL actual: CER-20261127T162042Z.tar.gz.age. Roles, esquema, datos COPY, historial de migraciones, políticas de Storage, conteos y checksums. Subida y hash remoto verificados. El descifrado coincide con el archivo restaurado.
- Copia de archivos: CER-STORAGE-20261127T162100Z.tar.gz.age. Un objeto, inventario y cifrado; hash remoto verificado. Se ejecutó storage.mjs restore sobre una carpeta local nueva, validando inventario y bytes.
- Los secretos de Drive y Storage quedaron en cer-backups; Drive también en cer-backups-monitor. Ninguna identidad privada age se subió a GitHub.

## Recuperación aislada ejecutada

Se creó cer_restore_20261127 en el contenedor PostgreSQL local de recuperación. El primer entorno local tenía esquemas administrados diferentes y falló al faltar storage.bucket_lifecycle_states. No se ignoró el error: se exportaron las definiciones actuales auth/storage del origen y se preparó una base nueva con esas definiciones, extensiones y publicación estándar. Las políticas Storage que dependían de tablas CER se aplicaron después del esquema de aplicación. La importación de roles, aplicación, datos e historial se ejecutó con ON_ERROR_STOP y una transacción.

Se comparó cada bloque COPY exportado contra la recuperación: 43 tablas y 60 filas, con igualdad de contenido. Los conteos de negocio incluyen 4 usuarios y perfiles técnicos, 1 equipo, 1 tarea, 4 registros, 3 referencias de adjuntos y 10 eventos de auditoría. Las referencias de adjuntos conservan un único objeto físico compartido por las revisiones.

Se iniciaron Auth, REST y Storage separados, publicados solo en 127.0.0.1:55531, 55532 y 55533. Se preparó el historial de migraciones de los servicios locales y el esquema estándar graphql_public que requería REST. Se verificó:

- Login real con la contraseña de una cuenta técnica recuperada.
- Lectura del espacio de trabajo y del registro conservado.
- Aislamiento de módulos de otra cuenta y rechazo anónimo.
- Carga de los bytes recuperados en el Storage local y descarga idéntica con el usuario autorizado.
- Rechazo del archivo a otra cuenta sin acceso al módulo y a un solicitante anónimo.

El proyecto activo no recibió escrituras durante la generación ni la recuperación. Los datos de prueba no se borraron. No se restableció ninguna contraseña SQL.

## Pruebas y evidencia

- npm run test:backups: 18 pruebas aprobadas.
- node --check scripts/backups/backup.mjs: aprobado.
- docs/evidence/drive-first-copy-2026-11-27.json.
- docs/evidence/backup-restore-local-2026-11-27.json.
- docs/evidence/storage-backup-2026-11-27.json.

## Pendientes y límites

- El token de CER se creó con los permisos y vencimiento aprobados, se probó con backup.mjs generate y se guardó como CER_BACKUP_SUPABASE_TOKEN. Evidencia: scoped-token-backup-2026-11-27.json.
- Con autorización específica, se publicó en main únicamente el commit 2ea7e4c: workflow SQL, script de exportación y el archivo de políticas MIME incluido en la copia. No se incluyeron los cambios de interfaz pendientes del cliente.
- Se habilitaron los tres workflows y los flags de generación SQL/archivos y recuperación probada. Las primeras ejecuciones de Actions terminaron success: SQL 46035922542, archivos 46036221107 y monitor 46036391264. Se descargaron de Drive los bytes generados por esas ejecuciones y se compararon con sus manifiestos; ambos coinciden. Evidencia: actions-backups-2026-11-27.json y backup-activation-2026-11-27.json.
- Los monitores locales verificaron antigüedad y bytes de las copias SQL y de archivos. Drive informó 1% de uso. Falta comprobar la recepción de avisos: la CLI actual no tiene permiso notifications para consultar preferencias y no se amplió ese acceso.
- La prueba SQL usó bootstrap compatible de esquemas administrados y servicios locales. No equivale a ejecutar backup.mjs restore sin preparación contra cualquier versión de Supabase alojado. Mantener la exigencia de destino vacío y compatible; nunca omitir tablas para superar errores.
- No se verificó restauración de secretos externos, SMTP ni proveedores de identidad. No son parte del dump SQL.
- Rotación y eliminación automática siguen deshabilitadas.

## Entrega y operación

Horarios de Argentina: SQL a las 03:17 y archivos a las 03:47, diariamente; monitor cada seis horas. Las ejecuciones ocurren en GitHub y no dependen de la computadora del desarrollador. GitHub puede demorar schedules: no se promete un horario exacto ni un watchdog independiente.

Vercel reconstruyó main por el push autorizado: dpl_Ce1rkz7Cay7r1LR76WWFuJKBsDZo quedó READY. El commit contiene solo los tres archivos de respaldos; los cambios de interfaz del cliente no se publicaron. Vercel y el repositorio siguen bajo la cuenta del desarrollador y deberán transferirse al cliente en una siguiente etapa, como pidió el usuario. Supabase, Google Cloud y el Drive de respaldos ya corresponden a la identidad CER. La identidad age y la renovación del token deben incluirse en la entrega privada.
