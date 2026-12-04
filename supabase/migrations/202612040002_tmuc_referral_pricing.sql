begin;

alter table public.event_settings
  add column if not exists tmuc_referral_fee_pkr integer check (tmuc_referral_fee_pkr > 0);

alter table public.registrations
  add column if not exists tmuc_referral_discount boolean not null default false;

create or replace function public.submit_registration(p jsonb)
returns table(reference text, game text, payment_status text)
language plpgsql set search_path = '' as $$
declare
  cfg public.event_settings%rowtype;
  g public.games%rowtype;
  r public.registrations%rowtype;
  student_reference text := nullif(btrim(p->>'referral'), '');
  uses_referral_fee boolean;
  amount_due integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p->>'idempotency_key', 0));
  select * into r from public.registrations where idempotency_key = (p->>'idempotency_key')::uuid;
  if found then
    if r.fingerprint <> p->>'fingerprint' then raise exception 'CET_DUPLICATE'; end if;
    return query select r.reference, games.name, r.payment_status from public.games where games.id = r.game_id;
    return;
  end if;

  select * into strict cfg from public.event_settings where id = 1 for share;
  select * into g from public.games where id = (p->>'game_id')::uuid for update;
  if g.id is null or not g.registration_open or not cfg.registration_open or cfg.registration_deadline <= now()
    then raise exception 'CET_CLOSED'; end if;

  uses_referral_fee := student_reference is not null and cfg.tmuc_referral_fee_pkr is not null
    and cfg.tmuc_referral_fee_pkr < g.fee_pkr;
  amount_due := case when uses_referral_fee then cfg.tmuc_referral_fee_pkr else g.fee_pkr end;
  if amount_due is distinct from (p->>'fee_pkr')::integer or cfg.id_mode is distinct from p->>'id_mode'
    or replace(replace(cfg.privacy_notice, E'\r\n', E'\n'), E'\r', E'\n') is distinct from p->>'consent_notice'
    or cfg.easypaisa_number is distinct from p->>'easypaisa_number'
    or cfg.account_holder is distinct from p->>'account_holder' then raise exception 'CET_CHANGED'; end if;
  if coalesce(g.team_size, 1)-1 <> jsonb_array_length(p->'team_members')
    or (g.team_size > 1 and coalesce(length(p->>'team_name'), 0) = 0) then raise exception 'CET_CHANGED'; end if;
  if g.capacity is not null and (select count(*) from public.registrations where game_id = g.id and status <> 'rejected') >= g.capacity
    then raise exception 'CET_CAPACITY'; end if;
  perform 1 from public.receipt_jobs where path = p->>'receipt_path' and expires_at > clock_timestamp() for update;
  if not found then raise exception 'CET_UPLOAD_EXPIRED'; end if;

  insert into public.registrations (idempotency_key, fingerprint, full_name, email, identification_mask, identification_cipher, id_mode,
    phone, game_id, university_affiliation, university_name, referral, team_name, team_members, payment_amount, transaction_id,
    receipt_path, consent_notice, delete_after, tmuc_referral_discount)
  values ((p->>'idempotency_key')::uuid, p->>'fingerprint', p->>'full_name', p->>'email', p->>'identification_mask',
    p->>'identification_cipher', cfg.id_mode, p->>'phone', g.id, p->>'university_affiliation', p->>'university_name',
    student_reference, p->>'team_name', p->'team_members', amount_due, p->>'transaction_id', p->>'receipt_path', cfg.privacy_notice,
    now() + make_interval(days => cfg.retention_days), uses_referral_fee) returning * into r;
  delete from public.receipt_jobs where path = r.receipt_path;
  return query select r.reference, g.name, r.payment_status;
end $$;

create or replace function public.review_payment_with_referral(p_admin uuid, p_registration uuid, p_payment text, p_notes text, p_referral_checked boolean)
returns void language plpgsql set search_path = '' as $$
declare
  r public.registrations%rowtype;
  g public.games%rowtype;
begin
  if not exists(select 1 from public.admin_users where user_id = p_admin) then raise exception 'CET_FORBIDDEN'; end if;
  if p_payment is null or p_payment not in ('verified', 'rejected', 'pending') or length(p_notes) > 4000 then raise exception 'CET_INVALID'; end if;
  select games.* into strict g from public.games join public.registrations x on x.game_id = games.id
    where x.id = p_registration for update of games;
  select * into strict r from public.registrations where id = p_registration for update;
  if p_payment = 'verified' and r.tmuc_referral_discount and p_referral_checked is distinct from true
    then raise exception 'CET_REFERRAL_UNVERIFIED'; end if;
  if r.status = 'rejected' and p_payment <> 'rejected' and g.capacity is not null
    and (select count(*) from public.registrations where game_id = g.id and status <> 'rejected') >= g.capacity
    then raise exception 'CET_CAPACITY'; end if;
  update public.registrations set payment_status = p_payment,
    status = case p_payment when 'verified' then 'confirmed' when 'rejected' then 'rejected' else 'pending' end,
    notes = coalesce(p_notes, notes) where id = p_registration;
  insert into public.audit_log (administrator_id, registration_id, action, previous_status, new_status)
    values (p_admin, p_registration, case when r.payment_status = p_payment then 'edit_notes' else 'review_payment' end,
      r.payment_status, p_payment);
end $$;

revoke all on function public.review_payment_with_referral(uuid, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.review_payment_with_referral(uuid, uuid, text, text, boolean) to service_role;

create or replace function public.review_payment(p_admin uuid, p_registration uuid, p_payment text, p_notes text)
returns void language sql set search_path = '' as $$
  select public.review_payment_with_referral(p_admin, p_registration, p_payment, p_notes, false);
$$;

notify pgrst, 'reload schema';
commit;
