// Server-side order pricing shared by Paymob and Tabby, recomputed from the
// catalog so a browser can never set its own prices, shipping or discount.
// Mirrors the cart page in 3d/assets/js/3d-store.js.
const catalog = require('../../3d/assets/data/3d-products.json');
const { active } = require('./promos');

const MAX_LINES = 20;
const MAX_QTY = 10;
// Free Regular delivery: 3D Artwork worth 100+ SAR, or a whole order of 500+ SAR (was 3,000 until 15 Nov 2026).
const FREE_SHIP_ARTWORK_MIN = 100;
const FREE_SHIP_ORDER_MIN = 500;

// Offers (29 Nov 2026, Afzal; shown on /3d/offers/). Applied by lowering each qualifying spool's unit
// price, so every payment route, the emails and the CRM invoice carry the offer price. Never combined:
//   Printer Starter Deal: an order with any 3D printer -> every filament spool 5 SAR off (TPU too).
//   Filament packs (no printer, any brands): 5+ spools -> 2 SAR off each (Starter Pack), 10+ -> 4 SAR off
//   each (Maker Pack), 15+ -> 5 SAR off each (Pro Pack); amounts changed 30 Nov 2026. TPU is not counted and gets no pack price.
// The cart page (3d-store.js cartOffer) works out the same.
const OFFERS = { printerOffCents: 500, starterMin: 5, starterOffCents: 200, makerMin: 10, makerOffCents: 400, proMin: 15, proOffCents: 500 };
// Gift (2 Dec 2026, Afzal; shown on /3d/offers/ and the A1 page): every Bambu Lab A1 Combo in the order makes
// one 1 kg eSUN spool (PLA or PETG, any colour in stock) free. The customer adds the spool they want; the first
// eSUN spools in the cart, up to one per A1 Combo, go to 0 SAR as their own "free gift" line. Gift spools take no
// other offer and do not count towards packs or the Printer Starter Deal. 3d-store.js (giftPlan) works out the same.
// Only PLA and PETG spools are gifts (not ASA+ / ABS+).
const GIFTS = [
  { printerId: 'bambu-lab-a1', variant: /^combo/i, label: 'Bambu Lab A1 Combo' },
];
const GIFT_SPOOL = /^esun-(pla|petg)-/;
function giftFor(l) { return GIFTS.find((g) => g.printerId === l.id && (!g.variant || g.variant.test(l.variantLabel || '')) && active(g)) || null; }
function isGiftSpool(l) { return l.category === 'Filament' && GIFT_SPOOL.test(l.id || ''); }
function applyGift(lines) {
  const printers = lines.filter(giftFor);
  let left = printers.reduce((a, l) => a + l.qty, 0);
  if (!left) return null;
  const withName = Array.from(new Set(printers.map((l) => giftFor(l).label))).join(' / ');
  let spools = 0, savedCents = 0;
  for (let i = 0; i < lines.length && left > 0; i++) {
    const l = lines[i];
    if (l.gift || !isGiftSpool(l)) continue;
    const free = Math.min(left, l.qty);
    const giftLine = Object.assign({}, l, { qty: free, unitCents: 0, gift: true, giftWith: withName, name: l.name + ' (free gift with ' + withName + ')' });
    savedCents += l.unitCents * free;
    if (free === l.qty) lines[i] = giftLine; else { l.qty -= free; lines.splice(i + 1, 0, giftLine); i++; }
    left -= free; spools += free;
  }
  return spools ? { name: withName + ' gift: 1 kg eSUN filament free', withName, spools, savedCents } : null;
}
function isTpu(product) {
  return /(^|-)tpu(-|$)/i.test(product.id || '') || /\bTPU\b/.test(product.name || '');
}
// YARN PLA: launch price ended 27 Dec 2026 (84 SAR); it now takes the pack and printer offers like other PLA.
function isYarn(product) {
  return false;
}
function offerFor(lines) {
  const filament = lines.filter((l) => l.category === 'Filament' && !l.gift);
  if (!filament.length) return null;
  if (lines.some((l) => l.category === '3D Printers')) {
    return { kind: 'printer', name: 'Printer Starter Deal', offCents: OFFERS.printerOffCents, applies: (l) => !l.yarn,
      spools: filament.reduce((a, l) => a + l.qty, 0) };
  }
  const spools = filament.filter((l) => !l.tpu && !l.yarn).reduce((a, l) => a + l.qty, 0);
  if (spools >= OFFERS.proMin) return { kind: 'pro', name: 'Pro Pack', offCents: OFFERS.proOffCents, applies: (l) => !l.tpu && !l.yarn, spools };
  if (spools >= OFFERS.makerMin) return { kind: 'maker', name: 'Maker Pack', offCents: OFFERS.makerOffCents, applies: (l) => !l.tpu && !l.yarn, spools };
  if (spools >= OFFERS.starterMin) return { kind: 'starter', name: 'Starter Pack', offCents: OFFERS.starterOffCents, applies: (l) => !l.tpu && !l.yarn, spools };
  return null;
}

function unitPrice(product, variantIndex) {
  if (product.variants && product.variants.length) {
    const v = product.variants[variantIndex];
    if (!v || v.available === false) return null;
    return v.price;
  }
  if (product.available === false) return null;
  return product.onSale && product.salePrice != null ? product.salePrice : product.price;
}

function priceCart(items, products) {
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_LINES) return null;
  const byId = new Map((products || catalog.products).map((p) => [p.id, p]));
  const lines = [];
  let itemsCents = 0;
  let artworkCents = 0;
  const categories = new Set();
  for (const item of items) {
    const product = byId.get(item && item.productId);
    const qty = Number(item && item.qty);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return null;
    const variantIndex = item.variantIndex == null ? null : Number(item.variantIndex);
    if (product.variants && product.variants.length && variantIndex == null) return null;
    const unit = unitPrice(product, variantIndex == null ? 0 : variantIndex);
    if (unit == null) return null;
    const unitCents = Math.round(unit * 100);
    const variant = product.variants && product.variants.length ? product.variants[variantIndex] : null;
    const name = variant && variant.label ? product.name + ' - ' + variant.label : product.name;
    lines.push({ id: product.id, name, productName: product.name, brand: product.brand || '', category: product.category, variantLabel: variant && variant.label ? variant.label : '', unitCents, qty, tpu: isTpu(product), yarn: isYarn(product) });
    if (product.category === '3D Artwork') artworkCents += unitCents * qty;
    categories.add(product.category);
  }
  // The A1 Combo gift first (free spools take no other offer), then the offer price on qualifying
  // filament lines (see OFFERS above), then the items total.
  const gift = applyGift(lines);
  const found = offerFor(lines);
  let offer = null;
  if (found) {
    let savedCents = 0;
    for (const l of lines) {
      if (l.category !== 'Filament' || l.gift || !found.applies(l)) continue;
      const off = Math.min(found.offCents, l.unitCents);
      l.unitCents -= off;
      savedCents += off * l.qty;
    }
    if (savedCents > 0) offer = { kind: found.kind, name: found.name, spools: found.spools, offCents: found.offCents, savedCents };
  }
  for (const l of lines) itemsCents += l.unitCents * l.qty;
  // Free Regular delivery: any order with a 3D printer, 3D artwork from 100 SAR, anything from 500 SAR.
  const freeShipping = categories.has('3D Printers') || artworkCents >= FREE_SHIP_ARTWORK_MIN * 100 || itemsCents >= FREE_SHIP_ORDER_MIN * 100;
  return { lines, itemsCents, freeShipping, categories, offer, gift };
}

// The first cart line asking for more than is in hand (the CRM's max_qty, see crm-catalog.js),
// as { name, max }; null when everything fits. Lines for the same option are added up.
function stockProblem(items, products) {
  const byId = new Map((products || catalog.products).map((p) => [p.id, p]));
  const wanted = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const product = byId.get(item && item.productId);
    if (!product) continue;
    const vi = item.variantIndex == null ? null : Number(item.variantIndex);
    const variant = vi != null && product.variants ? product.variants[vi] : null;
    const max = variant ? variant.maxQty : product.maxQty;
    if (max == null) continue;
    const key = product.id + '|' + vi;
    const qty = (wanted.get(key) || 0) + (Number(item.qty) || 0);
    wanted.set(key, qty);
    if (qty > max) return { name: variant && variant.label ? product.name + ' - ' + variant.label : product.name, max, id: product.id, variantIndex: vi };
  }
  return null;
}

// Pay-later (Tabby / Tamara) service fee (Afzal: 3.5% from 26 Nov 2026, 5% from 21 Dec 2026): 5% of the whole order
// (items less rewards, plus delivery) on every pay-later order, rounded to the halala.
// The cart (3d-store.js bnplFee / bnplFeeFor) shows the same.
const BNPL_FEE_RATE = 0.05;
function bnplFeeCents(baseCents) {
  return baseCents > 0 ? Math.round(baseCents * BNPL_FEE_RATE) : 0;
}

// Everything that decides the final amount, in one place.
//   shipping: 'regular' | 'fast' | 'pickup' | 'bahrain' (flat 200 SAR, never free); payLater: add the BNPL fee;
//   rewards: { discountCents, freeDelivery } from api/_lib/rewards.js
//   products: the catalog with the CRM's stock and prices applied
//   (crm-catalog.liveProducts); defaults to the plain catalog file.
//   city: the customer's City field (Khobar / Dammam get free Standard delivery).
// Free Standard delivery to Khobar, Dammam and Dhahran (owner's rule, 6 Nov 2026; Dhahran added 1 Dec 2026). Matched on the
// customer's City field, English or Arabic; same test as isFreeCity() in 3d-store.js.
// Free Standard delivery to Khobar / Dammam. Same test as the checkout (3d-store.js isFreeCity):
// the usual spellings, plus small typos ("Kobar", "Damam", "الدمامم") via edit distance.
const FREE_CITY_NAMES = ['khobar', 'khubar', 'alkhobar', 'khober', 'dammam', 'damam', 'dhahran', 'dahran', 'خبر', 'دمام', 'ظهران'];
function cityNorm(s) {
  s = String(s || '').toLowerCase().trim()
    .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/^(al|el|ad|ar|as|at|an|az)[\s-]+/, '').replace(/^ال/, '');
  return s.replace(/[^a-z\u0621-\u064A]/g, '');
}
function cityDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = [];
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function freeCity(city) {
  if (/khobar|khubar|dammam|damam|dhahran|dahran|zahran|الخبر|خبر|الدمام|دمام|الظهران|ظهران/i.test(String(city || ''))) return true;
  const q = cityNorm(city);
  if (q.length < 4) return false;
  const max = q.length >= 7 ? 2 : 1;
  return FREE_CITY_NAMES.some(n => cityDist(q, n, max) <= max);
}

// Order email lines grouped by brand, then product, one line per colour/option
// (same layout as groupedSummary() in 3d/assets/js/3d-store.js):
//   KINGROON — PLA Basic Filament 1.75 mm (1 kg)
//      • Black ×1 — 65 SAR
//   (blank line)
//   Bambu Lab — A1 mini ×1 — 1,699 SAR
function groupedSummary(lines, sar) {
  const groups = [];
  const byId = new Map();
  for (const l of lines) {
    if (!byId.has(l.id)) { const g = { l, items: [] }; byId.set(l.id, g); groups.push(g); }
    byId.get(l.id).items.push(l);
  }
  const brandOrder = [];
  for (const g of groups) if (!brandOrder.includes(g.l.brand)) brandOrder.push(g.l.brand);
  groups.sort((a, b) => brandOrder.indexOf(a.l.brand) - brandOrder.indexOf(b.l.brand));
  const out = [];
  groups.forEach((g, i) => {
    if (i) out.push('');
    const brand = g.l.brand;
    let name = g.l.productName;
    if (brand && name.toLowerCase().startsWith(brand.toLowerCase() + ' ')) name = name.slice(brand.length + 1);
    const head = brand ? brand + ' — ' + name : name;
    if (g.items.length === 1 && !g.items[0].variantLabel) {
      out.push(head + ' ×' + g.items[0].qty + ' — ' + sar(g.items[0].unitCents * g.items[0].qty));
      return;
    }
    out.push(head);
    for (const l of g.items) out.push('   • ' + (l.variantLabel ? l.variantLabel + ' ' : '') + '×' + l.qty + ' — ' + (l.gift ? 'FREE GIFT with ' + l.giftWith : sar(l.unitCents * l.qty)));
  });
  out.push('');
  out.push(itemCountLine(lines));
  return out;
}

// "Items: 10 filaments · 1 printer (11 in total)" — same wording as itemCountLine() in 3d-store.js.
const COUNT_WORDS = [['3D Printers', 'printer', 'printers'], ['Filament', 'filament', 'filaments'],
  ['Accessories', 'accessory', 'accessories'], ['3D Artwork', '3D print', '3D prints'], ['Other', 'other item', 'other items']];
function itemCountLine(lines) {
  const by = {};
  let all = 0;
  for (const l of lines) { by[l.category] = (by[l.category] || 0) + l.qty; all += l.qty; }
  const parts = [];
  for (const [cat, one, many] of COUNT_WORDS) {
    const n = by[cat];
    if (n) { parts.push(n + ' ' + (n === 1 ? one : many)); delete by[cat]; }
  }
  for (const k of Object.keys(by)) parts.push(by[k] + ' ' + String(k).toLowerCase());
  return 'Items: ' + parts.join(' · ') + ' (' + all + ' in total)';
}

// True when the cart holds a product that may only be paid by bank transfer, card or Apple Pay.
function hasNoPayLater(items, products) {
  const byId = new Map((products || catalog.products).map((p) => [p.id, p]));
  return (Array.isArray(items) ? items : []).some((i) => { const p = byId.get(i && i.productId); return !!(p && p.noPayLater); });
}

// Which cart line made priceCart refuse the whole cart, when it's identifiable: a product/variant
// that was available when the customer added it but has since sold out (available: false). Malformed
// requests (bad productId, bad qty, missing variant) stay unnamed - there's nothing a customer could
// remove to fix those, so the generic invalid_cart message is all that applies.
function unavailableCartItem(items, products) {
  const byId = new Map((products || catalog.products).map((p) => [p.id, p]));
  for (const item of Array.isArray(items) ? items : []) {
    const product = byId.get(item && item.productId);
    if (!product) continue;
    const variantIndex = item.variantIndex == null ? null : Number(item.variantIndex);
    if (unitPrice(product, variantIndex == null ? 0 : variantIndex) != null) continue;
    const variant = product.variants && product.variants.length ? product.variants[variantIndex] : null;
    return { name: variant && variant.label ? product.name + ' - ' + variant.label : product.name, id: product.id, variantIndex };
  }
  return null;
}

// Why priceCart refused the cart, when it isn't "this item sold out" (see
// unavailableCartItem): too many distinct lines, or more of one line than a single
// order may hold (MAX_QTY, a per-order cap - unrelated to the CRM's real stock
// count, which stockProblem checks separately). Named so the customer is told to
// split the order, not left with a generic "please refresh" for a cap that
// refreshing can never fix - the cart page never shows or enforces this cap itself.
function cartProblem(items, products) {
  if (!Array.isArray(items) || items.length === 0) return null;
  if (items.length > MAX_LINES) return { reason: 'too_many_lines', max: MAX_LINES };
  const byId = new Map((products || catalog.products).map((p) => [p.id, p]));
  for (const item of items) {
    const product = byId.get(item && item.productId);
    const qty = Number(item && item.qty);
    if (!product || !Number.isInteger(qty) || qty <= MAX_QTY) continue;
    const variantIndex = item.variantIndex == null ? null : Number(item.variantIndex);
    const variant = variantIndex != null && product.variants ? product.variants[variantIndex] : null;
    return { reason: 'qty_limit', max: MAX_QTY, name: variant && variant.label ? product.name + ' - ' + variant.label : product.name, id: product.id, variantIndex };
  }
  return null;
}

function buildOrder(items, shipping, payLater, rewards, products, city) {
  const priced = priceCart(items, products);
  if (!priced) {
    const bad = unavailableCartItem(items, products);
    if (bad) return { error: 'invalid_cart', item: bad.name, itemId: bad.id, variantIndex: bad.variantIndex };
    const cp = cartProblem(items, products);
    if (cp && cp.reason === 'qty_limit') return { error: 'qty_limit', item: cp.name, itemId: cp.id, variantIndex: cp.variantIndex, max: cp.max };
    if (cp && cp.reason === 'too_many_lines') return { error: 'too_many_lines', max: cp.max };
    return { error: 'invalid_cart' };
  }
  // Products sold without pay-later (catalog "noPayLater", e.g. a high-value pre-order): no Tabby / Tamara.
  if (payLater && hasNoPayLater(items, products)) return { error: 'pay_later_not_available' };
  // Bahrain orders: no Tabby / Tamara, for Bahrain delivery and for a Bahrain customer's self pickup
  // (the checkout sends a Bahrain order's city as "<area>, Bahrain", or just "Bahrain" for pickup).
  if (payLater && (shipping === 'bahrain' || /(^|[\s,])bahrain\s*$/i.test(String(city || '')))) return { error: 'pay_later_not_available' };
  if (['regular', 'fast', 'pickup', 'bahrain'].indexOf(shipping) < 0) return { error: 'invalid_shipping' };

  // Free delivery only ever waives Regular shipping; Fast always stays paid. Self pickup is always free.
  const pickup = shipping === 'pickup';
  const free = pickup || (shipping === 'regular' && (priced.freeShipping || !!(rewards && rewards.freeDelivery) || freeCity(city)));
  const shippingCents = free ? 0 : shipping === 'bahrain' ? 20000 : shipping === 'fast' ? 5000 : 3000;
  const shippingLabel = pickup ? 'Self pickup (Free)'
    : shipping === 'bahrain' ? 'Bahrain delivery'
    : (shipping === 'fast' ? 'Fast shipping' : 'Regular shipping') + (free ? ' (Free)' : '');
  const discountCents = Math.min((rewards && rewards.discountCents) || 0, priced.itemsCents);
  const feeCents = payLater ? bnplFeeCents(priced.itemsCents - discountCents + shippingCents) : 0;
  const totalCents = priced.itemsCents - discountCents + shippingCents + feeCents;

  const sar = (c) => (c / 100).toLocaleString('en-US') + ' SAR';
  const summary = groupedSummary(priced.lines, sar);
  if (priced.gift) summary.push('Gift: ' + priced.gift.spools + ' x 1 kg eSUN filament free with the ' + priced.gift.withName + ', saved ' + sar(priced.gift.savedCents) + ', already in the prices above');
  if (priced.offer) summary.push('Offer: ' + priced.offer.name + ' (' + priced.offer.spools + ' filament spools), saved ' + sar(priced.offer.savedCents) + ', already in the prices above');
  if (discountCents) summary.push('Black Arrow Loyalty Rewards balance used: -' + sar(discountCents));
  if (feeCents) summary.push('Pay-later service fee: ' + sar(feeCents));
  summary.push('Shipping: ' + shippingLabel + ' — ' + (free ? 'Free' : sar(shippingCents)));
  summary.push('Grand Total: ' + sar(totalCents));

  return Object.assign({}, priced, { shippingCents, shippingLabel, feeCents, discountCents, totalCents, summary });
}

// Pay half to reserve (owner, 26 Dec 2026): an order with one of these products, paid by bank transfer,
// pays half the grand total now and the rest before delivery. Same list as 3d-store.js DEPOSIT_PRODUCTS.
const DEPOSIT_PRODUCTS = ['bambu-lab-p3c'];

module.exports = { GIFTS, DEPOSIT_PRODUCTS, buildOrder, hasNoPayLater, groupedSummary, stockProblem, freeCity, FREE_SHIP_ARTWORK_MIN, FREE_SHIP_ORDER_MIN, OFFERS };
