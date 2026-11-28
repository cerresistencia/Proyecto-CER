# Revisión de seguridad del cambio — 25/11/2026

Alcance: permisos de rectificación/anulación, programación reabierta, formularios configurables y adjuntos generales. Revisión local del código y pruebas automatizadas; no es una auditoría del entorno alojado.

## Controles verificados

- El servidor obtiene la identidad de Auth y verifica perfil activo. Para rectificar exige permiso de módulo y Administración o Enfermería autora de la versión vigente. Anular aplica la misma restricción. La identidad enviada por el navegador no asigna autoría.
- Se mantienen RLS y la prohibición de editar/borrar tablas directamente. No se habilitaron escrituras directas a Storage ni borrado de evidencias desde el navegador. Las funciones existentes conservan sus privilegios; el validador de secciones nuevo no es ejecutable por los roles de API.
- Las modificaciones mantienen la transacción existente, revisión global e idempotencia. Reabrir y anular se confirman juntos; repetir la misma operación no duplica pendientes. Rehacer un pendiente anterior no mueve vencimientos posteriores.
- Solo Administración configura formularios. El servidor valida estructura, tipos permitidos, campos obligatorios de configuración, identificadores únicos y límites de tamaño/cantidad. Los formularios guardados en registros no se sustituyen por cambios del catálogo.
- La función de adjuntos conserva Auth, permisos por módulo, CORS y límites reales de lectura de la solicitud. Se verifica existencia de módulos personalizados antes de procesar archivos. Las fotos conservan la validación binaria del motor existente.
- Otros formatos permanecen opacos: gzip sin pérdida u octet-stream, sin interpretación, extracción de ZIP, HTML/SVG incrustado ni ejecución. Los nombres se muestran como texto de React. La descarga recupera un Blob como octet-stream y limpia separadores y caracteres de control del nombre.
- La descompresión de descargas se detiene al superar 5 MiB. Los formatos almacenados nuevos y la extensión de su ruta se validan al vincularlos a un registro. El indicador de compresión se deriva en el servidor del MIME almacenado.
- No se añadieron credenciales, dependencias ni claves privilegiadas al cliente. Las claves administrativas continúan limitadas al backend.

## Evidencia automatizada

`tests/backend.test.mjs`: acciones propias/ajenas, módulo revocado, usuarios inactivos, Operador sin escalación, trazabilidad, idempotencia, reapertura de controles únicos y recurrentes, cancelaciones, fechas posteriores preservadas, validación de formularios y adjuntos privados.

`tests/evidence-handler.test.mjs`: rechazo sin sesión, sin permiso o por exceso de tamaño; reintentos, catálogo dinámico y formatos generales sin activar el motor fotográfico. `src/features/records/application/attachments.test.ts`: compresión, recuperación exacta de bytes, archivo sin ahorro, límites y descarga comprimida dañada/excesiva.

La revisión no identificó un bloqueo nuevo en el alcance local. Esto no implica ausencia de vulnerabilidades.

## Riesgos y límites pendientes

- **Activación pendiente:** migraciones, función y frontend deben probarse juntos en un entorno Supabase autorizado. No se tocaron producción, Auth remoto, Storage remoto ni despliegues.
- **Archivos arbitrarios:** no se incorporó análisis antimalware. Se reduce la exposición con Storage privado y descarga sin vista previa de formatos activos. CER deberá definir el manejo operativo de archivos descargados si requiere controles adicionales.
- **Cargas sin registro:** como en la implementación previa, puede quedar un objeto privado sin vincular si la carga finaliza y falla posteriormente la transacción. No se habilitó borrado cliente para intentar limpiarlo; una política de limpieza debe acordarse y probarse por separado.
- **Históricos y retención:** las versiones y evidencias se conservan. La fecha prevista precisa se guarda para registros nuevos; los antiguos usan su fecha registrada si se anulan. Retención y política de restauración requieren definición operativa del centro.
- **Rendimiento:** el aviso de tamaño de paquetes permanece. Compresión y transferencia reales de archivos en Edge Functions requieren prueba alojada; no se prometen porcentajes de ahorro.


## Actualización de entrega · 28/11/2026

El estado histórico anterior queda actualizado por [la entrega verificada](ENTREGA_CER_2026-11-28.md): servicios transferidos, últimos cambios publicados, Supabase real activo, Gael administrador y limpieza autorizada completada conservando ocho módulos. Consultar las auditorías finales de QA y seguridad enlazadas allí.
