import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
import {readBoundedJson,HttpInputError} from '../_shared/requestBody.ts';
const origin=Deno.env.get('APP_ORIGIN')??'';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
// Contraseña inicial acordada con CER; el acceso solicita cambiarla al ingresar.
const INITIAL_PASSWORD='123456';
Deno.serve(async(request:Request)=>{
 if(request.method==='OPTIONS')return new Response(null,{headers});
 const response=(status:number,message:string,extra:Record<string,unknown>={})=>new Response(JSON.stringify({message,...extra}),{status,headers});
 if(request.method!=='POST' || !origin || (request.headers.get('origin') && request.headers.get('origin')!==origin))return response(403,'Acceso no permitido.');
 try{
  const url=Deno.env.get('SUPABASE_URL')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const caller=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:request.headers.get('Authorization')??''}},auth:{persistSession:false}});
  const {data:identity,error:authError}=await caller.auth.getUser();if(authError || !identity.user)return response(401,'Iniciá sesión.');
  const {data:profile}=await caller.from('cer_profiles').select('role,active').eq('id',identity.user.id).single();
  if(!profile?.active || profile.role!=='Administrador')return response(403,'Solo Administración puede invitar integrantes.');
  const input=await readBoundedJson(request) as Record<string,unknown> | null;
  const mode=input?.mode??'invite';
  if(typeof mode!=='string' || !['invite','temporary','reset'].includes(mode))return response(400,'Elegí una forma de acceso válida.');
  if(mode==='reset'){
   if(typeof input?.userId!=='string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.userId))return response(400,'Elegí un integrante válido.');
   if(input.userId.toLowerCase()===identity.user.id.toLowerCase())return response(403,'Tu propia contraseña debe cambiarse desde el acceso personal.');
   const {data:target,error:targetError}=await caller.from('cer_profiles').select('id,email,active,owner_protected').eq('id',input.userId).single();
   if(targetError || !target)return response(404,'No se encontró ese integrante.');
   if(target.owner_protected)return response(403,'La cuenta propietaria administra su acceso desde su sesión.');
   if(!target.active)return response(409,'El perfil está inactivo. Activá y guardá su perfil antes de generar el acceso.');
   const admin=createClient(url,secret,{auth:{persistSession:false}});
   const {data:account,error:accountError}=await admin.auth.admin.getUserById(target.id);
   if(accountError || !account.user || account.user.email?.toLowerCase()!==target.email.toLowerCase())return response(409,'No se pudo comprobar la cuenta de acceso de ese integrante. No se cambió su contraseña.');
   const password=INITIAL_PASSWORD;
   const {error:resetError}=await admin.auth.admin.updateUserById(target.id,{password,email_confirm:true,user_metadata:{...account.user.user_metadata,must_change_password:true}});
   if(resetError)return response(503,'No se pudo generar el acceso temporal. Intentá nuevamente.');
   return response(200,'Contraseña temporal generada. Entregala personalmente al integrante.',{email:target.email,temporaryPassword:password});
  }
  const {data:catalog,error:catalogError}=await caller.from('cer_modules').select('id,definition');
  if(catalogError)return response(503,'No se pudo consultar el catálogo de módulos. Intentá nuevamente.');
  const modules=(catalog??[]).filter((item:{id:string;definition?:{archived?:boolean;archivedAt?:string}})=>!item.definition?.archived && !item.definition?.archivedAt).map((item:{id:string})=>item.id);
  if(!input || typeof input.name!=='string' || input.name.trim().length<2 || input.name.trim().length>150 || typeof input.email!=='string' || input.email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || typeof input.role!=='string' || !['Administrador','Supervisor','Enfermero'].includes(input.role) || !Array.isArray(input.modules) || input.modules.length>300 || input.modules.some((m:unknown)=>typeof m!=='string' || !modules.includes(m)) || (input.role==='Enfermero' && !input.modules.length))return response(400,'Revisá los datos.');
  const admin=createClient(url,secret,{auth:{persistSession:false}});
  const email=input.email.trim().toLowerCase();
  const password=mode==='temporary'?INITIAL_PASSWORD:undefined;
  const {data:invited,error}=mode==='temporary'
   ?await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{must_change_password:true}})
   :await admin.auth.admin.inviteUserByEmail(email,{redirectTo:`${origin}/auth/callback`,data:{must_change_password:true}});
  if(error){
   if(error.code==='email_address_not_authorized')return response(503,'El servicio de correo del centro todavía no permite invitar a esa dirección. Contactá a Administración para completar la configuración.');
   if(error.status===429 || ['over_email_send_rate_limit','over_request_rate_limit'].includes(error.code??''))return response(429,'Se alcanzó el límite de invitaciones. Esperá unos minutos antes de volver a intentar.');
   if(['email_exists','user_already_exists'].includes(error.code??''))return response(409,'Ese correo ya tiene una cuenta. Revisá su perfil antes de volver a invitarlo.');
   return response(503,'No se pudo enviar la invitación. Conservá los datos y consultá a Administración para revisar el servicio de correo.');
  }
  if(!invited.user)return response(503,'No se pudo confirmar la invitación. Consultá a Administración antes de volver a enviarla.');
  const operationId=crypto.randomUUID();
  // Reintentar solo un conflicto conocido; la invitación no se repite.
  for(let attempt=0;attempt<2;attempt++){
   const {data:settings,error:readError}=await caller.from('cer_settings').select('revision').single();
   if(readError)break;
   const {error:saveError}=await caller.rpc('cer_apply_changes',{p_operation_id:operationId,p_expected_revision:settings?.revision,p_commands:[{kind:'profile',data:{id:invited.user.id,name:input.name.trim(),role:input.role,modules:input.modules,active:true}}]});
   if(!saveError)return mode==='temporary'
    ?response(200,'Acceso creado. Entregá la contraseña temporal al integrante.',{email,temporaryPassword:password})
    :response(200,'Invitación enviada y perfil creado.');
   if(!['PT409','40001'].includes(saveError.code))break;
  }
  return response(409,`${mode==='temporary'?'La cuenta fue creada':'La cuenta fue invitada'} pero su perfil requiere completar la configuración desde Supabase. No tiene acceso operativo todavía. Consultá la guía SETUP_SUPABASE.`);
 }catch(error){if(error instanceof HttpInputError)return response(error.status,error.message);return response(500,'No se pudo completar la invitación.');}
});
