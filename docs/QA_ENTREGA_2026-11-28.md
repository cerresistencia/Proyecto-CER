# QA de entrega CER · 28/11/2026

Resultado: verificaciones ejecutadas aprobadas; producción conectada y limpia. No se declara “cero errores”.

| Alcance | Evidencia y resultado |
| --- | --- |
| Código | `npm test`: 48 Vitest + 56 Node aprobadas. `npm run build`: TypeScript/Vite correcto. `git diff --check`: correcto. |
| Navegador en producción | Administración accedió con cuenta técnica antes de limpiar; Gael accede a su cambio inicial de contraseña. |
| Formulario | `minlength=6`; cinco caracteres rechazados mediante validación nativa. No se guardó una contraseña definitiva. |
| Responsive | Capturas a 1440×1000 y 390×844; ancho móvil de contenido 390, sin desbordamiento horizontal. |
| Sesión y público | Cierre de sesión correcto; biblioteca pública muestra vacío preparado para las publicaciones de CER. |
| Consola final | Sin errores funcionales observados en contexto nuevo; sugerencia informativa de Chromium sobre username en formulario de cambio de contraseña. Corrección CSP de fuentes publicada. |
| Backend | Seis comprobaciones finales correctas, evidencia `production-readiness-2026-11-28.json`. |
| Flujos y permisos | Once comprobaciones conectadas previas correctas, evidencia `activation-live-2026-11-26.json`. |
| Limpieza | Solo Gael, ocho módulos; cero cargas de prueba. Huella de módulos conservada. |
| Respaldos | Copias SQL y Storage anteriores y posteriores a limpieza correctas. |

Pruebas pendientes: recepción real de invitación y notificaciones por correo; guardado de la contraseña definitiva por Gael. Las cuentas técnicas se eliminaron después de las pruebas autorizadas. Capturas finales locales en `output/playwright/cer-release-2026-11-27/`.

Modern Web Guidance: se consultaron `forms` y `validate-input-after-interaction`; el cambio usa validación nativa, indicación persistente de longitud y autocompletado de nueva contraseña. No se añadió validación paralela innecesaria.


## Ampliación posterior de la auditoría

Ver [auditoría ampliada](AUDITORIA_ENTREGA_2026-11-28.md), que actualiza las comprobaciones a 108 pruebas, documenta la corrección del callback de recuperación y de errores de invitaciones, y conserva como pendiente real el correo saliente para personal y alertas. El correo de recuperación a CER fue recibido; el enlace y guardado de nueva contraseña se probaron con una cuenta técnica. Gael conserva su configuración inicial. La limpieza ampliada retiró exclusivamente los nuevos fixtures y comparó las ocho definiciones originales.
