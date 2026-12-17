// Timed prices (first used 17 Dec 2026, Afzal: Snapmaker U1 at 5,099 SAR for 3 days). Laid over the CRM rows in
// crm-catalog.js, so the store (/api/availability) and the checkout show and charge the same price, and
// both go back to the CRM price by themselves at `until`. The nightly price sync then restores the static pages.
// Keep the end time the same as GIFTS in 3d-store.js and U1_OFFER_UNTIL in scripts/generate_3d_static.py.
const U1_OFFER_UNTIL = '2026-12-21T00:00:00+03:00'; // last day: Sunday 20 December 2026, Saudi time
const PRICE_PROMOS = [{ id: 'snapmaker-u1', variant: '', price: 5099, until: U1_OFFER_UNTIL }];

function active(promo, now) { return !promo.until || (now == null ? Date.now() : now) < Date.parse(promo.until); }

function applyPromos(rows, now) {
  return rows.map((r) => {
    const promo = PRICE_PROMOS.find((x) => x.id === r.id && x.variant === (r.variant || '') && active(x, now));
    if (!promo || r.price == null || r.price <= promo.price) return r;
    return Object.assign({}, r, { price: promo.price, oldPrice: Math.max(r.price, r.oldPrice || 0) });
  });
}

module.exports = { PRICE_PROMOS, U1_OFFER_UNTIL, active, applyPromos };
