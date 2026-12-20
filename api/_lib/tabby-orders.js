// Settling a Tabby order: ask Tabby for the real payment status, capture it if it is authorised,
// and only then mark the order paid (emails + CRM follow in afterPaid). Shared by
//   api/tabby/verify.js      the customer coming back from Tabby
//   api/cron/indexnow.js     once a day, for customers who paid and closed the tab before coming back
const { db } = require('./db');
const { afterPaid } = require('./order-emails');

const TABBY_API = 'https://api.tabby.ai/api/v2';

// order: a tabby_orders row (order_ref, status, amount_cents, tabby_payment_id).
// Returns { status: 'paid' | 'failed' | 'pending', emailsSent }. Throws when Tabby or the database
// cannot be reached, with code 'capture_failed' when Tabby refused the capture.
async function settle(order) {
  const ref = order.order_ref;
  if (order.status === 'paid') {
    const done = await afterPaid('tabby_orders', ref);
    return { status: 'paid', emailsSent: done.emailsSent };
  }
  const auth = { Authorization: 'Bearer ' + process.env.TABBY_SECRET_KEY, 'Content-Type': 'application/json' };
  const pr = await fetch(TABBY_API + '/payments/' + order.tabby_payment_id, { headers: auth });
  const text = await pr.text();
  let payment;
  try { payment = JSON.parse(text); } catch (e) {
    console.error('tabby payment status non-json:', pr.status, text.slice(0, 200));
    throw new Error('tabby_status_' + pr.status);
  }

  if (payment.status === 'AUTHORIZED') {
    const cr = await fetch(TABBY_API + '/payments/' + order.tabby_payment_id + '/captures', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ amount: (order.amount_cents / 100).toFixed(2) }),
    });
    if (!cr.ok) {
      console.error('tabby capture failed:', ref, cr.status);
      throw new Error('capture_failed');
    }
  } else if (payment.status === 'REJECTED' || payment.status === 'EXPIRED') {
    await db('PATCH', 'tabby_orders?order_ref=eq.' + ref, { status: 'failed' }, 'return=minimal');
    return { status: 'failed', emailsSent: false };
  } else if (payment.status !== 'CLOSED') {
    return { status: 'pending', emailsSent: false };
  }

  await db('PATCH', 'tabby_orders?order_ref=eq.' + ref + '&status=eq.pending', {
    status: 'paid',
    paid_at: new Date().toISOString(),
  }, 'return=minimal');
  const done = await afterPaid('tabby_orders', ref);
  return { status: 'paid', emailsSent: done.emailsSent };
}

// Every Tabby order of the last 7 days still waiting, at least 30 minutes old (a customer may still
// be paying a newer one). Newest first, 25 at most, stopping after 20 seconds.
async function settlePending() {
  if (!process.env.TABBY_SECRET_KEY) return { checked: 0, paid: 0, failed: 0, errors: 0 };
  const iso = (ms) => new Date(Date.now() - ms).toISOString();
  const rows = await db('GET', 'tabby_orders?status=eq.pending&tabby_payment_id=not.is.null&created_at=gte.' + iso(7 * 864e5) +
    '&created_at=lte.' + iso(30 * 60e3) + '&order=created_at.desc&limit=25&select=order_ref,status,amount_cents,tabby_payment_id');
  const out = { checked: 0, paid: 0, failed: 0, errors: 0 };
  const end = Date.now() + 20000;
  for (const order of rows || []) {
    if (Date.now() > end) break;
    out.checked++;
    try {
      const r = await settle(order);
      if (r.status === 'paid') { out.paid++; console.log('tabby: settled without the customer returning', order.order_ref); }
      if (r.status === 'failed') out.failed++;
    } catch (e) {
      out.errors++;
      console.error('tabby: daily check failed', order.order_ref, e.message);
    }
  }
  return out;
}

module.exports = { settle, settlePending };
