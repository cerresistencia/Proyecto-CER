begin;
-- Conservar la API existente, dejando la operación privilegiada en el esquema privado.
alter function public.cer_begin_control(text,text,date) set schema cer_private;
alter function cer_private.cer_begin_control(text,text,date) rename to begin_control;
revoke all on function cer_private.begin_control(text,text,date) from public,anon;
grant execute on function cer_private.begin_control(text,text,date) to authenticated;
create function public.cer_begin_control(p_form_id text,p_task_id text default null,p_scheduled_for date default null)
returns jsonb language sql security invoker set search_path='' as $$
 select cer_private.begin_control(p_form_id,p_task_id,p_scheduled_for)
$$;
revoke all on function public.cer_begin_control(text,text,date) from public,anon;
grant execute on function public.cer_begin_control(text,text,date) to authenticated;
commit;
