import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',nurse='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000003';
let db,oldSnapshot;
const fields=id=>[{title:'Control',fields:[{id,label:id,type:'check'}]}];
const form=(id)=>({kind:'form',data:{id,module:'generator',name:id,frequency:'Diaria',defined:true,sections:fields(id)}});
const task=(id,formId,frequency='Única',ids=[nurse])=>({kind:'task',data:{id,module:'generator',formId,title:id,assignedToIds:ids,frequency,due:'2026-01-31',active:true,scheduleBasis:'planned',notes:''}});
async function asUser(actor,sql,params=[]){await db.exec('begin;set local role authenticated;');try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);const r=await db.query(sql,params);await db.exec('commit');return r.rows;}catch(e){await db.exec('rollback');throw e;}}
const revision=async()=>Number((await db.query('select revision from cer_settings')).rows[0].revision);
const apply=async(actor,commands,options={})=>asUser(actor,'select cer_apply_changes($1,$2,$3::jsonb) revision',[options.op??crypto.randomUUID(),options.revision??await revision(),JSON.stringify(commands)]);
const begin=async(actor,formId,taskId=null,date=null)=>(await asUser(actor,'select cer_begin_control($1,$2,$3::date) execution',[formId,taskId,date]))[0].execution;
const record=(id,e,extra={})=>({kind:'record',data:{id,module:e.module,formId:e.formId,taskId:e.taskId,scheduledFor:e.scheduledFor,executionId:e.id,date:'2026-01-31',result:'ok',values:{[e.formId]:'OK'},notes:'',photos:[],...extra}});
before(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
 const dir=new URL('../supabase/migrations/',import.meta.url),names=(await readdir(dir)).filter(n=>n.endsWith('.sql')).sort();
 for(const name of names){
  if(name.startsWith('20261102194118'))await db.exec('create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$begin end$$;');
  if(name.startsWith('20261216221205')){
   await db.query('insert into auth.users values($1,$2),($3,$4),($5,$6)',[admin,'admin@example.test',nurse,'nurse@example.test',other,'other@example.test']);
   await db.query("insert into cer_profiles(id,name,email,role,modules,active) values($1,'Admin','admin@example.test','Administrador','{}',true),($2,'Nurse','nurse@example.test','Enfermero',array['generator'],true),($3,'Other','other@example.test','Enfermero',array['generator'],true)",[admin,nurse,other]);
   await apply(admin,[form('historical')]);
   await apply(admin,[{kind:'record',data:{id:'historical-record',module:'generator',formId:'historical',date:'2026-01-01',result:'ok',values:{historical:'OK'},notes:'',photos:[]}}]);
   oldSnapshot=(await db.query("select row_to_json(r) data from cer_records r where id='historical-record'")).rows[0].data;
  }
  await db.exec(await readFile(new URL(name,dir),'utf8'));
 }
 await apply(admin,[form('daily'),form('weekly'),form('monthly'),task('daily-task','daily','Diaria'),task('weekly-task','weekly','Semanal',[nurse,other]),task('monthly-task','monthly','Mensual'),task('unrecorded-task','daily')]);
});
after(async()=>{await db?.close();});
test('la migración preserva exactamente el registro anterior y su definición',async()=>{
 assert.deepEqual((await db.query("select row_to_json(r) data from cer_records r where id='historical-record'")).rows[0].data,oldSnapshot);
});
test('abrir fija el formulario y la instancia, valida permisos y rechaza combinaciones incorrectas',async()=>{
 const e=await begin(nurse,'weekly','weekly-task','2026-01-31');assert.equal(e.formId,'weekly');assert.equal(e.scheduledFor,'2026-01-31');
 await assert.rejects(()=>begin(nurse,'daily','weekly-task','2026-01-31'),/EXECUTION_MISMATCH/);
 await assert.rejects(()=>begin(other,'daily','daily-task','2026-01-31'),/TASK_FORBIDDEN/);
 await assert.rejects(()=>begin(nurse,'weekly','weekly-task','2026-02-07'),/INVALID_SCHEDULE/);
 await assert.rejects(()=>begin(nurse,'daily',null,'2026-01-31'),/INVALID_SCHEDULE/);
});
test('la API rechaza cambiar módulo, formulario, tarea, instancia o usuario del contexto',async()=>{
 const e=await begin(nurse,'daily','daily-task','2026-01-31');
 for(const patch of [{module:'loop'},{formId:'weekly'},{taskId:'weekly-task'},{taskId:null,scheduledFor:null},{scheduledFor:'2026-02-01'},{executionId:crypto.randomUUID()},{executionId:null}])await assert.rejects(()=>apply(nurse,[record('forged',e,patch)]),/EXECUTION_MISMATCH|EXECUTION_INVALID|EXECUTION_REQUIRED/);
 await assert.rejects(()=>apply(other,[record('stolen',e)]),/EXECUTION_INVALID/);
 await assert.rejects(()=>asUser(nurse,'select * from cer_private.control_executions'),/permission denied/);
 await assert.rejects(()=>asUser(nurse,"select cer_private.apply_changes_without_execution_context(gen_random_uuid(),0,'[]')"),/permission denied/);
});
test('diario completa exclusivamente la instancia elegida y conserva idempotencia',async()=>{
 const e=await begin(nurse,'daily','daily-task','2026-01-31'),op=crypto.randomUUID(),rev=await revision(),cmd=record('daily-done',e);
 const a=await apply(nurse,[cmd],{op,revision:rev});const b=await apply(nurse,[cmd],{op,revision:rev});assert.deepEqual(a,b);
 assert.equal((await db.query("select due::text from cer_tasks where id='daily-task'")).rows[0].due,'2026-02-01');
 for(const id of ['weekly-task','monthly-task'])assert.equal((await db.query('select due::text from cer_tasks where id=$1',[id])).rows[0].due,'2026-01-31');
 await assert.rejects(()=>apply(nurse,[record('reuse',e)]),/EXECUTION_INVALID/);
});
test('varios responsables comparten una instancia semanal sin duplicarla',async()=>{
 const a=await begin(nurse,'weekly','weekly-task','2026-01-31'),b=await begin(other,'weekly','weekly-task','2026-01-31'),rev=await revision();
 await apply(nurse,[record('weekly-done',a)],{revision:rev});
 await assert.rejects(()=>apply(other,[record('weekly-duplicate',b)],{revision:rev}),/VERSION_CONFLICT|CONTROL_ALREADY_RECORDED/);
 const rows=(await db.query("select user_id from cer_records where task_id='weekly-task' and status='active'")).rows;assert.equal(rows.length,1);assert.equal(rows[0].user_id,nurse);
 assert.equal((await db.query("select due::text from cer_tasks where id='weekly-task'")).rows[0].due,'2026-02-07');
});
test('mensual abre su propio formulario y avanza solo su programación',async()=>{
 const e=await begin(nurse,'monthly','monthly-task','2026-01-31');await apply(nurse,[record('monthly-done',e)]);
 assert.equal((await db.query("select due::text from cer_tasks where id='monthly-task'")).rows[0].due,'2026-02-28');
 assert.equal((await db.query("select form_definition->>'formName' name from cer_records where id='monthly-done'")).rows[0].name,'monthly');
});
test('fuera de programación no se asocia a tareas ni admite una instancia inyectada',async()=>{
 const e=await begin(nurse,'daily');assert.equal(e.taskId,null);assert.equal(e.scheduledFor,null);
 await assert.rejects(()=>apply(nurse,[record('injected',e,{taskId:'daily-task',scheduledFor:'2026-02-01'})]),/EXECUTION_MISMATCH/);
 const before=(await db.query('select id,due,data from cer_tasks order by id')).rows;
 await apply(nurse,[record('unscheduled',e,{date:'2026-01-30'})]);
 assert.deepEqual((await db.query('select id,due,data from cer_tasks order by id')).rows,before);
});
test('la programación conserva su formulario incluso sin registros y las rectificaciones su instancia',async()=>{
 await assert.rejects(()=>apply(admin,[{...task('unrecorded-task','weekly')}]),/TASK_FORM_LOCKED/);
 await apply(admin,[{...form('historical'),data:{...form('historical').data,sections:fields('changed')}}]);
 const source=(await db.query("select * from cer_records where id='historical-record'")).rows[0];
 const cmd={kind:'record',data:{id:'corrected',module:source.module,formId:source.form_id,taskId:null,scheduledFor:null,supersedesId:source.id,date:'2026-01-01',result:'ok',values:{historical:'OK'},notes:'Corrección histórica',photos:[]}};
 await assert.rejects(()=>apply(admin,[{...cmd,data:{...cmd.data,scheduledFor:'2026-01-01'}}]),/EXECUTION_MISMATCH/);
 await apply(admin,[cmd]);assert.deepEqual((await db.query("select form_definition from cer_records where id='corrected'")).rows[0].form_definition,source.form_definition);
});

test('un formulario modificado o contexto vencido no guarda respuestas bajo otra definición',async()=>{
 const e=await begin(nurse,'daily');
 await apply(admin,[{...form('daily'),data:{...form('daily').data,sections:fields('new-daily')}}]);
 await assert.rejects(()=>apply(nurse,[record('stale-form',e,{date:'2026-01-29'})]),/EXECUTION_FORM_CHANGED/);
 const fresh=await begin(nurse,'daily');
 await db.query("update cer_private.control_executions set expires_at=now()-interval '1 minute' where id=$1",[fresh.id]);
 await assert.rejects(()=>apply(nurse,[record('expired',fresh)]),/EXECUTION_INVALID/);
});
