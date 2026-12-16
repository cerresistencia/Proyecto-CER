#!/usr/bin/env bash
# Base aislada y efímera. No utiliza contenedores ni credenciales existentes.
set -euo pipefail
name="cer-control-qa-$$"
tmp="$(mktemp -d)"
cleanup() {
  docker rm -f "$name" >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
docker run --pull=never --network none --name "$name" -e POSTGRES_HOST_AUTH_METHOD=trust -d postgres:16.15 >/dev/null
for i in $(seq 1 60); do
  if docker exec "$name" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
psql_local() { docker exec -i "$name" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
psql_local <<'SQL'
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,public to authenticated,anon;
grant execute on function auth.uid() to authenticated,anon;
create schema storage;
create table storage.objects(bucket_id text,name text);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select,insert,delete on storage.objects to authenticated;
SQL
for migration in supabase/migrations/*.sql; do
  if [[ "$migration" == *20261102194118* ]]; then
    echo 'create function public.rls_auto_enable() returns event_trigger language plpgsql security definer as $$begin end$$;' | psql_local
  fi
  psql_local < "$migration"
done
psql_local <<'SQL'
insert into auth.users values
 ('00000000-0000-4000-8000-000000000001','admin@example.test'),
 ('00000000-0000-4000-8000-000000000002','nurse1@example.test'),
 ('00000000-0000-4000-8000-000000000003','nurse2@example.test');
insert into cer_profiles(id,name,email,role,modules) values
 ('00000000-0000-4000-8000-000000000001','Admin','admin@example.test','Administrador','{}'),
 ('00000000-0000-4000-8000-000000000002','Nurse One','nurse1@example.test','Enfermero',array['generator']),
 ('00000000-0000-4000-8000-000000000003','Nurse Two','nurse2@example.test','Enfermero',array['generator']);
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select cer_apply_changes(gen_random_uuid(),0,'[
 {"kind":"form","data":{"id":"qa-form","module":"generator","name":"QA","frequency":"Diaria","defined":true,"sections":[{"title":"Control","fields":[{"id":"state","label":"Estado","type":"check"}]}]}},
 {"kind":"task","data":{"id":"qa-task","module":"generator","formId":"qa-form","title":"Compartido","frequency":"Única","due":"2026-01-31","active":true,"notes":"","assignedToIds":["00000000-0000-4000-8000-000000000002","00000000-0000-4000-8000-000000000003"]}}
]'::jsonb);
commit;
SQL
cat > "$tmp/first.sql" <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select cer_apply_changes(gen_random_uuid(),1,jsonb_set('[{"kind":"record","data":{"id":"qa-record-1","module":"generator","formId":"qa-form","taskId":"qa-task","scheduledFor":"2026-01-31","date":"2026-01-31","result":"ok","values":{"state":"OK"},"notes":"","photos":[]}}]'::jsonb,'{0,data,executionId}',to_jsonb((cer_begin_control('qa-form','qa-task','2026-01-31')->>'id'))));
select pg_sleep(3);
commit;
SQL
psql_local < "$tmp/first.sql" > "$tmp/first.log" 2>&1 &
first=$!
ready=false
for i in $(seq 1 60); do
  if [[ "$(docker exec "$name" psql -X -At -U postgres -c "select count(*) from pg_stat_activity where wait_event='PgSleep'")" != "0" ]]; then ready=true; break; fi
  sleep 0.1
done
if [[ "$ready" != true ]]; then cat "$tmp/first.log"; echo "No se sincronizó la primera sesión"; exit 1; fi
if psql_local > "$tmp/second.log" 2>&1 <<'SQL'
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
select cer_apply_changes(gen_random_uuid(),1,jsonb_set('[{"kind":"record","data":{"id":"qa-record-2","module":"generator","formId":"qa-form","taskId":"qa-task","scheduledFor":"2026-01-31","date":"2026-01-31","result":"ok","values":{"state":"OK"},"notes":"","photos":[]}}]'::jsonb,'{0,data,executionId}',to_jsonb((cer_begin_control('qa-form','qa-task','2026-01-31')->>'id'))));
commit;
SQL
then echo "ERROR: se aceptaron dos controles"; exit 1; fi
wait "$first"
grep -q VERSION_CONFLICT "$tmp/second.log"
count="$(docker exec "$name" psql -X -At -U postgres -c "select count(*) from cer_records where task_id='qa-task' and status='active'")"
[[ "$count" == 1 ]]
echo "Concurrencia verificada con dos sesiones PostgreSQL, un registro vigente y un conflicto de revisión."
