import { createClient } from '@supabase/supabase-js';
import { authCallbackFromUrl } from './authCallback';
const env = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env;
export const backendMode = env.VITE_DATA_MODE ?? (env.PROD ? 'supabase' : 'demo');
if (!['demo','supabase'].includes(backendMode)) throw new Error('VITE_DATA_MODE debe ser demo o supabase.');
const url=env.VITE_SUPABASE_URL, key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
if(backendMode==='supabase' && (!url || !key))throw new Error('Falta configurar Supabase. No se habilitarán datos de demostración.');
if(key && !key.startsWith('sb_publishable_'))throw new Error('Usá una clave publishable para el navegador.');
export const authCallback = authCallbackFromUrl(typeof window === 'undefined' ? '' : window.location.href);
export const supabase=backendMode==='supabase' && url && key ? createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:authCallback.flowType}}) : null;
export function backendMessage(error:unknown):string {
 const message=error && typeof error==='object' && 'message' in error ? String(error.message) : '';
 const code=error && typeof error==='object' && 'code' in error ? String(error.code) : '';
 if(/EXECUTION_FORM_CHANGED/.test(message))return 'El formulario cambió mientras lo completabas. Conservá tus respuestas y volvé a abrir el control para usar la versión vigente.';
 if(/EXECUTION_REQUIRED|EXECUTION_INVALID|EXECUTION_MISMATCH|TASK_FORM_LOCKED/.test(message))return 'El control debe conservar su módulo, formulario y fecha prevista. Volvé a abrirlo desde la programación correspondiente.';
 if(/RECORD_NOT_CURRENT/.test(message))return 'Este registro ya fue rectificado o anulado. Recargá los datos para consultar su versión vigente.';
 if(/INVALID_FORM_DEFINITION/.test(message))return 'Revisá las secciones, nombres y tipos de campo del formulario. No se guardaron los cambios.';
 if(/TOO_MANY_PHOTOS/.test(message))return 'Podés adjuntar hasta 6 archivos por control.';
 if(/CONTROL_CANCELLED|TASK_INACTIVE/.test(message))return 'Ese control fue cancelado o ya no está activo. Actualizá la planificación.';
 if(/CONTROL_ALREADY_RECORDED/.test(message))return 'Ese control ya tiene registros realizados. Consultá el historial; no se eliminaron datos.';
 if(/INVALID_ASSIGNEE/.test(message))return 'Elegí al menos un responsable activo.';
 if(/VERSION_CONFLICT/.test(message))return 'Otra persona modificó la información. Recargá los datos antes de volver a guardar.';
 if(/RECURRENCE_RULE_REQUIRED/.test(message))return 'Administración debe confirmar la regla de próxima fecha de esta tarea antes de completarla.';
 if(/DUPLICATE_CONFIRMATION_REQUIRED/.test(message))return 'Ya existe un control para este formulario y fecha. Revisá el historial y confirmá si es independiente.';
 if(code==='42501' || /AUTH_REQUIRED|ADMIN_REQUIRED|MODULE_FORBIDDEN/.test(message))return 'Tu sesión o tus permisos no permiten esta operación.';
 if(/REQUIRED_FIELD|INVALID_|NOTES_REQUIRED|FUTURE_RECORD|IDENTITY_LOCKED/.test(message))return 'Revisá los datos del formulario. La operación fue rechazada sin modificar los registros.';
 return 'No se pudo confirmar la operación con el servidor. Conservá el formulario y verificá tu conexión.';
}
