import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
const admin='00000000-0000-4000-8000-000000000001',supervisor='00000000-0000-4000-8000-000000000002',nurse='00000000-0000-4000-8000-000000000003';
const target='custom-00000000-0000-4000-8000-000000000011',hidden='custom-00000000-0000-4000-8000-000000000012',intentional='custom-00000000-0000-4000-8000-000000000013',fresh='custom-00000000-0000-4000-8000-000000000014';let db,oldRecord,oldArchivedAt,previousModules;
async function user(id,sql,args=[]){await db.exec('begin;set local role authenticated;');try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);const r=await db.query(sql,args);await db.exec('commit');return r.rows;}catch(e){await db.exec('rollback');throw e;}}
const apply=async(id,c)=>user(id,'select cer_apply_changes($1,(select revision from cer_settings),$2::jsonb)',[crypto.randomUUID(),JSON.stringify(c)]);
const moduleCmd=(id,name)=>({kind:'module',data:{id,name,description:'Prueba',frequency:'Mensual'}});
before(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create schema storage;create table storage.objects(bucket_id text,name text);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
 const dir=new URL('../supabase/migrations/',import.meta.url),files=(await readdir(dir)).filter(f=>f.endsWith('.sql')).sort();
 for(const file of files){
  if(file.startsWith('20261102194118'))await db.exec('create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$begin end$$;');
  if(file.startsWith('20261228211109')){
   await db.query('insert into auth.users values($1,$2),($3,$4),($5,$6)',[admin,'a@example.test',supervisor,'s@example.test',nurse,'n@example.test']);
   await db.query("insert into cer_profiles(id,name,email,role,modules) values($1,'Admin','a@example.test','Administrador','{}'),($2,'Supervisor','s@example.test','Supervisor','{}'),($3,'Nurse','n@example.test','Enfermero',array['generator'])",[admin,supervisor,nurse]);
   await apply(admin,[moduleCmd(target,'1612**'),moduleCmd(intentional,'Archivado intencional')]);
   await apply(admin,[{kind:'form',data:{id:'f-target',module:target,name:'Control general',frequency:'Mensual',defined:true,sections:[{title:'Control',fields:[{id:'state',label:'Estado',type:'check'}]}]}},...['old','active'].map(id=>({kind:'task',data:{id,module:target,formId:'f-target',title:id,assignedToIds:[admin],frequency:'Única',due:'2026-01-01',active:true,notes:''}}))]);
   const e=(await user(admin,"select cer_begin_control('f-target') e"))[0].e;
   await apply(admin,[{kind:'record',data:{id:'history',module:target,formId:'f-target',executionId:e.id,date:'2026-01-01',values:{state:'OK'},result:'ok',photos:[],notes:''}}]);
   await apply(supervisor,[{kind:'archive-task',data:{id:'old',reason:'Programación anterior archivada'}}]);oldArchivedAt=(await db.query("select data->>'archivedAt' as archived_time from cer_tasks where id='old'")).rows[0].archived_time;
   oldRecord=(await db.query("select to_jsonb(r) r from cer_records r where id='history'")).rows[0].r;
   await apply(supervisor,[{kind:'archive-module',data:{id:'general',reason:'Retiro de plantilla general'}}]);
   await apply(admin,[moduleCmd(hidden,'GAEL')]);
   assert.equal((await db.query('select definition->>\'archived\' status from cer_modules where id=$1',[hidden])).rows[0].status,'true');
   await db.query("update cer_audit_events set occurred_at=(select (definition->>'archivedAt')::timestamptz+interval '1 minute' from cer_modules where id='general') where entity_id=$1",[hidden]);
   await apply(supervisor,[{kind:'archive-module',data:{id:intentional,reason:'Archivo explícito conservado'}}]);
   await db.query("update cer_modules set definition=jsonb_set(definition,'{archivedAt}',(select definition->'archivedAt' from cer_modules where id='general')) where id=$1",[intentional]);
  }
  if(file.startsWith('20261228211109'))previousModules=(await db.query('select id,definition from cer_modules order by id')).rows;
  await db.exec(await readFile(new URL(file,dir),'utf8'));
 }
});
after(async()=>{await db?.close();});
test('la corrección no recupera ni modifica módulos existentes',async()=>{
 assert.deepEqual((await db.query('select id,definition from cer_modules order by id')).rows,previousModules);
 for(const id of [hidden,intentional])assert.equal((await db.query('select definition from cer_modules where id=$1',[id])).rows[0].definition.archived,true);
 assert.equal((await db.query("select to_regclass('cer_private.module_lifecycle_repairs') relation")).rows[0].relation,null);
});
test('crear un módulo con la plantilla archivada lo guarda activo, sin crear un formulario',async()=>{
 await apply(supervisor,[moduleCmd(fresh,'Nuevo módulo')]);const row=(await db.query('select definition from cer_modules where id=$1',[fresh])).rows[0];assert.equal(row.definition.archivedAt,undefined);assert.equal(row.definition.archived,undefined);assert.equal(row.definition.name,'Nuevo módulo');
 assert.equal((await db.query('select count(*)::int n from cer_forms where module=$1',[fresh])).rows[0].n,0);
});
test('archivar un módulo con tareas ya archivadas conserva historial, fechas y permisos',async()=>{
 await assert.rejects(()=>apply(nurse,[{kind:'archive-module',data:{id:target,reason:'No tiene permisos suficientes'}}]),/SUPERVISOR_REQUIRED/);
 const before=(await user(supervisor,'select cer_workspace() workspace'))[0].workspace;
 const oldTask=before.tasks.find(t=>t.id==='old');
 const archive={kind:'archive-module',data:{id:target,reason:'Retirar el módulo conservando el historial'}};
 const redundant={kind:'task',data:{...oldTask,active:false,archivedAt:'2026-12-29T10:00:00Z',archiveReason:'Archivo desde un cliente anterior'}};
 await assert.rejects(()=>apply(supervisor,[archive,{...redundant,data:{...redundant.data,title:'Cambio ajeno al archivo'}}]),/ARCHIVE_TASK_MISMATCH/);
 assert.equal((await db.query("select definition->>'archivedAt' as archived_time from cer_modules where id=$1",[target])).rows[0].archived_time,null);
 for(const patch of [{active:true},{archivedAt:null},{assignedToIds:[]},{id:'nonexistent-task'},{formId:'another-form'}]) {
  await assert.rejects(()=>apply(supervisor,[archive,{...redundant,data:{...redundant.data,...patch}}]),/ARCHIVE_TASK_MISMATCH/);
 }
 await assert.rejects(()=>apply(nurse,[archive,redundant]),/SUPERVISOR_REQUIRED/);
 await apply(supervisor,[archive,redundant]);
 assert.equal((await db.query('select definition->>\'archived\' status from cer_modules where id=$1',[target])).rows[0].status,'true');assert.equal((await db.query("select data->>'archivedAt' as archived_time from cer_tasks where id='old'")).rows[0].archived_time,oldArchivedAt);
 assert.equal((await db.query("select (data->>'active')::boolean active from cer_tasks where id='active'")).rows[0].active,false);
 assert.deepEqual((await db.query("select to_jsonb(r) r from cer_records r where id='history'")).rows[0].r,oldRecord);
 assert.equal((await db.query("select count(*)::int n from cer_audit_events where entity_id=$1 and action='module.archived'",[target])).rows[0].n,1);
 await assert.rejects(()=>user(nurse,"select cer_private.apply_changes_without_execution_context(gen_random_uuid(),0,'[]')"),/permission denied/);
});

test('un formulario con historial puede archivarse desde un lote antiguo y mantiene su módulo',async()=>{
 const formId='f-with-history';await apply(admin,[{kind:'form',data:{id:formId,module:fresh,name:'Formulario con historial',frequency:'Única',defined:true,sections:[{title:'Control',fields:[{id:'state',label:'Estado',type:'check'}]}]}},{kind:'task',data:{id:'form-child',module:fresh,formId,title:'Control',assignedToIds:[admin],frequency:'Única',due:'2026-01-01',active:true,notes:''}}]);
 const e=(await user(admin,'select cer_begin_control($1) e',[formId]))[0].e;
 await apply(admin,[{kind:'record',data:{id:'form-history',module:fresh,formId,executionId:e.id,date:'2026-01-01',result:'ok',values:{state:'OK'},notes:'',photos:[]}}]);
 await apply(supervisor,[{kind:'archive-task',data:{id:'form-child',reason:'Programación ya archivada'}}]);
 const before=(await user(supervisor,'select cer_workspace() workspace'))[0].workspace;
 const child=before.tasks.find(t=>t.id==='form-child'),snapshot=(await db.query("select to_jsonb(r) data from cer_records r where id='form-history'")).rows[0].data;
 await apply(supervisor,[{kind:'archive-form',data:{id:formId,reason:'Archivo seguro del formulario'}},{kind:'task',data:{...child,active:false,archivedAt:'2026-12-29T10:00:00Z',archiveReason:'Archivo de formulario'}}]);
 assert.ok((await db.query('select archived_at from cer_forms where id=$1',[formId])).rows[0].archived_at);
 assert.deepEqual((await db.query("select to_jsonb(r) data from cer_records r where id='form-history'")).rows[0].data,snapshot);
 assert.equal((await db.query("select definition->>'archivedAt' timestamp from cer_modules where id=$1",[fresh])).rows[0].timestamp,null);
});
