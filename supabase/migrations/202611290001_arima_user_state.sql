-- Core private state table used by ARIMA cloud sync.
-- Safe to apply to a new Supabase project before the ARIMA ALLIANCE migrations.
begin;

create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null,
  revision bigint not null default 0,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;
revoke all on table public.user_state from anon, public;
grant select, insert, update, delete on table public.user_state to authenticated;

drop policy if exists "Users can access only their own state" on public.user_state;
create policy "Users can access only their own state"
  on public.user_state
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

do $$
begin
  alter publication supabase_realtime add table public.user_state;
exception
  when duplicate_object or undefined_object then null;
end
$$;

commit;
