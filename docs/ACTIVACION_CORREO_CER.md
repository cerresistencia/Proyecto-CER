# Activación pendiente de correo CER

El remitente autorizado es `cerresistencia@gmail.com`. El SMTP propio de Supabase está desactivado. El servicio de pruebas envió un correo de recuperación a CER, recibido según captura del usuario. Esto no acredita invitaciones al personal: el proveedor predeterminado limita los destinatarios a miembros del servicio y aplica restricciones de envío.

## Preparación elegida

Supabase → Authentication → Emails → SMTP Settings. Para Gmail: host `smtp.gmail.com`, puerto `587` con STARTTLS, usuario/remitente `cerresistencia@gmail.com`, nombre `CER`. La credencial requerida es una contraseña de aplicación generada por el titular desde Google; no es la contraseña inicial de Gael. No colocar esa credencial en este documento, código, chat ni capturas de QA.

Google bloqueó la verificación de titular en la sesión disponible. La pantalla no ofrecía validación por correo. No reintentar reiteradamente ni activar confirmaciones al teléfono sin autorización. Resolver el acceso por un método que Google ofrezca al titular o usar el proveedor institucional del cliente cuando se disponga de sus datos. No se crearon cuentas externas, contratos ni cargos para sortear ese bloqueo.

## Comprobaciones para cerrar este pendiente

1. Configurar y guardar el SMTP con la credencial directamente en el proveedor.
2. Invitar una cuenta de prueba externa autorizada, confirmar recepción y abrir el enlace. Verificar cambio de contraseña, perfil y acceso solo a los módulos otorgados. Retirar únicamente esa cuenta técnica al terminar.
3. Configurar un canal real de alerta en los respaldos. Actualmente `notify.mjs` contempla webhook HTTPS y las notificaciones propias de GitHub; no hay webhook configurado ni canal SMTP de alertas. No afirmar que configurar el SMTP de Supabase configura automáticamente GitHub.
4. Enviar una alerta marcada PRUEBA a CER sin provocar ni simular pérdida de un respaldo; confirmar recepción y registrar evidencia sin secretos.
5. Actualizar el estado de entrega y los informes de QA/seguridad.

Referencias: [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp), [contraseñas de aplicación Google](https://support.google.com/accounts/answer/185833?hl=es).
