// Timed prices, laid over the CRM rows in crm-catalog.js, so the store (/api/availability) and the checkout show
// and charge the same price. Example: { id: 'snapmaker-u1', variant: '', price: 5099, until: '2026-12-21T00:00:00+03:00' }
// First used 17 Dec 2026 for the Snapmaker U1; taken off early because the printer sold out. Commit 48e31ce1f has
// every piece of that offer (price, gift, slide, bar, offers card) if one like it is needed again.
const PRICE_PROMOS = [];

function active(promo, now) { return !promo.until || (now == null ? Date.now() : now) < Date.parse(promo.until); }

function applyPromos(rows, now) {
  return rows.map((r) => {
    const promo = PRICE_PROMOS.find((x) => x.id === r.id && x.variant === (r.variant || '') && active(x, now));
    if (!promo || r.price == null || r.price <= promo.price) return r;
    return Object.assign({}, r, { price: promo.price, oldPrice: Math.max(r.price, r.oldPrice || 0) });
  });
}

module.exports = { PRICE_PROMOS, active, applyPromos };
