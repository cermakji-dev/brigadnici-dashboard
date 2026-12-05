-- Rychlejší synchronizace s Google tabulkou (v144).
alter table public.sheets_sync_runs add column if not exists data_changed boolean not null default false;
create index if not exists sheets_sync_runs_changed_idx on public.sheets_sync_runs (id desc) where status = 'success' and data_changed;
select cron.alter_job(job_id := (select jobid from cron.job where jobname = 'sync-google-sheets-every-5-minutes'), schedule := '* * * * *');

create or replace function private.prune_sync_runs()
 returns void language sql security definer set search_path to ''
as $function$
  -- Běhy bez změny se drží 2 dny (synchronizace teď běží každou minutu), ostatní 14 dní.
  delete from public.sheets_sync_runs
  where started_at < now() - interval '14 days'
     or (started_at < now() - interval '2 days' and status = 'success' and not data_changed);
$function$;
