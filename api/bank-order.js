// A bank transfer order, sent by the cart once its order email has gone out, so it also lands in
// the CRM's Online Orders inbox (as not paid yet). Prices and delivery are recomputed from the
// live catalog. The coupon and the rewards balance the cart already used are checked here, not
// taken from the browser: the coupon by its redemption, the rewards by what the CRM recorded as
// spent on this order; member free delivery by the signed-in account. Anything that cannot be
// checked is flagged in the order notes. The order waits in the CRM until it is confirmed (as an
// Unpaid invoice) or rejected.
const { buildOrder, stockProblem, hasNoPayLater, DEPOSIT_PRODUCTS } = require('./_lib/pricing');
const { liveProducts } = require('./_lib/crm-catalog');
const { crmDetails, sendBankOrder } = require('./_lib/crm-orders');
const rewards = require('./_lib/rewards');
const { db, rateHit, clientIp, websiteUser } = require('./_lib/db');

// ---- Bank transfer receipt (Afzal, 4 Dec 2026) ----
// A bank-transfer customer must attach a screenshot or PDF of the transfer before the order can be
// placed. The cart sends it here first ({ action: 'receipt' }), as base64 (images already shrunk to a
// JPEG in the browser; PDFs up to 3 MB, inside Vercel's 4.5 MB request limit). It is saved in the
// PRIVATE Supabase Storage bucket "bank-receipts" (made on first use) and a signed link valid for a
// year comes back; the link goes into the shop's order email and the CRM order notes. This lives in
// bank-order.js because the site is at Vercel's 12-function limit.
const RECEIPT_BUCKET = 'bank-receipts';
const RECEIPT_MAX = 3 * 1024 * 1024;
const RECEIPT_LINK_SECONDS = 365 * 24 * 3600;
const RECEIPT_TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

// What the file really is, from its first bytes (not what the browser claims).
function receiptKind(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (buf.length > 5 && buf.slice(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  return null;
}

async function storage(method, path, body, contentType) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('supabase_not_configured');
  const r = await fetch(url + '/storage/v1/' + path, {
    method,
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': contentType || 'application/json' },
    body: body == null ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)),
  });
  const text = await r.text();
  if (!r.ok) {
    const e = new Error('storage_' + r.status);
    e.body = text.slice(0, 300);
    throw e;
  }
  return text ? JSON.parse(text) : null;
}

async function saveReceipt(req, res, body) {
  if (!(await rateHit('bank-receipt:' + clientIp(req), 10, '1 hour')) || !(await rateHit('bank-receipt:all', 200, '1 day'))) {
    return res.status(429).json({ error: 'too_many_uploads' });
  }
  const orderId = String(body.orderId || '').trim();
  if (!/^[A-Za-z0-9-]{3,40}$/.test(orderId)) return res.status(400).json({ error: 'invalid_order_id' });
  const b64 = String(body.data || '');
  if (!b64 || b64.length > Math.ceil(RECEIPT_MAX / 3) * 4 + 8) return res.status(413).json({ error: 'receipt_too_large' });
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length || buf.length > RECEIPT_MAX) return res.status(413).json({ error: 'receipt_too_large' });
  const kind = receiptKind(buf);
  if (!kind) return res.status(400).json({ error: 'receipt_type' });

  const path = orderId + '-' + Date.now().toString(36) + '-' + require('crypto').randomBytes(6).toString('hex') + '.' + kind;
  const upload = () => storage('POST', 'object/' + RECEIPT_BUCKET + '/' + path, buf, RECEIPT_TYPES[kind]);
  try {
    try {
      await upload();
    } catch (e) {
      // First receipt ever: make the private bucket, then try again.
      if (!/not.?found/i.test(e.body || '') && e.message !== 'storage_404') throw e;
      await storage('POST', 'bucket', { id: RECEIPT_BUCKET, name: RECEIPT_BUCKET, public: false, file_size_limit: RECEIPT_MAX, allowed_mime_types: Object.values(RECEIPT_TYPES) })
        .catch((err) => { if (!/exists|duplicate/i.test(err.body || '')) throw err; });
      await upload();
    }
    const signed = await storage('POST', 'object/sign/' + RECEIPT_BUCKET + '/' + path, { expiresIn: RECEIPT_LINK_SECONDS });
    const rel = signed && (signed.signedURL || signed.signedUrl);
    if (!rel) throw new Error('no_signed_url');
    return res.status(200).json({ ok: true, url: process.env.SUPABASE_URL + '/storage/v1' + (rel.startsWith('/') ? rel : '/' + rel) });
  } catch (e) {
    console.error('bank-order: receipt upload failed', orderId, e.message, e.body || '');
    return res.status(502).json({ error: 'receipt_upload_failed' });
  }
}

// Only a link this endpoint made is trusted into the order notes.
function receiptLink(v) {
  const u = String(v || '').trim();
  const base = String(process.env.SUPABASE_URL || '') + '/storage/v1/object/sign/' + RECEIPT_BUCKET + '/';
  return base.length > 40 && u.startsWith(base) && u.length < 1200 && !/\s/.test(u) ? u : '';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch (e) {
    return res.status(400).json({ error: 'invalid_json' });
  }
  if (body.action === 'receipt') return saveReceipt(req, res, body);

  const orderId = String(body.orderId || '').trim();
  if (!/^[A-Za-z0-9-]{3,40}$/.test(orderId)) return res.status(400).json({ error: 'invalid_order_id' });

  // Flood guard: 5 bank-transfer orders per visitor per hour, 100 a day in total.
  if (!(await rateHit('bank-order:' + clientIp(req), 5, '1 hour')) || !(await rateHit('bank-order:all', 100, '1 day'))) {
    return res.status(429).json({ error: 'too_many_orders' });
  }

  const s = (v, max) => String(v || '').trim().slice(0, max);
  const b = body.billing || {};
  const name = (s(b.firstName, 60) + ' ' + s(b.lastName, 60)).trim();
  const phone = s(b.phone, 20);
  if (!name || !phone) return res.status(400).json({ error: 'invalid_billing' });

  const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
  const checks = [];
  // Cash is only for self pickup (paid when the customer collects); it gets the same saving.
  const cash = body.payment === 'cash';
  if (cash && body.shipping !== 'pickup') return res.status(400).json({ error: 'cash_pickup_only' });
  if (cash && hasNoPayLater(body.items)) return res.status(400).json({ error: 'cash_not_available' });

  // Signed-in customer: a pickup order paid by bank transfer or cash hides the Email box, so the
  // order used to reach the CRM with no email and never showed in the customer's account (Order
  // History / Tracking match on email). Fill it from the verified account email instead.
  let accountEmail = '';
  if (body.authToken) {
    try {
      const u = await websiteUser(String(body.authToken));
      if (u && u.email && u.email_confirmed_at) accountEmail = String(u.email).trim().slice(0, 120);
    } catch (e) {
      console.error('bank-order: account lookup failed', e.message);
    }
  }

  // Signed-in member: Gold / Platinum free Regular delivery comes from their account.
  let member = null;
  if (body.authToken && rewards.configured()) {
    try {
      const m = await rewards.memberForToken(String(body.authToken), { enroll: false });
      if (m && m.member) member = m.member;
    } catch (e) {
      console.error('bank-order: member lookup failed', e.message);
    }
  }

  // Refuse rather than price against stale/default stock if the CRM can't be reached right now.
  let products;
  try {
    products = await liveProducts();
  } catch (e) {
    return res.status(503).json({ error: 'crm_unavailable' });
  }
  const order = buildOrder(body.items, body.shipping, false, member ? { freeDelivery: rewards.freeDelivery(member) } : null, products, b.city);
  if (order.error) return res.status(400).json({ error: order.error, item: order.item, itemId: order.itemId, variantIndex: order.variantIndex, max: order.max });
  // The order is already placed (bank transfer), so a short item is flagged for staff, not refused.
  const short = stockProblem(body.items, products);
  if (short) checks.push('More than in hand: ' + short.name + ' (only ' + short.max + ' in stock)');
  const shippingCents = order.shippingCents;
  if (Math.round(num(body.shippingPrice) * 100) < shippingCents) {
    checks.push('Customer saw delivery ' + num(body.shippingPrice) + ' SAR, charged ' + shippingCents / 100 + ' SAR (free delivery not confirmed for this account)');
  }

  // Coupon: only what its redemption (used up at checkout) says.
  let couponCents = 0;
  const couponCode = s(body.couponCode, 40);
  if (couponCode) {
    const rid = s(body.couponRedemption, 80);
    try {
      const rows = rid ? await db('GET', 'coupon_redemptions?id=eq.' + encodeURIComponent(rid) + '&select=code,amount') : [];
      const r = rows && rows[0];
      if (r && String(r.code).toUpperCase() === couponCode.toUpperCase()) couponCents = Math.round(Number(r.amount) * 100);
      else checks.push('Coupon ' + couponCode + ' NOT verified: discount left off, check with the customer');
    } catch (e) {
      couponCents = Math.round(num(body.couponDiscount) * 100);
      checks.push('Coupon ' + couponCode + ' could not be checked just now: check it');
    }
  }

  // Rewards: what the CRM recorded as spent on this order (the cart spends it just before sending).
  let rewardsCents = 0;
  const rewardsClaimed = num(body.rewardsUsed);
  if (rewardsClaimed) {
    try {
      const used = await rewards.redeemedFor(orderId);
      rewardsCents = Math.round(used * 100);
      if (Math.abs(used - rewardsClaimed) > 0.009) checks.push('Rewards: customer claimed ' + rewardsClaimed + ' SAR, CRM recorded ' + used + ' SAR used');
    } catch (e) {
      rewardsCents = Math.round(rewardsClaimed * 100);
      checks.push('Rewards ' + rewardsClaimed + ' SAR could not be checked just now: check the loyalty history');
    }
  }

  const discountCents = Math.min(couponCents + rewardsCents, order.itemsCents);
  // Bank transfer / cash-at-pickup saving: 1% off the items after coupon / rewards, with the result
  // rounded to the NEAREST even whole riyal; an order that is already even goes to the next even
  // riyal down, so every order gets a discount (130 -> 128, 20 -> 18). Delivery fees are even, so
  // the total is too. The cart (3d-store.js bankSaving) shows the same.
  // Printer Starter Deal order (printer + filament): the filament already has its deal, so the saving
  // is worked out on the rest of the order only (owner's rule, 24 Dec 2026; was: no saving at all).
  const printerDeal = !!(order.offer && order.offer.kind === 'printer');
  const filamentCents = printerDeal ? order.lines.filter((l) => l.category === 'Filament').reduce((t, l) => t + l.unitCents * l.qty, 0) : 0;
  const savingBase = order.itemsCents - filamentCents - discountCents;
  let evenPay = Math.round((savingBase - savingBase * 0.01) / 200) * 200;
  if (evenPay >= savingBase) evenPay = Math.ceil(savingBase / 200) * 200 - 200;
  const savingCents = savingBase <= 0 || evenPay <= 0 ? 0 : savingBase - evenPay;
  const totalCents = order.itemsCents - discountCents - savingCents + shippingCents;

  const details = crmDetails(Object.assign({}, order, { discountCents: discountCents + savingCents, shippingCents, totalCents, feeCents: 0 }));
  const notes = [];
  if (couponCents) notes.push('Coupon ' + couponCode + ': -' + couponCents / 100 + ' SAR');
  if (rewardsCents) notes.push('Loyalty Rewards used: -' + rewardsCents / 100 + ' SAR');
  if (order.gift) notes.push('Gift: ' + order.gift.spools + ' x 1 kg eSUN filament free with the ' + order.gift.withName + ' (' + order.gift.savedCents / 100 + ' SAR)');
  if (order.offer) notes.push('Offer: ' + order.offer.name + ' (' + order.offer.spools + ' spools): -' + order.offer.savedCents / 100 + ' SAR, already in the item prices');
  if (savingCents) notes.push((cash ? 'Cash payment saving (about 1%, rounded to an even total): -' : 'Bank transfer saving (about 1%, rounded to an even total): -') + (savingCents / 100) + ' SAR');
  checks.forEach((c) => notes.push('CHECK: ' + c));
  const discountNote = discountCents + savingCents ? notes.join(' · ') : null;
  if (!cash) {
    const receipt = receiptLink(body.receiptUrl);
    const ref = s(body.transferRef, 40).replace(/[^\w\s\-/#.]/g, '');
    notes.push(receipt ? 'TRANSFER RECEIPT: ' + receipt : 'CHECK: no transfer receipt was attached');
    if (ref) notes.push('Transfer reference: ' + ref);
  }
  // Pay half to reserve: half the total by bank transfer now, the rest before delivery.
  const deposit = !cash && order.lines.some((l) => DEPOSIT_PRODUCTS.includes(l.id));
  const depositNowCents = deposit ? Math.ceil(totalCents / 200) * 100 : 0;
  if (deposit) {
    notes.push('PAY HALF TO RESERVE: customer transfers ' + depositNowCents / 100 + ' SAR now (50%), and pays the other ' +
      (totalCents - depositNowCents) / 100 + ' SAR before delivery. Do not deliver until the full ' + totalCents / 100 + ' SAR is paid.');
  }
  notes.push(cash
    ? 'CASH AT PICKUP: collect ' + totalCents / 100 + ' SAR in cash when the customer picks up, then mark the invoice Paid.'
    : deposit
      ? 'Bank transfer: check the first ' + depositNowCents / 100 + ' SAR reached the bank; mark the invoice Paid only when the whole amount is in.'
      : 'Bank transfer: check the amount reached the bank before marking the invoice Paid.');

  const order_ = Object.assign(details, {
    order_ref: orderId,
    source: 'bank',
    method_label: cash ? 'Cash at Pickup' : 'Bank Transfer',
    payment_method: cash ? 'Cash' : 'Bank transfer',
    paid: false,
    customer_name: name,
    customer_phone: phone,
    customer_email: s(b.email, 120) || accountEmail,
    customer_city: s(b.city, 60),
    customer_address: [s(b.street, 120), s(b.building, 20), s(b.apartment, 40), s(b.postalCode, 20)].filter(Boolean).join(', '),
    discount_note: discountNote,
    notes: notes.join(' · '),
  });
  try {
    try {
      await sendBankOrder(order_);
    } catch (e) {
      // Until the CRM accepts 'Cash' for website orders (bav-crm migration 0192), file it as an
      // unpaid bank-style order with the cash instruction at the front of the notes.
      if (!cash) throw e;
      console.error('bank-order: CRM refused Cash, retrying as Bank transfer', orderId, e.message);
      await sendBankOrder(Object.assign({}, order_, { payment_method: 'Bank transfer', notes: 'PAYMENT: CASH AT PICKUP · ' + order_.notes }));
    }
  } catch (e) {
    console.error('bank-order: CRM inbox failed', orderId, e.message, e.detail || '');
    // Never lose the order: save it so it can be recovered even though the customer already has
    // their confirmation email and nothing here can hold up the response any further.
    try {
      await db('POST', 'failed_bank_orders', {
        order_ref: orderId,
        reason: (e.message || 'unknown') + (e.detail ? ' - ' + e.detail : ''),
        payload: order_,
      }, 'return=minimal');
    } catch (e2) {
      console.error('bank-order: failed_bank_orders insert ALSO failed', orderId, e2.message);
    }
    return res.status(502).json({ error: 'crm_unavailable' });
  }
  return res.status(200).json({ ok: true });
};
