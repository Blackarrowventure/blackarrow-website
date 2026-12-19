-- Black Arrow 3D: shop alert emails move from sales@ to 3dsales@blackarrowksa.com (19 Dec 2026).
-- DONE: run live on 19 Dec 2026, all three alerts confirmed.
-- Run in the WEBSITE's Supabase project (not the CRM): SQL Editor. Safe to re-run.
-- Run PART 1 alone first. Run PART 2 only after the test email arrives in 3dsales@.

-- PART 1: test email with the saved Resend key, the new sender and the new address. Changes nothing.
select net.http_post(
  url     := 'https://api.resend.com/emails',
  headers := jsonb_build_object('Authorization', 'Bearer ' || decrypted_secret, 'Content-Type', 'application/json'),
  body    := jsonb_build_object(
    'from',    'Black Arrow 3D <alerts@blackarrowksa.com>',
    'to',      jsonb_build_array('3dsales@blackarrowksa.com'),
    'subject', 'TEST - Black Arrow 3D shop alerts',
    'text',    'This is a test. Shop alerts can now reach this inbox.')
) as test_sent
from vault.decrypted_secrets where name = 'resend_api_key' limit 1;

-- PART 2: edits only the sender and the address inside the three live alert functions, and adds
-- 3dsales@ to the people who may approve reviews (sales@ stays as a backup).
do $$
declare fn text; src text;
begin
  foreach fn in array array['notify_new_review', 'notify_restock_alert', 'notify_failed_bank_order'] loop
    if to_regprocedure('public.' || fn || '()') is null then
      raise notice '% not installed, skipped', fn;
      continue;
    end if;
    src := pg_get_functiondef(to_regprocedure('public.' || fn || '()'));
    -- whatever address the alert goes to now (the live review alert did not use sales@)
    src := regexp_replace(src, '(''to'',\s*(jsonb_build_array\()?)''[^'']*''', '\1''3dsales@blackarrowksa.com''');
    src := replace(src, 'onboarding@resend.dev', 'alerts@blackarrowksa.com');
    execute src;
  end loop;
end $$;

insert into public.review_admins (email) values ('3dsales@blackarrowksa.com') on conflict do nothing;

-- Check: three rows, every one should say true / true.
select p.proname as alert,
       p.prosrc like '%''3dsales@blackarrowksa.com''%' as goes_to_3dsales,
       p.prosrc like '%alerts@blackarrowksa.com%' as new_sender
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('notify_new_review', 'notify_restock_alert', 'notify_failed_bank_order');
