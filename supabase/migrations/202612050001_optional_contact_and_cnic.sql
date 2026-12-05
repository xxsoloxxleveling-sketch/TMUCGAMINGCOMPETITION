begin;

-- Preserve existing registration records and uniqueness for supplied emails.
-- PostgreSQL's existing UNIQUE(email, game_id) allows multiple NULL emails.
alter table public.registrations
  alter column email drop not null,
  alter column identification_mask drop not null,
  alter column identification_cipher drop not null;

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
  if coalesce(length(regexp_replace(p->>'phone', '[^0-9]', '', 'g')), 0) not between 10 and 15
    or (p->>'cnic_photo_cipher' is not null and
        (cfg.id_mode <> 'full_cnic' or not (p->>'cnic_photo_cipher' ~ '^v1\.(jpg|png)\.')))
    or (cfg.id_mode = 'student_id' and nullif(p->>'identification_cipher', '') is null)
    or ((nullif(p->>'identification_mask', '') is null) <> (nullif(p->>'identification_cipher', '') is null))
    then raise exception 'CET_CHANGED'; end if;
  if coalesce(g.team_size, 1)-1 <> jsonb_array_length(p->'team_members')
    or (g.team_size > 1 and coalesce(length(p->>'team_name'), 0) = 0) then raise exception 'CET_CHANGED'; end if;
  if g.capacity is not null and (select count(*) from public.registrations where game_id = g.id and status <> 'rejected') >= g.capacity
    then raise exception 'CET_CAPACITY'; end if;
  perform 1 from public.receipt_jobs where path = p->>'receipt_path' and expires_at > clock_timestamp() for update;
  if not found then raise exception 'CET_UPLOAD_EXPIRED'; end if;

  insert into public.registrations (idempotency_key, fingerprint, full_name, email, identification_mask, identification_cipher, id_mode,
    phone, game_id, university_affiliation, university_name, referral, team_name, team_members, payment_amount, transaction_id,
    receipt_path, consent_notice, delete_after, tmuc_referral_discount, cnic_photo_cipher)
  values ((p->>'idempotency_key')::uuid, p->>'fingerprint', p->>'full_name', nullif(p->>'email', ''), nullif(p->>'identification_mask', ''),
    nullif(p->>'identification_cipher', ''), cfg.id_mode, p->>'phone', g.id, p->>'university_affiliation', p->>'university_name',
    student_reference, p->>'team_name', p->'team_members', amount_due, p->>'transaction_id', p->>'receipt_path', cfg.privacy_notice,
    now() + make_interval(days => cfg.retention_days), uses_referral_fee, p->>'cnic_photo_cipher') returning * into r;
  delete from public.receipt_jobs where path = r.receipt_path;
  return query select r.reference, g.name, r.payment_status;
end $$;

notify pgrst, 'reload schema';
commit;
