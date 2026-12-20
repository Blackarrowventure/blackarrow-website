// Called by the cart page after Tabby sends the customer back. The work is in api/_lib/tabby-orders.js.
const { db } = require('../_lib/db');
const { settle } = require('../_lib/tabby-orders');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!process.env.TABBY_SECRET_KEY) return res.status(500).json({ error: 'payment_not_configured' });
  res.setHeader('Cache-Control', 'no-store');

  const ref = String((req.query && req.query.ref) || '');
  if (!/^[a-f0-9]{24}$/.test(ref)) return res.status(400).json({ error: 'invalid_ref' });

  let rows;
  try {
    rows = await db('GET', 'tabby_orders?order_ref=eq.' + ref + '&select=order_ref,status,amount_cents,tabby_payment_id,details');
  } catch (e) {
    return res.status(502).json({ error: 'order_store_unavailable' });
  }
  const order = rows && rows[0];
  if (!order || !order.tabby_payment_id) return res.status(404).json({ error: 'order_not_found' });
  const orderNumber = (order.details && order.details.order_number) || null;
  try {
    const r = await settle(order);
    return res.status(200).json(Object.assign({ status: r.status, orderNumber }, r.status === 'paid' ? { emailsSent: r.emailsSent } : {}));
  } catch (e) {
    console.error('tabby verify failed:', e.message);
    return res.status(502).json({ error: e.message === 'capture_failed' ? 'capture_failed' : 'verify_failed' });
  }
};
