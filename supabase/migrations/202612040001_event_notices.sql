begin;

with notice as (
  select 'Bring your original CNIC for entry verification. Only registered participants may enter the venue. Please do not bring guests or unregistered players.'::text as venue_entry
)
update public.event_settings as settings
set contact_number = '+92 330 2188949',
    rules = 'Tournament rules will be decided at the venue by a majority vote of registered participants.',
    privacy_notice = case
      when strpos(coalesce(settings.privacy_notice, ''), notice.venue_entry) > 0 then settings.privacy_notice
      else concat_ws(E'\n\n', nullif(btrim(settings.privacy_notice), ''), notice.venue_entry)
    end
from notice
where settings.id = 1;

commit;
