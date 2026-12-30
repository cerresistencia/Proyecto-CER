import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const helper=readFileSync('supabase/functions/_shared/requestBody.ts','utf8').replaceAll('export ','');
const source=helper+'\n'+readFileSync('supabase/functions/cer-invite/index.ts','utf8').replace(/^import .*;\n/gm,'');
const javascript=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const origin='https://cer-preview.example.test';
const callerId='a0000000-0000-4000-8000-000000000001',targetId='00000000-0000-4000-8000-000000000002';
const input={name:'Enfermería de prueba',email:'nurse@example.test',role:'Enfermero',modules:['generator']};
function service({signedIn=true,role='Administrador',active=true,conflicts=0,inviteFails=false,inviteError={},saveFails=false,targetActive=true,targetProtected=false,targetExists=true,authEmail='nurse@example.test',resetFails=false,archivedModules=[]}={}){
 let handler,invitations=0,saves=0,creates=0,resets=0,createdAttributes,resetAttributes;
 const caller={auth:{getUser:async()=>({data:{user:signedIn?{id:callerId}:null},error:signedIn?null:{}})},from:table=>table==='cer_modules'?{select:async()=>({data:[{id:'generator',definition:archivedModules.includes('generator')?{archived:true}:{}},{id:'custom-00000000-0000-4000-8000-000000000004',definition:{}}],error:null})}:({select:fields=>({eq:()=>({single:async()=>({data:fields==='role,active'?{role,active}:targetExists?{id:targetId,email:input.email,active:targetActive,owner_protected:targetProtected}:null})}),single:async()=>({data:{revision:1}})})}),rpc:async()=>{saves++;return {error:conflicts-- >0?{code:'PT409'}:saveFails?{code:'42501'}:null};}};
 const admin={auth:{admin:{createUser:async attributes=>{creates++;createdAttributes=attributes;return inviteFails?{error:inviteError,data:{}}:{data:{user:{id:'nurse-id'}}};},getUserById:async id=>({data:{user:{id,email:authEmail,user_metadata:{existing:true}}}}),updateUserById:async(id,attributes)=>{resets++;resetAttributes=attributes;return {data:{user:{id}},error:resetFails?{status:500}:null};},inviteUserByEmail:async()=>{invitations++;return inviteFails?{error:inviteError,data:{}}:{data:{user:{id:'nurse-id'}}};}}}};
 vm.runInNewContext(javascript,{Deno:{env:{get:key=>key==='APP_ORIGIN'?origin:key==='SUPABASE_SERVICE_ROLE_KEY'?'server-only':'public'},serve:fn=>{handler=fn;}},createClient:(_url,key)=>key==='server-only'?admin:caller,Request,Response,crypto,TextDecoder,Uint8Array});
 return {invoke:(body=input,extra={})=>handler(new Request(origin,{method:'POST',headers:{origin,'Content-Type':'application/json',...extra.headers},body:typeof body==='string'?body:JSON.stringify(body)})),counts:()=>({invitations,saves}),accessCounts:()=>({creates,resets,createdAttributes,resetAttributes})};
}
test('invitaciones: exige identidad activa y rol administrador',async()=>{
 for(const config of [{signedIn:false},{role:'Enfermero'},{role:'Supervisor'},{active:false}]){
  const s=service(config);assert.ok([401,403].includes((await s.invoke()).status));assert.equal(s.counts().invitations,0);
 }
});
test('invitaciones: valida JSON, módulos, correo y origen antes de enviar',async()=>{
 const s=service();
 for(const body of ['{', {...input,email:'invalid'}, {...input,modules:['unknown']}, {...input,name:'x'}])assert.equal((await s.invoke(body)).status,400);
 assert.equal((await s.invoke(input,{headers:{origin:'https://other.example'}})).status,403);
 assert.equal(s.counts().invitations,0);
});
test('invitaciones: un conflicto de revisión no vuelve a enviar el correo',async()=>{
 const s=service({conflicts:1});assert.equal((await s.invoke()).status,200);assert.deepEqual(s.counts(),{invitations:1,saves:2});
});
test('invitaciones: informa perfil incompleto sin simular éxito ni reinvitar',async()=>{
 const s=service({saveFails:true}),response=await s.invoke();assert.equal(response.status,409);assert.match((await response.json()).message,/perfil requiere completar/);assert.deepEqual(s.counts(),{invitations:1,saves:1});
});
test('invitaciones: rechaza solicitudes grandes, multibyte y tipos falsos antes de mandar correo',async()=>{
 const s=service();
 assert.equal((await s.invoke('x'.repeat(20001))).status,413);
 assert.equal((await s.invoke('é'.repeat(11000))).status,413);
 assert.equal((await s.invoke(input,{headers:{'Content-Type':'text/plain'}})).status,415);
 assert.equal(s.counts().invitations,0);
});
test('invitaciones: admite un enfermero con acceso a un módulo del catálogo dinámico',async()=>{
 const s=service();const response=await s.invoke({...input,role:'Enfermero',modules:['custom-00000000-0000-4000-8000-000000000004']});assert.equal(response.status,200);assert.equal(s.counts().invitations,1);
});
test('invitaciones: distingue correo sin configurar, límites, cuenta existente y fallo del proveedor sin crear perfiles',async()=>{
 for(const [inviteError,status,message] of [
  [{code:'email_address_not_authorized'},503,/servicio de correo del centro/],
  [{code:'over_email_send_rate_limit'},429,/límite de invitaciones/],
  [{status:429},429,/límite de invitaciones/],
  [{code:'email_exists'},409,/ya tiene una cuenta/],
  [{code:'user_already_exists'},409,/ya tiene una cuenta/],
  [{status:500,message:'sensitive provider configuration'},503,/No se pudo enviar/],
 ]){
  const s=service({inviteFails:true,inviteError}),result=await s.invoke(),body=await result.json();
  assert.equal(result.status,status);assert.match(body.message,message);assert.doesNotMatch(body.message,/sensitive provider configuration/);assert.deepEqual(s.counts(),{invitations:1,saves:0});
 }
});

test('acceso temporal: crea con la contraseña inicial acordada sin enviar correos y solo la devuelve al guardar el perfil',async()=>{
 const s=service(),response=await s.invoke({...input,mode:'temporary',password:'untrusted-password'}),body=await response.json();
 assert.equal(response.status,200);assert.equal(body.email,input.email);assert.equal(body.temporaryPassword,'123456');
 assert.deepEqual(s.counts(),{invitations:0,saves:1});const {createdAttributes}=s.accessCounts();
 assert.equal(createdAttributes.password,body.temporaryPassword);assert.equal(createdAttributes.email_confirm,true);assert.equal(createdAttributes.user_metadata.must_change_password,true);
 const next=await (await service().invoke({...input,mode:'temporary'})).json();assert.equal(next.temporaryPassword,body.temporaryPassword);
 const failed=service({saveFails:true}),result=await failed.invoke({...input,mode:'temporary'}),problem=await result.json();assert.equal(result.status,409);assert.equal(problem.temporaryPassword,undefined);assert.match(problem.message,/cuenta fue creada/);
});
test('acceso temporal: duplicados, modos falsos y roles sin permiso no crean ni reemplazan cuentas',async()=>{
 const duplicate=service({inviteFails:true,inviteError:{code:'email_exists'}});assert.equal((await duplicate.invoke({...input,mode:'temporary'})).status,409);assert.equal(duplicate.accessCounts().resets,0);assert.equal(duplicate.counts().saves,0);
 for(const mode of ['unknown',{},['temporary']]){const s=service();assert.equal((await s.invoke({...input,mode})).status,400);assert.equal(s.accessCounts().creates,0);}
 for(const mode of ['temporary','reset'])for(const config of [{signedIn:false},{role:'Enfermero'},{role:'Supervisor'},{active:false}]){const s=service(config);assert.ok([401,403].includes((await s.invoke({...input,mode,userId:targetId})).status));assert.equal(s.accessCounts().creates,0);assert.equal(s.accessCounts().resets,0);}
});
test('acceso temporal: permite recuperar un integrante activo sin cambiar sus permisos ni enviar correo',async()=>{
 const s=service(),r=await s.invoke({mode:'reset',userId:targetId}),body=await r.json();assert.equal(r.status,200);assert.equal(body.temporaryPassword,'123456');assert.equal(body.email,input.email);
 const {resetAttributes,creates,resets}=s.accessCounts();assert.equal(creates,0);assert.equal(resets,1);assert.equal(resetAttributes.password,body.temporaryPassword);assert.equal(resetAttributes.email_confirm,true);assert.equal(resetAttributes.user_metadata.must_change_password,true);assert.equal(resetAttributes.user_metadata.existing,true);assert.deepEqual(s.counts(),{invitations:0,saves:0});
});
test('acceso temporal: no habilita perfiles inactivos ni cambia cuentas propias, ausentes o con correo inconsistente',async()=>{
 for(const [config,userId,status] of [[{targetActive:false},targetId,409],[{},callerId,403],[{},callerId.toUpperCase(),403],[{targetExists:false},targetId,404],[{authEmail:'other@example.test'},targetId,409],[{},'invalid',400]]){
  const s=service(config),r=await s.invoke({mode:'reset',userId});assert.equal(r.status,status);assert.equal(s.accessCounts().resets,0);assert.equal((await r.json()).temporaryPassword,undefined);
 }
 const s=service({resetFails:true}),r=await s.invoke({mode:'reset',userId:targetId});assert.equal(r.status,503);assert.equal((await r.json()).temporaryPassword,undefined);
});

test('un administrador no puede restablecer el acceso de la cuenta propietaria protegida',async()=>{
 const s=service({targetProtected:true});const result=await s.invoke({mode:'reset',userId:targetId});
 assert.equal(result.status,403);assert.equal(s.accessCounts().resets,0);
});

test('invitaciones: no crea ni envía accesos para módulos archivados',async()=>{const s=service({archivedModules:['generator']});assert.equal((await s.invoke()).status,400);assert.equal(s.counts().invitations,0);assert.equal(s.accessCounts().creates,0);});
