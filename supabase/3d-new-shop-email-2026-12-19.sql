-- Black Arrow 3D: shop notification emails move from sales@ to 3dsales@blackarrowksa.com (19 Dec 2026).
-- Run once in the WEBSITE's Supabase project (not the CRM): SQL Editor. Safe to re-run.
-- It edits only the address inside the three notification functions that are live now, and adds
-- 3dsales@ to the people who may approve reviews (sales@ stays as a backup).
-- NOTE: run it only after Resend can deliver to 3dsales@. The free sender onboarding@resend.dev
-- delivers only to the Resend account's own email address.

do $$
declare fn text; src text;
begin
  foreach fn in array array['notify_new_review', 'notify_restock_alert', 'notify_failed_bank_order'] loop
    if to_regprocedure('public.' || fn || '()') is null then
      raise notice '% not installed, skipped', fn;
      continue;
    end if;
    src := pg_get_functiondef(to_regprocedure('public.' || fn || '()'));
    execute replace(src, '''sales@blackarrowksa.com''', '''3dsales@blackarrowksa.com''');
  end loop;
end $$;

insert into public.review_admins (email) values ('3dsales@blackarrowksa.com') on conflict do nothing;

-- Check: every row should say true.
select p.proname as notification, p.prosrc like '%''3dsales@blackarrowksa.com''%' as sends_to_3dsales
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('notify_new_review', 'notify_restock_alert', 'notify_failed_bank_order');
