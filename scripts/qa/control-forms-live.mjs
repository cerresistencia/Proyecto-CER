// Prueba remota con cuentas y entidades temporales únicas. Nunca envía correos.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {loadEnv} from 'vite';
import {createClient} from '@supabase/supabase-js';
if(!process.argv.includes('--run'))throw Error('Se requiere --run para el ensayo remoto autorizado.');
const project='pnqsvmtmkceznoswpgfz',env=loadEnv('development',process.cwd(),'VITE_');
assert.equal(new URL(env.VITE_SUPABASE_URL).hostname,project+'.supabase.co');
const cli='./node_modules/.bin/supabase';
const run=args=>execFileSync(cli,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000});
const sql=q=>JSON.parse(run(['db','query','--linked',q])).rows;
const keys=JSON.parse(run(['projects','api-keys','--project-ref',project,'--reveal','--output','json']));
const secret=(keys.find(k=>k.type==='secret')??keys.find(k=>k.name==='service_role'))?.api_key;
assert.ok(secret,'Se necesita acceso administrativo de CER.');
const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(45000)})}};
const infra=createClient(env.VITE_SUPABASE_URL,secret,options);
const nonce=randomUUID(),prefix='qa-forms-'+nonce,mod='custom-'+randomUUID(),accounts=[],sessions=[];
const report={project,executedAt:new Date().toISOString(),checks:{},result:'RUNNING'};
const check=(name)=>{report.checks[name]=true;console.log('PASS',name);};
const ws=async c=>{const r=await c.rpc('cer_workspace');assert.ifError(r.error);return r.data;};
const apply=async(c,commands,revision)=>{
 const bound=[];
 for(const command of commands){
  if(command.kind==='record' && !command.data.supersedesId && !command.data.executionId){
   const started=await c.rpc('cer_begin_control',{p_form_id:command.data.formId,p_task_id:command.data.taskId??null,p_scheduled_for:command.data.scheduledFor??null});
   if(started.error)return started;
   bound.push({...command,data:{...command.data,executionId:started.data.id}});
  }else bound.push(command);
 }
 return c.rpc('cer_apply_changes',{p_operation_id:randomUUID(),p_expected_revision:revision??(await ws(c)).serverRevision,p_commands:bound});
};
const ok=async(c,commands)=>assert.ifError((await apply(c,commands)).error);
const fields=[{title:'Control',fields:[{id:'state',label:'Estado QA',type:'check'}]}];
const form=(suffix,frequency)=>({kind:'form',data:{id:prefix+suffix,module:mod,name:suffix,frequency,defined:true,sections:fields}});
const task=(suffix,formId,ids,extra={})=>({kind:'task',data:{id:prefix+suffix,module:mod,formId,assignedToIds:ids,frequency:'Única',due:'2026-12-15',title:'Control QA '+suffix,active:true,notes:'',...extra}});
const record=(suffix,formId,extra={})=>({kind:'record',data:{id:prefix+suffix,module:mod,formId,date:'2026-12-15',values:{state:'OK'},result:'ok',notes:'Prueba temporal',photos:[],...extra}});
let browser;
try{
 const before=sql("select jsonb_build_object('profiles',(select count(*) from cer_profiles),'records',(select count(*) from cer_records),'tasks',(select count(*) from cer_tasks),'modules',(select count(*) from cer_modules),'files',(select count(*) from storage.objects)) counts")[0].counts;report.before=before;
 for(const role of ['Administrador','Supervisor','Enfermero','Enfermero']){
  const email=`${prefix}-${accounts.length}@example.com`,password=randomUUID()+randomUUID();
  const r=await infra.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(r.error);
  const id=r.data.user.id;accounts.push({id,email,password,role});
  sql(`insert into cer_profiles(id,email,name,role,modules,active) values('${id}','${email}','PRUEBA ${prefix} ${role}','${role}','{}',true)`);
  const c=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,options);sessions.push(c);
  assert.ifError((await c.auth.signInWithPassword({email,password})).error);
 }
 const [admin,supervisor,nurse,nurse2]=sessions;check('loginThreeRoles');
 await ok(supervisor,[{kind:'module',data:{id:mod,name:'PRUEBA '+prefix,description:'Temporal QA',frequency:'Diaria'}},form('-daily','Diaria'),form('-weekly','Semanal')]);
 check('supervisorCreatesModuleAndIndependentForms');
 const shared=task('-shared',prefix+'-weekly',[accounts[2].id,accounts[3].id]);
 assert.match((await apply(supervisor,[shared])).error?.message??'',/ASSIGNMENT_ADMIN_REQUIRED/);
 assert.match((await apply(supervisor,[{kind:'profile',data:{id:accounts[2].id,name:'No permitido',role:'Supervisor',modules:[],active:true}}])).error?.message??'',/ADMIN_REQUIRED/);
 await ok(supervisor,[task('-draft',prefix+'-daily',[],{active:false,awaitingAssignment:true})]);
 await ok(admin,[shared,task('-single',prefix+'-daily',[accounts[2].id])]);
 check('assignmentExclusiveToAdminAndSupervisorDraft');
 assert.match((await apply(nurse,[shared])).error?.message??'',/SUPERVISOR_REQUIRED/);
 assert.ok((await nurse.from('cer_profiles').update({role:'Administrador'}).eq('id',accounts[2].id)).error);
 assert.equal((await ws(nurse)).forms.filter(f=>f.module===mod).length,2);
 assert.ok(!(await ws(nurse)).tasks.some(t=>t.id===prefix+'-draft'));
 check('nurseRpcAndRlsRestrictions');
 const revision=(await ws(nurse)).serverRevision;
 const races=await Promise.all([apply(nurse,[record('-race1',prefix+'-weekly',{taskId:shared.data.id,scheduledFor:'2026-12-15'})],revision),apply(nurse2,[record('-race2',prefix+'-weekly',{taskId:shared.data.id,scheduledFor:'2026-12-15'})],revision)]);
 assert.equal(races.filter(r=>!r.error).length,1);assert.match(races.find(r=>r.error).error.message,/VERSION_CONFLICT/);
 let sharedRows=(await ws(admin)).records.filter(r=>r.taskId===shared.data.id&&r.status==='active');assert.equal(sharedRows.length,1);assert.ok(accounts.slice(2).some(a=>a.id===sharedRows[0].userId));
 const winning=sharedRows[0];check('concurrentHttpRequestsOneRecordAndRealAuthor');
 await ok(nurse,[record('-daily-done',prefix+'-daily',{taskId:prefix+'-single',scheduledFor:'2026-12-15'})]);
 const session=(await nurse.auth.getSession()).data.session;
 const renewed=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,options);sessions.push(renewed);assert.ifError((await renewed.auth.setSession(session)).error);
 assert.ok((await ws(renewed)).records.some(r=>r.id===prefix+'-daily-done'));check('dailyWeeklyAndCrossSessionPersistence');
 await ok(supervisor,[{kind:'form',data:{...form('-daily','Diaria').data,sections:[{title:'Nuevo',fields:[{id:'text',label:'Nuevo',type:'text'}]}]}}]);
 assert.equal((await ws(admin)).records.find(r=>r.id===prefix+'-daily-done').formDefinition.sections[0].fields[0].id,'state');check('historicalSnapshotPreserved');
 // Verifica ambas funciones desplegadas, incluyendo almacenamiento privado.
 const auth=(await nurse.auth.getSession()).data.session.access_token;
 const headers={apikey:env.VITE_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+auth,Origin:'https://proyecto-cer.vercel.app'};
 const denied=await fetch(env.VITE_SUPABASE_URL+'/functions/v1/cer-invite',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'});assert.equal(denied.status,403);check('edgeInvitationRejectsNurse');
 const upload=new FormData();upload.set('module',mod);upload.set('operationId',randomUUID());upload.set('photoId',randomUUID());upload.set('file',new Blob(['QA archivo temporal'],{type:'text/plain'}),'qa.txt');
 const uploaded=await fetch(env.VITE_SUPABASE_URL+'/functions/v1/cer-evidence',{method:'POST',headers,body:upload});const file=await uploaded.json();assert.equal(uploaded.status,200,JSON.stringify(file));
 report.uploadedPath=file.storagePath??file.path;assert.ok(report.uploadedPath,'La carga debe devolver una ruta privada.');
 const download=await nurse.storage.from('cer-evidence').download(report.uploadedPath);assert.ifError(download.error);check('edgeFileUploadAndPrivateDownload');
 if(process.env.QA_URL){
  const {chromium}=await import(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  report.browser=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(process.env.QA_URL);await page.getByLabel(/Correo/).fill(accounts[0].email);await page.getByLabel(/^Contraseña/).fill(accounts[0].password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();
   await page.getByRole('heading',{name:'Módulos de control'}).waitFor();await page.reload();await page.getByRole('heading',{name:'Módulos de control'}).waitFor();
   if(viewport.width<600)await page.getByRole('button',{name:/menú/i}).first().click();await page.getByRole('link',{name:'Administración',exact:true}).click();await page.getByRole('link',{name:'Módulos',exact:true}).click();await page.getByText('PRUEBA '+prefix,{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);report.browser.push({viewport,login:true,reload:true,realModuleVisible:true,consoleErrors:0});await context.close();
  }
  check('publishedBrowserDesktopMobileWithSupabase');
 }
 await ok(nurse,[{kind:'void',data:{id:prefix+'-daily-done',voidReason:'Eliminación enfermero durante QA'}}]);
 await ok(supervisor,[{kind:'void',data:{id:winning.id,voidReason:'Eliminación supervisor durante QA'}}]);
 await ok(supervisor,[{kind:'archive-task',data:{id:shared.data.id,reason:'Archivo durante QA remota'}},{kind:'archive-form',data:{id:prefix+'-weekly',reason:'Archivo durante QA remota'}},{kind:'archive-module',data:{id:mod,reason:'Archivo durante QA remota'}}]);
 const archived=await ws(admin);assert.equal(archived.records.filter(r=>r.module===mod&&r.status==='voided').length,2);assert.ok(archived.auditEvents.some(e=>e.entityId===winning.id&&e.action==='record.voided'));check('nurseSupervisorDeletionAndAuditableArchive');
 assert.equal(sql("select count(*)::int n from cer_profiles where email='cerresistencia@gmail.com' and active and role='Administrador' and owner_protected")[0].n,1);check('ownerAccessPreserved');
 report.result='PASS';
}catch(error){report.result='FAIL';report.error=error.message;console.error(error.message);process.exitCode=1;}
finally{
 await browser?.close();
 for(const c of sessions)await c.auth.signOut().catch(()=>{});
 try{
  if(report.uploadedPath){const r=await infra.storage.from('cer-evidence').remove([report.uploadedPath]);assert.ifError(r.error);}
  sql(`begin; delete from cer_private.control_executions where actor_id in (${accounts.map(a=>"'"+a.id+"'").join(',')||'null'}); delete from cer_attachments where record_id like '${prefix}%'; delete from cer_records where id like '${prefix}%'; delete from cer_tasks where id like '${prefix}%'; delete from cer_forms where module='${mod}'; delete from cer_audit_events where entity_id like '${prefix}%' or entity_id='${mod}'${accounts.length?' or actor_id in ('+accounts.map(a=>"'"+a.id+"'").join(',')+')':''}; delete from cer_modules where id='${mod}'; delete from cer_private.operations where actor_id in (${accounts.map(a=>"'"+a.id+"'").join(',')||'null'}); delete from cer_profiles where id in (${accounts.map(a=>"'"+a.id+"'").join(',')||'null'}); commit;`);
  for(const a of accounts)assert.ifError((await infra.auth.admin.deleteUser(a.id)).error);
  const after=sql("select jsonb_build_object('profiles',(select count(*) from cer_profiles),'records',(select count(*) from cer_records),'tasks',(select count(*) from cer_tasks),'modules',(select count(*) from cer_modules),'files',(select count(*) from storage.objects)) counts")[0].counts;report.after=after;assert.deepEqual(after,report.before);report.checks.temporaryDataRemoved=true;
 }catch(error){report.result='FAIL';report.cleanupError=error.message;process.exitCode=1;}
 writeFileSync('docs/evidence/control-forms-live-2026-12-16.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
