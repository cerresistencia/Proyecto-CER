# Revisión de seguridad de entrega CER · 28/11/2026

Revisión acotada a los cambios publicados, configuración de acceso y limpieza. Complementa `seguridad-cambios-cliente-2026-11-25.md`; no representa una prueba de penetración completa.

- Producción exige Supabase Auth; registro público y sesiones anónimas desactivados.
- Gael tiene perfil Administrador activo y marca de cambio inicial de contraseña. Mínimo seis caracteres configurado por solicitud expresa del responsable. La pantalla inicial depende de la lógica de la aplicación; no se presenta como una política adicional de Auth del servidor.
- La lectura anónima del espacio de trabajo fue rechazada en la comprobación final.
- Funciones de archivos e invitaciones rechazan POST anónimo con 401 y permiten el origen exacto de producción. Se preservaron los orígenes locales/preview explícitos.
- Las pruebas conectadas previas verificaron restricciones de autoría/módulo, archivos privados, historial y concurrencia. No se otorgaron permisos amplios para el bootstrap del administrador.
- No hay contraseñas, claves privilegiadas ni tokens de administración en estos documentos. Las variables del navegador son únicamente públicas.
- Eliminación acotada a fixtures autorizados, con copia previa, conteos de control, comparación de definiciones y copia posterior. No se reinició el esquema ni se vaciaron tablas indiscriminadamente.
- CSP conserva `font-src 'self'`; las fuentes se publican como archivos propios.

Riesgos y operación: la contraseña temporal elegida es predecible; Gael debe sustituirla en el primer ingreso. No se probó recepción de correo externo. Adjuntos sin análisis antimalware. Custodiar la identidad age fuera de Git y revisar vencimiento de credenciales, capacidad de Drive y responsables de alertas. No se declara ausencia total de vulnerabilidades.

Evidencias: `evidence/production-readiness-2026-11-28.json`, `evidence/production-cleanup-2026-11-28.json`, `evidence/activation-live-2026-11-26.json`.


## Ampliación posterior de la auditoría

Ver [auditoría ampliada](AUDITORIA_ENTREGA_2026-11-28.md), que actualiza las comprobaciones a 108 pruebas, documenta la corrección del callback de recuperación y de errores de invitaciones, y conserva como pendiente real el correo saliente para personal y alertas. El correo de recuperación a CER fue recibido; el enlace y guardado de nueva contraseña se probaron con una cuenta técnica. Gael conserva su configuración inicial. La limpieza ampliada retiró exclusivamente los nuevos fixtures y comparó las ocho definiciones originales.
