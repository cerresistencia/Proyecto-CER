-- Preserva las tablas históricas y las referencias originales. Aplicar junto con la nueva aplicación.
begin;
alter table public.cer_profiles drop constraint cer_profiles_role_check;
alter table public.cer_profiles drop constraint if exists cer_profiles_check;
-- Los administradores anteriores conservan acceso protegido hasta confirmar la titularidad.
alter table public.cer_profiles add column owner_protected boolean not null default false;
update public.cer_profiles set owner_protected=true where role='Administrador';
update public.cer_profiles set role=case when role in ('Administrador','Supervisor') then role else 'Enfermero' end;
alter table public.cer_profiles add constraint cer_profiles_role_check check(role in ('Administrador','Supervisor','Enfermero'));
create function cer_private.protect_owner_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.owner_protected and (new.role<>'Administrador' or not new.active or not new.owner_protected) then raise exception 'OWNER_PROTECTED' using errcode='42501'; end if;
 return new;
end $$;
create trigger cer_owner_profile_guard before update on public.cer_profiles for each row execute function cer_private.protect_owner_profile();
revoke all on function cer_private.protect_owner_profile() from public,anon,authenticated;
create or replace function cer_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cer_profiles where id=(select auth.uid()) and active and role='Administrador')
$$;
create function cer_private.can_supervise() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cer_profiles where id=(select auth.uid()) and active and role in ('Administrador','Supervisor'))
$$;
revoke all on function cer_private.can_supervise() from public,anon;
grant execute on function cer_private.can_supervise() to authenticated;
create table public.cer_forms (
 id text primary key check(length(id) between 1 and 100),
 module text not null references public.cer_modules(id) on delete restrict,
 definition jsonb not null,
 archived_at timestamptz,
 unique(id,module)
);
insert into public.cer_forms(id,module,definition)
select 'legacy-'||id,id,jsonb_build_object('id','legacy-'||id,'module',id,'name','Control general','frequency',definition->>'frequency','defined',definition->'defined','sections',definition->'sections') from public.cer_modules;
drop trigger cer_records_task_equipment on public.cer_records;
drop trigger cer_tasks_recorded_identity on public.cer_tasks;
alter table public.cer_records drop constraint cer_records_task_module_fk;
-- El vínculo legado con equipos permanece bajo acceso administrativo de base de datos.
alter table public.cer_tasks rename column equipment_id to legacy_equipment_id;
alter table public.cer_records rename column equipment_id to legacy_equipment_id;
alter table public.cer_equipment rename to cer_legacy_equipment;
alter table public.cer_tasks drop constraint cer_tasks_equipment_id_module_fkey;
alter table public.cer_tasks add constraint cer_tasks_legacy_equipment_fk foreign key(legacy_equipment_id) references public.cer_legacy_equipment(id) on delete restrict;
revoke all on public.cer_legacy_equipment from anon,authenticated;
alter table public.cer_tasks add column form_id text;
alter table public.cer_tasks add column assigned_to_ids uuid[];
alter table public.cer_tasks alter column assigned_to drop not null;
update public.cer_tasks set form_id='legacy-'||module,assigned_to_ids=array[assigned_to],data=data-'equipmentId';
alter table public.cer_tasks alter column form_id set not null,alter column assigned_to_ids set not null;
alter table public.cer_tasks add constraint cer_tasks_form_module_fk foreign key(form_id,module) references public.cer_forms(id,module) on delete restrict;
alter table public.cer_tasks add constraint cer_tasks_id_form_key unique(id,form_id);
alter table public.cer_records add column form_id text;
update public.cer_records set form_id='legacy-'||module;
alter table public.cer_records alter column form_id set not null;
alter table public.cer_records add constraint cer_records_form_module_fk foreign key(form_id,module) references public.cer_forms(id,module) on delete restrict;
alter table public.cer_records add constraint cer_records_task_form_fk foreign key(task_id,form_id) references public.cer_tasks(id,form_id) on delete restrict;
create or replace function cer_private.module_access(m text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.cer_profiles where id=(select auth.uid()) and active and (role in ('Administrador','Supervisor') or m=any(modules) or exists(select 1 from public.cer_tasks t where t.module=m and nullif(t.data->>'archivedAt','') is null and (select auth.uid())=any(t.assigned_to_ids))))
$$;
create index on public.cer_records(form_id,date desc);
create unique index cer_forms_active_name on public.cer_forms(module,lower(trim(definition->>'name'))) where archived_at is null;
create function cer_private.preserve_assigned_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.cer_tasks where old.id=any(assigned_to_ids)) then raise exception 'PROFILE_ASSIGNED'; end if;
 return old;
end $$;
create trigger cer_profiles_assigned before delete on public.cer_profiles for each row execute function cer_private.preserve_assigned_profile();
revoke all on function cer_private.preserve_assigned_profile() from public,anon,authenticated;
create index on public.cer_tasks using gin(assigned_to_ids);
create function cer_private.validate_assignees() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if cardinality(new.assigned_to_ids)=0 and coalesce((new.data->>'awaitingAssignment')::boolean,false) and not coalesce((new.data->>'active')::boolean,false) then return new; end if;
 if cardinality(new.assigned_to_ids) is null or cardinality(new.assigned_to_ids)=0 or cardinality(new.assigned_to_ids)<>(select count(distinct x) from unnest(new.assigned_to_ids) x) or exists(select 1 from unnest(new.assigned_to_ids) x where not exists(select 1 from public.cer_profiles p where p.id=x and p.active)) then raise exception 'INVALID_ASSIGNEE'; end if;
 return new;
end $$;
create trigger cer_tasks_assignees before insert or update of assigned_to_ids on public.cer_tasks for each row execute function cer_private.validate_assignees();
revoke all on function cer_private.validate_assignees() from public,anon,authenticated;
alter table public.cer_forms enable row level security;
revoke all on public.cer_forms from anon,authenticated;
grant select on public.cer_forms to authenticated;
drop policy modules_read on public.cer_modules;
create policy modules_read on public.cer_modules for select to authenticated using(cer_private.module_access(id));
create policy forms_read on public.cer_forms for select to authenticated using(cer_private.module_access(module));
drop policy tasks_read on public.cer_tasks;
create policy tasks_read on public.cer_tasks for select to authenticated using(cer_private.module_access(module) and (cer_private.can_supervise() or (select auth.uid())=any(assigned_to_ids)));
drop policy audit_read on public.cer_audit_events;
create policy audit_read on public.cer_audit_events for select to authenticated using(cer_private.is_admin() or (module is not null and cer_private.module_access(module) and entity_type='maintenance-record'));

CREATE OR REPLACE FUNCTION cer_private.apply_changes(op uuid, expected bigint, commands jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); current_revision bigint; previous cer_private.operations%rowtype;
 c jsonb; d jsonb; kind text; m text; source public.cer_records%rowtype; t public.cer_tasks%rowtype;
 r public.cer_records%rowtype; form_definition jsonb; field jsonb; val text; has_issue boolean; a jsonb; nextdate date; basis date; n integer; entity text; scheduled date; is_reopened boolean; requested date; scope text; reason text; saved_module jsonb; history jsonb; frm public.cer_forms%rowtype; ids uuid[];
begin
 if actor is null or not cer_private.is_active() then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if op is null or jsonb_typeof(commands) is distinct from 'array' or jsonb_array_length(commands) not between 1 and 50 or octet_length(commands::text)>1048576 then raise exception 'INVALID_COMMANDS'; end if;
 select revision into current_revision from public.cer_settings where id for update;
 select * into previous from cer_private.operations where actor_id=actor and operation_id=op;
 if found then
   if previous.fingerprint<>md5(commands::text) then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
   return previous.revision;
 end if;
 if expected is null or expected<>current_revision then raise exception 'VERSION_CONFLICT' using errcode='PT409'; end if;
 for c in select value from jsonb_array_elements(commands) loop
  kind:=c->>'kind'; d:=c->'data'; entity:=d->>'id'; m:=d->>'module';
  if entity is null and kind<>'settings' then raise exception 'INVALID_ID'; end if;
  if kind in ('profile','training','settings') and not cer_private.is_admin() then raise exception 'ADMIN_REQUIRED' using errcode='42501'; end if;
  if kind in ('module','form','archive-module','archive-form','task','cancel-task','archive-task') and not cer_private.can_supervise() then raise exception 'SUPERVISOR_REQUIRED' using errcode='42501'; end if;

  if kind='module' then
   if jsonb_typeof(d->'name') is distinct from 'string' or length(trim(d->>'name')) not between 2 and 100 or jsonb_typeof(d->'description') is distinct from 'string' or length(d->>'description')>500 or coalesce(d->>'frequency','') not in ('Diaria','Semanal','Quincenal','Mensual','Bimestral','Trimestral','Semestral','Anual','Única') then raise exception 'INVALID_MODULE'; end if;
   
   select definition into saved_module from public.cer_modules where id=entity;
   if saved_module is not null and coalesce((saved_module->>'archived')::boolean,false) then raise exception 'INVALID_MODULE'; end if;
   if saved_module is null then
    if entity !~ '^custom-[a-f0-9-]{36}$' then raise exception 'INVALID_MODULE'; end if;
    select definition || jsonb_build_object('id',entity,'custom',true) into saved_module from public.cer_modules where id='general';
   end if;
   saved_module:=saved_module || jsonb_build_object('name',trim(d->>'name'),'short',trim(d->>'name'),'description',trim(d->>'description'),'frequency',d->>'frequency');
   insert into public.cer_modules(id,definition) values(entity,saved_module) on conflict(id) do update set definition=excluded.definition;
   m:=entity;
  elsif kind='cancel-task' then
   select * into t from public.cer_tasks where id=entity for update;
   if t.id is null or (not coalesce((t.data->>'active')::boolean,false) and jsonb_array_length(coalesce(t.data->'reopenedDates','[]'::jsonb))=0) then raise exception 'TASK_INACTIVE'; end if;

   if kind='record' and (exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=r.date::text) or (nullif(t.data->>'cancelledFrom','') is not null and r.date>=(t.data->>'cancelledFrom')::date)) then raise exception 'CONTROL_CANCELLED'; end if;

   if not cer_private.module_access(t.module) then raise exception 'MODULE_FORBIDDEN' using errcode='42501'; end if;
   scope:=d->>'scope'; reason:=trim(d->>'reason');
   if scope is null or scope not in ('date','series') or jsonb_typeof(d->'reason') is distinct from 'string' or length(reason) not between 10 and 1000 or coalesce(d->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'INVALID_CANCELLATION'; end if;
   requested:=(d->>'date')::date;
   is_reopened:=coalesce(t.data->'reopenedDates','[]'::jsonb) ? requested::text;
   if (requested<t.due and not is_reopened) or (nullif(t.data->>'cancelledFrom','') is not null and requested>=(t.data->>'cancelledFrom')::date) then raise exception 'INVALID_SCHEDULE'; end if;
   history:=coalesce(t.data->'cancellations','[]'::jsonb);
   if exists(select 1 from jsonb_array_elements(history) x where x->>'date'=requested::text) then raise exception 'ALREADY_CANCELLED'; end if;
   nextdate:=case when is_reopened then requested else t.due end; n:=0;
   while nextdate<requested loop
    if t.frequency='Única' then raise exception 'INVALID_SCHEDULE'; end if;
    nextdate:=cer_private.next_due(nextdate,t.frequency,t.anchor_day); n:=n+1;
    if n>10000 then raise exception 'INVALID_SCHEDULE'; end if;
   end loop;
   if nextdate<>requested then raise exception 'INVALID_SCHEDULE'; end if;
   if exists(select 1 from public.cer_records where task_id=t.id and status='active' and (case scope when 'date' then coalesce(scheduled_for,date)=requested else coalesce(scheduled_for,date)>=requested end)) then raise exception 'CONTROL_ALREADY_RECORDED'; end if;
   m:=t.module;
   if scope='series' then
    update public.cer_tasks set data=data||jsonb_build_object('reopenedDates',coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(data->'reopenedDates','[]'::jsonb)) x where (x #>> '{}')::date<requested),'[]'::jsonb)) where id=t.id;
    update public.cer_tasks set data=data||jsonb_build_object('active',coalesce((t.data->>'active')::boolean,false) and due<requested,'cancelledFrom',requested,'cancellationReason',reason,'cancelledAt',now(),'cancelledBy',actor) where id=t.id;
   else
    history:=history||jsonb_build_array(jsonb_build_object('date',requested,'reason',reason,'cancelledAt',now(),'cancelledBy',actor));
    nextdate:=t.due;
    if requested=t.due and t.frequency<>'Única' and not is_reopened then
     nextdate:=cer_private.next_due(t.due,t.frequency,t.anchor_day);
     while exists(select 1 from jsonb_array_elements(history) x where x->>'date'=nextdate::text) loop nextdate:=cer_private.next_due(nextdate,t.frequency,t.anchor_day); end loop;
    end if;
    update public.cer_tasks set due=nextdate,data=data||jsonb_build_object('reopenedDates',coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(data->'reopenedDates','[]'::jsonb)) x where x #>> '{}' <> requested::text),'[]'::jsonb),'cancellations',history,'active',coalesce((t.data->>'active')::boolean,false) and not (t.frequency='Única' and requested=t.due) and (nullif(t.data->>'cancelledFrom','') is null or nextdate<(t.data->>'cancelledFrom')::date)) where id=t.id;
   end if;
  elsif kind='form' then
   if not exists(select 1 from public.cer_modules where id=m and not coalesce((definition->>'archived')::boolean,false)) then raise exception 'INVALID_MODULE'; end if;
   if length(entity) not between 1 and 100 or length(trim(coalesce(d->>'name',''))) not between 2 and 100 or coalesce(d->>'frequency','') not in ('Diaria','Semanal','Quincenal','Mensual','Bimestral','Trimestral','Semestral','Anual','Única') or not cer_private.valid_form_sections(d->'sections') then raise exception 'INVALID_FORM_DEFINITION'; end if;
   select * into frm from public.cer_forms where id=entity;
   if frm.id is not null and (frm.module<>m or frm.archived_at is not null) then raise exception 'IDENTITY_LOCKED'; end if;
   insert into public.cer_forms(id,module,definition) values(entity,m,d - 'archivedAt') on conflict(id) do update set definition=excluded.definition;
  elsif kind in ('archive-module','archive-form','archive-task') then
   if length(trim(coalesce(d->>'reason',''))) not between 10 and 1000 then raise exception 'INVALID_CANCELLATION'; end if;
   if kind='archive-module' then
    update public.cer_modules set definition=definition||jsonb_build_object('archived',true,'archivedAt',now()) where id=entity and not coalesce((definition->>'archived')::boolean,false);
    if not found then raise exception 'INVALID_MODULE'; end if;
    m:=entity;
    update public.cer_forms set archived_at=coalesce(archived_at,now()) where module=entity;
    update public.cer_tasks set data=data||jsonb_build_object('active',false,'archivedAt',now()) where module=entity;
   elsif kind='archive-form' then
    update public.cer_forms set archived_at=now() where id=entity and archived_at is null returning module into m;
    if not found then raise exception 'INVALID_FORM'; end if;
    update public.cer_tasks set data=data||jsonb_build_object('active',false,'archivedAt',now()) where form_id=entity;
   else
    update public.cer_tasks set data=data||jsonb_build_object('active',false,'archivedAt',now()) where id=entity returning module into m;
    if not found then raise exception 'INVALID_TASK'; end if;
   end if;
  elsif kind='task' then

   if not cer_private.module_access(m) then raise exception 'MODULE_FORBIDDEN' using errcode='42501'; end if;
   select * into t from public.cer_tasks where id=entity;
   if t.id is not null and not cer_private.module_access(t.module) then raise exception 'MODULE_FORBIDDEN' using errcode='42501'; end if;
   if t.id is null then d:=d||jsonb_build_object('startsOn',d->>'due'); elsif d ? 'startsOn' and nullif(d->>'startsOn','') is distinct from nullif(t.data->>'startsOn','') then raise exception 'IDENTITY_LOCKED'; elsif not (d ? 'startsOn') and t.data ? 'startsOn' then d:=d||jsonb_build_object('startsOn',t.data->'startsOn'); end if;
   if coalesce(d->'reopenedDates','[]'::jsonb) is distinct from coalesce(t.data->'reopenedDates','[]'::jsonb) then raise exception 'INVALID_REOPENED_DATES'; end if;
   if coalesce(d->'cancellations','[]'::jsonb) is distinct from coalesce(t.data->'cancellations','[]'::jsonb) or nullif(d->>'cancelledFrom','') is distinct from nullif(t.data->>'cancelledFrom','') or nullif(d->>'cancellationReason','') is distinct from nullif(t.data->>'cancellationReason','') or nullif(d->>'cancelledAt','') is distinct from nullif(t.data->>'cancelledAt','') or nullif(d->>'cancelledBy','') is distinct from nullif(t.data->>'cancelledBy','') then raise exception 'INVALID_CANCELLATION_HISTORY'; end if;
   if coalesce((t.data->>'active')::boolean,false) and not coalesce((d->>'active')::boolean,false) then raise exception 'USE_CANCELLATION_ACTION'; end if;
   if t.data ? 'cancelledFrom' and (d->>'active')::boolean and (d->>'due')::date >= (t.data->>'cancelledFrom')::date then raise exception 'TASK_INACTIVE'; end if;


   if jsonb_typeof(d->'title') is distinct from 'string' or (d ? 'notes' and jsonb_typeof(d->'notes') is distinct from 'string') then raise exception 'INVALID_TASK'; end if;

   if jsonb_typeof(d->'active') is distinct from 'boolean' then raise exception 'INVALID_TASK'; end if;
   select * into frm from public.cer_forms where id=d->>'formId' and module=m and archived_at is null;
   if frm.id is null or exists(select 1 from public.cer_modules where id=m and coalesce((definition->>'archived')::boolean,false)) then raise exception 'INVALID_FORM'; end if;
   if jsonb_typeof(d->'assignedToIds') is distinct from 'array' then raise exception 'INVALID_ASSIGNEE'; end if;
   select coalesce(array_agg(value::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(d->'assignedToIds');
   if cardinality(ids)<>(select count(distinct x) from unnest(ids) x) or exists(select 1 from unnest(ids) x where not exists(select 1 from public.cer_profiles p where p.id=x and p.active)) then raise exception 'INVALID_ASSIGNEE'; end if;
   if not cer_private.is_admin() then
    if t.id is null and (cardinality(ids)<>0 or coalesce((d->>'active')::boolean,true) or not coalesce((d->>'awaitingAssignment')::boolean,false)) then raise exception 'ASSIGNMENT_ADMIN_REQUIRED' using errcode='42501'; end if;
    if t.id is not null and (ids is distinct from t.assigned_to_ids or (cardinality(t.assigned_to_ids)>0 and (t.module<>m or t.form_id<>frm.id)) or (d->'active') is distinct from (t.data->'active') or coalesce((d->>'awaitingAssignment')::boolean,false)<>coalesce((t.data->>'awaitingAssignment')::boolean,false)) then raise exception 'ASSIGNMENT_ADMIN_REQUIRED' using errcode='42501'; end if;
   end if;
   if cardinality(ids)=0 and (coalesce((d->>'active')::boolean,true) or not coalesce((d->>'awaitingAssignment')::boolean,false)) then raise exception 'INVALID_ASSIGNEE'; end if;
   if t.id is not null and (t.module<>m or t.form_id<>frm.id) and exists(select 1 from public.cer_records where task_id=entity) then raise exception 'IDENTITY_LOCKED'; end if;
   d:= (d - 'equipmentId') || jsonb_build_object('assignedTo',ids[1],'assignedToIds',to_jsonb(ids));
   insert into public.cer_tasks(id,module,form_id,assigned_to,assigned_to_ids,frequency,due,anchor_day,schedule_basis,data)
   values(entity,m,frm.id,ids[1],ids,d->>'frequency',(d->>'due')::date,extract(day from (d->>'due')::date),d->>'scheduleBasis',d)
   on conflict(id) do update set module=excluded.module,form_id=excluded.form_id,assigned_to=excluded.assigned_to,assigned_to_ids=excluded.assigned_to_ids,frequency=excluded.frequency,due=excluded.due,anchor_day=case when cer_tasks.due<>excluded.due then excluded.anchor_day else cer_tasks.anchor_day end,schedule_basis=excluded.schedule_basis,data=excluded.data;
  elsif kind='profile' then
   if entity::uuid=actor and (d->>'role'<>'Administrador' or not (d->>'active')::boolean) then raise exception 'CANNOT_DEMOTE_SELF'; end if;
   if coalesce(d->>'role','') not in ('Administrador','Supervisor','Enfermero') then raise exception 'INVALID_ROLE'; end if;
   if not exists(select 1 from auth.users where id=entity::uuid) then raise exception 'INVITE_AUTH_USER_FIRST'; end if;
   insert into public.cer_profiles(id,name,email,role,modules,active)
   values(entity::uuid,trim(d->>'name'),(select email from auth.users where id=entity::uuid),d->>'role',array(select jsonb_array_elements_text(d->'modules')),(d->>'active')::boolean)
   on conflict(id) do update set name=excluded.name,role=excluded.role,modules=excluded.modules,active=excluded.active;
  elsif kind='training' then

   if jsonb_typeof(d->'title') is distinct from 'string' or jsonb_typeof(d->'url') is distinct from 'string' or jsonb_typeof(d->'type') is distinct from 'string' or jsonb_typeof(d->'published') is distinct from 'boolean' then raise exception 'INVALID_TRAINING'; end if;

   insert into public.cer_training(id,published,data) values(entity,(d->>'published')::boolean,d)
   on conflict(id) do update set published=excluded.published,data=excluded.data;
  elsif kind='settings' then
   if jsonb_typeof(d->'advanceDays') is distinct from 'number' or (d->>'advanceDays')::integer not in (3,7,14,30) or jsonb_typeof(d->'organization') is distinct from 'string' or jsonb_typeof(d->'location') is distinct from 'string' or length(trim(d->>'organization')) not between 2 and 200 or length(trim(d->>'location')) not between 2 and 200 then raise exception 'INVALID_SETTINGS'; end if;
   update public.cer_settings set data=d where id;
  elsif kind='record' then

   if jsonb_typeof(d->'result') is distinct from 'string' or (d->>'result') not in ('ok','attention') then raise exception 'INVALID_RESULT'; end if;
   if jsonb_typeof(coalesce(d->'photos','[]'::jsonb)) is distinct from 'array' then raise exception 'INVALID_ATTACHMENTS'; end if;
   if jsonb_array_length(coalesce(d->'photos','[]'::jsonb))>6 then raise exception 'TOO_MANY_PHOTOS'; end if;
   if c ? 'duplicateApproved' and jsonb_typeof(c->'duplicateApproved') is distinct from 'boolean' then raise exception 'INVALID_DUPLICATE_CONFIRMATION'; end if;

   if not cer_private.module_access(m) then raise exception 'MODULE_FORBIDDEN' using errcode='42501'; end if;
   select * into frm from public.cer_forms where id=d->>'formId' and module=m and (archived_at is null or nullif(d->>'supersedesId','') is not null);
   if frm.id is null or (nullif(d->>'supersedesId','') is null and exists(select 1 from public.cer_modules where id=m and coalesce((definition->>'archived')::boolean,false))) then raise exception 'INVALID_FORM'; end if;
   select definition || jsonb_build_object('formName',frm.definition->>'name','frequency',frm.definition->>'frequency','defined',frm.definition->'defined','sections',frm.definition->'sections') into form_definition from public.cer_modules where id=m;
   source:=null;
   if nullif(d->>'supersedesId','') is not null then
    select * into source from public.cer_records where id=d->>'supersedesId' for update;
    if source.id is null or source.status<>'active' then raise exception 'RECORD_NOT_CURRENT'; end if;
    if not cer_private.can_supervise() and not (source.user_id=actor and exists(select 1 from public.cer_profiles where id=actor and role='Enfermero')) then raise exception 'RECORD_FORBIDDEN' using errcode='42501'; end if;
    if source.module<>m or source.form_id<>frm.id or source.task_id is distinct from nullif(d->>'taskId','') or source.date<>(d->>'date')::date then raise exception 'IDENTITY_LOCKED'; end if;
    form_definition:=source.form_definition;
   end if;
   if jsonb_typeof(d->'values') is distinct from 'object' or exists(select 1 from jsonb_each(d->'values') v where jsonb_typeof(v.value)<>'string') then raise exception 'INVALID_VALUES'; end if;
   if (d->>'date')::date > (now() at time zone 'America/Argentina/Cordoba')::date then raise exception 'FUTURE_RECORD'; end if;
   has_issue:=d->>'result'='attention';
   for field in select f.value from jsonb_array_elements(form_definition->'sections') s cross join lateral jsonb_array_elements(s.value->'fields') f loop
    val:=d->'values'->>(field->>'id');
    if coalesce((field->>'optional')::boolean,false)=false and coalesce(trim(val),'')='' then raise exception 'REQUIRED_FIELD:%',field->>'id'; end if;
    if coalesce(val,'')<>'' then
     if field->>'type'='number' and (val !~ '^[0-9]+([.][0-9]+)?$' or length(val)>24) then raise exception 'INVALID_NUMBER'; end if;
     if field->>'type'='check' and val not in ('OK','MAL') and not (coalesce((field->>'optional')::boolean,false) and val='No aplica') then raise exception 'INVALID_CHOICE'; end if;
     if field->>'type'='yesno' and val not in ('Sí','No','SI','NO') and not (coalesce((field->>'optional')::boolean,false) and val='No aplica') then raise exception 'INVALID_CHOICE'; end if;
     if field->>'type'='switch' and val not in ('START','STOP') then raise exception 'INVALID_CHOICE'; end if;
     if val='MAL' then has_issue:=true; end if;
    end if;
   end loop;
   if has_issue and length(trim(coalesce(d->>'notes','')))=0 then raise exception 'NOTES_REQUIRED'; end if;
   if source.id is null and exists(select 1 from public.cer_records where module=m and form_id=frm.id and date=(d->>'date')::date and status='active' and (nullif(d->>'taskId','') is null or task_id=nullif(d->>'taskId',''))) and not coalesce((c->>'duplicateApproved')::boolean,false) then raise exception 'DUPLICATE_CONFIRMATION_REQUIRED';
   end if;
   scheduled:=null; is_reopened:=false;
   if source.id is not null then scheduled:=source.scheduled_for;
   elsif nullif(d->>'taskId','') is not null then
    select * into t from public.cer_tasks where id=d->>'taskId' for update;
    if t.id is null or t.module<>m or t.form_id<>frm.id then raise exception 'INVALID_TASK'; end if;
    if not cer_private.can_supervise() and not actor=any(t.assigned_to_ids) then raise exception 'TASK_FORBIDDEN' using errcode='42501'; end if;
    if nullif(d->>'scheduledFor','') is null then raise exception 'INVALID_SCHEDULE'; end if;
    scheduled:=(d->>'scheduledFor')::date;
    if exists(select 1 from public.cer_records where task_id=t.id and scheduled_for=scheduled and status='active') then raise exception 'CONTROL_ALREADY_RECORDED' using errcode='PT409'; end if;
    is_reopened:=coalesce(t.data->'reopenedDates','[]'::jsonb) ? scheduled::text;
    if not coalesce((t.data->>'active')::boolean,false) and not is_reopened then raise exception 'TASK_INACTIVE'; end if;
    if scheduled<>t.due and not is_reopened then raise exception 'INVALID_SCHEDULE'; end if;
    if (nullif(t.data->>'cancelledFrom','') is not null and scheduled>=(t.data->>'cancelledFrom')::date)
       or exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=scheduled::text) then raise exception 'CONTROL_CANCELLED'; end if;
   end if;
   insert into public.cer_records(id,module,form_id,task_id,date,user_id,result,values,form_definition,notes,revision,supersedes_id,scheduled_for)
   values(entity,m,frm.id,nullif(d->>'taskId',''),(d->>'date')::date,actor,case when has_issue then 'attention' else 'ok' end,d->'values',form_definition,trim(coalesce(d->>'notes','')),coalesce(source.revision,0)+1,source.id,scheduled) returning * into r;
   if source.id is not null then update public.cer_records set status='superseded',superseded_by_id=r.id where id=source.id;
   elsif r.task_id is not null then
    select * into t from public.cer_tasks where id=r.task_id for update;

   if kind='record' and (exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=r.date::text) or (nullif(t.data->>'cancelledFrom','') is not null and r.date>=(t.data->>'cancelledFrom')::date)) then raise exception 'CONTROL_CANCELLED'; end if;

    if is_reopened then
     update public.cer_tasks set data=data||jsonb_build_object('reopenedDates',coalesce((select jsonb_agg(x) from jsonb_array_elements(data->'reopenedDates') x where x #>> '{}' <> scheduled::text),'[]'::jsonb)) where id=t.id;
    elsif t.frequency='Única' then update public.cer_tasks set data=data||jsonb_build_object('active',false,'lastCompleted',r.date) where id=t.id;
    else
     if t.schedule_basis is null then raise exception 'RECURRENCE_RULE_REQUIRED'; end if;
     basis:=case t.schedule_basis when 'completion' then r.date else t.due end;
     nextdate:=cer_private.next_due(basis,t.frequency,case t.schedule_basis when 'completion' then extract(day from r.date)::integer else t.anchor_day end);
     n:=0;
     while nextdate<=r.date or exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=nextdate::text) loop
      nextdate:=cer_private.next_due(nextdate,t.frequency,t.anchor_day); n:=n+1;
      if n>10000 then raise exception 'INVALID_SCHEDULE'; end if;
     end loop;
     update public.cer_tasks set due=nextdate,data=data||jsonb_build_object('lastCompleted',r.date,'active',nullif(t.data->>'cancelledFrom','') is null or nextdate<(t.data->>'cancelledFrom')::date) where id=t.id;
    end if;
   end if;
   if jsonb_array_length(coalesce(d->'photos','[]'))>6 then raise exception 'TOO_MANY_PHOTOS'; end if;
   for a in select value from jsonb_array_elements(coalesce(d->'photos','[]')) loop
    if not exists(select 1 from storage.objects o where o.bucket_id='cer-evidence' and o.name=a->>'storagePath' and split_part(o.name,'/',1)=m and (split_part(o.name,'/',2)=actor::text or exists(select 1 from public.cer_attachments x join public.cer_records rr on rr.id=x.record_id where x.path=o.name and rr.id=source.id))) then raise exception 'INVALID_ATTACHMENT'; end if;
    if jsonb_typeof(a->'name') is distinct from 'string' or length(a->>'name') not between 1 and 255 then raise exception 'INVALID_ATTACHMENT'; end if;
    if a->>'type'='application/gzip' and a->>'storagePath' not like '%.gz' then raise exception 'INVALID_ATTACHMENT'; end if;
    if a->>'type'='application/octet-stream' and a->>'storagePath' not like '%.bin' then raise exception 'INVALID_ATTACHMENT'; end if;
    if a->>'type' in ('image/jpeg','image/png','image/webp') and a->>'storagePath' ~ '\.(gz|bin)$' then raise exception 'INVALID_ATTACHMENT'; end if;
    insert into public.cer_attachments(record_id,path,name,mime,category) values(r.id,a->>'storagePath',a->>'name',a->>'type',a->>'category');
   end loop;
  elsif kind='void' then
   select * into r from public.cer_records where id=entity for update;
   if r.id is null or r.status<>'active' then raise exception 'RECORD_NOT_CURRENT'; end if;
   if not cer_private.module_access(r.module) then raise exception 'RECORD_FORBIDDEN' using errcode='42501'; end if;
   if length(trim(coalesce(d->>'voidReason','')))<10 then raise exception 'VOID_REASON_REQUIRED'; end if;
   update public.cer_records set status='voided',voided_at=now(),voided_by=actor,void_reason=trim(d->>'voidReason') where id=entity;
   m:=r.module;
   if r.task_id is not null then
    select * into t from public.cer_tasks where id=r.task_id for update;
    scheduled:=coalesce(r.scheduled_for,r.date);
    if nullif(t.data->>'archivedAt','') is null and not exists(select 1 from public.cer_records where task_id=t.id and status='active' and coalesce(scheduled_for,date)=scheduled)
       and not exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=scheduled::text)
       and (nullif(t.data->>'cancelledFrom','') is null or scheduled<(t.data->>'cancelledFrom')::date) then
     update public.cer_tasks set data=data||jsonb_build_object('reopenedDates',coalesce((select jsonb_agg(distinct x order by x) from jsonb_array_elements(coalesce(data->'reopenedDates','[]'::jsonb)||jsonb_build_array(scheduled::text)) x),'[]'::jsonb)) where id=t.id;
    end if;
   end if;
  else raise exception 'INVALID_COMMAND'; end if;
  insert into public.cer_audit_events(actor_id,action,entity_id,entity_type,module,summary,related_entity_id)
  values(actor,case kind when 'record' then case when source.id is null then 'record.created' else 'record.corrected' end when 'void' then 'record.voided' when 'cancel-task' then 'task.cancelled' when 'archive-module' then 'module.archived' when 'archive-form' then 'form.archived' when 'archive-task' then 'task.archived' else kind||'.saved' end,coalesce(entity,'settings'),case when kind in ('record','void') then 'maintenance-record' when kind in ('cancel-task','archive-task') then 'task' when kind='archive-module' then 'module' when kind in ('form','archive-form') then 'form' else kind end,m,case when kind='void' then 'Anuló el registro: '||trim(d->>'voidReason') when kind='cancel-task' then 'Canceló '||scope||' desde '||requested::text||': '||reason when kind like 'archive-%' then 'Archivó: '||trim(d->>'reason') else 'Guardó '||kind end,case when kind='record' then source.id else null end);
 end loop;
 update public.cer_settings set revision=revision+1 where id returning revision into current_revision;
 insert into cer_private.operations values(actor,op,md5(commands::text),current_revision);
 return current_revision;
end $function$
;

create or replace function public.cer_workspace() returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object(
 'version',2,'serverRevision',(select revision from public.cer_settings where id),
 'modules',coalesce((select jsonb_agg(definition) from public.cer_modules),'[]'),
 'forms',coalesce((select jsonb_agg(definition||jsonb_build_object('archivedAt',archived_at)) from public.cer_forms),'[]'),
 'tasks',coalesce((select jsonb_agg(data || jsonb_build_object('id',id,'module',module,'formId',form_id,'assignedTo',assigned_to,'assignedToIds',assigned_to_ids,'frequency',frequency,'due',due,'scheduleBasis',schedule_basis,'anchorDay',anchor_day)) from public.cer_tasks),'[]'),
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'email',email,'role',role,'ownerProtected',owner_protected,'modules',modules,'active',active,'initials',upper(left(name,1)))) from public.cer_profiles),'[]'),
 'records',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'module',r.module,'formId',r.form_id,'taskId',r.task_id,'date',r.date,'scheduledFor',r.scheduled_for,'createdAt',r.created_at,'userId',r.user_id,'result',r.result,'values',r.values,'formDefinition',r.form_definition,'notes',r.notes,'status',r.status,'revision',r.revision,'supersedesId',r.supersedes_id,'supersededById',r.superseded_by_id,'voidedAt',r.voided_at,'voidedBy',r.voided_by,'voidReason',r.void_reason,'photos',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'type',a.mime,'compression',case when a.mime='application/gzip' then 'gzip' else null end,'category',a.category,'storagePath',a.path)) from public.cer_attachments a where a.record_id=r.id),'[]'))) from public.cer_records r),'[]'),
 'auditEvents',coalesce((select jsonb_agg(jsonb_build_object('id',id,'occurredAt',occurred_at,'actorId',actor_id,'action',action,'entityType',entity_type,'entityId',entity_id,'summary',summary,'relatedEntityId',related_entity_id)) from public.cer_audit_events),'[]'),
 'training',coalesce((select jsonb_agg(data||jsonb_build_object('id',id,'published',published)) from public.cer_training),'[]'),
 'settings',(select data from public.cer_settings where id))
where cer_private.is_active()
$$;
commit;
