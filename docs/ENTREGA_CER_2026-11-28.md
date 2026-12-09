# Entrega CER · 28/11/2026

Actualización 09/12/2026: Administración ya puede crear y recuperar accesos mediante contraseñas temporales sin correo. Ver [Accesos del personal](ACCESOS_PERSONAL_CER.md) y [QA de la corrección](QA_ACCESOS_2026-12-09.md). El estado histórico del correo que se describe abajo permanece como límite de la alternativa por invitación y de las alertas.

La aplicación está publicada en https://proyecto-cer.vercel.app con autenticación y persistencia real en Supabase. Versión funcional comprobada: `b55ea80`, despliegue `HGAPuNxSMioYGH6UsYVJoAHuPV1P`; incluye los cambios del cliente y las correcciones de recuperación e invitaciones de la auditoría ampliada.

**Estado de entrega:** mantenimiento y acceso de Gael comprobados. La entrega completa al personal sigue pendiente de configurar correo saliente para invitaciones y alertas. La recepción del correo de recuperación a CER fue confirmada por el usuario; no acredita envío a direcciones externas. Ver [auditoría ampliada](AUDITORIA_ENTREGA_2026-11-28.md).

## Acceso y comienzo de operación

- Administrador: Gael, `cerresistencia@gmail.com`, activo.
- Primer ingreso: contraseña inicial acordada fuera del repositorio; la aplicación muestra “Configurá tu contraseña”. Mínimo seis caracteres en interfaz y Supabase, por pedido expreso del responsable.
- Ocho módulos CER y formularios conservados, comprobados mediante huella de sus definiciones antes y después de limpiar.
- Base lista para cargar equipos, tareas y registros reales: cero equipos, tareas, registros, adjuntos y objetos de prueba; Gael es el único usuario.
- Incorporar personal con cuentas individuales desde Administración. Ver [operación](OPERACION_CER.md).

## Cambios incorporados

Rectificación y anulación de registros propios con historial, reapertura del control al anular, creación de módulos/equipos desde planificación conservando el borrador, formularios por módulo, archivos privados con compresión cuando beneficia y descarga original, enlaces HTTPS para capacitaciones. El sistema conserva permisos por rol y módulo y rechaza escrituras concurrentes desactualizadas.

## Comprobaciones

108 pruebas automatizadas aprobadas (51 Vitest y 57 Node); compilación TypeScript/Vite aprobada. Comprobados inicio de sesión real, acceso administrativo con cuenta técnica antes de su eliminación, configuración inicial de Gael, validación de seis caracteres, cierre de sesión y biblioteca pública. Vista móvil de 390 px sin desbordamiento. Las verificaciones conectadas comprobaron permisos, persistencia, historial, archivos y concurrencia. Ver auditorías separadas de [QA](QA_ENTREGA_2026-11-28.md) y [seguridad](SEGURIDAD_ENTREGA_2026-11-28.md).

## Respaldos

Antes de limpiar: SQL [46078815652](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46078815652), archivos [46078823002](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46078823002), ambos correctos.

Estado limpio: SQL [46112326804](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46112326804), archivos [46112329089](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46112329089), ambos correctos. Monitor [46112643259](https://github.com/cerresistencia/Proyecto-CER/actions/runs/46112643259) correcto. La recuperación aislada previa se documenta en QA_BACKUPS_2026-11-27.md; esta entrega no repitió una restauración completa.

## Límites comprobados

No se cambió la contraseña definitiva de Gael para preservar su primer acceso. No se enviaron invitaciones a terceros ni alertas de respaldo: falta configurar el remitente SMTP. El correo de recuperación a CER sí fue recibido y confirmado por captura del usuario. La recuperación completa con enlace y nueva contraseña fue comprobada en una cuenta técnica, sin modificar Gael. El análisis antimalware de adjuntos y la supervisión central de errores no están implementados. Build mantiene una advertencia no bloqueante por tamaño de un paquete. No se declara ausencia total de errores.

## Evidencia

[Preparación de administrador](evidence/owner-readiness-2026-11-27.json), [limpieza exacta](evidence/production-cleanup-2026-11-28.json), [verificación conectada final](evidence/production-readiness-2026-11-28.json), [flujos conectados](evidence/activation-live-2026-11-26.json). Capturas locales en `output/playwright/cer-release-2026-11-27/owner-desktop-final.png` y `owner-mobile-final.png`.
