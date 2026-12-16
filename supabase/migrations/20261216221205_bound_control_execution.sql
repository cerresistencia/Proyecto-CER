begin;
-- Contexto creado por el servidor al abrir el control. No contiene respuestas.
create table cer_private.control_executions (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null references public.cer_profiles(id),
 module text not null,
 form_id text not null references public.cer_forms(id),
 form_fingerprint text not null,
 task_id text references public.cer_tasks(id),
 scheduled_for date,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',
 record_id text,
 check ((task_id is null)=(scheduled_for is null))
);
create index control_executions_actor on cer_private.control_executions(actor_id);
alter table cer_private.control_executions enable row level security;
revoke all on cer_private.control_executions from public,anon,authenticated;

create function public.cer_begin_control(p_form_id text,p_task_id text default null,p_scheduled_for date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); f public.cer_forms%rowtype; t public.cer_tasks%rowtype; e cer_private.control_executions%rowtype;
begin
 if actor is null or not cer_private.is_active() then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 select * into f from public.cer_forms where id=p_form_id and archived_at is null;
 if f.id is null or not cer_private.module_access(f.module) or exists(select 1 from public.cer_modules where id=f.module and coalesce((definition->>'archived')::boolean,false)) then raise exception 'INVALID_FORM' using errcode='42501'; end if;
 if p_task_id is not null then
  select * into t from public.cer_tasks where id=p_task_id;
  if t.id is null or t.module<>f.module or t.form_id<>f.id then raise exception 'EXECUTION_MISMATCH' using errcode='42501'; end if;
  if not cer_private.can_supervise() and not actor=any(t.assigned_to_ids) then raise exception 'TASK_FORBIDDEN' using errcode='42501'; end if;
  if p_scheduled_for is null or (p_scheduled_for<>t.due and not coalesce(t.data->'reopenedDates','[]'::jsonb) ? p_scheduled_for::text) then raise exception 'INVALID_SCHEDULE'; end if;
  if nullif(t.data->>'archivedAt','') is not null or (not coalesce((t.data->>'active')::boolean,false) and not coalesce(t.data->'reopenedDates','[]'::jsonb) ? p_scheduled_for::text) then raise exception 'TASK_INACTIVE'; end if;
  if exists(select 1 from public.cer_records where task_id=t.id and scheduled_for=p_scheduled_for and status='active') then raise exception 'CONTROL_ALREADY_RECORDED' using errcode='PT409'; end if;
  if (nullif(t.data->>'cancelledFrom','') is not null and p_scheduled_for>=(t.data->>'cancelledFrom')::date) or exists(select 1 from jsonb_array_elements(coalesce(t.data->'cancellations','[]'::jsonb)) x where x->>'date'=p_scheduled_for::text) then raise exception 'CONTROL_CANCELLED'; end if;
 elsif p_scheduled_for is not null then raise exception 'INVALID_SCHEDULE'; end if;
 delete from cer_private.control_executions where actor_id=actor and record_id is null and expires_at<now();
 insert into cer_private.control_executions(actor_id,module,form_id,form_fingerprint,task_id,scheduled_for) values(actor,f.module,f.id,md5(f.definition::text),p_task_id,p_scheduled_for) returning * into e;
 return jsonb_build_object('id',e.id,'module',e.module,'formId',e.form_id,'taskId',e.task_id,'scheduledFor',e.scheduled_for);
end $$;
revoke all on function public.cer_begin_control(text,text,date) from public,anon;
grant execute on function public.cer_begin_control(text,text,date) to authenticated;

create function cer_private.lock_task_form() returns trigger language plpgsql set search_path='' as $$
begin
 if old.module is distinct from new.module or old.form_id is distinct from new.form_id then raise exception 'TASK_FORM_LOCKED' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function cer_private.lock_task_form() from public,anon,authenticated;
create trigger cer_task_form_locked before update of module,form_id on public.cer_tasks for each row execute function cer_private.lock_task_form();

alter function cer_private.apply_changes(uuid,bigint,jsonb) rename to apply_changes_without_execution_context;
revoke all on function cer_private.apply_changes_without_execution_context(uuid,bigint,jsonb) from public,anon,authenticated;
create function cer_private.apply_changes(op uuid,expected bigint,commands jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c jsonb; d jsonb; e cer_private.control_executions%rowtype; previous cer_private.operations%rowtype; saved bigint; source public.cer_records%rowtype;
begin
 if actor is null or not cer_private.is_active() then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
 if op is null or jsonb_typeof(commands) is distinct from 'array' or jsonb_array_length(commands) not between 1 and 50 or octet_length(commands::text)>1048576 then raise exception 'INVALID_COMMANDS'; end if;
 -- Mismo orden de bloqueo que el comando original, conservando concurrencia e idempotencia.
 perform revision from public.cer_settings where id for update;
 select * into previous from cer_private.operations where actor_id=actor and operation_id=op;
 if found then
  if previous.fingerprint<>md5(commands::text) then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
  return previous.revision;
 end if;
 for c in select value from jsonb_array_elements(commands) loop
  if c->>'kind'<>'record' then continue; end if;
  d:=c->'data';
  if nullif(d->>'supersedesId','') is not null then
   select * into source from public.cer_records where id=d->>'supersedesId';
   if source.id is not null and source.scheduled_for is distinct from nullif(d->>'scheduledFor','')::date then raise exception 'EXECUTION_MISMATCH' using errcode='42501'; end if;
   continue;
  end if;
  if coalesce(d->>'executionId','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then raise exception 'EXECUTION_REQUIRED' using errcode='42501'; end if;
  select * into e from cer_private.control_executions where id=(d->>'executionId')::uuid for update;
  if e.id is null or e.actor_id<>actor or e.expires_at<now() or e.record_id is not null then raise exception 'EXECUTION_INVALID' using errcode='42501'; end if;
  if e.module is distinct from d->>'module' or e.form_id is distinct from d->>'formId' or e.task_id is distinct from nullif(d->>'taskId','') or e.scheduled_for is distinct from nullif(d->>'scheduledFor','')::date then raise exception 'EXECUTION_MISMATCH' using errcode='42501'; end if;
  if not exists(select 1 from public.cer_forms where id=e.form_id and md5(definition::text)=e.form_fingerprint) then raise exception 'EXECUTION_FORM_CHANGED' using errcode='PT409'; end if;
  -- Reservar dentro de esta transacción evita reutilizar el contexto en un mismo lote.
  update cer_private.control_executions set record_id=d->>'id' where id=e.id;
 end loop;
 saved:=cer_private.apply_changes_without_execution_context(op,expected,commands);
 return saved;
end $$;
revoke all on function cer_private.apply_changes(uuid,bigint,jsonb) from public,anon;
grant execute on function cer_private.apply_changes(uuid,bigint,jsonb) to authenticated;
create or replace function public.cer_apply_changes(p_operation_id uuid,p_expected_revision bigint,p_commands jsonb) returns bigint language sql security invoker set search_path='' as $$
 select cer_private.apply_changes(p_operation_id,p_expected_revision,p_commands)
$$;
commit;
