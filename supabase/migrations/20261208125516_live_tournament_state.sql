create table if not exists public.tournament_state (
  slug text primary key check (slug in ('pubg-mobile','fc-27','tekken-8','call-of-duty-pc')),
  revision integer not null default 0 check (revision>=0),
  state jsonb not null default '{"entrants":[],"results":[],"rounds":[],"stations":{}}'::jsonb check (jsonb_typeof(state)='object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.tournament_state enable row level security;
revoke all on public.tournament_state from public,anon,authenticated;
grant select,update,insert on public.tournament_state to service_role;
insert into public.tournament_state(slug) values ('pubg-mobile'),('fc-27'),('tekken-8'),('call-of-duty-pc') on conflict do nothing;
create or replace function public.tournament_pass_codes(p_phone text) returns jsonb
language sql stable set search_path='' as $$
  select coalesce(jsonb_object_agg('CET-2026-'||lpad(p.id::text,greatest(5,length(p.id::text)),'0'),
    e->>'code'||case when g.slug='pubg-mobile' then '-'||chr(64+p.slot::integer) else '' end),'{}'::jsonb)
  from public.event_passes p
  join public.registrations r on r.id=p.registration_id
  join public.games g on g.id=r.game_id
  join public.tournament_state t on t.slug=g.slug
  cross join lateral jsonb_array_elements(t.state->'entrants') e
  where e->>'id'=r.id::text and public.pass_mobile(r.phone)=public.pass_mobile(p_phone)
    and r.status='confirmed' and r.payment_status='verified' and r.delete_after>now()
$$;
revoke all on function public.tournament_pass_codes(text) from public,anon,authenticated;
grant execute on function public.tournament_pass_codes(text) to service_role;
notify pgrst,'reload schema';
