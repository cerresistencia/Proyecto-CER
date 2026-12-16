import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',nurse='00000000-0000-4000-8000-000000000002',supervisor='00000000-0000-4000-8000-000000000004',inactive='00000000-0000-4000-8000-000000000003';
let db;
before(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261026194345_cer_backend.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261026194621_cer_storage.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261027034907_evidence_optimization.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261028231130_conflict_http_status.sql',import.meta.url),'utf8'));
 await db.exec("create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$begin end$$;");
 await db.exec(await readFile(new URL('../supabase/migrations/20261102194118_security_validation.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261105174159_maintenance_administration.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261125191527_client_requested_workflows.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261125192733_evidence_files_storage.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261209174109_optional_equipment_and_operational_planning.sql',import.meta.url),'utf8'));
 await db.query(`insert into auth.users values($1,'admin@example.test'),($2,'nurse@example.test'),($3,'inactive@example.test')`,[admin,nurse,inactive]);
 await db.query(`insert into cer_profiles(id,name,email,role,modules,active) values($1,'Admin','admin@example.test','Administrador','{}',true),($2,'Nurse','nurse@example.test','Enfermería',array['generator'],true),($3,'Inactive','inactive@example.test','Enfermería',array['generator'],false)`,[admin,nurse,inactive]);
 // Datos históricos creados antes de la migración.
 await apply(admin,[{kind:'equipment',data:{id:'legacy-e',module:'generator',code:'LE',name:'Histórico',location:'Sala',status:'Operativo',model:'',serial:''}}]);
 await apply(admin,[{kind:'task',data:{id:'legacy-t',module:'generator',equipmentId:'legacy-e',assignedTo:nurse,frequency:'Única',due:'2026-01-31',active:true,title:'Histórico',notes:''}}]);
 await apply(nurse,[{kind:'record',data:{id:'legacy-r',module:'generator',equipmentId:'legacy-e',taskId:'legacy-t',date:'2026-01-31',result:'ok',values:{radiator:'OK',oil:'OK',fuel:'OK',filters:'OK',battery:'OK',leaks:'OK',board:'OK',transfer:'OK',hours:'10',voltage:'13',pressure:'60',frequency:'50',tension:'220'},notes:'',photos:[]}}]);
 await db.query("insert into auth.users values($1,'supervisor@example.test')",[supervisor]);
 await db.query("insert into cer_profiles(id,name,email,role,modules,active) values($1,'Supervisor','supervisor@example.test','Supervisor',array['generator'],true)",[supervisor]);
 await db.exec(await readFile(new URL('../supabase/migrations/20261216120000_control_forms_three_roles.sql',import.meta.url),'utf8'));
});
after(async()=>{await db?.close();});
async function asUser(id,sql,params=[]){await db.exec('begin;set local role authenticated;');try{await db.query(`select set_config('request.jwt.claim.sub',$1,true)`,[id]);const result=await db.query(sql,params);await db.exec('commit');return result.rows;}catch(e){await db.exec('rollback');throw e;}}
async function apply(id,commands,{op=crypto.randomUUID(),revision}={}){if(revision===undefined)revision=(await db.query('select revision from cer_settings')).rows[0].revision;return asUser(id,'select cer_apply_changes($1,$2,$3::jsonb) as revision',[op,revision,JSON.stringify(commands)]);}
const fields=[{title:'Verificación',fields:[{id:'state',label:'Estado',type:'check'}]}];
const moduleId='custom-00000000-0000-4000-8000-000000000099';
const moduleCommand={kind:'module',data:{id:moduleId,name:'Climatización',description:'Prueba',frequency:'Mensual'}};
const form=(id,name,frequency)=>({kind:'form',data:{id,module:moduleId,name,frequency,defined:true,sections:fields}});
const task=(id,formId,ids)=>({kind:'task',data:{id,module:moduleId,formId,assignedToIds:ids,title:id,frequency:'Semanal',due:'2026-01-31',scheduleBasis:'planned',active:true,notes:''}});
const control=(id,formId,extra={})=>({kind:'record',data:{id,module:moduleId,formId,date:'2026-01-31',result:'ok',values:{state:'OK'},notes:'',photos:[],...extra}});
test('migración conserva registros, referencias legadas y aplica el rol mínimo',async()=>{
 assert.equal((await db.query('select role from cer_profiles where id=$1',[admin])).rows[0].role,'Administrador');
 assert.equal((await db.query('select role from cer_profiles where id=$1',[nurse])).rows[0].role,'Enfermero');
 const row=(await db.query("select form_id,legacy_equipment_id,form_definition from cer_records where id='legacy-r'")).rows[0];
 assert.equal(row.form_id,'legacy-generator');assert.equal(row.legacy_equipment_id,'legacy-e');assert.ok(row.form_definition.sections.length);
 await assert.rejects(()=>asUser(nurse,'select * from cer_legacy_equipment'),/permission denied/);
});
test('supervisor crea módulo, dos formularios y programaciones independientes',async()=>{
 await apply(admin,[moduleCommand,form('daily','Diario','Diaria'),form('weekly','Semanal','Semanal')]);
 await apply(admin,[task('single','daily',[nurse]),task('shared','weekly',[nurse,admin])]);
 const rows=await asUser(nurse,"select id,form_id,assigned_to_ids from cer_tasks where id in ('single','shared') order by id");
 assert.equal(rows.length,2);assert.equal(rows[0].assigned_to_ids.length,2);
 assert.equal((await asUser(nurse,"select * from cer_forms where module=$1",[moduleId])).length,2);
});
test('enfermero no administra ni programa por API o escritura directa',async()=>{
 for(const cmd of [moduleCommand,form('forbidden','No','Única'),task('forbidden','daily',[nurse]),{kind:'archive-task',data:{id:'shared',reason:'Motivo de prueba'}},{kind:'profile',data:{id:nurse,role:'Supervisor',active:true,modules:[]}}])
  await assert.rejects(()=>apply(nurse,[cmd]),/ADMIN_REQUIRED|SUPERVISOR_REQUIRED/);
 await assert.rejects(()=>asUser(nurse,"update cer_tasks set due='2026-02-01'"),/permission denied/);
});
test('una instancia compartida se completa una sola vez y registra al actor real',async()=>{
 const rev=(await db.query('select revision from cer_settings')).rows[0].revision;
 await apply(nurse,[control('shared-done','weekly',{taskId:'shared',scheduledFor:'2026-01-31',userId:admin})],{revision:rev});
 await assert.rejects(()=>apply(admin,[control('racing','weekly',{taskId:'shared',scheduledFor:'2026-01-31'})],{revision:rev}),/VERSION_CONFLICT/);
 await assert.rejects(()=>apply(admin,[control('racing','weekly',{taskId:'shared',scheduledFor:'2026-01-31'})]),/CONTROL_ALREADY_RECORDED|DUPLICATE_CONFIRMATION_REQUIRED/);
 const rows=(await db.query("select user_id,form_id from cer_records where task_id='shared' and status='active'")).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].user_id,nurse);assert.equal(rows[0].form_id,'weekly');
});
test('formularios independientes validan campos y conservan snapshots',async()=>{
 await apply(nurse,[control('daily-done','daily',{taskId:'single',scheduledFor:'2026-01-31'})]);
 await assert.rejects(()=>apply(nurse,[control('invalid','daily',{date:'2026-02-01',values:{}})]),/REQUIRED_FIELD/);
 await apply(admin,[{kind:'form',data:{...form('daily','Diario editado','Diaria').data,sections:[{title:'Otro',fields:[{id:'other',label:'Otro campo',type:'text'}]}]}}]);
 const row=(await db.query("select form_definition from cer_records where id='daily-done'")).rows[0];
 assert.equal(row.form_definition.sections[0].fields[0].id,'state');
});
test('enfermero y supervisor eliminan del historial operativo con auditoría',async()=>{
 await apply(nurse,[{kind:'void',data:{id:'daily-done',voidReason:'Corrección de prueba solicitada'}}]);
 await apply(admin,[{kind:'void',data:{id:'shared-done',voidReason:'Corrección de prueba solicitada'}}]);
 const rows=(await db.query("select status,voided_by from cer_records where id in ('daily-done','shared-done') order by id")).rows;
 assert.deepEqual(rows.map(r=>r.status),['voided','voided']);assert.deepEqual(rows.map(r=>r.voided_by),[nurse,admin]);
 assert.equal((await db.query("select count(*)::int n from cer_audit_events where action='record.voided' and entity_id in ('daily-done','shared-done')")).rows[0].n,2);
});
test('supervisor prepara y modifica programaciones sin asignar responsables',async()=>{
 const draft=task('draft','daily',[]);draft.data.active=false;draft.data.awaitingAssignment=true;
 await apply(supervisor,[draft]);
 await assert.rejects(()=>apply(supervisor,[task('forged','daily',[nurse])]),/ASSIGNMENT_ADMIN_REQUIRED/);
 const existing=(await db.query("select data from cer_tasks where id='single'")).rows[0].data;
 await assert.rejects(()=>apply(supervisor,[{kind:'task',data:{...existing,assignedToIds:[supervisor]}}]),/ASSIGNMENT_ADMIN_REQUIRED/);
 await assert.rejects(()=>apply(supervisor,[{kind:'profile',data:{id:nurse,role:'Supervisor',active:true,modules:['generator']}}]),/ADMIN_REQUIRED/);
 await assert.rejects(()=>apply(supervisor,[{kind:'profile',data:{id:admin,role:'Supervisor',active:true,modules:[]}}]),/ADMIN_REQUIRED/);
 await apply(admin,[task('draft','daily',[nurse,supervisor])]);
 assert.equal((await db.query("select cardinality(assigned_to_ids) n from cer_tasks where id='draft'")).rows[0].n,2);
 await assert.rejects(()=>apply(admin,[{kind:'profile',data:{id:admin,role:'Supervisor',active:true,modules:[]}}]),/CANNOT_DEMOTE_SELF/);
});

test('archivar programación, formulario y módulo conserva historial y bloquea uso nuevo',async()=>{
 await apply(admin,[{kind:'archive-task',data:{id:'single',reason:'Programación discontinuada'}}]);
 await apply(admin,[{kind:'archive-form',data:{id:'weekly',reason:'Formulario discontinuado'}}]);
 await assert.rejects(()=>apply(nurse,[control('archived','weekly',{date:'2026-02-01'})]),/INVALID_FORM|MODULE_FORBIDDEN/);
 await apply(admin,[control('retained','daily',{date:'2026-02-03',values:{other:'Resultado conservado'}})]);
 await apply(admin,[{kind:'archive-form',data:{id:'daily',reason:'Formulario discontinuado'}}]);
 await apply(admin,[{kind:'archive-module',data:{id:moduleId,reason:'Módulo discontinuado'}}]);
 const retained=(await asUser(admin,"select form_definition,status from cer_records where id='retained'"))[0];
 assert.equal(retained.status,'active');assert.equal(retained.form_definition.sections[0].fields[0].id,'other');
 assert.equal((await db.query("select count(*)::int n from cer_records where id in ('daily-done','shared-done')")).rows[0].n,2);
 assert.equal((await db.query('select count(*)::int n from cer_forms where module=$1 and archived_at is not null',[moduleId])).rows[0].n,2);
});


test('la cuenta administradora anterior conserva acceso protegido',async()=>{
 const owner=(await db.query('select role,owner_protected from cer_profiles where id=$1',[admin])).rows[0];
 assert.equal(owner.role,'Administrador');assert.equal(owner.owner_protected,true);
 const other='00000000-0000-4000-8000-000000000005';
 await db.query("insert into auth.users values($1,'admin2@example.test')",[other]);
 await db.query("insert into cer_profiles(id,name,email,role,modules) values($1,'Admin 2','admin2@example.test','Administrador','{}')",[other]);
 await assert.rejects(()=>apply(other,[{kind:'profile',data:{id:admin,name:'Admin',role:'Supervisor',active:true,modules:[]}}]),/OWNER_PROTECTED/);
 await assert.rejects(()=>apply(other,[{kind:'profile',data:{id:admin,name:'Admin',role:'Administrador',active:false,modules:[]}}]),/OWNER_PROTECTED/);
});
