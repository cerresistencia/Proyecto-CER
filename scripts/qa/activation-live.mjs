// Integration checks explicitly preserve every fixture. Never use cleanup/reset here.
// Server keys and technical passwords stay in memory or private, ignored local files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {loadEnv} from 'vite';
import {createClient} from '@supabase/supabase-js';

if(process.argv[2]!=='--run-preserve')throw Error('Requiere --run-preserve: crea y conserva datos técnicos identificados, sin borrar datos.');
const project='pnqsvmtmkceznoswpgfz',env=loadEnv('development',process.cwd(),'VITE_');
assert.equal(new URL(env.VITE_SUPABASE_URL).hostname,project+'.supabase.co');
assert.equal(readFileSync('supabase/.temp/project-ref','utf8').trim(),project);
const cli='./node_modules/.bin/supabase';
function command(args){return execFileSync(cli,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:90000,env:{...process.env,SUPABASE_TELEMETRY_DISABLED:'1'}});}
function query(sql){return JSON.parse(command(['db','query','--linked',sql,'--output-format','json'])).rows;}
const rawKeys=JSON.parse(command(['projects','api-keys','--project-ref',project,'--reveal','--output-format','json']));
const keys=Array.isArray(rawKeys)?rawKeys:rawKeys.api_keys??rawKeys.keys??[];
const secret=(keys.find(key=>key.type==='secret')??keys.find(key=>key.name==='service_role'))?.api_key;
assert.ok(secret,'No se pudo obtener acceso administrativo a CER.');
const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(60000)})}};
const client=()=>createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,options);
const infrastructure=createClient(env.VITE_SUPABASE_URL,secret,options);
const previousPath=process.argv.includes('--resume')?readFileSync('.local/cer-activation/latest-qa-path.txt','utf8').trim():undefined;
if(previousPath && !/^\.local\/cer-activation\/qa-credentials-[a-f0-9-]{36}\.json$/.test(previousPath))throw Error('Ruta de reanudación inválida.');
const previousState=previousPath?JSON.parse(readFileSync(previousPath,'utf8')):undefined;
const nonce=previousState?.nonce??previousPath?.match(/credentials-([a-f0-9-]{36})\.json$/)[1]??randomUUID(),prefix=previousState?.prefix??'qa-activation-'+nonce.slice(0,8),module=previousState?.module??'custom-'+randomUUID();
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Cordoba',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const privateDir='.local/cer-activation';mkdirSync(privateDir,{recursive:true,mode:0o700});
const state=previousState??{project,prefix,module,date,nonce,accounts:[],equipmentId:prefix+'-equipment',taskId:prefix+'-task',recordId:prefix+'-record',correctionId:prefix+'-revision',redoId:prefix+'-redo'};
const privatePath=privateDir+'/qa-credentials-'+nonce+'.json';
const persist=()=>writeFileSync(privatePath,JSON.stringify(state,null,2),{mode:0o600});
const report={executedAt:new Date().toISOString(),project,prefix,result:'RUNNING',checks:{},fixturesPreserved:true};
let stage='accounts';
try{
  for(const [role,modules,suffix] of [['Administrador',[],'admin'],['Enfermería',[module],'nurse'],['Enfermería',[module],'other-nurse'],['Enfermería',['loop'],'restricted']]){
    if(state.accounts.some(account=>account.suffix===suffix))continue;
    const email=prefix+'-'+suffix+'@example.com',password=randomUUID()+randomUUID();
    const created=await infrastructure.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(created.error);
    state.accounts.push({id:created.data.user.id,email,password,role,modules,name:'PRUEBA TÉCNICA '+suffix+' '+prefix,suffix});persist();
  }
  // Profiles are infrastructure bootstrap for these exact new UUIDs only.
  query('insert into public.cer_profiles(id,name,email,role,modules,active) values '+state.accounts.map(account=>`('${account.id}','${account.name}','${account.email}','${account.role}',array[${(account.modules.some(id=>id.startsWith('custom-'))?['general']:account.modules).map(id=>`'${id}'`).join(',')}]::text[],true)`).join(',')+' on conflict(id) do nothing');
  const sessions=[];
  for(const account of state.accounts){const c=client();assert.ifError((await c.auth.signInWithPassword({email:account.email,password:account.password})).error);sessions.push(c);}
  const [admin,nurse,other,restricted]=sessions;
  const workspace=async c=>{const result=await c.rpc('cer_workspace');assert.ifError(result.error);return result.data;};
  const apply=async(c,commands,revision,operation=randomUUID())=>c.rpc('cer_apply_changes',{p_operation_id:operation,p_expected_revision:revision??(await workspace(c)).serverRevision,p_commands:commands});
  const check=(name)=>{report.checks[name]=true;console.log('OK '+name);};
  check('loginWithRealAuth');
  stage='module-and-equipment';
  assert.ifError((await apply(admin,[{kind:'module',data:{id:module,name:'PRUEBA '+prefix,description:'Fixture técnica conservada para revisión.',frequency:'Única',sections:[{title:'Control de prueba',fields:[{id:'work',label:'Trabajo realizado',type:'text'},{id:'reading',label:'Lectura de prueba',type:'number',unit:'V'}]}],responsibleId:undefined}}])).error);
  assert.ifError((await apply(admin,state.accounts.filter(account=>account.suffix==='nurse'||account.suffix==='other-nurse').map(account=>({kind:'profile',data:{id:account.id,name:account.name,role:account.role,modules:[module],active:true}})))).error);
  assert.ifError((await apply(admin,[{kind:'equipment',data:{id:state.equipmentId,module,name:'Equipo '+prefix,code:'QA-'+nonce.slice(0,8),location:'Entorno de revisión',status:'Operativo',model:'Sintético',serial:''}},{kind:'task',data:{id:state.taskId,module,equipmentId:state.equipmentId,assignedTo:state.accounts[1].id,title:'Control '+prefix,frequency:'Única',due:date,active:true,notes:'No es un mantenimiento real.'}}])).error);
  check('customFormEquipmentAndSchedule');
  const hidden=(await workspace(restricted)).equipment.some(item=>item.id===state.equipmentId);assert.equal(hidden,false);
  assert.ok((await nurse.from('cer_profiles').update({role:'Administrador'}).eq('id',state.accounts[1].id)).error);
  check('moduleIsolationAndNoPrivilegeEscalation');
  stage='file-upload';
  const original=Buffer.from('Informe técnico CER sin datos reales.\n'.repeat(2000));
  const session=(await nurse.auth.getSession()).data.session;
  const body=new FormData();body.set('module',module);body.set('operationId',nonce);body.set('photoId','qa-file');body.set('file',new Blob([original],{type:'text/plain'}),'informe-prueba.txt');
  const upload=await fetch(env.VITE_SUPABASE_URL+'/functions/v1/cer-evidence',{method:'POST',headers:{apikey:env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token},body,signal:AbortSignal.timeout(90000)});
  const uploaded=await upload.json();assert.equal(upload.status,200,'La función no confirmó la carga: '+JSON.stringify(uploaded));
  assert.equal(uploaded.compression,'gzip');assert.ok(uploaded.storedBytes<original.length);state.attachmentPath=uploaded.path;persist();
  const file=await nurse.storage.from('cer-evidence').download(uploaded.path);assert.ifError(file.error);
  const bytes=Buffer.from(await file.data.arrayBuffer());assert.deepEqual(gunzipSync(bytes),original);
  report.file={originalBytes:original.length,storedBytes:bytes.length,sourceSha256:createHash('sha256').update(original).digest('hex')};
  check('serverCompressionAndExactPrivateDownload');
  const anonymous=await client().storage.from('cer-evidence').download(uploaded.path);assert.ok(anonymous.error);
  assert.ok((await restricted.storage.from('cer-evidence').download(uploaded.path)).error);
  check('privateStorageAndModuleIsolation');
  stage='record';
  const record={kind:'record',data:{id:state.recordId,module,equipmentId:state.equipmentId,taskId:state.taskId,date,scheduledFor:date,userId:state.accounts[0].id,result:'ok',values:{work:'Carga técnica de prueba',reading:'220'},notes:'PRUEBA conservada. No usar como mantenimiento real.',photos:[{id:'qa-file',name:'informe-prueba.txt',type:uploaded.mime,storagePath:uploaded.path,compression:uploaded.compression}]}};
  const before=await workspace(nurse),operation=randomUUID();
  assert.ifError((await apply(nurse,[record],before.serverRevision,operation)).error);
  assert.ifError((await apply(nurse,[record],before.serverRevision,operation)).error);
  let saved=await workspace(nurse);assert.equal(saved.records.filter(item=>item.id===state.recordId).length,1);
  assert.equal(saved.records.find(item=>item.id===state.recordId).userId,state.accounts[1].id);
  assert.equal(saved.tasks.find(item=>item.id===state.taskId).active,false);
  const second=client();assert.ifError((await second.auth.signInWithPassword({email:state.accounts[1].email,password:state.accounts[1].password})).error);
  assert.equal((await workspace(second)).records.find(item=>item.id===state.recordId).photos[0].storagePath,uploaded.path);
  check('authorshipIdempotencyAndCrossSessionPersistence');
  stage='correction';
  const correction={...record,data:{...record.data,id:state.correctionId,supersedesId:state.recordId,values:{work:'Corrección técnica',reading:'221'}}};
  assert.match((await apply(other,[correction])).error?.message??'',/RECORD_FORBIDDEN/);
  assert.ifError((await apply(nurse,[correction])).error);
  saved=await workspace(nurse);assert.equal(saved.records.find(item=>item.id===state.recordId).status,'superseded');
  assert.equal(saved.records.find(item=>item.id===state.correctionId).values.reading,'221');
  check('ownCorrectionAndForeignRecordDenied');
  stage='void-and-reopen';
  const voidCommand={kind:'void',data:{id:state.correctionId,voidReason:'Prueba de anulación para verificar reapertura.'}};
  assert.match((await apply(other,[voidCommand])).error?.message??'',/RECORD_FORBIDDEN/);
  assert.ifError((await apply(nurse,[voidCommand])).error);
  saved=await workspace(nurse);assert.deepEqual(saved.tasks.find(item=>item.id===state.taskId).reopenedDates,[date]);
  assert.ifError((await apply(nurse,[{...record,data:{...record.data,id:state.redoId,values:{work:'Control técnico rehecho',reading:'222'}}}])).error);
  saved=await workspace(nurse);assert.deepEqual(saved.tasks.find(item=>item.id===state.taskId).reopenedDates,[]);
  assert.equal(saved.records.find(item=>item.id===state.correctionId).status,'voided');
  check('voidReopensAndRedoClosesSingleControl');
  stage='concurrent-writes';
  const revision=saved.serverRevision;
  const race=async suffix=>fetch(env.VITE_SUPABASE_URL+'/rest/v1/rpc/cer_apply_changes',{method:'POST',headers:{apikey:env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({p_operation_id:randomUUID(),p_expected_revision:revision,p_commands:[{...record,data:{...record.data,id:prefix+'-race-'+suffix,taskId:undefined,scheduledFor:undefined,photos:[]},duplicateApproved:true}]}),signal:AbortSignal.timeout(30000)});
  const responses=await Promise.all([race('a'),race('b')]);assert.equal(responses.filter(response=>response.ok).length,1);assert.equal(responses.filter(response=>response.status===409).length,1);
  check('concurrentWritesPreventOverwrite');
  assert.ok((await nurse.from('cer_records').delete().eq('id',state.recordId)).error); // Denied API check; no deletion occurs.
  check('noDirectRecordDeletion');
  stage='signout';assert.ifError((await second.auth.signOut()).error);assert.ok((await second.rpc('cer_workspace')).error);check('signoutAndAnonymousDenied');
  report.result='OK';
}catch(error){report.result='FAIL';report.failedStage=stage;report.message=error instanceof Error?error.message:'Fallo de verificación';process.exitCode=1;}
finally{
  persist();mkdirSync('docs/evidence',{recursive:true});
  writeFileSync('docs/evidence/activation-live-2026-11-26.json',JSON.stringify(report,null,2)+'\n');
  writeFileSync(privateDir+'/latest-qa-path.txt',privatePath,{mode:0o600});
  console.log(JSON.stringify(report,null,2));
}
