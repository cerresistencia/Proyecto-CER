# Traspaso de CER al cliente

Estado: 27/11/2026. Supabase fue transferido a la organización CER Resistencia, propiedad de cerresistencia@gmail.com. Los respaldos SQL y archivos a su Google Drive están activos y sus primeras ejecuciones en GitHub se verificaron. El cliente todavía debe aceptar los últimos cambios de interfaz. Vercel y GitHub siguen bajo la cuenta del desarrollador: el usuario pidió transferirlos también al cliente en una etapa posterior. No se eliminaron datos de prueba.

## Responsables y cuentas

El nombre previsto del administrador de la aplicación es **Gael**. El usuario pidió definir su correo más adelante. Ese acceso operativo es distinto de ser propietario de Supabase, Vercel, GitHub o los respaldos.

CER debe crear y custodiar sus propias cuentas con un correo que controle el centro, recuperación y segundo factor cuando esté disponible. No se entregan las contraseñas personales del desarrollador. Tampoco se colocan contraseñas, tokens o claves privadas en este documento, el código ni el chat.

## Inventario comprobado

| Servicio | Recurso CER | Destino previsto |
| --- | --- | --- |
| Supabase | Proyecto `Proyecto-CER`, referencia `pnqsvmtmkceznoswpgfz`, región São Paulo | Transferido a `CER Resistencia` (`wzwbzonojeigipapyzzj`), plan Free; propietaria `cerresistencia@gmail.com` |
| Vercel | Proyecto `proyecto-cer`, ID `prj_fYR49IpoK0kaQbPyMQlLELfWCsYu` | Cuenta/equipo propiedad de CER; falta identificarlo |
| GitHub | `polettolucciano/Proyecto-CER` | Cuenta u organización de CER; falta su nombre |
| Web actual | `https://proyecto-cer.vercel.app` | Conservar acceso durante aceptación; revisar el dominio resultante al transferir |
| Google Drive | `cerresistencia@gmail.com`, carpeta privada `Backups CER`; copias SQL/archivos verificadas | Ya bajo identidad CER; entregar procedimiento de recuperación |
| Google Cloud | Proyecto `cerresistencia`, OAuth propio con drive.file; Producción autorizada y conexión verificada | Cuenta CER con verificación en dos pasos activa; revisar custodia del segundo factor al entregar |
| Cifrado | Identidad de recuperación age fuera del repositorio | Entrega por canal privado y copia offline custodiada por CER |

Las organizaciones de origen contienen también proyectos ajenos a CER. Se transfiere únicamente el proyecto CER, sin entregar las organizaciones completas ni acceso a otros clientes.

La cuenta GitHub `cerresistencia` ya está creada con el correo del centro; el repositorio aún no se transfirió. Vercel sigue en Lucciano Poletto: se canceló el registro al pedir teléfono, pero el usuario volvió a indicar que debe transferirse posteriormente. Completar ese acceso con el responsable sin compartir contraseñas personales. Revisar la integración GitHub/Vercel y la protección de previews al transferir.

Los respaldos se ejecutan actualmente en GitHub Actions del repositorio del desarrollador. El token Supabase de la cuenta CER es exclusivo del proyecto y vence a los 90 días; sus secretos se guardan en environments limitados a main. Los horarios diarios son 03:17 para SQL y 03:47 para archivos (Argentina), con monitor cada seis horas. La recepción de notificaciones de fallo aún requiere comprobación. Rotación apagada. Al transferir GitHub, volver a comprobar secretos, environments, schedules, notificaciones y una ejecución real.

## Transferencia de Supabase verificada

- La cuenta `cerresistencia@gmail.com` es Owner de CER Resistencia. La cuenta técnica anterior `polettolucciano15@gmail.com` conserva el rol Developer para continuar la configuración autorizada.
- La comprobación oficial de transferencia pasó sin advertencias ni errores. Se transfirió únicamente `pnqsvmtmkceznoswpgfz`, que quedó `ACTIVE_HEALTHY` en la organización de CER.
- Se compararon cantidad de filas y huella del contenido de 14 tablas antes y después: todas coinciden, incluidos usuarios, registros, archivos y migraciones.
- Se verificaron inicio de sesión con una cuenta técnica existente, lectura del espacio de trabajo y sus registros, descarga exacta del archivo privado y cierre de sesión.
- Evidencia: `docs/evidence/supabase-transfer-2026-11-26.json`.
- Supabase exigió desvincular la integración GitHub de CER para transferir. El repositorio se conserva; queda pendiente reconectar la integración al definir su custodia en la cuenta CER. La integración de VillaFabianaBox no se modificó.

## Secuencia de entrega

1. Obtener aceptación de los últimos cambios y completar las pruebas conectadas y de recuperación documentadas.
2. Identificar el correo del responsable, su cuenta GitHub, organización Supabase y destino Vercel. El titular debe completar personalmente verificaciones de correo, identidad, segundo factor y cualquier medio de pago que decida utilizar.
3. Verificar planes, límites, costos y dependencias de cada destino antes de confirmar el traspaso. No activar suscripciones, pruebas de pago ni nuevas facturaciones automáticamente.
4. Transferir el repositorio CER o acordar su custodia; revisar permisos de Actions y acceso a los secretos de respaldos. Mantener acceso técnico del desarrollador según el acuerdo de soporte.
5. Transferir solo el proyecto Supabase a la organización de CER. La documentación oficial indica que conserva datos, URL y claves; se deben revisar los requisitos y el resultado de la comprobación del destino antes de confirmar.
6. Transferir solo el proyecto Vercel al destino elegido. Comprobar repositorio vinculado, variables por entorno, dominios, protección de previews y acceso del equipo después del cambio.
7. Entregar control de Drive/Google Cloud y la identidad privada age mediante un canal seguro. Reautorizar OAuth con el responsable si corresponde y comprobar un respaldo y una recuperación.
8. Verificar acceso del propietario y del administrador de la aplicación, login de Enfermería, lectura entre dispositivos, archivos privados, notificaciones y copias. Registrar el resultado antes de retirar accesos anteriores.
9. Limpiar los datos de prueba únicamente cuando el usuario lo autorice expresamente. Esa limpieza está excluida del trabajo actual.

## Referencias oficiales verificadas

- [Transferir un proyecto Supabase](https://supabase.com/docs/guides/platform/project-transfer)
- [Entregar la propiedad al cliente](https://supabase.com/docs/guides/platform/project-transfer/transfer-ownership)
- [Requisitos de transferencia Supabase](https://supabase.com/docs/guides/platform/project-transfer/requirements)
- [Transferir un proyecto Vercel](https://vercel.com/docs/projects/transferring-projects)

Este documento prepara la entrega; no acredita un traspaso ni una recuperación que todavía no se haya ejecutado.
