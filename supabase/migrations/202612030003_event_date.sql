begin;
update public.event_settings set event_date = date '2026-12-09' where id = 1;
commit;
