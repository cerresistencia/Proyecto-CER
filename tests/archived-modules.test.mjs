import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',nurse='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000003';
const archived='custom-00000000-0000-4000-8000-000000000021',atOnly='custom-00000000-0000-4000-8000-000000000022';let db,context,beforeMigration;
async function as(id,sql,args=[]){await db.exec('begin;set local role authenticated;');try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);const rows=(await db.query(sql,args)).rows;await db.exec('commit');return rows;}catch(e){await db.exec('rollback');throw e;}}
const apply=(id,commands)=>as(id,'select cer_apply_changes($1,(select revision from cer_settings),$2::jsonb)',[crypto.randomUUID(),JSON.stringify(commands)]);
const form=(id,module)=>({kind:'form',data:{id,module,name:id,frequency:'Mensual',defined:true,sections:[{title:'Control',fields:[{id:'state',label:'Estado',type:'check'}]}]}});
const task=(id,module,formId)=>({kind:'task',data:{id,module,formId,title:id,assignedToIds:[nurse],frequency:'Mensual',scheduleBasis:'planned',due:'2026-01-01',active:true,notes:''}});
const profile=(id,modules)=>({kind:'profile',data:{id,name:'Enfermería',role:'Enfermero',modules,active:true}});
const state=async()=>{const out={};for(const t of ['cer_modules','cer_forms','cer_tasks','cer_records','cer_profiles','cer_audit_events'])out[t]=(await db.query(`select to_jsonb(t) row from ${t} t order by id`)).rows;return out;};
before(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
 const dir=new URL('../supabase/migrations/',import.meta.url);
 for(const file of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort()){
  if(file.startsWith('20261102194118'))await db.exec('create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$begin end$$;');
  if(file.endsWith('_archived_module_operations.sql')){
   await db.query('insert into auth.users values($1,$2),($3,$4),($5,$6)',[admin,'a@example.test',nurse,'n@example.test',other,'o@example.test']);
   await db.query("insert into cer_profiles(id,name,email,role,modules) values($1,'Admin','a@example.test','Administrador','{}'),($2,'Nurse','n@example.test','Enfermero',array['generator']),($3,'Other','o@example.test','Enfermero',array['generator'])",[admin,nurse,other]);
   await apply(admin,[archived,atOnly].map(id=>({kind:'module',data:{id,name:id===archived?'Archivado':'Solo fecha',description:'Prueba',frequency:'Mensual'}})));
   await apply(admin,[form('archived-form',archived),form('at-only-form',atOnly),form('live-form','generator'),task('old-task',archived,'archived-form'),task('at-only-task',atOnly,'at-only-form')]);
   await apply(admin,[profile(nurse,['generator',archived,atOnly])]);
   await apply(admin,[{...task('assignment-only',archived,'archived-form'),data:{...task('assignment-only',archived,'archived-form').data,assignedToIds:[other]}}]);
   const e=(await as(nurse,"select cer_begin_control('archived-form','old-task','2026-01-01') e"))[0].e;
   await apply(nurse,[{kind:'record',data:{id:'historical',module:archived,formId:'archived-form',executionId:e.id,taskId:'old-task',scheduledFor:'2026-01-01',date:'2026-01-01',values:{state:'OK'},result:'ok',photos:[],notes:''}}]);
   const second=(await as(nurse,"select cer_begin_control('at-only-form','at-only-task','2026-01-01') e"))[0].e;
   await apply(nurse,[{kind:'record',data:{id:'at-history',module:atOnly,formId:'at-only-form',executionId:second.id,taskId:'at-only-task',scheduledFor:'2026-01-01',date:'2026-01-01',values:{state:'OK'},result:'ok',photos:[],notes:''}}]);
   context=(await as(nurse,"select cer_begin_control('archived-form') e"))[0].e;
   await db.query("insert into storage.objects values('cer-evidence',$1)",[`${archived}/${nurse}/previous.webp`]);
   await apply(admin,[{kind:'archive-module',data:{id:archived,reason:'Archivo de módulo conservando historial'}}]);
   await db.query("update cer_modules set definition=definition||jsonb_build_object('archivedAt','2026-12-30T10:00:00Z') where id=$1",[atOnly]);
   beforeMigration=await state();
  }
  await db.exec(await readFile(new URL(file,dir),'utf8'));
 }
});
after(async()=>{await db?.close();});
test('migración no cambia datos, archivos, asociaciones ni auditoría existentes',async()=>{assert.deepEqual(await state(),beforeMigration);});
test('acceso antiguo conserva historial pero no permite abrir controles archivados con ninguno de los indicadores',async()=>{
 const rows=(await as(nurse,'select cer_workspace() w'))[0].w;assert.ok(rows.records.some(r=>r.id==='historical'));assert.ok(rows.modules.some(m=>m.id===archived));
 for(const id of [admin,nurse])for(const f of ['archived-form','at-only-form'])await assert.rejects(()=>as(id,'select cer_begin_control($1)',[f]),/INVALID_FORM/);
 assert.equal((await as(nurse,'select cer_private.module_access($1) readable,cer_private.module_operable($1) operable',[archived]))[0].readable,true);
 assert.equal((await as(nurse,'select cer_private.module_operable($1) operable',[archived]))[0].operable,false);
});
test('API rechaza crear o editar tareas y formularios de módulos archivados',async()=>{
 for(const m of [archived,atOnly]){
  await assert.rejects(()=>apply(admin,[form('forged-form',m)]),/MODULE_ARCHIVED/);
  await assert.rejects(()=>apply(admin,[task('forged-task',m,m===archived?'archived-form':'at-only-form')]),/MODULE_ARCHIVED/);
 }
 await assert.rejects(()=>apply(admin,[task('old-task',archived,'archived-form')]),/MODULE_ARCHIVED/);
 await assert.rejects(()=>apply(admin,[{kind:'module',data:{id:atOnly,name:'Recuperación indebida',description:'Prueba',frequency:'Mensual'}}]),/INVALID_MODULE/);
});
test('API impide asignaciones nuevas archivadas y permite conservar referencias antiguas solo para historial',async()=>{
 for(const m of [archived,atOnly,'unknown'])await assert.rejects(()=>apply(admin,[profile(other,['generator',m])]),/INVALID_MODULE_ASSIGNMENT/);
 await apply(admin,[profile(nurse,['generator',archived,atOnly])]);
 assert.equal((await as(nurse,'select cer_private.module_operable($1) usable',[archived]))[0].usable,false);
 await assert.rejects(()=>apply(nurse,[profile(other,['generator'])]),/ADMIN_REQUIRED/);
});
test('un contexto abierto antes del archivo no permite registrar una ejecución nueva después',async()=>{
 await assert.rejects(()=>apply(nurse,[{kind:'record',data:{id:'late',module:archived,formId:'archived-form',executionId:context.id,date:'2026-01-01',values:{state:'OK'},result:'ok',photos:[],notes:''}}]),/MODULE_ARCHIVED/);
 assert.equal((await db.query('select record_id from cer_private.control_executions where id=$1',[context.id])).rows[0].record_id,null);
});
test('Storage bloquea escrituras nuevas y conserva lectura de evidencia histórica',async()=>{
 await assert.rejects(()=>as(nurse,'insert into storage.objects values($1,$2)',['cer-evidence',`${archived}/${nurse}/new.webp`]),/row-level security/);
 assert.equal((await as(nurse,'select * from storage.objects where name=$1',[`${archived}/${nurse}/previous.webp`])).length,1);
});
test('módulos activos mantienen planificación, ejecución y acceso',async()=>{
 await apply(admin,[task('live-task','generator','live-form')]);
 const e=(await as(nurse,"select cer_begin_control('live-form','live-task','2026-01-01') e"))[0].e;
 await apply(nurse,[{kind:'record',data:{id:'live-record',module:'generator',formId:'live-form',taskId:'live-task',scheduledFor:'2026-01-01',executionId:e.id,date:'2026-01-01',values:{state:'OK'},result:'ok',photos:[],notes:''}}]);
 assert.equal((await db.query("select count(*)::int n from cer_records where id='live-record'")).rows[0].n,1);
});

test('la anulación histórica no reabre fechas de un módulo archivado solo por fecha',async()=>{
 await apply(nurse,[{kind:'void',data:{id:'at-history',voidReason:'Anulación histórica de prueba'}}]);
 const row=(await db.query("select data from cer_tasks where id='at-only-task'")).rows[0].data;
 assert.deepEqual(row.reopenedDates??[],[]);
});
test('los lotes ven el estado actualizado y no asignan ni programan después de archivar',async()=>{
 const id='custom-00000000-0000-4000-8000-000000000023';
 await apply(admin,[{kind:'module',data:{id,name:'Lote activo',description:'Prueba',frequency:'Mensual'}},form('batch-form',id),task('batch-task',id,'batch-form')]);
 await assert.rejects(()=>apply(admin,[{kind:'archive-module',data:{id,reason:'Intento de uso luego del archivo'}},profile(other,['generator',id])]),/INVALID_MODULE_ASSIGNMENT/);
 assert.equal((await db.query("select definition->>'archivedAt' archive_time from cer_modules where id=$1",[id])).rows[0].archive_time,null);
 await assert.rejects(()=>apply(admin,[{kind:'archive-module',data:{id,reason:'Intento de uso luego del archivo'}},form('batch-forged',id)]),/MODULE_ARCHIVED/);
});

test('la asignación previa de una tarea conserva solo consulta histórica al archivar su módulo',async()=>{
 const rows=(await as(other,'select cer_workspace() w'))[0].w;
 assert.ok(rows.records.some(r=>r.id==='historical'));
 assert.equal((await as(other,'select cer_private.module_operable($1) usable',[archived]))[0].usable,false);
 await assert.rejects(()=>as(other,"select cer_begin_control('archived-form')"),/INVALID_FORM/);
});
