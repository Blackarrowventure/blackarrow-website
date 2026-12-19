-- Black Arrow 3D: a safety net for bank-transfer / cash-at-pickup orders that could not reach the
-- CRM's Online Orders inbox (api/bank-order.js), even after the client-side retries and the
-- server's own Cash-vs-Bank-transfer retry. Before this, a failure here was completely silent: the
-- order confirmation email had already gone out, so nobody - not the customer, not the shop -
-- ever found out the order never reached the CRM (this is what happened to BAV-3D-5081, 4 Dec 2026).
--
-- Run in the Supabase dashboard -> SQL editor, on the WEBSITE's own project (not the CRM project) -
-- the same one 3d-restock-alerts.sql runs on, since it reuses that project's "resend_api_key" Vault
-- secret. Safe to re-run.
--
-- The table has Row Level Security on and no policies, so nobody can read it from the site; only
-- the server (service_role, via api/_lib/db.js) can insert into it. To recover an order, read its
-- payload here and either hand it to Claude in the CRM (it maps 1:1 to the bav3d_online_order_receive
-- RPC's input) or re-submit it by hand. Mark resolved = true once it is handled.

create extension if not exists pg_net;

create table if not exists public.failed_bank_orders (
  id          bigint generated always as identity primary key,
  order_ref   text        not null,
  reason      text        not null,
  payload     jsonb       not null,
  resolved    boolean     not null default false,
  created_at  timestamptz not null default now()
);
alter table public.failed_bank_orders enable row level security;

-- Email 3dsales@ immediately, the same way 3d-restock-alerts.sql does, so someone finds out the same
-- day instead of from a confused customer weeks later.
create or replace function public.notify_failed_bank_order() returns trigger
language plpgsql security definer set search_path = public, extensions, vault as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  if k is null then return new; end if;
  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from',    'Black Arrow 3D <alerts@blackarrowksa.com>',
      'to',      jsonb_build_array('3dsales@blackarrowksa.com'),
      'subject', 'Order did not reach the CRM: ' || new.order_ref,
      'text',    'A bank-transfer / cash-at-pickup order was placed on the website, but it could not be sent to the CRM''s Online Orders inbox even after retries.' || E'\n\n' ||
                 'Order ref: ' || new.order_ref || E'\n' ||
                 'Reason: ' || new.reason || E'\n\n' ||
                 'The order was NOT lost - its full details are saved. In the Supabase SQL editor (this project), run:' || E'\n' ||
                 'select payload from public.failed_bank_orders where order_ref = ''' || new.order_ref || ''';' || E'\n\n' ||
                 'Then hand that payload to Claude in the CRM to have the order re-created in the Online Orders inbox.')
  );
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists failed_bank_orders_notify on public.failed_bank_orders;
create trigger failed_bank_orders_notify after insert on public.failed_bank_orders
  for each row execute function public.notify_failed_bank_order();
