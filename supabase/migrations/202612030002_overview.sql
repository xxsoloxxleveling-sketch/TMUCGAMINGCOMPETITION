begin;
-- Count participants from each saved roster so later game settings do not alter the totals.
create function public.league_overview() returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object(
    'total', count(*),
    'confirmed', coalesce(sum(1+jsonb_array_length(team_members)) filter(where status='confirmed'),0),
    'pending', count(*) filter(where payment_status='pending'),
    'rejected', count(*) filter(where status='rejected'),
    'per_game', (select coalesce(jsonb_object_agg(game_id,occupied),'{}'::jsonb)
      from (select game_id,count(*) occupied from public.registrations where status<>'rejected' group by game_id) g)
  ) from public.registrations;
$$;
revoke all on function public.league_overview() from public,anon,authenticated;
grant execute on function public.league_overview() to service_role;
commit;
