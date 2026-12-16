// Prueba de ejecución contra Supabase real. Crea y limpia exclusivamente fixtures únicas.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {loadEnv} from 'vite';
import {createClient} from '@supabase/supabase-js';
if(!process.argv.includes('--run'))throw Error('Requiere --run y autorización de pruebas remotas.');
const project='pnqsvmtmkceznoswpgfz',env=loadEnv('development',process.cwd(),'VITE_');
assert.equal(new URL(env.VITE_SUPABASE_URL).hostname,project+'.supabase.co');
assert.equal(readFileSync('supabase/.temp/project-ref','utf8').trim(),project);
const run=args=>execFileSync('./node_modules/.bin/supabase',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000});
const sql=q=>{try{return JSON.parse(run(['db','query','--linked',q])).rows;}catch(e){let message='No se confirmó la consulta SQL.';try{const result=JSON.parse(String(e.stdout));message=result.error?.message??message;}catch{}throw Error(message);}};
const keys=JSON.parse(run(['projects','api-keys','--project-ref',project,'--reveal','--output','json']));
const key=(keys.find(k=>k.type==='secret')??keys.find(k=>k.name==='service_role'))?.api_key;assert.ok(key);
const options={auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(45000)})}};
const infra=createClient(env.VITE_SUPABASE_URL,key,options),accounts=[],clients=[];
const mod='custom-'+randomUUID(),prefix='qa-bound-'+randomUUID(),short=prefix.slice(-8),report={project,executedAt:new Date().toISOString(),checks:{},result:'RUNNING'},checks=report.checks;
let browser;
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Cordoba',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(t=>parts.find(p=>p.type===t).value).join('-');};
const day=today(),prior=n=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const check=name=>{checks[name]=true;console.log('PASS',name);};
const counts=()=>sql("select jsonb_build_object('profiles',(select count(*) from cer_profiles),'authUsers',(select count(*) from auth.users),'modules',(select count(*) from cer_modules),'forms',(select count(*) from cer_forms),'tasks',(select count(*) from cer_tasks),'records',(select count(*) from cer_records),'files',(select count(*) from storage.objects)) counts")[0].counts;
const workspace=async c=>{const r=await c.rpc('cer_workspace');assert.ifError(r.error);return r.data;};
const apply=async(c,commands,revision)=>(await c.rpc('cer_apply_changes',{p_operation_id:randomUUID(),p_expected_revision:revision??(await workspace(c)).serverRevision,p_commands:commands}));
const begin=async(c,formId,taskId=null,date=null)=>{const r=await c.rpc('cer_begin_control',{p_form_id:formId,p_task_id:taskId,p_scheduled_for:date});assert.ifError(r.error);return r.data;};
const formId=type=>prefix+'-'+type;
const taskId=suffix=>prefix+'-'+suffix;
const task=(suffix,type,frequency='Única')=>({kind:'task',data:{id:taskId(suffix),module:mod,formId:formId(type),title:'QA '+suffix+' '+short,assignedToIds:[accounts[1].id,accounts[2].id],frequency,due:day,scheduleBasis:'planned',active:true,notes:''}});
const record=(suffix,e,extra={})=>({kind:'record',data:{id:prefix+suffix,executionId:e.id,module:e.module,formId:e.formId,taskId:e.taskId,scheduledFor:e.scheduledFor,date:day,result:'ok',values:{[e.formId.split('-').at(-1)]:'OK'},notes:'Prueba técnica temporal',photos:[],...extra}});
const dates=ws=>Object.fromEntries(ws.tasks.filter(t=>t.module===mod).map(t=>[t.id,t.due]));
try{
 report.before=counts();
 for(const role of ['Administrador','Enfermero','Enfermero']){
  const email=`${prefix}-${accounts.length}@example.com`,password=randomUUID()+randomUUID();
  const u=await infra.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(u.error);const id=u.data.user.id;accounts.push({id,email,password,role});
  sql(`insert into cer_profiles(id,email,name,role,modules,active) values('${id}','${email}','PRUEBA ${prefix}','${role}','{}',true)`);
  const c=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,options);clients.push(c);assert.ifError((await c.auth.signInWithPassword({email,password})).error);
 }
 const [admin,nurse,other]=clients;
 const moduleCmd={kind:'module',data:{id:mod,name:'PRUEBA ejecución '+short,description:'QA temporal',frequency:'Diaria'}};
 const forms=['daily','weekly','monthly'].map((type,i)=>({kind:'form',data:{id:formId(type),module:mod,name:type+' '+short,frequency:['Diaria','Semanal','Mensual'][i],defined:true,sections:[{title:'Verificaciones '+type,fields:[{id:type,label:'Verificación '+type,type:'check'}]}]}}));
 assert.ifError((await apply(admin,[moduleCmd,...forms,task('api-daily','daily','Diaria'),task('api-shared','weekly','Semanal'),task('api-untouched','monthly','Mensual'),...['1440','390'].flatMap(v=>['daily','weekly','monthly'].map((type,i)=>task(v+'-'+type,type,['Diaria','Semanal','Mensual'][i])))])).error);
 check('independentFormsAndThreeFrequencies');
 const e=await begin(nurse,formId('daily'),taskId('api-daily'),day);
 for(const patch of [{module:'general'},{formId:formId('weekly')},{taskId:taskId('api-shared')},{scheduledFor:prior(1)},{taskId:null,scheduledFor:null},{executionId:randomUUID()},{executionId:null}])assert.match((await apply(nurse,[record('-forged',e,patch)])).error?.message??'',/EXECUTION_MISMATCH|EXECUTION_INVALID|EXECUTION_REQUIRED/);
 assert.match((await apply(other,[record('-stolen',e)])).error?.message??'',/EXECUTION_INVALID/);
 assert.ok((await nurse.rpc('cer_begin_control',{p_form_id:formId('weekly'),p_task_id:taskId('api-daily'),p_scheduled_for:day})).error);
 check('apiRejectsAssociationAndActorManipulation');
 const beforeDates=dates(await workspace(admin));assert.ifError((await apply(nurse,[record('-api-daily',e)])).error);
 const afterDaily=await workspace(admin);assert.notEqual(afterDaily.tasks.find(t=>t.id===taskId('api-daily')).due,day);
 for(const [id,due] of Object.entries(beforeDates))if(id!==taskId('api-daily'))assert.equal(afterDaily.tasks.find(t=>t.id===id).due,due);
 check('onlySelectedInstanceAdvances');
 const a=await begin(nurse,formId('weekly'),taskId('api-shared'),day),b=await begin(other,formId('weekly'),taskId('api-shared'),day),rev=(await workspace(nurse)).serverRevision;
 const races=await Promise.all([apply(nurse,[record('-race-a',a)],rev),apply(other,[record('-race-b',b)],rev)]);assert.equal(races.filter(r=>!r.error).length,1);assert.match(races.find(r=>r.error).error.message,/VERSION_CONFLICT|CONTROL_ALREADY_RECORDED/);
 const shared=(await workspace(admin)).records.filter(r=>r.taskId===taskId('api-shared')&&r.status==='active');assert.equal(shared.length,1);assert.ok(accounts.slice(1).some(a=>a.id===shared[0].userId));check('multipleAssigneesAndConcurrentHttpRequests');
 const unplanned=await begin(nurse,formId('monthly'));const state=dates(await workspace(admin));assert.equal(unplanned.taskId,null);
 assert.ifError((await apply(nurse,[record('-unplanned-api',unplanned,{date:prior(3)})])).error);assert.deepEqual(dates(await workspace(admin)),state);check('unscheduledDoesNotAdvanceAnyTask');
 if(!process.env.QA_URL)throw Error('Falta QA_URL para verificar el navegador real.');
 const {chromium}=await import(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 mkdirSync('output/playwright/bound-execution',{recursive:true});report.browser=[];
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.QA_URL);await page.getByLabel(/Correo electrónico/).fill(accounts[1].email);await page.getByLabel(/^Contraseña/).fill(accounts[1].password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('heading',{name:'Módulos de control'}).waitFor();
  if(viewport.width<600)await page.getByRole('button',{name:/menú/i}).first().click();await page.getByRole('link',{name:'Planificación',exact:true}).first().click();
  for(const type of ['daily','weekly','monthly']){
   const suffix=viewport.width+'-'+type,expected=task(suffix,type).data;
   await page.getByRole('button',{name:'Realizar '+expected.title,exact:true}).click();const dialog=page.getByRole('dialog');
   await dialog.getByRole('group',{name:'Verificación '+type,exact:true}).waitFor();
   for(const label of [/^Módulo/,/^Formulario/,/^Tarea programada/])assert.equal(await dialog.getByLabel(label).count(),0);
   for(const wrong of ['daily','weekly','monthly'].filter(t=>t!==type))assert.equal(await dialog.getByRole('group',{name:'Verificación '+wrong,exact:true}).count(),0);
   if(type==='weekly')await page.screenshot({animations:'disabled',path:`output/playwright/bound-execution/live-${viewport.width}.png`});
   await dialog.getByRole('button',{name:'OK',exact:true}).click();await dialog.getByRole('button',{name:'Guardar control',exact:true}).click();await dialog.waitFor({state:'hidden'});
   const stored=(await workspace(admin)).records.filter(r=>r.taskId===expected.id&&r.status==='active');assert.equal(stored.length,1);assert.equal(stored[0].formId,expected.formId);assert.equal(stored[0].scheduledFor,day);assert.equal(stored[0].userId,accounts[1].id);assert.equal(stored[0].formDefinition.sections[0].fields[0].id,type);
  }
  if(viewport.width<600)await page.getByRole('button',{name:/menú/i}).first().click();await page.getByRole('link',{name:'Inicio',exact:true}).first().click();
  await page.locator('article').filter({has:page.getByRole('heading',{name:'PRUEBA ejecución '+short,exact:true})}).getByRole('button',{name:'Nuevo control',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'daily '+short,exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByText(/Fuera de programación/).first().waitFor();
  assert.equal(await dialog.getByLabel(/^Tarea programada/).count(),0);const previous=dates(await workspace(admin));await dialog.getByLabel(/Fecha del control/).fill(prior(viewport.width===1440?1:2));await dialog.getByRole('button',{name:'OK',exact:true}).click();await dialog.getByRole('button',{name:'Guardar control',exact:true}).click();await dialog.waitFor({state:'hidden'});assert.deepEqual(dates(await workspace(admin)),previous);
  await page.reload();await page.getByRole('heading',{name:'Módulos de control'}).waitFor();if(viewport.width<600)await page.getByRole('button',{name:/menú/i}).first().click();await page.getByRole('link',{name:'Historial',exact:true}).first().click();await page.getByText('weekly '+short,{exact:true}).first().waitFor();
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.browser.push({viewport,frequencies:['Diaria','Semanal','Mensual'],immutableExecution:true,correctInstances:true,unscheduled:true,reload:true,consoleErrors:0});await context.close();console.log('PASS browser',viewport.width);
 }
 check('desktopMobileCorrectFormsAndPersistence');report.result='PASS';
}catch(e){report.result='FAIL';report.error=e.message;process.exitCode=1;console.error(e.message);}
finally{
 await browser?.close();for(const c of clients)await c.auth.signOut().catch(()=>{});
 try{
  const ids=accounts.map(a=>"'"+a.id+"'").join(',')||'null';
  sql(`begin;delete from cer_private.control_executions where actor_id in (${ids});delete from cer_attachments where record_id in (select id from cer_records where module='${mod}' and user_id in (${ids}));delete from cer_records where module='${mod}' and user_id in (${ids});delete from cer_tasks where id like '${prefix}%';delete from cer_forms where module='${mod}';delete from cer_audit_events where module='${mod}' or actor_id in (${ids});delete from cer_modules where id='${mod}';delete from cer_private.operations where actor_id in (${ids});delete from cer_profiles where id in (${ids});commit;`);
  for(const a of accounts)assert.ifError((await infra.auth.admin.deleteUser(a.id)).error);report.after=counts();assert.deepEqual(report.after,report.before);checks.fixturesCleanedAndExistingDataPreserved=true;
 }catch(e){report.cleanupError=e.message;report.result='FAIL';process.exitCode=1;}
 writeFileSync('docs/evidence/bound-execution-live-2026-12-16.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
