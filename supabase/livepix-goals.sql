create table if not exists public.livepix_goal_events (
  id bigint generated always as identity primary key,
  goal_id text not null default 'default',
  livepix_payment_id text not null unique,
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'BRL' check (currency = 'BRL'),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists livepix_goal_events_goal_id_idx on public.livepix_goal_events(goal_id);
alter table public.livepix_goal_events enable row level security;
revoke all on public.livepix_goal_events from anon, authenticated;
grant all on public.livepix_goal_events to service_role;

create or replace function public.livepix_goal_total(p_goal_id text default 'default')
returns bigint
language sql
security definer
set search_path = public
as $$
  select coalesce(sum(amount_cents),0)::bigint
  from public.livepix_goal_events
  where goal_id = p_goal_id;
$$;
revoke all on function public.livepix_goal_total(text) from public, anon, authenticated;
grant execute on function public.livepix_goal_total(text) to service_role;