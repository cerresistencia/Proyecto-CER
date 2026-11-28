# Auditoría ampliada de entrega CER · 28/11/2026

Resultado: los flujos operativos probados funcionan y la base está limpia. **No se declara terminada la entrega completa al personal:** falta el remitente para invitaciones a correos externos y alertas de respaldo. La verificación de Google impidió completar esa conexión; no se eludió su autenticación.

## Correcciones encontradas y publicadas

1. **Recuperación por enlace:** el correo llegaba, pero la web esperaba exclusivamente PKCE y rechazaba los enlaces con tokens enviados desde Administración. Se reprodujo el fallo con una cuenta técnica. La aplicación ahora reconoce los enlaces de recuperación/invitación y delega la validación al SDK oficial; los otros flujos conservan PKCE. La recuperación conserva su intención aunque la biblioteca retire los tokens del fragmento. Repetido en producción: enlace → nueva contraseña → acceso correcto. Un enlace vencido muestra una explicación útil.
2. **Mensajes de invitación:** un fallo del proveedor se mostraba como si la cuenta ya existiera. Ahora distingue correo sin configurar, límite temporal, cuenta existente y fallo del proveedor. Los errores no crean perfiles ni repiten la invitación. Comprobado en pruebas y en el servicio publicado con una cuenta técnica ya existente, sin nuevo envío.

Commit `b55ea80`, despliegue Vercel `HGAPuNxSMioYGH6UsYVJoAHuPV1P`, estado success. Función `cer-invite` desplegada después de la corrección.

## Verificaciones ejecutadas

- 51 pruebas Vitest + 57 Node = **108 aprobadas**. TypeScript/Vite compila correctamente. Sin script lint configurado. `git diff --check` correcto.
- `npm audit --omit=dev`: cero vulnerabilidades conocidas informadas para dependencias de producción.
- Once comprobaciones conectadas de Auth, permisos, archivos privados, autoría, persistencia entre sesiones, idempotencia, concurrencia y anulación/reapertura volvieron a pasar.
- Navegador en producción: equipo creado dentro de planificación conservando el borrador; control programado; fallo de red conservando datos; reintento y recarga persistentes; calendario y cronograma; Excel descargado y leído con ExcelJS; exportación filtrada contiene un único equipo.
- Rectificación y anulación desde el historial, con reapertura de pendientes. Editor de formularios guardado y visible en nuevas cargas; los siete registros anteriores conservaron sus formularios originales.
- Cambio completo de contraseña de seis caracteres y recuperación por enlace en cuenta técnica; contraseña anterior rechazada. Gael conserva su clave inicial y la pantalla de configuración para su titular.
- Enfermería guardó un control desde 390×844 sin desbordamiento horizontal; no vio el botón administrativo. Cuenta restringida no vio equipos de otro módulo ni administró capacitaciones.
- Capacitaciones: borrador privado, publicación visible, retiro de la biblioteca y rechazo de HTTP. Material técnico retirado después de la prueba.
- Se abrieron los ocho formularios CER y todos bloquearon el guardado vacío. Foco de teclado dentro del modal y cierre con Escape comprobados.
- HTTPS y encabezados CSP, anti-iframe, nosniff, Referrer-Policy y Permissions-Policy presentes. Sin patrón de clave `sb_secret_` encontrado en el bundle local. Consola final: cero errores y cero advertencias; una sugerencia informativa de Chromium sobre username en cambio de contraseña.

## Estado de los datos

Retirados únicamente los fixtures de esta auditoría: cuatro cuentas, un módulo técnico, diez equipos sintéticos, dos tareas, siete versiones de registros, una capacitación y su archivo privado de prueba. Solo queda Gael; ocho módulos, formularios idénticos a los iniciales; cero equipos, tareas, registros, capacitaciones, adjuntos u objetos de prueba. La transacción de limpieza incluyó controles de alcance y huella de definiciones.

Las copias SQL `46114212667` y archivos `46114215033` anteriores a limpiar finalizaron correctamente. Las copias limpias posteriores SQL [46115236442](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46115236442) y archivos [46115238721](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46115238721) finalizaron ambas con success. Recuperación aislada anterior: `QA_BACKUPS_2026-11-27.md`; no se repitió una restauración completa durante esta ampliación.

## Pendiente real

Conectar remitente SMTP y comprobar una invitación externa y la recepción de una alerta real de respaldo. El usuario autorizó `cerresistencia@gmail.com` como remitente y confirmó recepción de la prueba de recuperación. Google mostró “no pudo verificar que esta cuenta te pertenezca”; no ofreció verificación por correo en la pantalla disponible. No se forzó una confirmación al teléfono. Ver [plan de activación](ACTIVACION_CORREO_CER.md).

La protección contra contraseñas filtradas está desactivada y hay una advertencia de rendimiento por dos políticas SELECT de capacitaciones cuya combinación permite lo público o lo administrativo. No aparecieron errores en los advisors consultados. La contraseña temporal predecible debe ser sustituida por Gael. Sin análisis antimalware de adjuntos ni supervisión central de errores. La compilación conserva una advertencia por tamaño de paquetes. Ninguna auditoría garantiza ausencia futura de errores.

Evidencias: [QA ampliado](evidence/qa-expanded-2026-11-28.json), [backend](evidence/activation-expanded-2026-11-28.json), [limpieza](evidence/expanded-cleanup-2026-11-28.json), [correo](evidence/mail-audit-2026-11-28.json), [HTTP](evidence/http-audit-2026-11-28.json), [invitaciones](evidence/invite-diagnostic-2026-11-28.json). Capturas y Excel técnicos locales en `output/playwright/cer-release-2026-11-27/`.

Modern Web Guidance: consulté `security`; mantuve los tokens fuera de parámetros de consulta y logs del producto, y delegué la validación al SDK oficial (“Mask or omit them at the edge”). No cambié CSP ni agregué dependencias para la corrección.
