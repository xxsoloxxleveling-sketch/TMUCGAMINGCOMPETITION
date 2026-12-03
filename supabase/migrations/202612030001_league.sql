begin;

create table public.event_settings (
  id integer primary key default 1 check (id = 1),
  event_name text not null default 'CET Gaming League',
  event_date date, venue text, registration_deadline timestamptz,
  easypaisa_number text, account_holder text, contact_number text,
  rules text, privacy_notice text, registration_open boolean not null default false,
  id_mode text not null default 'student_id' check (id_mode in ('student_id','partial_cnic','full_cnic')),
  identification_approved boolean not null default false, privacy_approved boolean not null default false,
  retention_days integer check (retention_days > 0),
  check (not registration_open or (
    identification_approved and privacy_approved and retention_days is not null
    and coalesce(length(trim(rules)),0)>0 and coalesce(length(trim(privacy_notice)),0)>0
    and coalesce(length(trim(account_holder)),0)>0
    and coalesce(easypaisa_number,'') ~ '^(03[0-9]{9}|[+]923[0-9]{9})$'))
);
insert into public.event_settings(id) values (1);

create table public.games (
  id uuid primary key default gen_random_uuid(), slug text unique not null,
  name text not null, platform text, fee_pkr integer check (fee_pkr > 0),
  format text, capacity integer check (capacity > 0), registration_open boolean not null default false,
  team_size integer check(team_size between 1 and 32),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not registration_open or fee_pkr is not null)
);
insert into public.games(slug,name,platform) values
('tekken-8','Tekken 8',null),('fc-27','FC 27',null),
('call-of-duty-pc','Call of Duty PC','PC'),('pubg-mobile','PUBG Mobile','Mobile');

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CET-'||upper(replace(gen_random_uuid()::text,'-',''))),
  idempotency_key uuid not null unique, fingerprint text not null,
  full_name text not null, email text not null check(email=lower(trim(email))),
  identification_mask text not null, identification_cipher text not null, id_mode text not null,
  phone text, game_id uuid not null references public.games(id),
  university_affiliation text not null check(university_affiliation in ('tmuc','other','none')),
  university_name text, referral text, team_name text, team_members jsonb not null default '[]',
  payment_amount integer not null check(payment_amount>0),
  transaction_id text not null unique check(transaction_id=upper(trim(transaction_id))),
  receipt_path text not null unique,
  status text not null default 'pending' check(status in ('pending','confirmed','rejected')),
  payment_status text not null default 'pending' check(payment_status in ('pending','verified','rejected')),
  notes text, consent_at timestamptz not null default now(), consent_notice text not null,
  delete_after timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(email,game_id),
  check(university_affiliation <> 'other' or coalesce(length(trim(university_name)),0)>0),
  check((status,payment_status) in (('pending','pending'),('confirmed','verified'),('rejected','rejected')))
);
create index registrations_game_status on public.registrations(game_id,status);
create index registrations_created_at on public.registrations(created_at desc);
create index registrations_delete_after on public.registrations(delete_after);
create table public.audit_log (
  id bigint generated always as identity primary key, administrator_id uuid,
  registration_id uuid references public.registrations(id) on delete set null,
  action text not null, previous_status text, new_status text,
  created_at timestamptz not null default now()
);
create table public.receipt_jobs (
  path text primary key, expires_at timestamptz not null default now()+interval '15 minutes'
);
create table public.rate_windows (
  client_hash text not null, window_at timestamptz not null, attempts integer not null,
  primary key(client_hash,window_at)
);
create index receipt_jobs_expiry on public.receipt_jobs(expires_at);
create index rate_windows_expiry on public.rate_windows(window_at);

create function public.touch_timestamp() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create trigger games_update before update on public.games for each row execute function public.touch_timestamp();
create trigger registrations_update before update on public.registrations for each row execute function public.touch_timestamp();

create function public.game_availability()
returns table(id uuid,slug text,name text,platform text,fee_pkr integer,format text,capacity integer,
  registration_open boolean,team_size integer,at_capacity boolean)
language sql stable set search_path='' as $$
  select g.id,g.slug,g.name,g.platform,g.fee_pkr,g.format,g.capacity,g.registration_open,g.team_size,
    g.capacity is not null and count(r.id)>=g.capacity
  from public.games g left join public.registrations r on r.game_id=g.id and r.status<>'rejected'
  group by g.id order by g.created_at,g.slug
$$;

create function public.admit_request(p_hash text) returns boolean language plpgsql set search_path='' as $$
declare n integer;
begin
  delete from public.rate_windows where window_at < now()-interval '2 hours';
  insert into public.rate_windows(client_hash,window_at,attempts)
    values(p_hash,date_trunc('hour',now()),1)
    on conflict(client_hash,window_at) do update set attempts=least(public.rate_windows.attempts+1,100)
    returning attempts into n;
  return n<=24;
end $$;

create function public.submit_registration(p jsonb) returns table(reference text,game text,payment_status text)
language plpgsql set search_path='' as $$
declare
  cfg public.event_settings%rowtype; g public.games%rowtype; r public.registrations%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p->>'idempotency_key',0));
  select * into r from public.registrations where idempotency_key=(p->>'idempotency_key')::uuid;
  if found then
    if r.fingerprint<>p->>'fingerprint' then raise exception 'CET_DUPLICATE'; end if;
    return query select r.reference, games.name,r.payment_status from public.games where games.id=r.game_id;
    return;
  end if;
  select * into strict cfg from public.event_settings where id=1 for share;
  select * into g from public.games where id=(p->>'game_id')::uuid for update;
  if g.id is null or not g.registration_open or not cfg.registration_open or cfg.registration_deadline<=now()
    then raise exception 'CET_CLOSED'; end if;
  if g.fee_pkr is distinct from (p->>'fee_pkr')::integer or cfg.id_mode is distinct from p->>'id_mode'
    or cfg.privacy_notice is distinct from p->>'consent_notice'
    or cfg.easypaisa_number is distinct from p->>'easypaisa_number'
    or cfg.account_holder is distinct from p->>'account_holder' then raise exception 'CET_CHANGED'; end if;
  if coalesce(g.team_size,1)-1 <> jsonb_array_length(p->'team_members')
    or (g.team_size>1 and coalesce(length(p->>'team_name'),0)=0) then raise exception 'CET_CHANGED'; end if;
  if g.capacity is not null and (select count(*) from public.registrations where game_id=g.id and status<>'rejected') >=g.capacity
    then raise exception 'CET_CAPACITY'; end if;
  perform 1 from public.receipt_jobs where path=p->>'receipt_path' and expires_at>clock_timestamp() for update;
  if not found then raise exception 'CET_UPLOAD_EXPIRED'; end if;
  insert into public.registrations(idempotency_key,fingerprint,full_name,email,identification_mask,identification_cipher,id_mode,
    phone,game_id,university_affiliation,university_name,referral,team_name,team_members,payment_amount,transaction_id,
    receipt_path,consent_notice,delete_after)
  values((p->>'idempotency_key')::uuid,p->>'fingerprint',p->>'full_name',p->>'email',p->>'identification_mask',
    p->>'identification_cipher',cfg.id_mode,p->>'phone',g.id,p->>'university_affiliation',p->>'university_name',
    p->>'referral',p->>'team_name',p->'team_members',g.fee_pkr,p->>'transaction_id',p->>'receipt_path',cfg.privacy_notice,
    now()+make_interval(days=>cfg.retention_days)) returning * into r;
  delete from public.receipt_jobs where path=r.receipt_path;
  return query select r.reference,g.name,r.payment_status;
end $$;

create function public.claim_expired_receipts() returns table(path text) language sql set search_path='' as $$
  update public.receipt_jobs j set expires_at='-infinity' where j.path in
    (select q.path from public.receipt_jobs q where q.expires_at<=clock_timestamp()
     order by q.expires_at limit 20 for update skip locked) returning j.path
$$;

create function public.review_payment(p_admin uuid,p_registration uuid,p_payment text,p_notes text) returns void
language plpgsql set search_path='' as $$
declare r public.registrations%rowtype; g public.games%rowtype;
begin
  if not exists(select 1 from public.admin_users where user_id=p_admin) then raise exception 'CET_FORBIDDEN'; end if;
  if p_payment not in ('verified','rejected','pending') or length(p_notes)>4000 then raise exception 'CET_INVALID'; end if;
  select games.* into strict g from public.games join public.registrations x on x.game_id=games.id
    where x.id=p_registration for update of games;
  select * into strict r from public.registrations where id=p_registration for update;
  if r.status='rejected' and p_payment<>'rejected' and g.capacity is not null
    and (select count(*) from public.registrations where game_id=g.id and status<>'rejected')>=g.capacity
    then raise exception 'CET_CAPACITY'; end if;
  update public.registrations set payment_status=p_payment,
    status=case p_payment when 'verified' then 'confirmed' when 'rejected' then 'rejected' else 'pending' end,
    notes=coalesce(p_notes,notes) where id=p_registration;
  insert into public.audit_log(administrator_id,registration_id,action,previous_status,new_status)
    values(p_admin,p_registration,case when r.payment_status=p_payment then 'edit_notes' else 'review_payment' end,
    r.payment_status,p_payment);
end $$;

-- A single transaction transfers expired receipts to the durable removal queue.
create function public.expire_registrations() returns void language sql set search_path='' as $$
  with expired as (delete from public.registrations where id in
    (select id from public.registrations where delete_after<=now() limit 50 for update skip locked) returning receipt_path)
  insert into public.receipt_jobs(path,expires_at) select receipt_path,now() from expired on conflict do nothing
$$;
do $$
declare tbl text; fn regprocedure;
begin
  foreach tbl in array array['event_settings','games','admin_users','registrations','audit_log','rate_windows','receipt_jobs'] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from public,anon,authenticated',tbl);
    execute format('grant all on public.%I to service_role',tbl);
  end loop;
  foreach fn in array array['public.submit_registration(jsonb)'::regprocedure,'public.admit_request(text)'::regprocedure,
    'public.review_payment(uuid,uuid,text,text)'::regprocedure,'public.expire_registrations()'::regprocedure,
    'public.touch_timestamp()'::regprocedure,'public.claim_expired_receipts()'::regprocedure,
    'public.game_availability()'::regprocedure] loop
    execute format('revoke all on function %s from public,anon,authenticated',fn);
    execute format('grant execute on function %s to service_role',fn);
  end loop;
end $$;
grant usage,select on sequence public.audit_log_id_seq to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('receipts','receipts',false,2097152,array['image/jpeg','image/png'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Restrictive policies also protect this bucket if another app adds broad permissive policies.
create policy cet_private_receipts on storage.objects as restrictive for all to anon,authenticated
using(bucket_id <> 'receipts') with check(bucket_id <> 'receipts');
commit;
