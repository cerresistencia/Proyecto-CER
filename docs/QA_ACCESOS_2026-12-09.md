# QA y revisión de accesos temporales · 09/12/2026

Actualización posterior solicitada por el responsable: la contraseña inicial se cambió a **123456** y se eliminó el selector de invitación del alta. La aplicación solicita otra contraseña al ingresar y rechaza conservar el valor inicial desde ese formulario. La cuenta real indicada fue habilitada y restablecida con autorización expresa, sin alterar las contraseñas de las demás personas. Ver `evidence/initial-access-2026-12-09.json`. Las pruebas descritas abajo corresponden al primer cambio, commit `b02de86`, anterior a esa actualización.

Problema: el alta dependía de un correo de invitación y no entregaba una contraseña utilizable. Además, un perfil inactivo no obtiene acceso operativo aunque tenga credenciales correctas.

## Solución publicada

Commit funcional `b02de86`, Vercel `3AW9YeytZxz41eaVnJYUKxS5vq5e`, estado success. Función `cer-invite` actualizada de forma compatible: las llamadas anteriores siguen invitando; los nuevos modos permiten alta con contraseña temporal y regeneración para integrantes activos. Sin migraciones de esquema ni dependencias nuevas.

Administración ve la clave generada únicamente en la respuesta de alta o recuperación, con máscara inicial, botón de mostrar y copia. La entrega debe hacerse por un canal privado. La aplicación pide cambiar la contraseña al ingresar, conservando el mínimo de seis caracteres. La invitación por correo permanece como alternativa y requiere remitente configurado.

## Pruebas ejecutadas

- `npm test`: 51 Vitest + 61 Node = **112 aprobadas**.
- `npm run build`: TypeScript/Vite correcto. Persiste la advertencia no bloqueante por tamaño de paquetes. `git diff --check` correcto.
- Pruebas de función: permisos de administrador activo, rechazo anónimo y de Enfermería, validaciones, ausencia de sobrescritura en duplicados, perfil incompleto sin devolver credenciales, cuentas propias/inactivas/ausentes y correos inconsistentes rechazados.
- Supabase conectado con cuentas técnicas: creación sin invitación, login con la clave generada, marca inicial de cambio, regeneración, rechazo de la contraseña anterior, conservación de rol/módulos y rechazo de operaciones privilegiadas a Enfermería.
- Navegador en producción: alta desde Administración, contraseña enmascarada, respuesta al copiar, primer ingreso y cambio a contraseña propia; regeneración desde Editar perfil y nuevo ingreso con solicitud de cambio; desactivación y reactivación explícitas de un perfil técnico.
- Vista móvil 390×844 sin desbordamiento horizontal en el alta. Capturas locales en `output/playwright/cer-access-2026-12-09/`, sin publicar claves temporales.

## Revisión de seguridad

Solo un administrador activo puede crear o regenerar accesos. La identidad del solicitante y los perfiles se consultan en servidor. La recuperación comprueba UUID y coincidencia de correo con Auth. No activa perfiles ni altera roles/módulos; tampoco permite el cambio propio por esta vía. No busca ni sobrescribe una cuenta existente por un correo arbitrario.

Las claves se generan en el servidor con `crypto.getRandomValues`, no se reciben del cliente, no se guardan en perfiles o auditorías y la respuesta usa `Cache-Control: no-store`. La clave privilegiada permanece en la función. El cambio inicial es un flujo de incorporación de la aplicación; los permisos se siguen verificando en PostgreSQL y no dependen de metadatos editables.

Límites: si falla la creación de perfil después de Auth, requiere soporte para completar esa cuenta; no se presenta como acceso exitoso. Una respuesta perdida después de regenerar una clave requiere generar otra. No se afirma revocación instantánea de todos los JWT previos por cambiar una contraseña. Las invitaciones y alertas de correo siguen dependiendo del remitente pendiente.

## Datos reales y evidencia

No se activó ni se cambió la contraseña de ninguna cuenta real. Se retiraron las tres cuentas técnicas y se compararon los perfiles reales, hashes de contraseña y confirmaciones con el estado anterior. Ver `evidence/temporary-access-cleanup-2026-12-09.json`.

Evidencia conectada: `evidence/temporary-access-live-2026-12-09.json`. Instrucciones de uso: [Accesos del personal](ACCESOS_PERSONAL_CER.md).

Modern Web Guidance: apliqué `forms` al usar radios nativos, etiquetas visibles, botón de copia y máscara de contraseña con botón accesible (`aria-pressed`), siguiendo “allowing users to unmask password input”. No se añadió un sistema visual nuevo.


Validación de la actualización `431a47a`: las 112 pruebas y la compilación pasaron. La función de acceso inicial quedó desplegada. Se verificó en navegador el ingreso de la cuenta indicada con la contraseña inicial, la pantalla para cambiarla y el rechazo de conservar ese mismo valor. La prueba no guardó una contraseña personal. Los roles y módulos de esa cuenta y las contraseñas de las demás se conservaron. Se retiró el selector de forma de acceso del alta para que Crear usuario use directamente la contraseña inicial acordada.
