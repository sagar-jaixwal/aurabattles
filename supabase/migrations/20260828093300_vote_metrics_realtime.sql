-- Enable Postgres Changes for vote_metrics (Milestone 4 realtime sync)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'vote_metrics'
  ) then
    alter publication supabase_realtime add table public.vote_metrics;
  end if;
end $$;
