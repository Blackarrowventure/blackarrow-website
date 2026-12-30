/* Black Arrow 3D — product catalog + client-side cart.
   No backend yet: catalog comes from a static JSON file, cart lives in
   localStorage. Checkout/payment is a placeholder until Moyasar is
   approved and wired in. Login uses Firebase Authentication once
   configured in 3d-auth.js — this file never depends on it directly. */
(function () {
  'use strict';

  var CART_KEY = 'b3d_cart_v1';
  var MOTION_KEY = 'b3d_motion_v1';
  // Per-order cap, same as MAX_QTY in api/_lib/pricing.js - a per-order limit, not the CRM's
  // real stock count (maxQtyOf/unavailableOf already cover that). The cart UI never let this
  // actually be exceeded, but it also never enforced it, so a bulk add (e.g. holding "+") could
  // build a cart the server would then silently refuse at checkout with no indication why.
  var CHECKOUT_MAX_QTY = 10;
  function lineCap(id) {
    var max = maxQtyOf(id);
    return max == null ? CHECKOUT_MAX_QTY : Math.min(max, CHECKOUT_MAX_QTY);
  }
  // Product and compare pages need the full catalog (descriptions, FAQ, every spec row); every other
  // page loads the lite copy that scripts/generate_3d_static.py writes on each build (PageSpeed, 26 Nov 2026).
  var DATA_URL = document.querySelector('[data-b3d-product],[data-b3d-compare]')
    ? '/3d/assets/data/3d-products.json' : '/3d/assets/data/3d-products-lite.json';
  var PAGE_SIZE = 12;

  var ICONS = {
    'printer': '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="8" width="36" height="16" rx="2"/><rect x="10" y="24" width="44" height="20" rx="2"/><rect x="20" y="44" width="24" height="12" rx="1.5"/><line x1="32" y1="30" x2="32" y2="40"/><circle cx="18" cy="18" r="2" fill="currentColor" stroke="none"/></svg>',
    'spool': '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="9"/><path d="M12 20c8 6 32 6 40 0" opacity=".5"/><path d="M12 44c8-6 32-6 40 0" opacity=".5"/></svg>',
    'accessory': '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="14" width="36" height="36" rx="6"/><path d="M24 32h16M32 24v16" /></svg>',
    'artwork': '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M32 8c9 0 16 7 16 15 0 6-4 8-9 8h-3c-2 0-3 1.5-3 3.5S34 38 34 40c0 8-6 16-14 16A16 16 0 0 1 4 40a16 16 0 0 1 4-10.6"/><circle cx="20" cy="20" r="2" fill="currentColor" stroke="none"/><circle cx="30" cy="14" r="2" fill="currentColor" stroke="none"/><circle cx="42" cy="22" r="2" fill="currentColor" stroke="none"/><circle cx="14" cy="34" r="2" fill="currentColor" stroke="none"/></svg>'
  };

  var CART_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

  var WHATSAPP_SVG = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';

  /* Official Saudi Riyal symbol (SAMA, approved by royal decree Feb 2025;
     Unicode 17.0 encodes it at U+20C1, but font support for that code
     point is not yet reliable, so the government's own SVG shape is
     inlined here instead — same source file saved at
     3d/assets/images/icons/saudi-riyal-symbol.svg for reference). */
  var RIYAL_SVG = '<svg viewBox="0 0 395 432" xmlns="http://www.w3.org/2000/svg"><path d="M240.555 382.706C233.658 398 229.098 414.597 227.352 432.003L373.316 400.974C380.214 385.684 384.769 369.083 386.52 351.678L240.555 382.706Z"/><path d="M373.316 308.014C380.213 292.723 384.772 276.123 386.519 258.717L272.817 282.9V236.412L373.312 215.056C380.21 199.765 384.769 183.165 386.516 165.759L272.814 189.921V22.7383C255.391 32.5206 239.918 45.5419 227.341 60.9013V199.59L181.868 209.256V0C164.445 9.77887 148.972 22.8036 136.394 38.1631V218.917L34.6481 240.538C27.7506 255.829 23.1878 272.43 21.4376 289.835L136.394 265.405V323.948L13.1957 350.128C6.29825 365.418 1.73891 382.019 -0.0078125 399.424L128.947 372.02C139.444 369.837 148.467 363.63 154.333 355.089L177.982 320.028V320.021C180.437 316.393 181.868 312.02 181.868 307.309V255.74L227.341 246.074V339.049L373.312 308.007L373.316 308.014Z"/></svg>';


  function iconFor(category) {
    if (category === 'Filament') return ICONS.spool;
    if (category === 'Accessories') return ICONS.accessory;
    if (category === '3D Artwork') return ICONS.artwork;
    return ICONS.printer;
  }

  /* ---------------- i18n helpers ---------------- */

  function T(key) {
    return (window.BlackArrow3DI18n && window.BlackArrow3DI18n.t(key)) || key;
  }

  function isAr() {
    return !!(window.BlackArrow3DI18n && window.BlackArrow3DI18n.getLang() === 'ar');
  }

  function L(p, field) {
    if (isAr() && p[field + '_ar']) return p[field + '_ar'];
    return p[field];
  }

  function LSpecs(p) {
    if (isAr() && p.specs_ar && p.specs_ar.length) return p.specs_ar;
    return p.specs || [];
  }

  function LCompat(p) {
    if (isAr() && p.compatibility_ar && p.compatibility_ar.length) return p.compatibility_ar;
    return p.compatibility || [];
  }

  function LVariant(v) {
    if (isAr() && v.label_ar) return v.label_ar;
    return v.label;
  }

  // Variants with an "option" (e.g. filament "With spool" / "Refill") pick a colour and an
  // option separately: one dot per colour, one pill per option. The first option is the default.
  function baseOption(p) {
    var v = (p.variants || []).filter(function (x) { return x.option; })[0];
    return v ? v.option : null;
  }
  function isBaseVariant(p, v) { return !v.option || v.option === baseOption(p); }
  function LOption(v) { return isAr() && v.option_ar ? v.option_ar : v.option; }
  function cardOptionIdx(p, color, option) {
    for (var k = 0; k < p.variants.length; k++) { if (p.variants[k].color === color && p.variants[k].option === option) return k; }
    return -1;
  }

  // A card colour dot or option pill was picked on a product with options: select the
  // variant for (colour, option) and refresh the dots, pills, label, badge, button and photo.
  function pickCardOption(card, p, color, option) {
    var idx = cardOptionIdx(p, color, option);
    if (idx < 0) return;
    var v = p.variants[idx], out = v.available === false;
    card.querySelectorAll('[data-card-color]').forEach(function (c) {
      var cv = p.variants[cardOptionIdx(p, c.getAttribute('data-color'), option)];
      var cOut = !cv || cv.available === false;
      c.setAttribute('aria-pressed', String(c.getAttribute('data-color') === color));
      c.classList.toggle('is-out', cOut);
      c.setAttribute('data-out', cOut ? '1' : '0');
    });
    card.querySelectorAll('[data-card-option]').forEach(function (b) {
      var bv = p.variants[cardOptionIdx(p, color, b.getAttribute('data-card-option'))];
      b.setAttribute('aria-pressed', String(b.getAttribute('data-card-option') === option));
      b.classList.toggle('is-out', !bv || bv.available === false);
    });
    var colorLabel = card.querySelector('[data-card-color-label] strong');
    if (colorLabel) colorLabel.textContent = LVariant(v) + (out ? ' · ' + outText(p) : '');
    syncStockBadge(card, p, v);
    syncSpoolBadge(card, p, v);
    var priceEl = card.querySelector('[data-card-price]');
    if (priceEl) priceEl.innerHTML = variantPriceHtml(v, p);
    var btn = card.querySelector('[data-card-add]');
    if (btn) { btn.setAttribute('data-variant-idx', idx); btn.disabled = out; btn.textContent = out ? outText(p) : T('js_add_to_cart'); }
    clearCardLimit(card);
    var img = card.querySelector('.b3d-card__visual img');
    if (v.image && img) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.src = v.image; }
  }

  /* ---------------- Store search (English + Arabic) ----------------
     Matches English and Arabic names, short descriptions, brand and category, with
     Arabic letter variants and spaces ignored, so "A1mini" = "A1 mini" and
     "طابعة" finds the printers. */
  var SEARCH_ALIASES = {
    cat: {
      '3D Printers': 'printer printers 3d printer طابعة طابعات طابعه ثلاثية الابعاد',
      'Filament': 'filament filaments خيوط خيط فيلامنت فلمنت فلامنت',
      'Accessories': 'accessories parts spare ملحقات اكسسوارات قطع غيار',
      '3D Artwork': 'artwork gift gifts مجسمات هدايا هديه فن'
    },
    brand: {
      'Bambu Lab': 'bambu بامبو لاب', 'Creality': 'كرياليتي كريالتي', 'Elegoo': 'ايليجو اليجو',
      'Snapmaker': 'سنابميكر', 'Anycubic': 'انيكيوبك اني كيوبك', 'Flashforge': 'فلاش فورج فلاشفورج',
      'KINGROON': 'كينجرون كنجرون', 'Black Arrow': 'بلاك ارو بلاك أرو'
    }
  };
  function searchNorm(v) {
    return String(v || '').toLowerCase()
      .replace(/[ً-ْـ]/g, '')          // Arabic diacritics + tatweel
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[-_/·,.()+]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function searchHaystack(p) {
    if (p.__search) return p.__search;
    var parts = [p.name, p.name_ar, p.brand, p.category, p.shortDesc, p.shortDesc_ar,
      SEARCH_ALIASES.cat[p.category] || '', SEARCH_ALIASES.brand[p.brand] || ''];
    var h = searchNorm(parts.join(' '));
    p.__search = { spaced: h, tight: h.replace(/ /g, '') };
    return p.__search;
  }
  function searchMatches(p, q) {
    var nq = searchNorm(q);
    if (!nq) return true;
    var h = searchHaystack(p);
    if (h.tight.indexOf(nq.replace(/ /g, '')) !== -1) return true;
    return nq.split(' ').every(function (w) { return h.tight.indexOf(w) !== -1; });
  }

  function categoryLabel(cat) {
    if (cat === '3D Printers') return T('nav_3d_printers');
    if (cat === 'Filament') return T('nav_filaments');
    if (cat === 'Accessories') return T('nav_accessories');
    if (cat === '3D Artwork') return T('nav_gaming_accessories');
    return cat;
  }

  /* ---------------- Motion control ---------------- */

  function motionEnabled() {
    try {
      var stored = localStorage.getItem(MOTION_KEY);
      if (stored === 'off') return false;
      if (stored === 'on') return true;
    } catch (e) {}
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function applyMotionState(enabled) {
    document.documentElement.setAttribute('data-b3d-motion', enabled ? 'on' : 'off');
    document.querySelectorAll('[data-motion-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(!enabled));
      var label = btn.querySelector('[data-i18n-motion]') || btn;
      label.textContent = (window.BlackArrow3DI18n ? window.BlackArrow3DI18n.t(enabled ? 'js_motion_on' : 'js_motion_off') : (enabled ? 'Motion: On' : 'Motion: Off'));
    });
  }

  function initMotionToggle() {
    var enabled = motionEnabled();
    applyMotionState(enabled);
    document.querySelectorAll('[data-motion-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        enabled = !enabled;
        try { localStorage.setItem(MOTION_KEY, enabled ? 'on' : 'off'); } catch (e) {}
        applyMotionState(enabled);
      });
    });
  }

  /* ---------------- Cart ---------------- */

  function getCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    updateCartBadges(cart);
  }

  function cartCount(cart) {
    var n = 0;
    for (var id in cart) n += cart[id];
    return n;
  }

  function updateCartBadges(cart) {
    cart = cart || getCart();
    var count = cartCount(cart);
    document.querySelectorAll('[data-b3d-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.hidden = count === 0;
    });
    document.querySelectorAll('.b3d-card').forEach(function (card) { syncCardQty(card, cart); });
  }

  // Most of one cart line the shop can sell: the CRM's "In hand" count for stock-only items,
  // null = no limit (supplier / pre-order / printed to order). Same rule as api/_lib/pricing.js.
  function maxQtyOf(id) {
    var parsed = parseLineId(id);
    var p = __b3dProductsById[parsed.productId];
    if (!p) return null;
    var v = parsed.variantIndex != null && p.variants ? p.variants[parsed.variantIndex] : null;
    var m = v ? v.maxQty : p.maxQty;
    return typeof m === 'number' ? m : null;
  }

  // True once a line's product/variant has sold out entirely (CRM available: false) - unlike
  // maxQtyOf, this catches an uncapped item (maxQty null) that still went to zero, e.g. one
  // marked "Sold out" by hand rather than by running out of a counted stock number.
  function unavailableOf(id) {
    var parsed = parseLineId(id);
    var p = __b3dProductsById[parsed.productId];
    if (!p) return false;
    var v = parsed.variantIndex != null && p.variants ? p.variants[parsed.variantIndex] : null;
    return v ? v.available === false : p.available === false;
  }

  // Returns how many were actually added (fewer when stock runs out).
  /* Shows a short message on a button, then puts its own label back. The label is remembered once,
     so quick repeated clicks can never leave the message stuck on the button. */
  function flashLabel(btn, text, ms) {
    if (btn.__flash) clearTimeout(btn.__flash); else btn.__label = btn.textContent;
    btn.textContent = text;
    btn.__flash = setTimeout(function () {
      btn.__flash = null;
      btn.textContent = btn.__label;
    }, ms);
  }
  function setLabel(btn, text) {
    if (btn.__flash) { clearTimeout(btn.__flash); btn.__flash = null; }
    btn.textContent = text;
  }

  // Drops or caps any cart line that's no longer available/in enough stock. Called from
  // fetchProducts() so it runs once the catalog is known on every page, not only the cart
  // page - a stale line sitting in the cart otherwise made the checkout page's own
  // "please refresh" reload loop forever, since reloading the checkout page never touched
  // the cart that caused the error in the first place.
  function trimCart() {
    var cart = getCart();
    var changed = false;
    Object.keys(cart).forEach(function (id) {
      if (unavailableOf(id)) { delete cart[id]; changed = true; return; }
      var cap = lineCap(id);
      if (cart[id] <= cap) return;
      if (cap > 0) cart[id] = cap; else delete cart[id];
      changed = true;
    });
    if (changed) saveCart(cart);
    return changed;
  }

  function addToCart(id, qty) {
    qty = qty || 1;
    var cart = getCart();
    var have = cart[id] || 0;
    qty = Math.max(0, Math.min(qty, lineCap(id) - have));
    if (!qty) return 0;
    cart[id] = have + qty;
    saveCart(cart);
    pushAddToCartEvent(id, qty);
    showAddedToast();
    return qty;
  }

  // ---- Phone layout (19 Dec 2026, mobile audit) ----
  // Phones only: long pages keep every word, but the parts people rarely need are folded into
  // tap-to-open rows. The HTML the server sends is unchanged, so search engines see all of it.
  function isPhone() { return !!window.matchMedia && window.matchMedia('(max-width: 700px)').matches; }

  // "Added to cart / View cart" message: the small number on the cart icon was easy to miss.
  var toastTimer = null;
  function showAddedToast() {
    if (!isPhone() || document.querySelector('[data-b3d-cart-list]')) return;
    var t = document.querySelector('.b3d-toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'b3d-toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.innerHTML = '<span>' + T('js_toast_added') + '</span><a href="/3d/cart/">' + T('js_view_cart') + '</a>';
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 5000);
  }

  // A tap-to-open row: head (a heading) becomes the row's title, nodes go inside.
  function foldUp(head, nodes, where, before) {
    var d = document.createElement('details'), sum = document.createElement('summary'), body = document.createElement('div');
    d.className = 'b3d-fold';
    body.className = 'b3d-fold__body';
    where.insertBefore(d, before || null);
    sum.appendChild(head);
    d.appendChild(sum);
    nodes.forEach(function (n) { body.appendChild(n); });
    d.appendChild(body);
    return d;
  }
  // A whole section with one heading -> one row.
  function foldSection(sec) {
    if (!sec || sec.querySelector('.b3d-fold')) return null;
    var head = sec.querySelector('h2, h3, .b3d-cat-side__name');
    if (!head) return null;
    var eyebrow = sec.querySelector('.b3d-cat-side__eyebrow');
    if (eyebrow) head.textContent = eyebrow.textContent.trim() + ': ' + head.textContent.trim();
    var box = sec.querySelector(':scope > .container') || sec;
    var nodes = [].slice.call(box.childNodes).filter(function (n) { return n !== head && n.nodeName !== 'STYLE'; });
    sec.classList.add('is-folded');
    return foldUp(head, nodes, box);
  }
  // A section holding several "heading + content" groups -> one row per group.
  function foldGroups(sec) {
    [].slice.call(sec.querySelectorAll(':scope > h2')).forEach(function (h) {
      var nodes = [], n = h.nextSibling;
      while (n && n.nodeName !== 'H2') { nodes.push(n); n = n.nextSibling; }
      var mark = document.createComment('');
      sec.insertBefore(mark, h);
      var d = foldUp(h, nodes, sec, mark);
      mark.remove();
      if (d.querySelector('.b3d-fold__body > details')) d.setAttribute('data-fold-faq', '');
    });
    sec.classList.add('is-folded');
  }
  function initPhoneLayout() {
    if (!isPhone()) return;
    document.querySelectorAll('main .b3d-pg').forEach(foldGroups);
    document.querySelectorAll('.b3d-cat-side, main .b3d-guide-sec, main .b3d-kw, main [data-phone-fold]').forEach(foldSection);
    [].slice.call(document.querySelectorAll('.footer__col'), 0, 2).forEach(foldSection);
    // Wide tables scroll sideways inside their box: say so.
    document.querySelectorAll('.b3d-pg__table--wide').forEach(function (t) {
      t.parentNode.insertAdjacentHTML('beforebegin', '<p class="b3d-swipe-hint" aria-hidden="true">↔ ' + T('js_swipe_more') + '</p>');
    });
    document.querySelectorAll('[data-b3d-cat-grid]').forEach(function (g) { limitGrid(g, false); });
    document.querySelectorAll('.b3d-art-sec [data-b3d-ids]').forEach(function (g) { limitGrid(g, false, 4); });
    // The WhatsApp button steps aside while scrolling down (it covered text) and returns on
    // scrolling up or near the end of the page.
    var last = window.pageYOffset, busy = false;
    window.addEventListener('scroll', function () {
      if (busy) return;
      busy = true;
      requestAnimationFrame(function () {
        busy = false;
        var y = window.pageYOffset;
        if (Math.abs(y - last) < 12) return;
        var end = y + window.innerHeight > document.documentElement.scrollHeight - 200;
        document.body.classList.toggle('b3d-scrolling-down', y > last && y > 200 && !end);
        last = y;
      });
    }, { passive: true });
  }
  // Long category grids on phones: 12 products (4 in each 3D Artwork section), then "Show more".
  var GRID_STEP = 12;
  function limitGrid(grid, live, first) {
    first = first || GRID_STEP;
    var old = grid.parentNode.querySelector('.b3d-more');
    if (old) old.remove();
    if (!isPhone()) return;
    var cards = [].slice.call(grid.children), shown = first;
    if (cards.length <= first + 2) return;
    function paint() { cards.forEach(function (c, i) { c.classList.toggle('is-more', i >= shown); }); }
    paint();
    if (!live) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline b3d-more';
    function label() { btn.textContent = T('js_show_more').replace('{n}', cards.length - shown); }
    label();
    btn.addEventListener('click', function () {
      shown += GRID_STEP;
      paint();
      if (shown >= cards.length) btn.remove(); else label();
    });
    grid.parentNode.insertBefore(btn, grid.nextSibling);
  }
  // Product page: description clamped, everything below it in tap-to-open rows, one FAQ.
  function phoneProduct(container) {
    if (!isPhone()) return;
    var desc = container.querySelector('.b3d-pd__desc');
    if (desc && desc.scrollHeight > 130) {
      desc.classList.add('is-clamped');
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'b3d-read-more';
      more.textContent = T('js_read_more');
      more.addEventListener('click', function () { desc.classList.remove('is-clamped'); more.remove(); });
      desc.parentNode.insertBefore(more, desc.nextSibling);
    }
    container.querySelectorAll('.b3d-pd__features, .b3d-pd__specs, .b3d-pd__box, .b3d-pd__compat, .b3d-pd__warranty, .b3d-pd__guides, .b3d-pd__faq').forEach(foldSection);
    var ship = container.querySelector('.b3d-pd__shipreturn');
    if (ship) {
      var h = document.createElement('h2');
      h.textContent = T('js_ship_returns');
      foldUp(h, [ship], ship.parentNode);
    }
    var faq = container.querySelector('.b3d-pd__faq .b3d-fold__body');
    var more2 = document.querySelector('.b3d-pg [data-fold-faq]');
    if (faq && more2) {
      more2.querySelectorAll('.b3d-fold__body > details').forEach(function (d) { d.className = 'b3d-pd__faq-item'; faq.appendChild(d); });
      more2.remove();
    }
  }
  // What can be bought now comes first: in stock, then pre-order, then sold out. Each category
  // keeps its own places in a mixed list. Printers in stock: best sellers first.
  function shopOrder(list) {
    var rank = function (p) { return p.available === false && !p.preorder ? 2 : p.preorder ? 1 : 0; };
    var byCat = {};
    list.forEach(function (p, i) { (byCat[p.category] = byCat[p.category] || []).push([p, i]); });
    Object.keys(byCat).forEach(function (c) {
      byCat[c].sort(function (a, b) {
        return rank(a[0]) - rank(b[0]) ||
          (c === '3D Printers' ? (a[0].bestSeller || 99) - (b[0].bestSeller || 99) : 0) || a[1] - b[1];
      });
    });
    return list.map(function (p) { return byCat[p.category].shift()[0]; });
  }

  /* GA4/GTM ecommerce event — best-effort: if the product isn't in the
     local cache yet (fetchProducts() hasn't resolved), it's skipped rather
     than guessed at. */
  function pushAddToCartEvent(id, qty) {
    try {
      var parsed = parseLineId(id);
      var product = __b3dProductsById[parsed.productId];
      if (!product) return;
      var variant = (parsed.variantIndex != null && product.variants) ? product.variants[parsed.variantIndex] : null;
      var price = variant ? variant.price : currentPrice(product);
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'add_to_cart',
        ecommerce: {
          currency: product.currency || 'SAR',
          value: price * qty,
          items: [{
            item_id: parsed.productId,
            item_name: L(product, 'name'),
            item_variant: variant ? LVariant(variant) : undefined,
            item_brand: product.brand,
            item_category: product.category,
            price: price,
            quantity: qty
          }]
        }
      });
      pushSnapEvent('ADD_CART', {
        price: price * qty,
        currency: product.currency || 'SAR',
        item_ids: [parsed.productId],
        item_category: product.category,
        number_items: qty
      });
    } catch (e) {}
  }

  // Builds the Snap Pixel item list from whatever is still in the cart —
  // called right before the cart is cleared, on every successful checkout path.
  function snapCartPayload() {
    var cart = getCart();
    var ids = Object.keys(cart);
    var price = 0, items = 0, itemIds = [], category = null;
    ids.forEach(function (id) {
      var parsed = parseLineId(id);
      var product = __b3dProductsById[parsed.productId];
      if (!product) return;
      var variant = (parsed.variantIndex != null && product.variants) ? product.variants[parsed.variantIndex] : null;
      var unit = variant ? variant.price : currentPrice(product);
      var qty = cart[id];
      price += unit * qty;
      items += qty;
      itemIds.push(parsed.productId);
      if (!category) category = product.category;
    });
    return { price: price, currency: 'SAR', item_ids: itemIds, item_category: category, number_items: items };
  }

  // Snap Pixel — mirrors the GA4/GTM push above, best-effort (never blocks
  // the cart/checkout flow if the pixel script failed to load or is blocked).
  function pushSnapEvent(name, params) {
    try { if (window.snaptr) window.snaptr('track', name, params || {}); } catch (e) {}
  }

  function pushLeadEvent(leadType) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'generate_lead', lead_type: leadType, page_path: location.pathname });
  }

  function setQty(id, qty) {
    var cart = getCart();
    var cap = lineCap(id);
    if (qty > cap) qty = cap;
    if (qty <= 0) { delete cart[id]; } else { cart[id] = qty; }
    saveCart(cart);
  }

  function removeFromCart(id) {
    var cart = getCart();
    delete cart[id];
    saveCart(cart);
  }

  /* ---------------- Pick-your-own bundles ----------------
     A bundle product (p.bundlePick = { count, fromIds }) has no real
     variants — the buyer picks N other catalog products on its product
     page instead. Picks are kept separately from the cart (which only
     stores lineId -> qty) in their own localStorage key, keyed by the
     bundle's product id. */
  var BUNDLE_PICKS_KEY = 'b3d_bundle_picks_v1';

  function getAllBundlePicks() {
    try {
      var raw = localStorage.getItem(BUNDLE_PICKS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function getBundlePicks(productId) {
    return getAllBundlePicks()[productId] || [];
  }

  function setBundlePicks(productId, ids) {
    var all = getAllBundlePicks();
    all[productId] = ids;
    try { localStorage.setItem(BUNDLE_PICKS_KEY, JSON.stringify(all)); } catch (e) {}
  }

  /* ---------------- Data ---------------- */

  var __b3dProductsById = {};
  // Stock from the CRM's Website Inventory tab. Once a product has any row
  // there, the CRM decides every option of it: in stock only if listed with
  // quantity above 0 (or blank) and not switched off. Products with no rows,
  // or a failed lookup, keep the catalog's own flags. A lookup slower than 6s counts as failed,
  // so a slow CRM never leaves the page stuck on its pre-rendered copy.
  function fetchCrmStock() {
    var lookup = fetch('/api/availability/').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return (d && d.rows) || []; })
      .catch(function () { return []; });
    return Promise.race([lookup, new Promise(function (resolve) { setTimeout(function () { resolve([]); }, 6000); })]);
  }

  // Same rules as api/_lib/crm-catalog.js (what checkout charges): a row's
  // price replaces the catalog price; its old price is the crossed-out one.
  function applyCrmStock(rows) {
    var byProduct = {};
    rows.forEach(function (row) {
      var key = String(row.variant || '').trim().toLowerCase();
      (byProduct[row.id] = byProduct[row.id] || {})[key] = row;
    });
    Object.keys(byProduct).forEach(function (id) {
      var p = __b3dProductsById[id];
      if (!p) return;
      var crm = byProduct[id];
      var whole = crm[''];
      if (p.variants && p.variants.length) {
        p.variants.forEach(function (v) {
          var key = String(v.label || '').trim().toLowerCase();
          var row = crm[key];
          // An option with no row of its own is out of stock - it must never inherit the whole
          // product's row (e.g. a "can order from supplier" switch set on the base product).
          v.available = row ? row.available !== false : false;
          if (row && row.maxQty != null) v.maxQty = row.maxQty;
          if (row && row.price != null) {
            v.price = row.price;
            // A 'was' price under 1% above the price (e.g. 3,400 vs 3,399) is not shown as an offer.
            if (row.oldPrice != null && row.oldPrice >= row.price * 1.01) v.oldPrice = row.oldPrice;
            else delete v.oldPrice;
          }
        });
        p.available = !(whole && whole.available === false) && p.variants.some(function (v) { return v.available !== false; });
        // Pre-order (CRM: none in hand). The whole product reads Pre-order when every option
        // you can buy is pre-order; otherwise only the picked option's button says so.
        p.variants.forEach(function (v) {
          var row = crm[String(v.label || '').trim().toLowerCase()];
          v.preorder = !!(row && row.preorder);
        });
        var buyable = p.variants.filter(function (v) { return v.available !== false; });
        p.preorder = !!(buyable.length && buyable.every(function (v) { return v.preorder; }));
      } else {
        p.available = !!(whole && whole.available !== false);
        p.preorder = !!(whole && whole.preorder);
        if (whole && whole.maxQty != null) p.maxQty = whole.maxQty;
        if (whole && whole.price != null) {
          if (whole.oldPrice != null && whole.oldPrice >= whole.price * 1.01) {
            p.price = whole.oldPrice; p.onSale = true; p.salePrice = whole.price;
          } else {
            p.price = whole.price; p.onSale = false; delete p.salePrice;
          }
        }
      }
    });
    // Same as the server: a shop product missing from the CRM's Website Inventory is out of
    // stock (3D Artwork is printed to order; kits and pick-bundles follow their parts).
    if (rows.length) {
      Object.keys(__b3dProductsById).forEach(function (id) {
        var p = __b3dProductsById[id];
        if (byProduct[id] || p.category === '3D Artwork' || p.kit || p.bundlePick) return;
        p.available = false;
        p.preorder = false;
        (p.variants || []).forEach(function (v) { v.available = false; });
      });
    }
  }

  // The catalog and the CRM stock are downloaded once per page and shared: many parts of a page
  // call fetchProducts(), and each used to download both again. Every call still gets its own
  // freshly parsed copy, so callers can sort or change it without affecting each other.
  var __b3dDownloads = null;
  function fetchProducts() {
    if (!__b3dDownloads) {
      __b3dDownloads = Promise.all([
        fetch(DATA_URL).then(function (r) { return r.text(); }),
        fetchCrmStock()
      ]);
      __b3dDownloads.catch(function () { __b3dDownloads = null; });
    }
    return __b3dDownloads.then(function (raw) {
      return [JSON.parse(raw[0]), JSON.parse(JSON.stringify(raw[1]))];
    }).then(function (res) {
      var data = res[0];
      var list = data.products || [];
      list.forEach(function (p) { __b3dProductsById[p.id] = p; });
      applyCrmStock(res[1]);
      // A kit is only in stock while every part of it is.
      list.forEach(function (p) {
        if (!p.kit) return;
        var ok = p.kit.every(function (it) {
          var c = __b3dProductsById[it.id];
          if (!c || c.available === false) return false;
          if (it.variant != null) return !!(c.variants && c.variants[it.variant] && c.variants[it.variant].available !== false);
          return true;
        });
        if (!ok) p.available = false;
      });
      // "comingSoon" in the catalog: shown in the store but not orderable yet, whatever stock
      // the CRM reports (stock can be booked in before the product is launched).
      list.forEach(function (p) {
        if (!p.comingSoon) return;
        p.available = false;
        p.preorder = false;
        (p.variants || []).forEach(function (v) { v.available = false; v.preorder = false; });
      });
      trimCart();
      return list;
    });
  }

  function money(n, currency) {
    if ((currency || 'SAR') === 'SAR') {
      return n.toLocaleString('en-US') + ' <small class="b3d-riyal" aria-hidden="true">' + RIYAL_SVG + '</small><span class="sr-only"> SAR</span>';
    }
    return n.toLocaleString('en-US') + ' <small>' + currency + '</small>';
  }

  /* The first option the buyer can actually pick (not out of stock) with a photo:
     its photo leads the card and product page, so an unavailable option never sets the picture. */
  function firstAvailableVariantImage(p) {
    if (!p.variants || !p.variants.length) return null;
    for (var i = 0; i < p.variants.length; i++) {
      if (p.variants[i].available !== false && p.variants[i].image) return p.variants[i].image;
    }
    return null;
  }

  function primaryImage(p) {
    if (p.cardImage) return p.cardImage;
    var vImg = firstAvailableVariantImage(p);
    if (vImg) return vImg;
    if (p.images && p.images.length) return p.images[0];
    if (p.image) return p.image;
    return null;
  }

  /* Clean, crawlable product URLs (/3d/product/<id>/) replaced the old
     query-string form (/3d/product/?slug=<id>) so search engines can
     index each product at its own address — see
     scripts/generate-3d-static-pages.js, which pre-renders the actual
     HTML for these URLs. Every link this file builds should point at
     the clean form; the old query-string page still works (read via
     renderProductDetail's fallback below) and is 301-redirected at the
     edge (vercel.json) for anyone with an old link bookmarked. */
  function isArPage() {
    return location.pathname.indexOf('/3d/ar/') === 0;
  }

  function productUrl(p) {
    return (isArPage() ? '/3d/ar' : '/3d') + '/product/' + p.id + '/';
  }

  /* Size of every product photo that has small copies (<name>-500w.webp and
     <name>-160w.webp) made by scripts/build_3d_image_sizes.py — so srcset
     describes real widths and the browser can pick the smallest file it needs. */
  /* BEGIN IMG_SIZES (generated by scripts/build_3d_image_sizes.py) */
  var IMG_SIZES = {'a1-extruder-unit-01.webp': [1200, 1200], 'a1-extruder-unit-02.webp': [1200, 1200], 'air-filter-lamp-01.webp': [1100, 1466], 'air-filter-lamp-02.webp': [1100, 1466], 'air-filter-lamp-03.webp': [1100, 1466], 'air-filter-lamp-04.webp': [1100, 1466], 'anycubic-kobra3max-01.webp': [600, 600], 'anycubic-kobra3max-02.webp': [1100, 1100], 'anycubic-kobra3max-03.webp': [1100, 1100], 'anycubic-kobra3max-04.webp': [1100, 1100], 'anycubic-kobra3max-05.webp': [1100, 1100], 'anycubic-kobra3max-06.webp': [1100, 1100], 'anycubic-kobra3max-combo.webp': [1100, 1100], 'bambu-a1-01.webp': [900, 900], 'bambu-a1-02.webp': [1024, 1024], 'bambu-a1-03.webp': [1200, 1200], 'bambu-a1-04.webp': [1063, 1063], 'bambu-a1-05.webp': [1200, 1200], 'bambu-a1-06.webp': [1200, 1200], 'bambu-a1-mini-ams-combo.webp': [1144, 926], 'bambu-a1-mini-lifestyle.webp': [700, 700], 'bambu-a1-mini-main.webp': [599, 800], 'bambu-a1-mini-nozzle-light.webp': [1200, 1200], 'bambu-a1-mini-screen.webp': [1000, 1000], 'bambu-a2l-01.webp': [1200, 1200], 'bambu-a2l-02.webp': [1200, 1200], 'bambu-a2l-03.webp': [1200, 1200], 'bambu-a2l-04.webp': [1200, 1200], 'bambu-a2l-05.webp': [1040, 1040], 'bambu-a2l-06.webp': [1200, 1200], 'bambu-a2l-07.webp': [1200, 1122], 'bambu-a2l-08.webp': [1200, 1200], 'bambu-ams-2-pro-01.webp': [1200, 1200], 'bambu-ams-2-pro-02.webp': [1200, 1200], 'bambu-ams-2-pro-03.webp': [1200, 1200], 'bambu-ams-2-pro-04.webp': [1200, 1200], 'bambu-ams-ht-01.webp': [1200, 1200], 'bambu-ams-ht-02.webp': [1200, 1200], 'bambu-ams-ht-03.webp': [1200, 1200], 'bambu-ams-ht-04.webp': [1200, 1200], 'bambu-ams-lite-01.webp': [1200, 1200], 'bambu-ams-lite-02.webp': [1200, 1200], 'bambu-ams-lite-03.webp': [1200, 1200], 'bambu-filament-with-spool-and-refill.webp': [1103, 1103], 'bambu-h2c-01.webp': [763, 759], 'bambu-h2c-02.webp': [810, 881], 'bambu-h2c-03.webp': [890, 897], 'bambu-h2c-04.webp': [744, 851], 'bambu-h2d-01.webp': [1200, 1200], 'bambu-h2d-02.webp': [1200, 1200], 'bambu-h2d-03.webp': [1200, 1200], 'bambu-h2d-04.webp': [1200, 1200], 'bambu-h2d-05.webp': [1200, 1200], 'bambu-h2d-06.webp': [1200, 1200], 'bambu-h2d-07.webp': [1200, 1200], 'bambu-h2s-01.webp': [1200, 1200], 'bambu-h2s-02.webp': [1200, 1200], 'bambu-h2s-03.webp': [1200, 1200], 'bambu-h2s-04.webp': [1200, 1200], 'bambu-h2s-05.webp': [1200, 1200], 'bambu-h2s-06.webp': [1200, 1200], 'bambu-h2s-07.webp': [1200, 1200], 'bambu-h3c-01.webp': [1000, 1000], 'bambu-h3c-02.webp': [1000, 1000], 'bambu-h3c-03.webp': [1000, 1000], 'bambu-h3c-04.webp': [1200, 857], 'bambu-h3c-05.webp': [1200, 675], 'bambu-h3c-06.webp': [1200, 780], 'bambu-h3c-07.webp': [1200, 675], 'bambu-h3c-08.webp': [1200, 798], 'bambu-h3c-09.webp': [1200, 1010], 'bambu-h3c-10.webp': [1200, 684], 'bambu-h3c-11.webp': [1200, 679], 'bambu-h3c-12.webp': [1200, 675], 'bambu-h3c-13.webp': [1200, 675], 'bambu-hotend-a1-01.webp': [1200, 1200], 'bambu-hotend-a1-02.webp': [1200, 1200], 'bambu-hotend-a1-03.webp': [1200, 1200], 'bambu-hotend-a1-04.webp': [1200, 1200], 'bambu-hotend-a1-04mm-hardened-steel.png': [1000, 1000], 'bambu-hotend-a1-05.webp': [1200, 1200], 'bambu-hotend-a1-06.webp': [1200, 446], 'bambu-hotend-a1-07.webp': [1200, 520], 'bambu-p1s-01.webp': [800, 800], 'bambu-p1s-02.webp': [800, 800], 'bambu-p1s-03.webp': [800, 800], 'bambu-p1s-04.webp': [800, 800], 'bambu-p1s-05.webp': [800, 800], 'bambu-p2s-01.webp': [892, 864], 'bambu-p2s-02.webp': [832, 905], 'bambu-p2s-03.webp': [1200, 1200], 'bambu-p2s-04.webp': [1200, 1200], 'bambu-p2s-05.webp': [1200, 1200], 'bambu-p3c-01.webp': [1100, 1100], 'bambu-p3c-02.webp': [1100, 1100], 'bambu-p3c-03.webp': [1100, 1100], 'bambu-p3c-04.webp': [1100, 1100], 'bambu-p3c-05.webp': [1100, 1100], 'bambu-p3c-06.webp': [1200, 900], 'bambu-pla-basic-black-10101.webp': [700, 700], 'bambu-pla-basic-blue-10601.webp': [1200, 1200], 'bambu-pla-basic-cyan-10603.webp': [1200, 1200], 'bambu-pla-basic-gradient-solar-breeze-10901.webp': [1200, 1200], 'bambu-pla-basic-gray-10103.webp': [1200, 1200], 'bambu-pla-basic-marble.png': [1200, 1200], 'bambu-pla-basic-purple-10700.webp': [1200, 1200], 'bambu-pla-basic-red-10200.webp': [1200, 1200], 'bambu-pla-basic-silver-10102.webp': [1200, 1200], 'bambu-pla-basic-yellow-10400.webp': [1200, 1200], 'bambu-pla-matte-grass-green-11500.webp': [1200, 1200], 'bambu-pla-matte-sakura-pink-11201.webp': [1200, 1200], 'bambu-tpu-95a-hf-white-51102.webp': [554, 554], 'bambu-x1e-01.webp': [1200, 1200], 'bambu-x1e-02.webp': [1200, 1200], 'bambu-x1e-03.webp': [1200, 1200], 'bambu-x1e-04.webp': [1200, 1200], 'bambu-x1e-05.webp': [1200, 1200], 'bambu-x2d-01.webp': [1200, 1200], 'bambu-x2d-02.webp': [1200, 1200], 'bambu-x2d-03.webp': [1200, 1200], 'bambu-x2d-04.webp': [1200, 1200], 'bambu-x2d-05.webp': [1200, 1200], 'bambu-x2d-06.webp': [1200, 1200], 'bambu-x2d-07.webp': [1200, 1200], 'bambu-x2d-08.webp': [1200, 1200], 'creality-sparkx-i7-01.webp': [1200, 1200], 'creality-sparkx-i7-02.webp': [1200, 1200], 'creality-sparkx-i7-03.webp': [1200, 1200], 'creality-sparkx-i7-04.webp': [1200, 1200], 'creality-sparkx-i7-05.webp': [1200, 1200], 'creality-sparkx-i7-06.webp': [1200, 1200], 'creality-sparkx-i7-combo.webp': [1100, 445], 'crumpled-paper-bag-pen-holder-01.webp': [1000, 1281], 'crumpled-paper-bag-pen-holder-02.webp': [1000, 750], 'custom-3d-artwork-promo.webp': [1062, 965], 'demon-slayer-logo-keychain-01.webp': [1000, 750], 'demon-slayer-logo-keychain-02.webp': [800, 800], 'elegoo-cc2-01.webp': [1024, 1024], 'elegoo-cc2-02.webp': [1200, 1200], 'elegoo-cc2-03.webp': [1024, 1126], 'elegoo-cc2-04.webp': [1050, 1050], 'elegoo-cc2-05.webp': [933, 933], 'elegoo-cc2-06.webp': [1024, 1024], 'elegoo-cc2-07.webp': [1128, 1200], 'elegoo-cc2-08.webp': [1200, 1200], 'elegoo-cc2-09.webp': [1200, 1150], 'esun-abs-plus-white.webp': [900, 900], 'esun-petg-basic-black.webp': [1024, 1194], 'esun-petg-basic-blue.webp': [1024, 1230], 'esun-petg-basic-grey.webp': [1024, 1195], 'esun-petg-basic-red.webp': [1024, 1216], 'esun-petg-basic-silver.webp': [1024, 1226], 'esun-petg-basic-white.webp': [1024, 1221], 'esun-pla-basic-aqua.webp': [1150, 1356], 'esun-pla-basic-barbie-pink.webp': [900, 900], 'esun-pla-basic-beige.webp': [900, 900], 'esun-pla-basic-black.webp': [1024, 1191], 'esun-pla-basic-blue.webp': [1024, 1169], 'esun-pla-basic-bone-white.webp': [900, 900], 'esun-pla-basic-brown.webp': [1000, 1000], 'esun-pla-basic-concrete-grey.webp': [1000, 1000], 'esun-pla-basic-dark-blue.webp': [900, 900], 'esun-pla-basic-gold.webp': [866, 899], 'esun-pla-basic-grape-purple.webp': [900, 900], 'esun-pla-basic-green.webp': [1024, 1324], 'esun-pla-basic-grey.webp': [1024, 1322], 'esun-pla-basic-holly-green.webp': [800, 800], 'esun-pla-basic-light-blue.webp': [900, 900], 'esun-pla-basic-olive-green.webp': [900, 900], 'esun-pla-basic-orange.webp': [1024, 1317], 'esun-pla-basic-peak-green.webp': [900, 900], 'esun-pla-basic-pink.webp': [1155, 1024], 'esun-pla-basic-purple.webp': [1024, 1309], 'esun-pla-basic-rgb-red.webp': [1033, 1337], 'esun-pla-basic-silver.webp': [900, 900], 'esun-pla-basic-white.webp': [1024, 1160], 'esun-pla-basic-yellow.webp': [1024, 1186], 'esun-pla-matte-almond-yellow.webp': [1024, 1202], 'esun-pla-matte-brown.webp': [1024, 1180], 'esun-pla-matte-dark-gray.webp': [1024, 1209], 'esun-pla-matte-deep-black.webp': [1024, 1207], 'esun-pla-matte-fire-engine-red.webp': [1024, 1200], 'esun-pla-matte-fruit-candy.webp': [1024, 1348], 'esun-pla-matte-light-blue.webp': [1024, 1218], 'esun-pla-matte-light-khaki-beige.webp': [1024, 1191], 'esun-pla-matte-lilac-lavender.webp': [1024, 1232], 'esun-pla-matte-macaron.webp': [1024, 1301], 'esun-pla-matte-matcha-light-green.webp': [1024, 1238], 'esun-pla-matte-milky-white.webp': [1024, 1213], 'esun-pla-matte-mint-green.webp': [1024, 1184], 'esun-pla-matte-morandi-dark-green.webp': [1024, 1247], 'esun-pla-matte-morandi-purple.webp': [1024, 1228], 'esun-pla-matte-ocean.webp': [1024, 1319], 'esun-pla-matte-paddy-field.webp': [1024, 1322], 'esun-pla-matte-peach-pink.webp': [1024, 1200], 'esun-pla-matte-rainbow.webp': [1294, 1374], 'esun-pla-matte-strawberry-red.webp': [1024, 1204], 'esun-pla-matte-sunrise.webp': [1024, 1286], 'esun-pla-matte-tangerine-orange.webp': [1024, 1207], 'esun-tpu-95a-black.webp': [1024, 1203], 'esun-tpu-95a-clear.webp': [1024, 1193], 'esun-tpu-95a-color-change-by-temperature.webp': [1024, 1181], 'esun-tpu-95a-grey.webp': [1024, 1195], 'esun-tpu-95a-transparent-blue.webp': [1024, 1175], 'esun-tpu-95a-transparent-green.webp': [1024, 1189], 'esun-tpu-95a-transparent-orange.webp': [1024, 1192], 'esun-tpu-95a-transparent-pink.webp': [1024, 1175], 'esun-tpu-95a-transparent-red.webp': [1024, 1183], 'esun-tpu-95a-transparent-yellow.webp': [1024, 1197], 'esun-tpu-95a-white.webp': [1024, 1173], 'f1-2027-calendar-plaque-11.webp': [1000, 749], 'f1-2027-calendar-plaque-12.webp': [1000, 750], 'f1-2027-calendar-plaque-13.webp': [1000, 750], 'f1-car-3d-model-01.webp': [900, 900], 'f1-car-3d-model-02.webp': [900, 900], 'filament-cutter-lever-01.webp': [1200, 1200], 'filament-cutter-lever-02.webp': [1200, 1200], 'flashforge-ad5x-01.webp': [1100, 1100], 'flashforge-ad5x-02.webp': [1100, 1100], 'flashforge-ad5x-03.webp': [1100, 1100], 'flashforge-ad5x-04.webp': [1100, 1100], 'flashforge-ad5x-05.webp': [1100, 1100], 'flashforge-ad5x-06.webp': [1100, 1100], 'flashforge-adv5m-01.webp': [1200, 1200], 'flashforge-c5pro-01.webp': [1200, 1200], 'football-clicker-01.webp': [1000, 749], 'football-clicker-02.webp': [1000, 753], 'green-knit-cap-01.webp': [543, 724], 'green-knit-cap-02.webp': [543, 724], 'gta-phrase-keychains-busted.webp': [1000, 1328], 'gta-phrase-keychains-grand-theft-auto.webp': [1000, 1328], 'gta-phrase-keychains-mission-failed.webp': [1000, 1328], 'gta-phrase-keychains-mission-passed.webp': [1000, 1328], 'gta-phrase-keychains-plus-99.webp': [1000, 1328], 'gta-phrase-keychains-respect.webp': [1000, 1328], 'gta-phrase-keychains-set.webp': [752, 1000], 'gta-phrase-keychains-wanted-stars.webp': [1000, 1328], 'gta-phrase-keychains-wasted.webp': [1000, 1328], 'gta-vi-duo-statue-01.webp': [1198, 896], 'gta-vi-logo-keychain-01.webp': [1085, 992], 'gta-vi-logo-keychain-02.webp': [1085, 992], 'gta-vi-phone-stand-01.webp': [1000, 750], 'gta-vi-phone-stand-02.webp': [1000, 750], 'gta-vi-phone-stand-03.webp': [1000, 750], 'gta-vi-phone-stand-04.webp': [1000, 750], 'gta-vi-phone-stand-05.webp': [1000, 750], 'gta-vi-ps5-controller-stand-02.webp': [880, 1187], 'gta-vi-ps5-controller-stand-studio.webp': [1196, 896], 'gta-vi-relief-controller-stand-angle.webp': [900, 1200], 'gta-vi-relief-controller-stand-controller.webp': [900, 1200], 'gta-vi-relief-controller-stand-front.webp': [1000, 750], 'gta-vi-relief-controller-stand-side.webp': [900, 1200], 'hotend-heating-a1-01.webp': [1200, 1200], 'hotend-heating-a1-02.webp': [800, 800], 'infinity-cube-fidget-toy-promo.webp': [1200, 1500], 'kingroon-petg-basic-blue.webp': [713, 713], 'kingroon-petg-basic-green.webp': [713, 713], 'kingroon-petg-basic-orange.webp': [713, 713], 'kingroon-petg-basic-red.webp': [713, 713], 'kingroon-petg-basic-yellow.webp': [713, 713], 'kingroon-petg-black.webp': [900, 900], 'kingroon-petg-cool-white.webp': [1024, 1040], 'kingroon-petg-dark-blue.webp': [969, 899], 'kingroon-petg-fluorescent-blue.webp': [933, 900], 'kingroon-petg-fluorescent-yellow.webp': [968, 899], 'kingroon-petg-gray.webp': [1028, 899], 'kingroon-petg-hs-brown.webp': [900, 900], 'kingroon-petg-hs-green.webp': [900, 900], 'kingroon-petg-hs-orange.webp': [900, 900], 'kingroon-petg-hs-red.webp': [1000, 1000], 'kingroon-petg-hs-silver.webp': [900, 900], 'kingroon-petg-hs-yellow.webp': [900, 900], 'kingroon-petg-pink.webp': [901, 900], 'kingroon-petg-silver.webp': [1010, 900], 'kingroon-petg-skin-tone.webp': [1024, 1147], 'kingroon-petg-sky-blue.webp': [848, 899], 'kingroon-petg-transparent-green.webp': [900, 900], 'kingroon-petg-transparent-pink.webp': [900, 900], 'kingroon-petg-transparent-red.webp': [949, 899], 'kingroon-petg-transparent.webp': [888, 899], 'kingroon-petg-white.webp': [900, 900], 'kingroon-petg-wood-color.webp': [1080, 1080], 'kingroon-pla-black.webp': [1083, 899], 'kingroon-pla-blue.webp': [978, 900], 'kingroon-pla-brown.webp': [900, 900], 'kingroon-pla-cyan.webp': [1024, 1049], 'kingroon-pla-dark-blue.webp': [1024, 1048], 'kingroon-pla-gold.webp': [881, 899], 'kingroon-pla-gray.webp': [949, 896], 'kingroon-pla-green.webp': [900, 900], 'kingroon-pla-magenta.webp': [1024, 1052], 'kingroon-pla-matte-black.webp': [1080, 1080], 'kingroon-pla-matte-blue.webp': [1080, 1080], 'kingroon-pla-matte-brown.webp': [1080, 1080], 'kingroon-pla-matte-grass-green.webp': [1080, 1080], 'kingroon-pla-matte-gray.webp': [1080, 1080], 'kingroon-pla-matte-orange.webp': [1080, 1080], 'kingroon-pla-matte-purple.webp': [1080, 1080], 'kingroon-pla-matte-red.webp': [1080, 1080], 'kingroon-pla-matte-white.webp': [1080, 1080], 'kingroon-pla-matte-yellow.webp': [1080, 1080], 'kingroon-pla-midnight-brown.webp': [900, 900], 'kingroon-pla-orange.webp': [1051, 899], 'kingroon-pla-pink.webp': [980, 900], 'kingroon-pla-pumpkin-orange.webp': [1024, 1059], 'kingroon-pla-purple.webp': [1079, 900], 'kingroon-pla-red.webp': [1120, 900], 'kingroon-pla-retro-red.webp': [900, 900], 'kingroon-pla-silk-gold.webp': [713, 713], 'kingroon-pla-silver.webp': [974, 899], 'kingroon-pla-skin.webp': [880, 899], 'kingroon-pla-sky-blue.webp': [1007, 899], 'kingroon-pla-transparent.webp': [1132, 900], 'kingroon-pla-vibrant-orange.webp': [900, 900], 'kingroon-pla-white.webp': [884, 899], 'kingroon-pla-wood.webp': [900, 900], 'kingroon-pla-yellow.webp': [1057, 899], 'leonidas-kick-edge-display-01.webp': [1000, 750], 'leonidas-kick-edge-display-02.webp': [1000, 1333], 'leonidas-kick-edge-display-03.webp': [1000, 1333], 'luffy-keychain-promo.webp': [1120, 960], 'man-push-ps5-controller-stand-01.webp': [1000, 1000], 'man-push-ps5-controller-stand-02.webp': [1000, 1000], 'naruto-leaf-keychain-promo.webp': [1200, 1200], 'naruto-portrait-plaque-black.webp': [1254, 1254], 'naruto-portrait-plaque-green.webp': [1254, 1254], 'naruto-portrait-plaque-red.webp': [1254, 1254], 'naruto-portrait-plaque-yellow.webp': [1254, 1254], 'national-day-key-holder-promo.webp': [1254, 1254], 'one-piece-jolly-roger-keychain-01.webp': [960, 720], 'one-piece-jolly-roger-keychain-02.webp': [1000, 1500], 'one-piece-luffy-silhouette-lamp.webp': [896, 1174], 'one-piece-sanji-silhouette-lamp.webp': [896, 1198], 'one-piece-sword-keychain-group.webp': [1043, 1400], 'one-piece-sword-keychain-luffy.webp': [1254, 1254], 'one-piece-sword-keychain-sanji.webp': [1254, 1254], 'one-piece-sword-keychain-zoro.webp': [1254, 1254], 'one-piece-zoro-silhouette-lamp.webp': [896, 1196], 'oni-controller-stand-01.webp': [1280, 960], 'oni-controller-stand-02.webp': [1280, 960], 'oni-controller-stand-03.webp': [1280, 960], 'oni-controller-stand-04.webp': [1280, 960], 'oni-controller-stand-05.webp': [1280, 960], 'oni-controller-stand-06.webp': [1280, 960], 'oni-controller-stand-07-promo.webp': [1254, 1254], 'oni-mask-v2-ps5-controller-stand-1.webp': [1007, 847], 'oni-mask-v2-ps5-controller-stand-2.webp': [946, 840], 'oni-mask-v2-ps5-controller-stand-3.webp': [975, 802], 'overthing-01.webp': [1000, 1000], 'pillow-controller-stand-both.webp': [1447, 1087], 'pillow-controller-stand-grey.webp': [727, 1027], 'pillow-controller-stand-orange.webp': [610, 950], 'prounik-nozzle-06mm-stainless-steel.webp': [1000, 1000], 'ps-symbols-controller-stand-01.webp': [1000, 1000], 'ps-symbols-controller-stand-02.webp': [1000, 1000], 'ps5-dual-football-stand-01.webp': [1200, 1200], 'ps5-dualsense-controller-stand-01.webp': [1000, 750], 'ps5-dualsense-controller-stand-02.webp': [1000, 1330], 'question-block-stand-01.webp': [1050, 1400], 'question-block-stand-02.webp': [1254, 1254], 'rockstar-logo-keycap-clicker-keychain-01.webp': [1000, 1333], 'santa-hat-clicker-keychain-01.webp': [1000, 750], 'santa-hat-clicker-keychain-02.webp': [1000, 750], 'saudi-map-decor-promo.webp': [1254, 1254], 'saudi-map-hanging-decor-black.webp': [1254, 1254], 'saudi-map-hanging-decor-red.webp': [1254, 1254], 'saudi-map-hanging-decor-white.webp': [1254, 1254], 'saudi-map-hanging-decor-yellow.webp': [1254, 1254], 'saudi-map-keychain-black.webp': [1254, 1254], 'saudi-map-keychain-promo.webp': [1254, 1254], 'saudi-map-keychain-red.webp': [1254, 1254], 'saudi-map-keychain-white.webp': [1254, 1254], 'saudi-map-keychain-yellow.webp': [1254, 1254], 'saudi-palm-swords-keychain-promo.webp': [1254, 1254], 'saudi-palm-swords-keychain-red.webp': [1254, 1254], 'saudi-palm-swords-keychain-yellow.webp': [1254, 1254], 'saudi-riyal-keychain-promo.webp': [1254, 1254], 'saudi-riyal-keychain-red.webp': [1254, 1254], 'saudi-riyal-keychain-yellow.webp': [1254, 1254], 'snapmaker-u1-01.webp': [1037, 1037], 'snapmaker-u1-02.webp': [900, 900], 'snapmaker-u1-03.webp': [900, 900], 'snapmaker-u1-04.webp': [900, 900], 'snapmaker-u1-05.webp': [900, 900], 'snapmaker-u1-06.webp': [900, 900], 'snapmaker-u1-07.webp': [900, 900], 'snapmaker-u1-08.webp': [900, 900], 'snapmaker-u1-09.webp': [900, 900], 'snapmaker-u1-10.webp': [900, 900], 'snapmaker-u1-11.webp': [900, 900], 'snapmaker-u1-12.webp': [1200, 728], 'spiderman-mask-clicker-01.webp': [1000, 750], 'spiderman-mask-clicker-02.webp': [1000, 750], 'spiderman-mask-pen-holder-black.webp': [1254, 1254], 'spiderman-mask-pen-holder-gray.webp': [1254, 1254], 'sports-duffel-bag-keychain-black.webp': [1000, 750], 'sports-duffel-bag-keychain-group.webp': [1000, 750], 'sports-duffel-bag-keychain-pink.webp': [1000, 750], 'sports-duffel-bag-keychain-purple.webp': [1000, 750], 'straw-hat-controller-stand-01.webp': [1100, 1100], 'straw-hat-controller-stand-02.webp': [1100, 1100], 'sunlu-pla-classic-black.webp': [1138, 1133], 'sunlu-pla-classic-cherry-red.webp': [1138, 1133], 'sunlu-pla-classic-grey.webp': [1138, 1133], 'sunlu-pla-classic-mint-green.webp': [1138, 1133], 'sunlu-pla-classic-sakura-pink.webp': [1138, 1133], 'sunlu-pla-classic-sky-blue.webp': [1134, 1127], 'sunlu-pla-classic-white.webp': [1138, 1133], 'synapse-usb-lamp-01.webp': [1000, 1249], 'toji-edge-sitter-figure-01.webp': [659, 1133], 'toji-edge-sitter-figure-02.webp': [1070, 795], 'uchiha-keychain-01.webp': [600, 600], 'uchiha-keychain-02.webp': [600, 600], 'uchiha-keychain-03.webp': [600, 600], 'uchiha-keychain-04.webp': [600, 600], 'uchiha-keychain-05.webp': [600, 600], 'uchiha-keychain-06.webp': [600, 600], 'uchiha-keychain-07.webp': [600, 600], 'uchiha-keychain-08.webp': [600, 600], 'uchiha-keychain-09.webp': [600, 600], 'yarn-pla-army-green.webp': [1000, 1000], 'yarn-pla-bamboo-green.webp': [1000, 1000], 'yarn-pla-beige.webp': [1000, 1000], 'yarn-pla-black.webp': [1000, 1000], 'yarn-pla-blue.webp': [1000, 1000], 'yarn-pla-brown.webp': [1000, 1000], 'yarn-pla-burgundy.webp': [1000, 1000], 'yarn-pla-chocolate-brown.webp': [1000, 1000], 'yarn-pla-cyan.webp': [1000, 1000], 'yarn-pla-dark-green.webp': [1000, 1000], 'yarn-pla-light-pink.webp': [1000, 1000], 'yarn-pla-magenta.webp': [1000, 1000], 'yarn-pla-orange.webp': [1000, 1000], 'yarn-pla-pink.webp': [1000, 1000], 'yarn-pla-purple.webp': [1000, 1000], 'yarn-pla-red.webp': [1000, 1000], 'yarn-pla-white.webp': [1000, 1000], 'yarn-pla-wood.webp': [1000, 1000], 'yarn-pla-yellow.webp': [1000, 1000]};
  /* END IMG_SIZES */
  function imgSize(src) { return src ? IMG_SIZES[src.split('/').pop()] : null; }
  function smallImg(src, w) { return src.replace(/\.(webp|jpe?g|png)$/i, '-' + w + 'w.webp'); }
  function imgSrcset(src) {
    var d = imgSize(src);
    return d ? smallImg(src, 500) + ' 500w, ' + src + ' ' + d[0] + 'w' : '';
  }
  function setMainImg(el, src) {
    var set = imgSrcset(src), d = imgSize(src);
    if (set) el.setAttribute('srcset', set); else el.removeAttribute('srcset');
    if (d) { el.setAttribute('width', d[0]); el.setAttribute('height', d[1]); } else { el.removeAttribute('width'); el.removeAttribute('height'); }
    el.src = src;
  }
  function thumbSrc(src) { return imgSize(src) ? smallImg(src, 160) : src; }

  function visual(p, chosenImg) {
    var img = chosenImg || primaryImage(p);
    if (!img) return '<div class="b3d-card__visual-placeholder">' + T('js_product_image') + '</div>';
    var set = imgSrcset(img);
    var srcsetAttr = set ? ' srcset="' + set + '" sizes="(max-width: 600px) 46vw, 300px"' : '';
    return '<img src="' + img + '"' + srcsetAttr + ' alt="' + L(p, 'name') + '" loading="lazy" decoding="async" width="400" height="400">';
  }

  // Stock badge for the product, or for the option currently picked (v), so the picture never says
  // In Stock while the chosen option is out of stock.
  function stockState(p, v) {
    if (p.comingSoon) return 'soon';
    if (p.preorder || (v && v.preorder && v.available !== false)) return 'pre';
    if (p.available === false || (v && v.available === false)) return 'out';
    return 'in';
  }
  var STOCK_LABEL = { pre: 'js_pre_order', out: 'js_out_of_stock', in: 'js_in_stock', soon: 'cat_coming_soon' };
  /* Live stock text in blog tables: <span data-b3d-stock="product-id|Option label">In stock</span>.
     The text in the HTML is only the fallback; the catalog (with CRM stock applied) decides. Without an
     option label, a product with options counts as in stock when any option is. */
  function paintLiveStock(els) {
    Array.prototype.forEach.call(els, function (el) {
      var key = el.getAttribute('data-b3d-stock') || '', cut = key.indexOf('|');
      var p = __b3dProductsById[cut < 0 ? key : key.slice(0, cut)];
      if (!p) return;
      var label = cut < 0 ? '' : key.slice(cut + 1).trim().toLowerCase();
      var v = label ? (p.variants || []).filter(function (x) { return String(x.label || '').trim().toLowerCase() === label; })[0] : null;
      if (label && !v) return;
      var st = stockState(p, v);
      if (!label && st === 'out' && !p.comingSoon && (p.variants || []).some(function (x) { return x.available !== false; })) st = 'in';
      el.textContent = T(STOCK_LABEL[st]);
      el.setAttribute('data-stock', st);
    });
  }
  // What an unorderable product's buttons say: Coming Soon for a product not launched yet.
  function outText(p) { return T(p && p.comingSoon ? 'cat_coming_soon' : 'js_out_of_stock'); }
  function statusBadge(p, v) {
    var st = stockState(p, v);
    return '<span class="b3d-stock-badge b3d-stock-badge--' + st + '">' + T(STOCK_LABEL[st]) + '</span>';
  }
  function syncStockBadge(scope, p, v) {
    var badge = scope && p && scope.querySelector('.b3d-stock-badge');
    if (!badge) return;
    var st = stockState(p, v);
    badge.className = 'b3d-stock-badge b3d-stock-badge--' + st;
    badge.textContent = T(STOCK_LABEL[st]);
  }

  // A variant may carry `oldPrice` (the pre-offer price): it renders as an
  // offer, with the old price struck through next to the new one.
  function variantPriceHtml(v, p) {
    if (v.oldPrice && v.oldPrice > v.price) {
      return '<span class="b3d-price b3d-price--sale">' + money(v.price, p.currency) +
        '</span><span class="b3d-price-was">' + money(v.oldPrice, p.currency) + '</span>';
    }
    return '<span class="b3d-price">' + money(v.price, p.currency) + '</span>';
  }

  // The price a customer actually pays for the product's base listing.
  function currentPrice(p) {
    if (p.variants && p.variants.length) {
      var ok = p.variants.filter(function (v) { return v.available !== false; });
      return Math.min.apply(null, (ok.length ? ok : p.variants).map(function (v) { return v.price; }));
    }
    return (p.onSale && p.salePrice != null) ? p.salePrice : p.price;
  }

  /* Prices written into page text (blog posts, guides, tables) are marked
     <span data-b3d-price="product-id|Option label">2,699</span> (option optional). They show the
     live price - the CRM's Website Inventory price when it sets one - as soon as the page loads.
     scripts/sync_crm_prices.py writes the same price into the HTML every night, so the page
     source (what Google reads) matches. Same rule there: an option's price, else the product's
     lowest option, else its sale or normal price. */
  function livePriceOf(key) {
    var cut = key.indexOf('|');
    var p = __b3dProductsById[cut < 0 ? key : key.slice(0, cut)];
    if (!p) return null;
    var label = cut < 0 ? '' : key.slice(cut + 1).trim().toLowerCase();
    if (label) {
      var v = (p.variants || []).filter(function (x) { return String(x.label || '').trim().toLowerCase() === label; })[0];
      return v ? v.price : null;
    }
    if (p.variants && p.variants.length) return Math.min.apply(null, p.variants.map(function (x) { return x.price; }));
    return (p.onSale && p.salePrice != null) ? p.salePrice : p.price;
  }

  // Blog instalment tables: <span data-b3d-bnpl="product-id|Option|fee|total|each"> shows the
  // pay-later fee (5%), the total with it, or one of 4 payments, worked out from the live price
  // (printer orders ship free on regular delivery, so delivery adds nothing).
  function paintLiveBnpl(els) {
    Array.prototype.forEach.call(els, function (el) {
      var parts = (el.getAttribute('data-b3d-bnpl') || '').split('|');
      var what = parts.pop();
      var n = livePriceOf(parts.join('|'));
      if (typeof n !== 'number' || !isFinite(n)) return;
      var fee = bnplFeeFor(n);
      var total = Math.round((n + fee) * 100) / 100;
      var v = what === 'fee' ? fee : what === 'each' ? Math.round(total * 100 / 4) / 100 : total;
      el.textContent = v % 1 ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toLocaleString('en-US');
    });
  }

  function paintLivePrices(els) {
    Array.prototype.forEach.call(els, function (el) {
      var n = livePriceOf(el.getAttribute('data-b3d-price') || '');
      if (typeof n !== 'number' || !isFinite(n)) return;
      el.textContent = n % 1 ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toLocaleString('en-US');
    });
  }

  function priceBlock(p) {
    if (p.variants && p.variants.length) {
      // Price only from options the buyer can pick; an out-of-stock option never sets the price shown.
      var pool = p.variants.filter(function (v) { return v.available !== false; });
      if (!pool.length) pool = p.variants;
      var prices = pool.map(function (v) { return v.price; });
      var min = Math.min.apply(null, prices);
      var allSame = prices.every(function (pr) { return pr === min; });
      if (allSame) return variantPriceHtml(pool[0], p);
      return '<span class="b3d-price-was" style="text-decoration:none;display:block;cursor:help;" title="' + T('js_from_tooltip') + '">' + T('js_from') + '</span><span class="b3d-price">' + money(min, p.currency) + '</span>';
    }
    if (p.onSale && p.salePrice != null) {
      return '<span class="b3d-price b3d-price--sale">' + money(p.salePrice, p.currency) +
        '</span><span class="b3d-price-was">' + money(p.price, p.currency) + '</span>';
    }
    return '<span class="b3d-price">' + money(p.price, p.currency) + '</span>';
  }

  // Real per-category fact, not a blanket claim: only the printers themselves carry a
  // manufacturer's factory warranty; everything Black Arrow prints or supplies otherwise
  // is replaced if it arrives damaged (see /3d/returns/), never described as "warrantied".
  // Product page: the official "In the box" list and FAQs (from the brand's official website,
  // stored per product in 3d-products.json), followed by the store's own answers on warranty,
  // delivery and instalments for that product type.
  function pdEsc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function inTheBoxHtml(p) {
    var box = L(p, 'inTheBox');
    if (!box || !box.length) return '';
    var combo = L(p, 'inTheBoxCombo');
    return '<div class="b3d-pd__box"><h2>' + T('js_box_heading') + '</h2><ul>' +
      box.map(function (x) { return '<li>' + pdEsc(x) + '</li>'; }).join('') + '</ul>' +
      (combo && combo.length ? '<h3>' + T('js_box_combo') + '</h3><ul>' + combo.map(function (x) { return '<li>' + pdEsc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="b3d-pd__src">' + T('js_box_source').replace('{brand}', pdEsc(p.brand)) + '</p></div>';
  }
  function productFaqHtml(p) {
    var own = L(p, 'faq') || [];
    var printer = p.category === '3D Printers';
    var store = [[T('pfaq_warranty_q'), T(printer ? 'pfaq_warranty_a_printer' : p.category === 'Filament' ? 'pfaq_warranty_a_filament' : p.category === 'Accessories' ? 'pfaq_warranty_a_accessory' : 'pfaq_warranty_a_other')]];
    if (p.category !== '3D Artwork') store.push([T('pfaq_delivery_q'), T(printer ? 'pfaq_delivery_a_printer' : 'pfaq_delivery_a_other')]);
    if (printer) store.push([T('pfaq_bnpl_q'), T(p.noPayLater ? 'pfaq_bnpl_a_nopaylater' : 'pfaq_bnpl_a_printer')]);
    var item = function (qa) { return '<details class="b3d-pd__faq-item"><summary>' + pdEsc(qa[0]) + '</summary><p>' + pdEsc(qa[1]) + '</p></details>'; };
    return '<div class="b3d-pd__faq"><h2>' + T('js_faq_heading') + '</h2>' + own.map(item).join('') + store.map(item).join('') +
      (own.length ? '<p class="b3d-pd__src">' + T('js_faq_source').replace('{brand}', pdEsc(p.brand)) + '</p>' : '') + '</div>';
  }

  // Card option pills show the short name ("Standalone", "Combo"); the full label, e.g.
  // "Combo (printer + AMS lite)", stays in the tooltip and on the product page.
  function cardPillLabel(label) {
    var short = String(label || '').replace(/\s*[(\uFF08][^)\uFF09]*[)\uFF09]\s*$/, '');
    return short || label;
  }
  // One-colour line icons (replace colour emoji, which looked busy and differ per phone).
  var ICONS = {
    truck: '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    swap: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05"/><path d="M12 22.08V12"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'
  };
  function ico(name) {
    return '<span class="b3d-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg></span>';
  }
  function trustRowHtml(p) {
    var middle = p.category === '3D Printers'
      ? '<span>' + ico('shield') + T('trust_warranty') + '</span>'
      : '<span>' + ico('swap') + T('trust_damaged_replace') + '</span>';
    return '<div class="b3d-pd__trust">' +
      '<span>' + ico('truck') + T('trust_delivery') + '</span>' + middle +
      '<span>' + ico('lock') + T('trust_payment') + '</span>' +
    '</div>';
  }

  // The actual SAR amount saved, from the real old/new prices already in the data — never a made-up percentage.
  function saveAmountHtml(was, now, currency) {
    if (!(was > now)) return '';
    var diff = Math.round((was - now) * 100) / 100;
    return '<span class="b3d-pd__save">' + T('js_you_save') + ' ' + money(diff, currency) + '</span>';
  }

  function lineId(productId, variantIndex) {
    return variantIndex == null ? productId : productId + '::' + variantIndex;
  }

  function parseLineId(id) {
    var parts = id.split('::');
    return { productId: parts[0], variantIndex: parts.length > 1 ? parseInt(parts[1], 10) : null };
  }

  function bestSellerLabel(rank) {
    if (rank === 1) return T('js_best_seller_badge');
    if (rank === 2) return T('js_best_seller_badge_2');
    return T('js_best_seller_badge_n').replace('{n}', rank);
  }

  /* Tabby / Tamara instalment line: shown for every price. Tabby told us (22 Dec 2026) there is no
     shop-wide amount limit: approval depends on each customer, and a refusal comes back as
     tabby_rejected (message js_tabby_rejected). Set TABBY_MAX to a number to cap Tabby again. */
  var TABBY_MAX = Infinity;
  function tabbyOk(total) { return total <= TABBY_MAX; }
  function bnplMarks(total) { return '<span class="b3d-bnpl__marks">' + (tabbyOk(total) ? TABBY_MARK : '') + TAMARA_MARK + '</span>'; }
  function bnplOk(price) { return price > 0; }
  function bnplQuarter(price) { return Math.round(price / 4 * 100) / 100; }
  // Instalments always show two decimals when they have any (674.75, 1,387.50).
  function bnplMoney(price, currency) {
    var q = bnplQuarter(price);
    var whole = q.toLocaleString('en-US');
    return q % 1 ? money(q, currency).replace(whole, q.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : money(q, currency);
  }
  var TABBY_MARK = '<span class="b3d-bnpl__tabby"><img src="/3d/assets/images/payment/tabby.png" alt="" width="16" height="16">tabby</span>';
  var TAMARA_MARK = '<img class="b3d-bnpl__tamara" src="/3d/assets/images/payment/tamara.png" alt="tamara" width="62" height="20">';
  // Pay-later (Tabby / Tamara) service fee: 5% of the order (items less rewards, plus delivery),
  // rounded to the halala; same rule as bnplFee() below and api/_lib/pricing.js. On product pages
  // and cards it is worked out on the price alone (delivery is not known yet); the instalment
  // shown includes it, and the fee is named next to it.
  var BNPL_FEE_RATE = 0.05;
  function bnplFeeFor(amount) {
    var cents = Math.round((Number(amount) || 0) * 100);
    return cents > 0 ? Math.round(cents * BNPL_FEE_RATE) / 100 : 0;
  }
  // Fee amounts read as money: 150.5 -> "150.50", 70 -> "70".
  function bnplFeeStr(fee) { return fee % 1 ? fee.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : fee.toLocaleString('en-US'); }
  function bnplFeeText(fee) { return fee ? ' <span class="b3d-bnpl__fee">' + T('js_bnpl_fee_incl').replace('{n}', bnplFeeStr(fee)) + '</span>' : ''; }
  function bnplHtml(price, currency, category, p) {
    if (!bnplOk(price) || (p && p.noPayLater)) return '';
    var fee = bnplFeeFor(price);
    return '<p class="b3d-bnpl">' + T('js_bnpl_prefix') + ' <b>' + bnplMoney(price + fee, currency) + '</b> ' + T('js_bnpl_with') + ' ' + bnplMarks(price + fee) + bnplFeeText(fee) + (tabbyOk(price + fee) ? '<span class="b3d-bnpl__more">' + T('js_bnpl_tabby12') + '</span>' : '') + '</p>';
  }
  function bnplCardHtml(price, currency, category, p) {
    if (!bnplOk(price) || (p && p.noPayLater)) return '';
    var fee = bnplFeeFor(price);
    return '<span class="b3d-bnpl-card">' + T('js_bnpl_card') + ' ' + bnplMoney(price + fee, currency) + ' ' + bnplMarks(price + fee) + bnplFeeText(fee) + '</span>';
  }

  /* Delivery estimate, counted in Saudi business days (Sun–Thu) in Riyadh time.
     Stock items: dispatched the same day if ordered before 4 pm on a business day,
     otherwise the next business day; then standard shipping 4–6 business days (Khobar / Dammam / Dhahran:
     same day, free). 3D printed items: made to order in 3–5 days, then 4–6 days (Shipping Policy). */
  var ETA_CUTOFF_HOUR = 16;
  function riyadhNow() {
    var parts = {};
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
        .formatToParts(new Date()).forEach(function (x) { parts[x.type] = x.value; });
      return { date: new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day)), hour: +parts.hour };
    } catch (e) { var d = new Date(); return { date: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), hour: d.getHours() }; }
  }
  function isBusinessDay(d) { var wd = d.getUTCDay(); return wd !== 5 && wd !== 6; }
  function dispatchDate() {
    var now = riyadhNow();
    return isBusinessDay(now.date) && now.hour < ETA_CUTOFF_HOUR ? now.date : addBusinessDays(now.date, 1);
  }
  function addBusinessDays(date, n) {
    var d = new Date(date.getTime());
    while (n > 0) {
      d.setUTCDate(d.getUTCDate() + 1);
      var wd = d.getUTCDay();
      if (wd !== 5 && wd !== 6) n--;   // Friday and Saturday are the weekend
    }
    return d;
  }
  function etaDate(d) {
    var loc = isAr() ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB';
    try { return d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  // A pre-order shows its expected delivery from the catalog ("preorderEta"), not the stock estimate.
  function preorderEtaHtml(p) {
    var t = L(p, 'preorderEta');
    return t ? '<p class="b3d-eta">' + ico('box') + '<span>' + t + '</span></p>' : '';
  }
  function etaHtml(p) {
    var art = p.category === '3D Artwork';
    var lo = (art ? 3 : 0) + 4, hi = (art ? 5 : 0) + 6;
    var today = dispatchDate();
    return '<p class="b3d-eta">' + ico('box') + '<span>' + T('js_eta_by') + ' ' + T('js_eta_between') +
      ' <b>' + etaDate(addBusinessDays(today, lo)) + '</b> ' + T('js_eta_and') + ' <b>' + etaDate(addBusinessDays(today, hi)) + '</b> ' +
      T('js_eta_std') + (art ? ' ' + T('js_eta_made') : ' ' + T('js_eta_local')) + '</span></p>';
  }

  var WA_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3.9 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2.1.7 2.8.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2z"/></svg>';
  /* WhatsApp messages: every link says exactly what the customer is looking at, so the shop can
     answer straight away. Product: type, name, brand, colour / option and the page link (the same
     text is built in scripts/generate_3d_static.py for visitors without scripts). Everywhere else
     (footer link, guides, cart...) pageWaText() describes the page at the moment of the click. */
  function waUrl(text) {
    return 'https://wa.me/966560224715?text=' + encodeURIComponent(text);
  }
  function waProductText(p, variant) {
    var ar = isAr(), kind = {
      '3D Printers': ['this 3D printer', 'هذه الطابعة'],
      'Filament': ['this filament', 'هذا الفلمنت'],
      '3D Artwork': ['this 3D printed item', 'هذه القطعة المطبوعة']
    }[p.category] || ['this accessory', 'هذا الملحق'];
    var lines = [T('js_wa_msg') + ' ' + kind[ar ? 1 : 0] + ':', L(p, 'name')];
    if (ar && p.name !== L(p, 'name')) lines.push(p.name);   // the English name too, for the shop team
    if (p.brand && p.category !== '3D Artwork') lines.push((ar ? 'الماركة: ' : 'Brand: ') + p.brand);
    if (variant && variant.label !== p.name) {
      lines.push((p.category === 'Filament' ? (ar ? 'اللون: ' : 'Colour: ') : (ar ? 'الخيار: ' : 'Option: ')) + LVariant(variant));
    }
    lines.push('https://www.blackarrowksa.com' + productUrl(p));
    return lines.join('\n');
  }
  function waHref(p, variant) { return waUrl(waProductText(p, variant)); }
  function waLineText(id) {
    var line = parseLineId(id), p = __b3dProductsById[line.productId];
    if (!p) return null;
    var v = line.variantIndex != null && p.variants ? p.variants[line.variantIndex] : null;
    return L(p, 'name') + (v ? ' (' + LVariant(v) + ')' : '');
  }
  var waShopState = null;   // the shop page's chosen category, brand and filters
  function waShopText() {
    var ar = isAr(), st = waShopState, has = function (v) { return v && v !== 'All'; };
    var noun = {
      '3D Printers': ['3D printers', 'طابعات 3D'], 'Filament': ['filament', 'فلمنت'],
      'Accessories': ['accessories', 'ملحقات'], '3D Artwork': ['3D printed items', 'قطع مطبوعة 3D']
    }[st.cat] || ['products', has(st.brand) ? 'منتجات' : 'منتجاتكم'];
    var extra = [];
    if (has(st.series)) extra.push(ar ? 'سلسلة ' + st.series : st.series + ' series');
    if (st.cat === 'Filament' && has(st.filamentMaterial)) extra.push(st.filamentMaterial);
    if (has(st.accessoryCompat)) extra.push((ar ? 'متوافق مع ' : 'for ') + st.accessoryCompat);
    var text = T('js_wa_msg') + ' ' + (ar ? noun[1] + (has(st.brand) ? ' ' + st.brand : '') : (has(st.brand) ? st.brand : 'your') + ' ' + noun[0]) +
      (extra.length ? ' (' + extra.join(', ') + ')' : '') + '.';
    if (st.q) text += '\n' + (ar ? 'أبحث عن: ' : 'I searched for: ') + st.q;
    else if (st.cat === '3D Artwork') text += '\n' + (ar ? 'القطعة: ' : 'Item: ');
    else if (!has(st.brand) || !has(st.cat)) text += '\n' + (ar ? (has(st.brand) ? 'الموديل أو المنتج: ' : 'الماركة أو الموديل: ') : (has(st.brand) ? 'Model or item: ' : 'Brand or model: '));
    return text;
  }
  function pageWaText() {
    var ar = isAr(), path = location.pathname.replace(/^\/3d\/(ar\/)?/, ''), hello = T('js_wa_msg') + ' ';
    var here = '\n' + 'https://www.blackarrowksa.com' + location.pathname;
    if (!waShopState && /^shop\/3d-artwork\//.test(path)) waShopState = { cat: '3D Artwork' };
    if (waShopState) return waShopText();
    var order = document.querySelector('[data-b3d-thanks]:not([hidden]) [data-b3d-thanks-order-id]');
    if (order && order.textContent.trim()) return hello + (ar ? 'طلبي رقم ' : 'my order ') + order.textContent.trim() + '.';
    if (/^(cart|compare)\//.test(path)) {
      var cart = getCart(), isCart = path.indexOf('cart') === 0;
      var items = (isCart ? Object.keys(cart) : getCompareList()).map(function (id) {
        var t = waLineText(id);
        return t && '• ' + (isCart ? cart[id] + ' × ' : '') + t;
      }).filter(Boolean);
      if (items.length) return hello + (isCart ? (ar ? 'المنتجات في سلتي:' : 'the items in my cart:') : (ar ? 'المقارنة بين:' : 'choosing between:')) + '\n' + items.join('\n');
    }
    if (/^$|^(cart|compare|shop|account|invoice)\//.test(path)) {
      return hello + (ar ? 'منتجات Black Arrow 3D.\nالطابعة أو ماركة الفلمنت أو المنتج: ' : 'Black Arrow 3D products.\nPrinter, filament brand or item: ');
    }
    var h1 = document.querySelector('main h1, h1'), title = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : document.title;
    if (/^blog\/./.test(path)) return (ar ? 'مرحبًا! قرأت هذا الدليل ولدي سؤال:\n' : 'Hello! I read this guide and have a question:\n') + title + here;
    var topic = {
      offers: ['your current offers', 'عروضكم الحالية'], rewards: ['Black Arrow Loyalty Rewards', 'برنامج مكافآت الولاء'],
      quote: ['a 3D printing quote', 'عرض سعر للطباعة ثلاثية الأبعاد'], shipping: ['delivery', 'التوصيل'],
      '3d-printing-service-saudi-arabia': ['your 3D printing service', 'خدمة الطباعة ثلاثية الأبعاد'],
      gifts: ['3D printed gifts', 'الهدايا المطبوعة ثلاثية الأبعاد'], business: ['a corporate or bulk order', 'طلب شركات أو كمية كبيرة'],
      warranty: ['a warranty claim', 'مطالبة ضمان'], returns: ['returning an order', 'إرجاع طلب']
    }[path.split('/')[0]];
    if (topic) return hello + topic[ar ? 1 : 0] + '.' + here;
    if (/^(about|blog|reviews|terms)\//.test(path)) return hello + 'Black Arrow 3D.';
    return hello + title + '.' + here;
  }
  // The general links (footer, "Message us"): no text of their own, or the old one-for-all text.
  function isGeneralWa(a) {
    var m = /[?&]text=([^&]*)/.exec(a.getAttribute('href') || ''), text = '';
    try { text = m ? decodeURIComponent(m[1]) : ''; } catch (e) { text = m[1]; }
    return a.hasAttribute('data-wa-page') || !text || /interested in your 3D printers|مهتم بطابعات|^مرحبًا!?$/.test(text.replace('مرحبا!', 'مرحبًا!'));
  }
  function aimWaLink(e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/966560224715"]');
    if (!a) return;
    var card = a.classList.contains('b3d-card__whatsapp') && a.closest('.b3d-card');
    if (card) {   // product card: add the colour / option picked on the card
      var line = parseLineId(cardLineId(card) || ''), p = __b3dProductsById[line.productId];
      if (p && p.variants && line.variantIndex != null) a.href = waHref(p, p.variants[line.variantIndex]);
      return;
    }
    if (!isGeneralWa(a)) return;
    a.setAttribute('data-wa-page', '');   // worked out again on every click
    var product = document.querySelector('[data-pd-wa]') || document.querySelector('[data-b3d-product] .b3d-pd__contact-actions a[href*="wa.me"]');
    a.href = product ? product.href : waUrl(pageWaText());
  }
  document.addEventListener('click', aimWaLink, true);
  document.addEventListener('auxclick', aimWaLink, true);
  function waLabel(p) {
    return p.category === '3D Printers' ? T('js_wa_printer') : p.category === 'Filament' ? T('js_wa_filament') : T('js_wa_item');
  }

  /* Official Bambu Lab wiki page per printer model - installation, usage and
     maintenance guides, straight from the manufacturer (wiki.bambulab.com),
     plus their official YouTube channel for video tutorials. */
  var BAMBU_WIKI_URL = {
    'bambu-lab-a1-mini': 'https://wiki.bambulab.com/en/a1-mini',
    'bambu-lab-a1': 'https://wiki.bambulab.com/en/a1',
    'bambu-lab-a2l': 'https://wiki.bambulab.com/en/a2l',
    'bambu-lab-h2c-combo': 'https://wiki.bambulab.com/en/h2c',
    'bambu-lab-p2s': 'https://wiki.bambulab.com/en/p2s'
  };
  var BAMBU_YOUTUBE_URL = 'https://www.youtube.com/@bambulab';

  /* Optional catalog fields: "features" (+ "features_ar") as a bullet list, and
     "videos" [{src, poster, width, height, caption, caption_ar}] as short muted
     clips with controls. Videos load nothing until played (preload="none"). */
  function featuresHtml(p) {
    var list = (isAr() && p.features_ar && p.features_ar.length) ? p.features_ar : p.features;
    if (!list || !list.length) return '';
    return '<div class="b3d-pd__features"><h2>' + T('js_key_features') + '</h2><ul>' +
      list.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul></div>';
  }
  function videosHtml(p) {
    if (!p.videos || !p.videos.length) return '';
    return '<div class="b3d-pd__videos"><h2>' + T('js_see_in_action') + '</h2>' +
      p.videos.map(function (v) {
        var cap = (isAr() && v.caption_ar) ? v.caption_ar : (v.caption || '');
        return '<figure class="b3d-pd__video">' +
          '<video src="' + v.src + '"' + (v.poster ? ' poster="' + v.poster + '"' : '') +
          (v.width ? ' width="' + v.width + '" height="' + v.height + '"' : '') +
          ' controls muted loop playsinline preload="none"' + (cap ? ' aria-label="' + cap.replace(/"/g, '&quot;') + '"' : '') + '></video>' +
          (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>';
      }).join('') + '</div>';
  }

  function guidesHtml(p) {
    var wikiUrl = BAMBU_WIKI_URL[p.id];
    if (!wikiUrl) return '';
    return '<div class="b3d-pd__guides"><h2>' + T('js_guides_heading') + '</h2><ul>' +
      '<li><a href="' + wikiUrl + '" target="_blank" rel="noopener noreferrer">' + T('js_guides_official_wiki') + '</a></li>' +
      '<li><a href="' + BAMBU_YOUTUBE_URL + '" target="_blank" rel="noopener noreferrer">' + T('js_guides_official_youtube') + '</a></li>' +
      '</ul></div>';
  }

  /* Kits: contents with thumbnails, and the saving against buying each part. */
  function kitBoxHtml(p) {
    if (!p.kit) return '';
    var sep = 0, hasFilament = false;
    var rows = p.kit.map(function (it) {
      var c = __b3dProductsById[it.id];
      if (!c) return '';
      var v = it.variant != null && c.variants ? c.variants[it.variant] : null;
      var unitP = v ? v.price : ((c.onSale && c.salePrice != null) ? c.salePrice : c.price);
      sep += unitP * it.qty;
      if (c.category === 'Filament') hasFilament = true;
      var img = primaryImage(c);
      return '<li><a href="' + productUrl(c) + '">' + (img ? '<img src="' + img + '" alt="" width="48" height="48" loading="lazy">' : '') +
        '<span><b>' + (it.qty > 1 ? it.qty + ' × ' : '') + L(c, 'name') + '</b>' + (v ? '<small>' + LVariant(v) + '</small>' : '') + '</span></a>' +
        '<span class="b3d-kit__unit">' + money(unitP * it.qty, p.currency) + '</span></li>';
    }).join('');
    var kitP = (p.onSale && p.salePrice != null) ? p.salePrice : p.price;
    return '<div class="b3d-kit">' +
      '<h2>' + T('js_kit_title') + '</h2><ul class="b3d-kit__list">' + rows + '</ul>' +
      '<dl class="b3d-kit__sum"><div><dt>' + T('js_kit_separately') + '</dt><dd><s>' + money(sep, p.currency) + '</s></dd></div>' +
      '<div><dt>' + T('js_kit_price') + '</dt><dd>' + money(kitP, p.currency) + '</dd></div>' +
      (sep > kitP ? '<div class="is-save"><dt>' + T('js_kit_save') + '</dt><dd>' + money(sep - kitP, p.currency) + '</dd></div>' : '') + '</dl>' +
      (hasFilament ? '<p class="b3d-kit__note">' + T('js_kit_colors') + '</p>' : '') +
    '</div>';
  }
  /* On a product that is part of a kit: link to the kit and its saving. */
  function kitUpsellHtml(p, products) {
    var kits = products.filter(function (k) {
      return k.kit && k.available !== false && k.id !== p.id && k.kit[0] && k.kit[0].id === p.id;
    });
    return kits.map(function (k) {
      var kitP = (k.onSale && k.salePrice != null) ? k.salePrice : k.price;
      var save = k.price - kitP;
      if (!(save > 0)) return '';
      return '<a class="b3d-kit-upsell" href="' + productUrl(k) + '">' + ico('gift') + '<span>' +
        T('js_kit_upsell').replace('{n}', '<b>' + money(save, k.currency) + '</b>') + ' <b>' + L(k, 'name') + '</b></span><span aria-hidden="true">&rarr;</span></a>';
    }).join('');
  }

  function vatNoteHtml(p) {
    return p.vatIncluded ? '<span class="b3d-vat-note">' + T('js_vat_included') + '</span>' : '';
  }

  // All of a card's badges in one wrapping row: deal badges on the left, stock on the right.
  // When the card is too narrow for both they wrap to a new line instead of overlapping.
  /* Filament photos: a small 'With spool' tag (or 'Refill - no spool' when the Refill option is picked),
     because photos like YARN were being mistaken for refills. Overlay only: the photo files stay clean
     for Google Merchant, which rejects text on product images. */
  var SPOOL_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>';
  function spoolBadgeHtml(p, v) {
    if (!p || p.category !== 'Filament') return '';
    var refill = !!(v && /refill/i.test(v.option || ''));
    return '<span class="b3d-spool-badge' + (refill ? ' is-refill' : '') + '" data-spool-badge>' + (refill ? '' : SPOOL_SVG) + T(refill ? 'js_refill_no_spool' : 'js_with_spool') + '</span>';
  }
  function syncSpoolBadge(root, p, v) {
    var b = root && root.querySelector('[data-spool-badge]');
    if (b) b.outerHTML = spoolBadgeHtml(p, v);
  }
  function badgesHtml(p, v) {
    return '<div class="b3d-badges">' + cornerBadges(p) + statusBadge(p, v) + '</div>';
  }

  function cornerBadges(p) {
    var out = '';
    if (p.bestSeller) out += '<span class="b3d-corner-badge b3d-corner-badge--bestseller">' + bestSellerLabel(p.bestSeller) + '</span>';
    if (p.featured) out += '<span class="b3d-corner-badge b3d-corner-badge--featured">' + T('shop_featured') + '</span>';
    if (p.onSale) out += '<span class="b3d-corner-badge b3d-corner-badge--sale">' + T('js_sale_badge') + '</span>';
    if (giftOf(p)) out += '<span class="b3d-corner-badge b3d-corner-badge--gift">' + (isAr() ? 'هدية: 1 كجم eSUN مجانًا' : 'Gift: 1 kg eSUN free') + '</span>';
    return out;
  }

  function cardActionLabel(p, disabled) {
    if (p.preorder) return T('js_pre_order');
    return disabled ? outText(p) : T('js_add_to_cart');
  }

  function productCard(p) {
    /* Add to Cart directly on every card, everywhere one appears — opening the
       product page is now optional, not required, to buy. Three shapes:
       - every variant has a swatch (colour products): colour chips + Add to Cart (unchanged).
       - variants exist but aren't colours (e.g. a printer's Standalone/Combo, a
         nozzle's mm size): inline pills pick the variant right on the card,
         never a guessed default, then Add to Cart for the picked one.
       - no variants at all: Add to Cart straight away. */
    var href = productUrl(p);
    // Combo-builder products (p.bundlePick) model their tier pricing as real
    // variants for trusted checkout pricing, but the tier is picked via the
    // product-page combo builder, not card pills — suppress the pill/colour UI here.
    var hasVariants = !!(p.variants && p.variants.length) && !p.bundlePick;
    var colorProduct = hasVariants && p.variants.every(function (v) { return v.swatch; });
    var pillProduct = hasVariants && !colorProduct;

    var colorIdx = 0;
    if (colorProduct) {
      for (var ci = 0; ci < p.variants.length; ci++) { if (p.variants[ci].available !== false && isBaseVariant(p, p.variants[ci])) { colorIdx = ci; break; } }
    }
    var colorsHtml = '';
    if (colorProduct) {
      // Compact colour dots (name on hover / in the label above), in-stock colours first, so a
      // filament with 15 colours keeps the same card height as everything else in the row.
      var order = p.variants.map(function (v, i) { return i; }).filter(function (i) { return isBaseVariant(p, p.variants[i]); }).sort(function (a, b) {
        return (p.variants[a].available === false) - (p.variants[b].available === false) || a - b;
      });
      var labelOf = function (v) { return LVariant(v) + (v.available === false ? ' · ' + outText(p) : ''); };
      var inStockN = order.filter(function (i) { return p.variants[i].available !== false; }).length;
      colorsHtml = '<p class="b3d-card__color-label" data-card-color-label>' + T('js_colour') + ': <strong>' + labelOf(p.variants[colorIdx]) + '</strong></p>' +
        '<div class="b3d-card__colors b3d-card__colors--dots" data-card-colors="' + p.id + '" role="group" aria-label="' + T('js_colour') + '">' +
        order.map(function (i, pos) {
          var v = p.variants[i];
          var out = v.available === false;
          // Phones: 2 rows of dots max (7 + a "+N colours" link to the product page), never a sideways slider.
          var extra = inStockN > 8 && pos >= 7;
          return '<button type="button" class="b3d-color-chip b3d-color-chip--dot' + (out ? ' is-out' : '') + (extra ? ' is-extra' : '') + '" data-card-color="' + i + '"' + (v.color ? ' data-color="' + v.color + '"' : '') + ' aria-pressed="' + (i === colorIdx) + '"' +
            ' data-out="' + (out ? '1' : '0') + '" data-label="' + labelOf(v).replace(/"/g, '&quot;') + '" title="' + labelOf(v).replace(/"/g, '&quot;') + '" aria-label="' + labelOf(v).replace(/"/g, '&quot;') + '"' + (v.image ? ' data-img="' + v.image + '"' : '') + '>' +
            '<span class="b3d-color-chip__dot" style="background:' + v.swatch + ';"></span></button>';
        }).join('') + (inStockN > 8 ? '<a class="b3d-card__more-colors" href="' + href + '">+' + (inStockN - 7) + ' ' + T('js_more_colours') + '</a>' : '') + '</div>';
      // Option row (e.g. With spool / Refill) under the colour dots; the first option is preselected.
      if (baseOption(p)) {
        var opts = [];
        p.variants.forEach(function (v) { if (v.option && opts.indexOf(v.option) < 0) opts.push(v.option); });
        colorsHtml += '<div class="b3d-card__pills" data-card-options="' + p.id + '" role="group" aria-label="' + T('js_options') + '">' +
          opts.map(function (o) {
            var k = cardOptionIdx(p, p.variants[colorIdx].color, o), v = p.variants[k];
            return '<button type="button" class="b3d-quick-pill' + (!v || v.available === false ? ' is-out' : '') + '" data-card-option="' + o + '" aria-pressed="' + (o === baseOption(p)) + '">' + (v ? LOption(v) : o) + '</button>';
          }).join('') + '</div>';
      }
    }
    var colorOut = colorProduct && p.variants[colorIdx].available === false;

    var pillIdx = 0;
    if (pillProduct) {
      for (var pi = 0; pi < p.variants.length; pi++) { if (p.variants[pi].available !== false) { pillIdx = pi; break; } }
    }
    var pillsHtml = '';
    if (pillProduct) {
      pillsHtml = '<div class="b3d-card__pills" data-card-pills="' + p.id + '" role="group" aria-label="' + T('js_options') + '">' +
        p.variants.map(function (v, i) {
          var out = v.available === false;
          return '<button type="button" class="b3d-quick-pill' + (out ? ' is-out' : '') + '" data-card-pill="' + i + '" aria-pressed="' + (i === pillIdx) + '"' +
            (out ? ' data-out="1"' : '') + ' title="' + LVariant(v) + (out ? ' (' + outText(p) + ')' : '') + '">' + cardPillLabel(LVariant(v)) +
            (out ? '<span class="b3d-sr"> (' + outText(p) + ')</span>' : '') + '</button>';
        }).join('') + '</div>';
    }
    var pillOut = pillProduct && (p.available === false || p.variants[pillIdx].available === false);

    var priceHtml = pillProduct ? variantPriceHtml(p.variants[pillIdx], p) : priceBlock(p);
    var simpleOut = !hasVariants && p.available === false;

    var actionBtn;
    if (p.bundlePick) {
      actionBtn = '<a href="' + href + '" class="b3d-btn-add">' + T('js_bundle_pick_cta') + '</a>';
    } else if (colorProduct) {
      actionBtn = '<button type="button" class="b3d-btn-add" data-card-add="' + p.id + '" data-variant-idx="' + colorIdx + '"' + (colorOut ? ' disabled' : '') + '>' + (colorOut ? outText(p) : T('js_add_to_cart')) + '</button>';
    } else if (pillProduct) {
      actionBtn = '<button type="button" class="b3d-btn-add" data-card-add="' + p.id + '" data-variant-idx="' + pillIdx + '"' + ((pillOut && !p.preorder) ? ' disabled' : '') + '>' + cardActionLabel(p, pillOut) + '</button>';
    } else {
      actionBtn = '<button type="button" class="b3d-btn-add" data-card-add="' + p.id + '"' + ((simpleOut && !p.preorder) ? ' disabled' : '') + '>' + cardActionLabel(p, simpleOut) + '</button>';
    }
    var isArt = p.category === '3D Artwork';
    var specs = isArt ? '' : LSpecs(p).slice(0, 3).map(function (row) {
      return '<li><span>' + row[0] + '</span><span>' + row[1] + '</span></li>';
    }).join('');
    return '' +
      '<article class="b3d-card' + (isArt ? ' b3d-card--art' : '') + '" data-cat="' + p.category + '" data-brand="' + (p.brand || '') + '">' +
        '<a href="' + href + '" class="b3d-card__stretched-link" aria-label="' + L(p, 'name') + '"></a>' +
        '<div class="b3d-card__visual">' +
          badgesHtml(p, colorProduct ? p.variants[colorIdx] : pillProduct ? p.variants[pillIdx] : null) +
          visual(p) +
          spoolBadgeHtml(p, colorProduct ? p.variants[colorIdx] : pillProduct ? p.variants[pillIdx] : null) +
        '</div>' +
        '<div class="b3d-card__body">' +
          '<div class="b3d-card__cat">' + (p.brand ? p.brand + '<span class="b3d-card__cat-type"> &middot; ' + categoryLabel(p.category) + '</span>' : categoryLabel(p.category)) + '</div>' +
          '<h3>' + L(p, 'name') + '</h3>' +
          (isArt ? '' : '<p>' + (L(p, 'shortDesc') || '') + '</p>') +
          (specs ? '<ul class="b3d-card__specs">' + specs + '</ul>' : '') +
          colorsHtml +
          pillsHtml +
          '<div class="b3d-card__meta-line"><span>' + T('js_card_delivery') + '</span></div>' +
        '</div>' +
        '<div class="b3d-card__footer">' +
          '<div class="b3d-price-wrap">' +
            '<div class="b3d-price-col">' +
              '<div class="b3d-price-block" data-card-price="' + p.id + '">' + priceHtml + '</div>' + vatNoteHtml(p) +
              (p.category === '3D Printers' && !pillOut && !simpleOut ? '<div data-card-bnpl>' + bnplCardHtml(pillProduct ? p.variants[pillIdx].price : currentPrice(p), p.currency, p.category, p) + '</div>' : '') +
            '</div>' +
            '<a href="' + waHref(p) + '" target="_blank" rel="noopener noreferrer" class="b3d-card__whatsapp" aria-label="' + T('js_ask_whatsapp') + ' — ' + L(p, 'name') + '" title="' + T('js_ask_whatsapp') + '">' + WHATSAPP_SVG + '</a>' +
          '</div>' +
          '<div class="b3d-card__actions">' +
            (p.category === '3D Artwork' ? '' : '<button type="button" class="b3d-btn-compare' + (isCompared(p.id) ? ' is-active' : '') + '" data-compare-id="' + p.id + '" aria-pressed="' + isCompared(p.id) + '" aria-label="' + T('js_compare_btn') + ' — ' + L(p, 'name') + '" title="' + T('js_compare_btn') + '"><span aria-hidden="true">⇄</span></button>') +
            '<button type="button" class="b3d-btn-wishlist' + (isWishlisted(p.id) ? ' is-active' : '') + '" data-wishlist-id="' + p.id + '" aria-pressed="' + isWishlisted(p.id) + '" aria-label="' + T('js_wishlist_save') + ' — ' + L(p, 'name') + '" title="' + T('js_wishlist_save') + '"><span aria-hidden="true">' + (isWishlisted(p.id) ? '♥' : '♡') + '</span></button>' +
            (p.bundlePick ? actionBtn : '<div class="b3d-card__buy" data-card-buy>' + actionBtn + cardStepperHtml(p) + '</div>') +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /* Quantity on the card: after the first Add to Cart the button becomes "- n +", tied to the
     cart line of the colour / option picked on that card. The colour dots show how many of each
     colour are in the cart. Every cart change goes through updateCartBadges, which calls this. */
  function cardStepperHtml(p) {
    return '<div class="b3d-card__qty" data-card-qty hidden role="group" aria-label="' + T('js_qty_label') + ' — ' + L(p, 'name') + '">' +
      '<button type="button" data-card-step="-1" aria-label="' + T('js_qty_decrease') + '">&minus;</button>' +
      '<label><input type="text" size="1" inputmode="numeric" maxlength="3" autocomplete="off" data-card-qty-input aria-label="' + T('js_qty_label') + '"><small>' + T('js_in_cart') + '</small></label>' +
      '<button type="button" data-card-step="1" aria-label="' + T('js_qty_increase') + '">+</button>' +
    '</div>';
  }
  function cardLineId(card) {
    var btn = card.querySelector('[data-card-add]');
    if (!btn) return null;
    var vi = btn.getAttribute('data-variant-idx');
    return lineId(btn.getAttribute('data-card-add'), vi === null ? null : parseInt(vi, 10));
  }
  function syncCardQty(card, cart) {
    var id = cardLineId(card), box = card.querySelector('[data-card-qty]');
    if (!id || !box) return;
    cart = cart || getCart();
    var btn = card.querySelector('[data-card-add]'), n = cart[id] || 0, max = maxQtyOf(id);
    var on = n > 0 && !btn.disabled;
    btn.hidden = on;
    box.hidden = !on;
    box.querySelector('[data-card-qty-input]').value = n;
    box.querySelector('[data-card-step="1"]').classList.toggle('is-max', max != null && n >= max);
    var p = __b3dProductsById[btn.getAttribute('data-card-add')];
    if (!p || !p.variants) return;
    card.querySelectorAll('[data-card-color]').forEach(function (chip) {
      var color = chip.getAttribute('data-color'), q = 0;
      p.variants.forEach(function (v, i) {
        if (color ? v.color === color : String(i) === chip.getAttribute('data-card-color')) q += cart[lineId(p.id, i)] || 0;
      });
      var b = chip.querySelector('.b3d-color-chip__n');
      if (q && !b) { b = document.createElement('span'); b.className = 'b3d-color-chip__n'; chip.appendChild(b); }
      if (b) { if (q) b.textContent = q; else b.remove(); }
    });
  }
  // Set the card's cart line to `want` pieces; more than the stock gives the stock and says so.
  function setCardQty(card, want) {
    var id = cardLineId(card);
    if (!id) return;
    var have = getCart()[id] || 0, max = maxQtyOf(id);
    var over = max != null && want > max;
    if (over) want = max;
    if (want > have) addToCart(id, want - have);
    else if (want < have) setQty(id, want);
    syncCardQty(card);
    if (over) showCardLimit(card.querySelector('[data-card-buy]'), max);
    else clearCardLimit(card);
  }

  /* Colour chips, option pills and Add to Cart on product cards (delegated,
     so it works in every grid this card renders into, no per-container binding needed). */
  if (!window.__b3dCardColors) {
    window.__b3dCardColors = true;
    document.addEventListener('click', function (e) {
      var chip = e.target.closest && e.target.closest('[data-card-color]');
      var optPill = e.target.closest && e.target.closest('[data-card-option]');
      var optCard = (chip || optPill) && (chip || optPill).closest('.b3d-card');
      var optRow = optCard && optCard.querySelector('[data-card-options]');
      if (optRow) {
        var oProduct = __b3dProductsById && __b3dProductsById[optRow.getAttribute('data-card-options')];
        var curDot = chip || optCard.querySelector('[data-card-color][aria-pressed="true"]');
        var curOpt = optPill || optRow.querySelector('[data-card-option][aria-pressed="true"]');
        if (oProduct && curDot && curOpt) pickCardOption(optCard, oProduct, curDot.getAttribute('data-color'), curOpt.getAttribute('data-card-option'));
        return;
      }
      if (chip) {
        var card = chip.closest('.b3d-card');
        card.querySelectorAll('[data-card-color]').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        var colorLabel = card.querySelector('[data-card-color-label] strong');
        if (colorLabel && chip.getAttribute('data-label')) colorLabel.textContent = chip.getAttribute('data-label');
        var cProduct = __b3dProductsById && __b3dProductsById[chip.closest('[data-card-colors]').getAttribute('data-card-colors')];
        if (cProduct) syncStockBadge(card, cProduct, cProduct.variants[parseInt(chip.getAttribute('data-card-color'), 10)]);
        var out = chip.getAttribute('data-out') === '1';
        var btn = card.querySelector('[data-card-add]');
        if (btn) {
          btn.setAttribute('data-variant-idx', chip.getAttribute('data-card-color'));
          btn.disabled = out;
          btn.textContent = out ? outText(cProduct) : T('js_add_to_cart');
        }
        clearCardLimit(card);
        var src = chip.getAttribute('data-img');
        var img = card.querySelector('.b3d-card__visual img');
        if (src && img) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.src = src; }
        return;
      }
      var pill = e.target.closest && e.target.closest('[data-card-pill]');
      if (pill) {
        var pid = pill.closest('[data-card-pills]').getAttribute('data-card-pills');
        var pCard = pill.closest('.b3d-card');
        var pIdx = parseInt(pill.getAttribute('data-card-pill'), 10);
        var product = __b3dProductsById && __b3dProductsById[pid];
        pCard.querySelectorAll('[data-card-pill]').forEach(function (c) { c.setAttribute('aria-pressed', c === pill ? 'true' : 'false'); });
        var pOut = pill.getAttribute('data-out') === '1' || !!(product && product.available === false);
        if (product) syncStockBadge(pCard, product, product.variants[pIdx]);
        var pBtn = pCard.querySelector('[data-card-add]');
        if (pBtn) {
          pBtn.setAttribute('data-variant-idx', pIdx);
          pBtn.disabled = pOut && !(product && product.preorder);
          pBtn.textContent = product ? cardActionLabel(product, pOut) : (pOut ? T('js_out_of_stock') : T('js_add_to_cart'));
        }
        clearCardLimit(pCard);
        var priceEl = pCard.querySelector('[data-card-price]');
        if (priceEl && product) priceEl.innerHTML = variantPriceHtml(product.variants[pIdx], product);
        var bnplEl = pCard.querySelector('[data-card-bnpl]');
        if (bnplEl && product) bnplEl.innerHTML = bnplCardHtml(product.variants[pIdx].price, product.currency, product.category, product);
        var pv = product && product.variants[pIdx];
        var pImg = pCard.querySelector('.b3d-card__visual img');
        if (pv && pv.image && pImg) { pImg.removeAttribute('srcset'); pImg.removeAttribute('sizes'); pImg.src = pv.image; }
        return;
      }
      var add = e.target.closest && e.target.closest('[data-card-add]');
      if (add && !add.disabled) {
        var aCard = add.closest('.b3d-card');
        setCardQty(aCard, (getCart()[cardLineId(aCard)] || 0) + 1);
        var plus = aCard.querySelector('[data-card-step="1"]');
        if (add.hidden && plus) plus.focus({ preventScroll: true });
        return;
      }
      var step = e.target.closest && e.target.closest('[data-card-step]');
      if (step) {
        var sCard = step.closest('.b3d-card');
        setCardQty(sCard, (getCart()[cardLineId(sCard)] || 0) + parseInt(step.getAttribute('data-card-step'), 10));
        var back = sCard.querySelector('[data-card-add]');
        if (back && !back.hidden) back.focus({ preventScroll: true });
      }
    });
    // Typed quantity: digits (Arabic digits too); empty or nonsense keeps what is in the cart.
    document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('[data-card-qty-input]')) e.target.select(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-card-qty-input]')) e.target.blur(); });
    document.addEventListener('change', function (e) {
      if (!e.target.matches || !e.target.matches('[data-card-qty-input]')) return;
      var raw = e.target.value.replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x0660; }).trim();
      var tCard = e.target.closest('.b3d-card');
      if (/^\d+$/.test(raw)) setCardQty(tCard, parseInt(raw, 10)); else syncCardQty(tCard);
    });
    // Back button / another tab: show what is in the cart now.
    window.addEventListener('pageshow', function (e) { if (e.persisted) updateCartBadges(); });
    window.addEventListener('storage', function (e) { if (e.key === CART_KEY) updateCartBadges(); });
  }

  // Note under a card's buttons when the shopper already has every unit in stock in the cart.
  // It goes away when another colour / option is picked (clearCardLimit in the card sync).
  function showCardLimit(btn, max) {
    var card = btn.closest('.b3d-card') || btn.parentNode;
    var note = card.querySelector('[data-card-limit]');
    if (!note) {
      note = document.createElement('p');
      note.className = 'b3d-card__limit';
      note.setAttribute('data-card-limit', '');
      note.setAttribute('role', 'status');
      var host = btn.parentNode;
      host.parentNode.insertBefore(note, host.nextSibling);
    }
    note.textContent = T('js_only_n_available').replace('{n}', max);
  }
  function clearCardLimit(card) {
    var note = card && card.querySelector('[data-card-limit]');
    if (note) note.remove();
    if (card) syncCardQty(card);
  }

  /* Lead tracking (GTM / GA4) — delegated, so it works site-wide without
     binding to every WhatsApp/phone link individually. */
  if (!window.__b3dLeadTracking) {
    window.__b3dLeadTracking = true;
    document.addEventListener('click', function (e) {
      var wa = e.target.closest && e.target.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"]');
      if (wa) { pushLeadEvent('whatsapp'); return; }
      var tel = e.target.closest && e.target.closest('a[href^="tel:"]');
      if (tel) { pushLeadEvent('phone'); }
    });
  }

  function emptyCatalogHtml(reason) {
    return '<div class="b3d-empty" style="grid-column:1/-1;">' +
      '<h2 style="color:#fff;margin-bottom:10px;">' + (reason || T('js_no_products_published')) + '</h2>' +
      '<p>' + T('js_check_back_soon') + '</p>' +
      '</div>';
  }

  function renderGrid(products, container) {
    if (!products.length) {
      container.innerHTML = emptyCatalogHtml();
      return;
    }
    container.innerHTML = products.map(productCard).join('');
    updateCartBadges();
    container.querySelectorAll('[data-add-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addToCart(btn.getAttribute('data-add-id'), 1);
        flashLabel(btn, T('js_added'), 1200);
      });
    });
    container.querySelectorAll('[data-wishlist-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nowSaved = toggleWishlist(btn.getAttribute('data-wishlist-id'));
        btn.classList.toggle('is-active', nowSaved);
        btn.setAttribute('aria-pressed', String(nowSaved));
        btn.innerHTML = '<span aria-hidden="true">' + (nowSaved ? '♥' : '♡') + '</span>';
      });
    });
    container.querySelectorAll('[data-compare-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleCompare(btn.getAttribute('data-compare-id'));
        var on = isCompared(btn.getAttribute('data-compare-id'));
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    });
  }

  /* ---------------- Shop: filters, sort, pagination ---------------- */

  var WISHLIST_KEY = 'b3d_wishlist_v1';

  function getWishlist() {
    try {
      var raw = localStorage.getItem(WISHLIST_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function isWishlisted(id) {
    return getWishlist().indexOf(id) !== -1;
  }

  function toggleWishlist(id) {
    var list = getWishlist();
    var idx = list.indexOf(id);
    if (idx === -1) { list.push(id); } else { list.splice(idx, 1); }
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(list)); } catch (e) {}
    return idx === -1;
  }

  var COMPARE_KEY = 'b3d_compare_v1';

  function getCompareList() {
    try {
      var raw = localStorage.getItem(COMPARE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function isCompared(id) { return getCompareList().indexOf(id) !== -1; }

  function toggleCompare(id) {
    var list = getCompareList();
    var idx = list.indexOf(id);
    if (idx === -1) { list.push(id); } else { list.splice(idx, 1); }
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(list.slice(-4))); } catch (e) {}
    showComparePill();
  }

  function injectItemListSeo(products, scriptId, listName) {
    var itemListLd = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      'itemListElement': products.map(function (p, i) {
        return {
          '@type': 'ListItem',
          'position': i + 1,
          'url': 'https://www.blackarrowksa.com' + productUrl(p),
          'name': L(p, 'name')
        };
      })
    };
    if (listName) itemListLd.name = listName;
    var script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = scriptId;
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(itemListLd);
  }

  function specValue(p, labelPattern) {
    var row = (p.specs || []).filter(function (r) { return labelPattern.test(r[0]); })[0];
    return row ? row[1] : null;
  }

  function buildVolumeBucket(p) {
    var val = specValue(p, /^build volume$/i);
    if (!val) return null;
    var m = val.match(/(\d+(\.\d+)?)/);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (n < 220) return 'Compact';
    if (n <= 300) return 'Standard';
    return 'Large';
  }

  // Base material only, so filament series/finish variants like "PLA (Matte finish)" or
  // "PLA (eSUN Basic Series)" group under one "PLA" chip instead of each getting its own
  // (Afzal, 16 Dec 2026: the detailed variant belongs to a brand, not to the top Material row).
  // Matte filaments from every brand group under one "PLA Matte" chip, however the brand
  // writes it ("PLA-Matte", "PLA (Matte finish)", "Matte" in the name) (Afzal, 23 Dec 2026).
  // Matte goes by the product NAME ("KINGROON Matte PLA", "Bambu Lab PLA Matte", "eSUN PLA-Matte"),
  // not the description, so e.g. SUNLU PLA Classic stays under PLA. Products without a Material
  // row (Bambu Lab filaments) take the material from the name.
  function filamentMaterialOf(p) {
    var name = p.name || '', v = specValue(p, /^material$/i);
    if (!v) { var m = /\b(PLA\+?|PETG|ABS\+?|ASA\+?|TPU)\b/i.exec(name); v = m ? m[1].toUpperCase() : v; }
    if (!v) return v;
    var base = v.replace(/\s*\([^)]*\)\s*$/, '').replace(/[-\s]*matte$/i, '').trim();
    return /matte/i.test(name) ? base + ' Matte' : base;
  }

  // Bambu Lab printer lines, read from the model name: A1 mini/A1/A2L -> A, P1S/P2S -> P,
  // X1E/X2D -> X, H2C/H2S/H2D -> H.
  var SERIES_ORDER = ['A', 'P', 'X', 'H'];
  function seriesOf(p) {
    if (p.brand !== 'Bambu Lab' || p.category !== '3D Printers') return null;
    var m = /^Bambu Lab ([A-Z])\d/.exec(p.name || '');
    return m ? m[1] : null;
  }

  // The chip rows a product list gets: Bambu Lab series when it holds printers from two or
  // more series; material and brand when it is all filament. Each facet is
  // { key, label, options: [[value, text]], test(p, value) }.
  var MATERIAL_ORDER = ['PLA', 'PLA Matte', 'PLA+', 'PETG', 'ASA+', 'ABS+', 'TPU'];
  // current: the chosen values ({ brand }); the series row only shows once Bambu Lab is the
  // chosen brand, or when the list is all Bambu Lab (Afzal, 14 Dec 2026: brand first, then
  // that brand's own series).
  function chipFacets(list, current) {
    var ar = isAr(), facets = [];
    var pickedBrand = String((current && current.brand) || 'All').toLowerCase();
    function distinct(values) {
      return values.filter(function (v, i) { return v && values.indexOf(v) === i; });
    }
    var manyBrands = list.some(function (p) { return p.brand !== list[0].brand; });
    var series = SERIES_ORDER.filter(function (s) { return list.some(function (p) { return seriesOf(p) === s; }); });
    if (series.length > 1 && (!manyBrands || pickedBrand === 'bambu lab')) facets.push({ key: 'series', label: ar ? 'سلاسل Bambu Lab' : 'Bambu Lab series',
      options: series.map(function (s) { return [s, ar ? 'سلسلة ' + s : s + ' Series']; }),
      test: function (p, v) { return seriesOf(p) === v; } });
    if (list.length && list.every(function (p) { return p.category === 'Filament'; })) {
      var rank = function (m) { var i = MATERIAL_ORDER.indexOf(m); return i === -1 ? 99 : i; };
      var mats = distinct(list.map(filamentMaterialOf)).sort(function (x, y) { return rank(x) - rank(y); });
      if (mats.length > 1) facets.push({ key: 'material', label: ar ? 'الخامة' : 'Material',
        options: mats.map(function (m) { return [m, m]; }),
        test: function (p, v) { return filamentMaterialOf(p) === v; } });
    }
    // Brand row (with each brand's logo) on filament lists and on 3D printer lists.
    var cats = ['Filament', '3D Printers'];
    var oneCat = list.length && cats.filter(function (c) { return list.every(function (p) { return p.category === c; }); })[0];
    if (oneCat) {
      var brands = distinct(list.map(function (p) { return p.brand; }));
      if (brands.length > 1) facets.push({ key: 'brand', label: ar ? 'العلامة التجارية' : 'Brand',
        options: brands.map(function (b) { return [b, b === 'Generic' && ar ? 'عام' : b, BRAND_LOGOS[b]]; }),
        test: function (p, v) { return (p.brand || '').toLowerCase() === v.toLowerCase(); } });
    }
    // Quick price buttons on 3D printer lists (19 Dec 2026).
    if (list.length && list.every(function (p) { return p.category === '3D Printers'; })) {
      var bands = [['0-3000', ar ? 'أقل من 3,000' : 'Under 3,000'], ['3000-6000', ar ? '3,000 إلى 6,000' : '3,000 to 6,000'], ['6000-', ar ? 'أكثر من 6,000' : 'Over 6,000']];
      var inBand = function (p, v) { var r = v.split('-'), n = currentPrice(p); return n >= +r[0] && (!r[1] || n < +r[1]); };
      bands = bands.filter(function (b) { return list.some(function (p) { return inBand(p, b[0]); }); });
      if (bands.length > 1) facets.push({ key: 'price', label: ar ? 'السعر (ريال)' : 'Price (SAR)', options: bands, test: inBand });
    }
    // Brand row first (Afzal, 14 Dec 2026): shoppers pick a brand, then its series or material.
    return facets.filter(function (f) { return f.key === 'brand'; })
      .concat(facets.filter(function (f) { return f.key !== 'brand'; }));
  }

  // One "Label: All · A · B" chip row per facet; null when there are none.
  // current maps facet key -> chosen value ('All' by default); onPick(key, value).
  function chipRows(facets, current, onPick) {
    if (!facets.length) return null;
    var ar = isAr();
    function h(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
    var wrap = document.createElement('div');
    wrap.className = 'b3d-chip-rows';
    facets.forEach(function (f) {
      var cur = String(current[f.key] || 'All').toLowerCase();
      if (!f.options.some(function (o) { return o[0].toLowerCase() === cur; })) cur = 'all';
      var bar = document.createElement('div');
      bar.className = 'b3d-cat-tabs b3d-series';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', f.label);
      bar.innerHTML = '<span class="b3d-series__label">' + h(f.label) + '</span>' +
        [['All', ar ? 'الكل' : 'All']].concat(f.options).map(function (o) {
          // o[2]: brand logo [file, width, height] (white artwork, shown on a small dark badge).
          var logo = o[2] ? '<img class="b3d-chip-logo" src="/3d/assets/images/brands/' + o[2][0] + '" alt="" width="' + o[2][1] + '" height="' + o[2][2] + '" loading="lazy" decoding="async">' : '';
          return '<button type="button" data-chip="' + h(o[0]) + '" aria-pressed="' + (o[0].toLowerCase() === cur) + '"' + (logo ? ' class="has-logo"' : '') + '>' + logo + '<span>' + h(o[1]) + '</span></button>';
        }).join('');
      bar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-chip]');
        if (!btn) return;
        bar.querySelectorAll('[data-chip]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        onPick(f.key, btn.getAttribute('data-chip'));
      });
      wrap.appendChild(bar);
    });
    return wrap;
  }

  // A grid with its chip rows above it (brand and category pages). wa: that page's waShopState.
  function renderGridWithChips(list, grid, wa) {
    list = shopOrder(list);
    var facets, picked = {}, rows = null;
    function draw() {
      renderGrid(list.filter(function (p) {
        return facets.every(function (f) { return !picked[f.key] || picked[f.key] === 'All' || f.test(p, picked[f.key]); });
      }), grid);
      limitGrid(grid, true);
    }
    // Rebuilt on each pick, so choosing a brand brings up (or hides) its series row.
    function build() {
      facets = chipFacets(list, picked);
      Object.keys(picked).forEach(function (k) {
        if (!facets.some(function (f) { return f.key === k; })) delete picked[k];
      });
      wa.series = picked.series;
      wa.filamentMaterial = picked.material;
      if (!wa.fixedBrand) wa.brand = picked.brand;
      if (rows) rows.remove();
      rows = chipRows(facets, picked, function (key, v) {
        picked[key] = v;
        if (key === 'brand') delete picked.series;
        build();
      });
      if (rows) grid.parentNode.insertBefore(rows, grid);
      draw();
    }
    build();
  }


  function initShopPage(products, els) {
    var state = {
      cat: 'All',
      brand: 'All',
      q: '',
      sort: 'default',
      inStockOnly: false,
      featuredOnly: false,
      preorderOnly: false,
      saleOnly: false,
      printerType: 'All',
      buildVolume: 'All',
      filamentMaterial: 'All',
      accessoryCompat: 'All',
      series: 'All',
      priceBand: 'All',
      priceMin: null,
      priceMax: null,
      page: 1
    };
    waShopState = state;
    var seriesEl = null;

    var params = new URLSearchParams(location.search);
    if (params.get('cat')) state.cat = params.get('cat');
    if (params.get('brand')) state.brand = params.get('brand');
    if (params.get('q')) state.q = params.get('q');
    if (params.get('material')) state.filamentMaterial = params.get('material');
    if (params.get('series')) state.series = params.get('series').charAt(0).toUpperCase();
    // ?sale=1 (sale banners) opens the shop with "On sale" ticked.
    if (params.get('sale') === '1') {
      state.saleOnly = true;
      var saleBox = document.querySelector('[name="f-sale"]');
      if (saleBox) saleBox.checked = true;
    }

    // Filtered views are for visitors, not the search index (the server also
    // sends X-Robots-Tag: noindex for these); the clean /shop/<category>/ and
    // /brands/<brand>/ pages are the indexable ones.
    if (location.search.length > 1) {
      var robotsMeta = document.querySelector('meta[name="robots"]');
      if (!robotsMeta) { robotsMeta = document.createElement('meta'); robotsMeta.name = 'robots'; document.head.appendChild(robotsMeta); }
      robotsMeta.setAttribute('content', 'noindex, follow');
    }

    function populateDynamicFilters() {
      if (els.brandSelect) {
        brandList().forEach(function (b) {
          var opt = document.createElement('option');
          opt.value = b;
          opt.textContent = b;
          els.brandSelect.appendChild(opt);
        });
      }
      function fillSelect(selectEl, fieldsetSelector, values, labelFn) {
        if (!selectEl) return;
        var distinct = [];
        values.forEach(function (v) { if (v && distinct.indexOf(v) === -1) distinct.push(v); });
        distinct.forEach(function (v) {
          var opt = document.createElement('option');
          opt.value = v;
          opt.textContent = labelFn ? labelFn(v) : v;
          selectEl.appendChild(opt);
        });
        var fieldset = fieldsetSelector ? document.querySelector(fieldsetSelector) : null;
        if (fieldset && distinct.length > 0) fieldset.removeAttribute('hidden');
      }
      fillSelect(els.printerTypeSelect, '[data-filter-group="printerType"]',
        products.filter(function (p) { return p.category === '3D Printers'; }).map(function (p) { return p.printerType; }));
      fillSelect(els.buildVolumeSelect, '[data-filter-group="buildVolume"]',
        products.map(buildVolumeBucket),
        function (v) { return T(v === 'Compact' ? 'filter_bv_compact' : v === 'Standard' ? 'filter_bv_standard' : 'filter_bv_large'); });
      fillSelect(els.filamentMaterialSelect, '[data-filter-group="filamentMaterial"]',
        products.filter(function (p) { return p.category === 'Filament'; }).map(filamentMaterialOf));
      if (els.filamentMaterialSelect && state.filamentMaterial !== 'All') els.filamentMaterialSelect.value = state.filamentMaterial;
      fillSelect(els.accessoryCompatSelect, '[data-filter-group="accessoryCompat"]',
        products.filter(function (p) { return p.category === 'Accessories'; }).reduce(function (acc, p) { return acc.concat(p.compatibility || []); }, []));
    }
    populateDynamicFilters();

    function apply() {
      var list = products.slice();
      if (state.cat !== 'All') list = list.filter(function (p) { return p.category === state.cat; });
      if (state.brand !== 'All') list = list.filter(function (p) { return (p.brand || '').toLowerCase() === state.brand.toLowerCase(); });
      if (state.q) list = list.filter(function (p) { return searchMatches(p, state.q); });
      if (state.inStockOnly) list = list.filter(function (p) { return p.available !== false; });
      if (state.featuredOnly) list = list.filter(function (p) { return !!p.featured; });
      if (state.preorderOnly) list = list.filter(function (p) { return !!p.preorder; });
      // On sale: the whole product, or any option with a 'was' price from the CRM (filament colours, combos).
      if (state.saleOnly) list = list.filter(function (p) {
        return !!p.onSale || (p.variants || []).some(function (v) { return v.oldPrice && v.oldPrice > v.price; });
      });
      if (state.printerType !== 'All') list = list.filter(function (p) { return p.printerType === state.printerType; });
      if (state.buildVolume !== 'All') list = list.filter(function (p) { return buildVolumeBucket(p) === state.buildVolume; });
      if (state.filamentMaterial !== 'All') list = list.filter(function (p) { return filamentMaterialOf(p) === state.filamentMaterial; });
      if (state.accessoryCompat !== 'All') list = list.filter(function (p) { return (p.compatibility || []).indexOf(state.accessoryCompat) !== -1; });
      if (state.priceMin != null) list = list.filter(function (p) { return currentPrice(p) >= state.priceMin; });
      if (state.priceMax != null) list = list.filter(function (p) { return currentPrice(p) <= state.priceMax; });

      // Chip rows come from the whole category, so picking one value keeps the others on show.
      var facets = chipFacets(products.filter(function (p) { return state.cat === 'All' || p.category === state.cat; }), { brand: state.brand });
      if (!facets.some(function (f) { return f.key === 'series'; })) state.series = 'All';
      if (seriesEl) seriesEl.remove();
      seriesEl = chipRows(facets, { series: state.series, material: state.filamentMaterial, brand: state.brand, price: state.priceBand }, function (key, v) {
        if (key === 'price') state.priceBand = v;
        if (key === 'series') state.series = v;
        if (key === 'material') { state.filamentMaterial = v; if (els.filamentMaterialSelect) els.filamentMaterialSelect.value = v; }
        if (key === 'brand') { state.brand = v; state.series = 'All'; if (els.brandSelect) els.brandSelect.value = v; }
        state.page = 1;
        apply();
      });
      if (seriesEl) els.grid.parentNode.insertBefore(seriesEl, els.grid);
      if (state.series !== 'All') list = list.filter(function (p) { return seriesOf(p) === state.series; });
      var priceFacet = facets.filter(function (f) { return f.key === 'price'; })[0];
      if (!priceFacet) state.priceBand = 'All';
      else if (state.priceBand !== 'All') list = list.filter(function (p) { return priceFacet.test(p, state.priceBand); });

      if (state.sort === 'price-asc') list.sort(function (a, b) { return currentPrice(a) - currentPrice(b); });
      if (state.sort === 'price-desc') list.sort(function (a, b) { return currentPrice(b) - currentPrice(a); });
      if (state.sort === 'name-asc') list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      if (state.sort === 'best-seller') list.sort(function (a, b) { return (a.bestSeller || Infinity) - (b.bestSeller || Infinity); });
      // Featured order: 3D Artwork newest first (new products are added at the end of the
      // catalog), keeping the same slots in the list so printers and parts stay where they are.
      if (state.sort === 'default') {
        var art = list.filter(function (p) { return p.category === '3D Artwork'; }).reverse();
        list = shopOrder(list.map(function (p) { return p.category === '3D Artwork' ? art.shift() : p; }));
      }

      var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;
      var pageItems = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

      renderGrid(pageItems, els.grid);
      // Nothing matches the chosen category / filters / search: say so, with a way back to
      // everything ("No products published yet" is only for an empty catalogue).
      if (!list.length && products.length) {
        var ar = isAr();
        els.grid.innerHTML = '<div class="b3d-empty" style="grid-column:1/-1;">' +
          '<h2 style="margin-bottom:10px;">' + (ar ? 'لا توجد منتجات تطابق هذا الاختيار' : 'No products match this selection') + '</h2>' +
          '<p>' + (ar ? 'جرّب فئة أخرى أو امسح الفلاتر والبحث.' : 'Try another category, or clear the filters and search.') + '</p>' +
          '<button type="button" class="btn btn-primary" data-b3d-show-all style="margin-top:14px;">' + (ar ? 'عرض كل المنتجات' : 'Show all products') + '</button>' +
          '</div>';
        els.grid.querySelector('[data-b3d-show-all]').addEventListener('click', function () {
          if (els.filterClear) els.filterClear.click();
          state.q = '';
          if (els.searchInput) els.searchInput.value = '';
          setCategory('All');
        });
      }
      if (els.count) els.count.textContent = list.length;
      if (els.filterToggle) {
        var activeCount = [
          state.inStockOnly, state.preorderOnly, state.featuredOnly, state.saleOnly,
          state.printerType !== 'All', state.buildVolume !== 'All',
          state.filamentMaterial !== 'All', state.accessoryCompat !== 'All',
          state.priceMin != null, state.priceMax != null
        ].filter(Boolean).length;
        var countEl = els.filterToggle.querySelector('[data-b3d-filter-count]');
        if (countEl) {
          countEl.hidden = activeCount === 0;
          countEl.textContent = activeCount ? '(' + activeCount + ')' : '';
        }
        els.filterToggle.classList.toggle('has-active-filters', activeCount > 0);
      }
      if (els.pagination) renderPagination(els.pagination, state.page, totalPages, function (p) {
        state.page = p;
        apply();
        els.grid.scrollIntoView({ behavior: motionEnabled() ? 'smooth' : 'auto', block: 'start' });
      });
    }

    function renderPagination(container, page, totalPages, onGo) {
      if (totalPages <= 1) { container.innerHTML = ''; return; }
      var html = '';
      for (var i = 1; i <= totalPages; i++) {
        html += '<button class="b3d-page-btn' + (i === page ? ' is-active' : '') + '" data-page="' + i + '">' + i + '</button>';
      }
      container.innerHTML = html;
      container.querySelectorAll('[data-page]').forEach(function (btn) {
        btn.addEventListener('click', function () { onGo(parseInt(btn.getAttribute('data-page'), 10)); });
      });
    }

    function setCategory(cat) {
      state.cat = cat;
      state.page = 1;
      if (els.categoryTabs) {
        els.categoryTabs.querySelectorAll('[data-cat]').forEach(function (t) {
          t.setAttribute('aria-pressed', String(t.getAttribute('data-cat') === cat));
        });
      }
      apply();
    }

    if (els.categoryTabs) {
      els.categoryTabs.querySelectorAll('[data-cat]').forEach(function (tab) {
        tab.setAttribute('aria-pressed', String(tab.getAttribute('data-cat') === state.cat));
        tab.addEventListener('click', function () { setCategory(tab.getAttribute('data-cat')); });
      });
    }

    document.querySelectorAll('[data-cat-shortcut]').forEach(function (btn) {
      btn.addEventListener('click', function () { setCategory(btn.getAttribute('data-cat-shortcut')); });
    });

    if (els.brandSelect) {
      els.brandSelect.value = state.brand;
      els.brandSelect.addEventListener('change', function () {
        state.brand = els.brandSelect.value;
        state.page = 1;
        apply();
      });
    }

    if (els.searchInput) {
      els.searchInput.value = state.q;
      els.searchInput.addEventListener('input', function () {
        state.q = els.searchInput.value.trim();
        state.page = 1;
        apply();
      });
    }

    if (els.sortSelect) {
      els.sortSelect.addEventListener('change', function () {
        state.sort = els.sortSelect.value;
        apply();
      });
    }

    if (els.filterForm) {
      els.filterForm.addEventListener('change', function () {
        state.inStockOnly = !!els.filterForm.querySelector('[name="f-instock"]').checked;
        state.featuredOnly = !!els.filterForm.querySelector('[name="f-featured"]').checked;
        state.preorderOnly = !!els.filterForm.querySelector('[name="f-preorder"]').checked;
        state.saleOnly = !!els.filterForm.querySelector('[name="f-sale"]').checked;
        var minVal = els.filterForm.querySelector('[name="f-price-min"]').value;
        var maxVal = els.filterForm.querySelector('[name="f-price-max"]').value;
        state.priceMin = minVal ? parseFloat(minVal) : null;
        state.priceMax = maxVal ? parseFloat(maxVal) : null;
        if (els.printerTypeSelect) state.printerType = els.printerTypeSelect.value;
        if (els.buildVolumeSelect) state.buildVolume = els.buildVolumeSelect.value;
        if (els.filamentMaterialSelect) state.filamentMaterial = els.filamentMaterialSelect.value;
        if (els.accessoryCompatSelect) state.accessoryCompat = els.accessoryCompatSelect.value;
        state.page = 1;
        apply();
      });
    }

    if (els.filterClear) {
      els.filterClear.addEventListener('click', function () {
        els.filterForm.reset();
        if (els.brandSelect) els.brandSelect.value = 'All';
        state.brand = 'All';
        state.inStockOnly = false;
        state.featuredOnly = false;
        state.preorderOnly = false;
        state.saleOnly = false;
        state.priceMin = null;
        state.priceMax = null;
        state.printerType = 'All';
        state.buildVolume = 'All';
        state.filamentMaterial = 'All';
        state.accessoryCompat = 'All';
        state.series = 'All';
        state.priceBand = 'All';
        state.page = 1;
        apply();
      });
    }

    if (els.filterApply && els.filterPanel && els.filterToggle) {
      els.filterApply.addEventListener('click', function () {
        els.filterPanel.setAttribute('hidden', '');
        els.filterToggle.setAttribute('aria-expanded', 'false');
      });
    }

    if (els.filterToggle && els.filterPanel) {
      els.filterToggle.addEventListener('click', function () {
        var open = els.filterPanel.hasAttribute('hidden');
        if (open) { els.filterPanel.removeAttribute('hidden'); } else { els.filterPanel.setAttribute('hidden', ''); }
        els.filterToggle.setAttribute('aria-expanded', String(open));
      });
    }

    apply();
  }

  /* ---------------- Cart page ---------------- */

  var lastOrderSummaryText = '';

  // Order summary text for the order emails, grouped so the shop sees brand, product and colour
  // at a glance (same layout as api/_lib/pricing.js):
  //   KINGROON — PLA Basic Filament 1.75 mm (1 kg)
  //      • Black ×1 — 65 SAR
  //   Bambu Lab — A1 mini ×1 — 1,699 SAR
  function groupedSummary(entries, nameOf) {
    var groups = [], byKey = {};
    entries.forEach(function (e) {
      var k = e.p.id;
      if (!byKey[k]) { byKey[k] = { p: e.p, items: [] }; groups.push(byKey[k]); }
      byKey[k].items.push(e);
    });
    var brandOrder = [];
    groups.forEach(function (g) { var b = g.p.brand || ''; if (brandOrder.indexOf(b) === -1) brandOrder.push(b); });
    groups.sort(function (a, b) { return brandOrder.indexOf(a.p.brand || '') - brandOrder.indexOf(b.p.brand || ''); });
    return groups.map(function (g) {
      var brand = g.p.brand || '';
      var name = nameOf(g.p);
      if (brand && name.toLowerCase().indexOf(brand.toLowerCase() + ' ') === 0) name = name.slice(brand.length + 1);
      var head = brand ? brand + ' — ' + name : name;
      var cur = ' ' + (g.p.currency || 'SAR');
      var lines = g.items.map(function (e) {
        var picks = e.picks ? ' (' + e.picks.join(', ') + ')' : '';
        return (e.variant ? '   • ' + e.variant + ' ' : '') + '×' + e.qty + ' — ' + e.total.toLocaleString('en-US') + cur + picks;
      });
      if (g.items.length === 1 && !g.items[0].variant) return head + ' ' + lines[0];
      return head + '\n' + lines.join('\n');
    }).join('\n\n') + '\n\n' + itemCountLine(entries.map(function (e) { return { category: e.p.category, qty: e.qty }; }));
  }

  // "Items: 10 filaments · 1 printer (11 in total)" — same wording as api/_lib/pricing.js.
  var COUNT_WORDS = [['3D Printers', 'printer', 'printers'], ['Filament', 'filament', 'filaments'],
    ['Accessories', 'accessory', 'accessories'], ['3D Artwork', '3D print', '3D prints']];
  function itemCountLine(rows) {
    var by = {}, all = 0;
    rows.forEach(function (r) { by[r.category] = (by[r.category] || 0) + r.qty; all += r.qty; });
    var parts = [];
    COUNT_WORDS.forEach(function (w) { var n = by[w[0]]; if (n) { parts.push(n + ' ' + (n === 1 ? w[1] : w[2])); delete by[w[0]]; } });
    Object.keys(by).forEach(function (k) { parts.push(by[k] + ' ' + k.toLowerCase()); });
    return 'Items: ' + parts.join(' · ') + ' (' + all + ' in total)';
  }
  var lastSubtotal = 0;
  var lastFilamentSubtotal = 0;
  var shippingPlaceholderText = null;
  // Free delivery thresholds: either qualifies the whole order.
  var FREE_SHIP_ARTWORK_MIN = 100;
  var FREE_SHIP_PRINTER_MIN = 500;
  var lastFreeShipping = false;

  var COUPON_KEY = 'b3d_coupon';
  var appliedCoupon = null; // { code, amount }

  // Codes live in Supabase (table not readable by the site); the site can only
  // ask "is this code valid?" and "use it up", one code at a time.
  function couponRpc(fn, code, subtotal) {
    var cfg = window.BLACK_ARROW_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return Promise.resolve({ ok: false, reason: 'unavailable' });
    return fetch(cfg.url + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
      body: JSON.stringify({ p_code: code, p_subtotal: subtotal })
    }).then(function (r) {
      if (!r.ok) throw new Error('rpc');
      return r.json();
    }).catch(function () { return { ok: false, reason: 'unavailable' }; });
  }

  function checkCoupon(code, subtotal) {
    return couponRpc('check_coupon', code.trim(), subtotal).then(function (r) {
      if (r.ok) r.code = code.trim().toUpperCase();
      return r;
    });
  }

  // Called at checkout: uses the code up for real. Resolves true if the order
  // may go ahead (no coupon, or redeemed). A redemption id is kept so a retry
  // after a failed send doesn't burn a second use.
  function redeemAppliedCoupon() {
    if (!appliedCoupon || appliedCoupon.redemption) return Promise.resolve({ ok: true });
    return couponRpc('redeem_coupon', appliedCoupon.code, lastSubtotal).then(function (r) {
      if (r.ok) {
        appliedCoupon = { code: appliedCoupon.code, amount: r.amount, redemption: r.redemption };
        updateOrderTotals();
      }
      return r;
    });
  }

  function couponDiscount() {
    return appliedCoupon ? Math.min(appliedCoupon.amount, lastSubtotal) : 0;
  }

  /* Black Arrow Loyalty Rewards in the cart: signed-in members can use their balance
     (4 SAR minimum) and Gold/Platinum get free Regular delivery. The server
     re-checks all of it (api/_lib/rewards.js); this is only the display. */
  var REWARDS_MIN = 4;
  var rewardsState = null; // { member, freeDelivery, use, redeemed: { orderId, used } }
  var lastArtworkSubtotal = 0;

  function rewardsUsable() {
    return !!(rewardsState && rewardsState.member && rewardsState.member.balance >= REWARDS_MIN);
  }
  function rewardsDiscount() {
    if (!rewardsState) return 0;
    if (rewardsState.redeemed) return rewardsState.redeemed.used;
    if (!rewardsState.use || !rewardsUsable()) return 0;
    var room = Math.max(0, lastSubtotal - couponDiscount());
    return Math.min(Math.floor(rewardsState.member.balance * 100) / 100, room);
  }
  function memberFreeDelivery() {
    return !!(rewardsState && rewardsState.freeDelivery);
  }

  /* Cashback onto the rewards card (credited by the CRM when the order is paid; CRM migration
     0206 bav3d_cashback_for_items is the real rule - keep these numbers in step with it):
       filament        per spool      Silver 1 / Gold 2 / Platinum 4 SAR
       printers, acc.  per 1,000 SAR  Silver 1 / Gold 2 / Platinum 5 SAR
       3D prints       per 100 SAR    10 SAR for every tier
     Counted on every riyal, after any coupon / rewards discount. Tabby and Tamara earn none. */
  var CASHBACK = {
    filament: { perUnit: true, Silver: 1, Gold: 2, Platinum: 4 },
    printer: { Silver: 0.001, Gold: 0.002, Platinum: 0.005 },
    accessory: { Silver: 0.001, Gold: 0.002, Platinum: 0.005 },
    print: { Silver: 0.10, Gold: 0.10, Platinum: 0.10 }
  };
  var CASHBACK_TIERS = ['Silver', 'Gold', 'Platinum'];
  var lastCashbackLines = []; // [{ kind, amount, qty }] from the cart
  function cashbackKind(p) {
    if (!p) return 'print';
    if (p.category === 'Filament') return 'filament';
    if (p.category === '3D Printers') return 'printer';
    if (p.category === 'Accessories') return 'accessory';
    return 'print';
  }
  function cashbackFor(kind, amount, qty, tier) {
    var r = CASHBACK[kind] || CASHBACK.print;
    var rate = r[tier] != null ? r[tier] : r.Silver;
    return Math.round((r.perUnit ? rate * qty : amount * rate) * 100) / 100;
  }
  // Customers only ever see rewards as POINTS (100 points = 1 SAR); the CRM keeps SAR.
  var POINTS_PER_SAR = 100;
  function toPoints(sar) { return Math.round((Number(sar) || 0) * POINTS_PER_SAR); }
  function pointsText(n) {
    var s = Number(n || 0).toLocaleString('en-US');
    return isAr() ? s + ' نقطة' : s + ' points';
  }
  function memberTier() {
    var t = rewardsState && rewardsState.member && rewardsState.member.tier;
    return CASHBACK_TIERS.indexOf(t) !== -1 ? t : 'Silver';
  }
  function orderCashback(tier) {
    if (!lastSubtotal) return 0;
    var scale = Math.max(0, Math.min(1, (lastSubtotal - couponDiscount() - rewardsDiscount()) / lastSubtotal));
    var sum = lastCashbackLines.reduce(function (s, l) { return s + cashbackFor(l.kind, l.amount * scale, l.qty, tier); }, 0);
    return Math.round(sum * 100) / 100;
  }
  // One short line for a product page: the reward points this item earns for each tier.
  function productCashbackHtml(p, unitPrice) {
    if (!p || !(unitPrice > 0)) return '';
    var kind = cashbackKind(p);
    var ar = isAr();
    var pts = CASHBACK_TIERS.map(function (t) { return toPoints(cashbackFor(kind, unitPrice, 1, t)); });
    if (!pts[2]) return '';
    var text;
    if (pts[0] === pts[2]) {
      text = ar ? 'اكسب ' + pointsText(pts[0]) + ' مكافآت مع هذا المنتج'
                : 'Earn ' + pointsText(pts[0]) + ' with this item';
    } else {
      text = ar
        ? 'اكسب نقاط مكافآت: ' + pointsText(pts[0]) + ' فضي · ' + pointsText(pts[1]) + ' ذهبي · ' + pointsText(pts[2]) + ' بلاتيني'
        : 'Earn reward points: ' + pointsText(pts[0]) + ' Silver · ' + pointsText(pts[1]) + ' Gold · ' + pointsText(pts[2]) + ' Platinum';
    }
    return '<p class="b3d-pd__cashback" data-pd-cashback><a href="' + (ar ? '/3d/ar/rewards/' : '/3d/rewards/') + '">' + text + '</a></p>';
  }

  function renderRewardsRow(summaryEl) {
    var row = summaryEl.querySelector('[data-b3d-rewards-row]');
    if (!row) {
      row = document.createElement('div');
      row.className = 'b3d-cart-summary__row b3d-rewards-row';
      row.setAttribute('data-b3d-rewards-row', '');
      row.innerHTML = '<label class="b3d-rewards-row__label"><input type="checkbox" data-b3d-rewards-use> <span data-b3d-rewards-text></span></label><span data-b3d-rewards-amount></span>';
      var totalRow = summaryEl.querySelector('.b3d-cart-summary__total');
      summaryEl.insertBefore(row, totalRow);
      row.querySelector('[data-b3d-rewards-use]').addEventListener('change', function (e) {
        if (!rewardsState || rewardsState.redeemed) return;
        rewardsState.use = e.target.checked;
        updateOrderTotals();
      });
    }
    var ar = isAr();
    var box = row.querySelector('[data-b3d-rewards-use]');
    var text = row.querySelector('[data-b3d-rewards-text]');
    var amount = row.querySelector('[data-b3d-rewards-amount]');
    if (!rewardsState || !rewardsState.member) {
      var signedOutHint = !rewardsState && window.BlackArrow3DAuth && window.BlackArrow3DAuth.isConfigured();
      row.hidden = !signedOutHint;
      box.hidden = true;
      amount.textContent = '';
      text.innerHTML = ar
        ? '<a href="/3d/ar/rewards/">سجّل الدخول لتكسب وتستخدم مكافآت ولاء بلاك آرو</a>'
        : '<a href="/3d/rewards/">Sign in to earn and use Black Arrow Loyalty Rewards</a>';
      return;
    }
    var m = rewardsState.member;
    var bal = pointsText(toPoints(m.balance));
    row.hidden = false;
    if (!rewardsUsable()) {
      box.hidden = true;
      amount.textContent = '';
      text.textContent = ar
        ? 'نقاط مكافآت بلاك آرو: ' + bal + ' (تُستخدم من ' + pointsText(toPoints(REWARDS_MIN)) + ')'
        : 'Black Arrow Rewards: ' + bal + ' (usable from ' + pointsText(toPoints(REWARDS_MIN)) + ')';
      return;
    }
    box.hidden = false;
    box.checked = !!rewardsState.use || !!rewardsState.redeemed;
    box.disabled = !!rewardsState.redeemed;
    text.textContent = ar
      ? 'استخدم نقاط مكافآت بلاك آرو (' + bal + ')'
      : 'Use my Black Arrow Rewards points (' + bal + ')';
    var d = rewardsDiscount();
    amount.textContent = d ? '−' + pointsText(toPoints(d)) : '';
  }

  function loadCartRewards() {
    if (!window.BlackArrow3DRewards) return;
    window.BlackArrow3DRewards.fetchMe().then(function (me) {
      if (!me || !me.signedIn || !me.member) {
        rewardsState = me && me.signedIn ? { member: null } : null;
      } else {
        rewardsState = { member: me.member, freeDelivery: !!me.freeDelivery, use: rewardsState ? rewardsState.use !== false : true, redeemed: rewardsState && rewardsState.redeemed };
      }
      if (memberFreeDelivery() && !lastFreeShipping) {
        lastFreeShipping = true;
        updateFreeShippingUi(lastArtworkSubtotal, lastSubtotal);
      }
      updateOrderTotals();
    });
  }

  // Sequential order numbers (BAV-3D-5001, ...) come from a Supabase sequence
  // so two checkouts can't collide. If Supabase is unreachable, falls back to
  // a timestamp-based id so checkout never blocks on this.
  function nextOrderId() {
    var cfg = window.BLACK_ARROW_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return Promise.resolve('BAV-3D-' + Date.now());
    return fetch(cfg.url + '/rest/v1/rpc/next_order_id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
      body: '{}'
    }).then(function (r) {
      if (!r.ok) throw new Error('rpc');
      return r.json();
    }).catch(function () { return 'BAV-3D-' + Date.now(); });
  }

  function initCoupon(summaryEl) {
    var box = summaryEl && summaryEl.querySelector('[data-b3d-coupon]');
    if (!box) return;
    var input = box.querySelector('[data-b3d-coupon-input]');
    var applyBtn = box.querySelector('[data-b3d-coupon-apply]');
    var msg = box.querySelector('[data-b3d-coupon-msg]');
    var removeBtn = summaryEl.querySelector('[data-b3d-coupon-remove]');
    // 28 Dec 2026: folded behind "Have a coupon or redeem code?" so the summary is shorter; opens by
    // itself when a code is already applied or saved.
    if (!box.querySelector('[data-b3d-coupon-open]')) {
      var opener = document.createElement('button');
      opener.type = 'button'; opener.className = 'b3d-coupon__open'; opener.setAttribute('data-b3d-coupon-open', '');
      opener.textContent = T('coupon_open');
      box.insertBefore(opener, box.firstChild);
      box.classList.add('is-folded');
      opener.addEventListener('click', function () { box.classList.remove('is-folded'); if (input) input.focus(); });
      try { if (input && (input.value || sessionStorage.getItem(COUPON_KEY))) box.classList.remove('is-folded'); } catch (e) {}
    }

    function say(text, ok) {
      msg.textContent = text || '';
      msg.className = 'b3d-coupon__msg' + (text ? (ok ? ' is-ok' : ' is-err') : '');
    }
    function store(code) {
      try { if (code) sessionStorage.setItem(COUPON_KEY, code); else sessionStorage.removeItem(COUPON_KEY); } catch (e) {}
    }
    function failText(r) {
      if (r.reason === 'expired') return T('coupon_expired');
      if (r.reason === 'used') return T('coupon_used');
      if (r.reason === 'unavailable') return T('coupon_unavailable');
      if (r.reason === 'min') return T('coupon_min').replace('{n}', r.min);
      return T('coupon_invalid');
    }
    function apply(code, quiet) {
      return checkCoupon(code, lastSubtotal).then(function (r) {
        if (!r.ok) {
          appliedCoupon = null; store('');
          if (!quiet) say(failText(r), false);
        } else {
          appliedCoupon = { code: r.code, amount: r.amount };
          store(r.code); input.value = '';
          say('', true);
        }
        updateOrderTotals();
      });
    }

    applyBtn.addEventListener('click', function () {
      if (!input.value.trim()) { say(T('coupon_invalid'), false); return; }
      apply(input.value, false);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyBtn.click(); }
    });
    if (removeBtn) removeBtn.addEventListener('click', function () {
      appliedCoupon = null; store(''); say('', true); updateOrderTotals();
    });

    // Re-check on every cart render (quantities change the subtotal / min-order).
    summaryEl._recheckCoupon = function () {
      var saved = null;
      try { saved = sessionStorage.getItem(COUPON_KEY); } catch (e) {}
      if (appliedCoupon && appliedCoupon.redemption) updateOrderTotals();
      else if (saved) apply(saved, false); else updateOrderTotals();
    };
  }

  /* Same progress shown at the top of the cart summary, where people decide
     what to add (the note above lives inside the checkout form). */
  function renderCartShipProgress(text, pct, unlocked) {
    var summary = document.querySelector('[data-b3d-cart-summary]');
    if (!summary) return;
    // 28 Dec 2026: shown once only, in the Delivery step of the checkout (it was on screen twice).
    if (document.querySelector('[data-b3d-checkout]')) text = null;
    var box = summary.querySelector('[data-b3d-ship-progress]');
    if (text == null) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'b3d-ship-progress';
      box.setAttribute('data-b3d-ship-progress', '');
      summary.insertBefore(box, summary.firstChild);
    }
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    box.className = 'b3d-ship-progress' + (unlocked ? ' is-unlocked' : '');
    box.innerHTML = '<p>' + (unlocked ? '&#10003; ' : ico('truck')) + text + '</p>' +
      '<div class="b3d-ship-bar' + (pct >= 100 ? ' is-full' : '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span class="b3d-ship-bar__fill" style="width:' + pct + '%"></span></div>';
    box.hidden = false;
  }

  // Free Standard delivery, same day, to Khobar, Dammam and Dhahran (owner's rule, 6 Nov 2026; Dhahran
  // and same-day added 1 Dec 2026; same test as
  // api/_lib/pricing.js freeCity). Read from the checkout's City field; Fast delivery stays paid.
  function isFreeCity(city) {
    if (/khobar|khubar|dammam|damam|dhahran|dahran|zahran|الخبر|خبر|الدمام|دمام|الظهران|ظهران/i.test(String(city || ''))) return true;
    var c = matchKsaCity(city);
    return !!c && (c[0] === 'Al Khobar' || c[0] === 'Dammam' || c[0] === 'Dhahran');
  }
  function freeCityNow() {
    var el = document.querySelector('#b3d-checkout-form [name="customer_city"]');
    return !!(el && !el.disabled && isFreeCity(el.value));
  }
  function regularFree() { return lastFreeShipping || freeCityNow(); }

  // Delivery (step 2) comes before the address, so customers in Khobar, Dammam and Dhahran
  // couldn't see their free same-day delivery until they typed the city in step 3. This notice
  // sits above the delivery options with one-tap city buttons that fill the City field.
  var LOCAL_CITIES = [['Al Khobar', 'الخبر'], ['Dammam', 'الدمام'], ['Dhahran', 'الظهران']];
  function syncLocalDeliveryNotice(checkout) {
    var methods = checkout && checkout.querySelector('[data-b3d-shipping-methods]');
    if (!methods) return;
    var box = checkout.querySelector('[data-b3d-local-delivery]');
    if (!box) {
      box = document.createElement('div');
      box.className = 'b3d-local-delivery';
      box.setAttribute('data-b3d-local-delivery', '');
      methods.parentNode.insertBefore(box, methods);
      box.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-b3d-local-city]');
        if (!btn) return;
        var cityEl = document.querySelector('#b3d-checkout-form [name="customer_city"]');
        if (!cityEl || cityEl.disabled) return;
        cityEl.value = btn.getAttribute('data-b3d-local-city');
        cityEl.dispatchEvent(new Event('input', { bubbles: true }));
        cityEl.dispatchEvent(new Event('change', { bubbles: true }));
        var regular = checkout.querySelector('input[name="shipping_choice"][value="regular"]');
        if (regular && !regular.disabled && !(regular.closest('label') || {}).hidden && !regular.checked) {
          regular.checked = true;
          regular.dispatchEvent(new Event('change', { bubbles: true }));
        }
        updateOrderTotals();
      });
    }
    var ar = isAr();
    if (isBahrainOrder() || currentPayMethod === 'cash') { box.hidden = true; return; }
    box.hidden = false;
    var cityEl = document.querySelector('#b3d-checkout-form [name="customer_city"]');
    var state = freeCityNow() ? 'on' : 'off';
    var key = state + '|' + (cityEl ? cityEl.value : '') + '|' + (ar ? 'ar' : 'en');
    if (box.getAttribute('data-key') === key) return;
    box.setAttribute('data-key', key);
    box.classList.toggle('is-on', state === 'on');
    if (state === 'on') {
      box.innerHTML = '<p>' + (ar ? '✓ توصيل مجاني في اليوم نفسه إلى ' : '✓ Free same-day delivery to ') + '<strong></strong>' + (ar ? ' مع الشحن العادي.' : ' with Regular shipping.') + '</p>';
      box.querySelector('strong').textContent = cityEl.value;
      return;
    }
    box.innerHTML = '<p>' + (ar
      ? 'في الخبر أو الدمام أو الظهران؟ التوصيل <strong>مجاني ويصل في اليوم نفسه</strong>. اختر مدينتك:'
      : 'In Khobar, Dammam or Dhahran? Delivery is <strong>free and arrives the same day</strong>. Pick your city:') + '</p>' +
      '<div class="b3d-local-delivery__cities">' + LOCAL_CITIES.map(function (c) {
        var label = ar ? c[1] : c[0];
        return '<button type="button" class="b3d-local-delivery__city" data-b3d-local-city="' + label + '">' + label + '</button>';
      }).join('') + '</div>';
  }

  // KSA city list for the checkout City field: dropdown suggestions while typing, plus
  // auto-correction of spelling variants and small typos ("Kobar" -> "Al Khobar", "جده" -> "جدة")
  // when the field loses focus. Free text that matches nothing is left exactly as typed.
  var KSA_CITIES = [["Riyadh","الرياض","riyad,ryadh,riyadh city"],["Jeddah","جدة","jeddah,jidda,jiddah,jedda,jedah"],["Makkah","مكة المكرمة","mecca,makka,makkah al mukarramah,مكه,مكة"],["Madinah","المدينة المنورة","medina,madina,al madinah,المدينه,المدينة"],["Dammam","الدمام","damam,dammam city,دمام"],["Al Khobar","الخبر","khobar,khubar,alkhobar,al-khobar,khober,خبر"],["Dhahran","الظهران","dhahran,dahran,zahran"],["Qatif","القطيف","qatif,al qatif,katif"],["Saihat","سيهات","sayhat,seihat"],["Ras Tanura","رأس تنورة","ras tanurah,ras tannurah"],["Abqaiq","بقيق","buqayq,abqaiq"],["Jubail","الجبيل","al jubail,jubayl"],["Al Ahsa","الأحساء","al hasa,alahsa,hasa,ahsa,al-ahsa,الاحساء"],["Hofuf","الهفوف","al hofuf,hufuf"],["Al Mubarraz","المبرز","mubarraz,mubarraz"],["Khafji","الخفجي","al khafji"],["Hafar Al Batin","حفر الباطن","hafr al batin,hafar albatin"],["Al Nairyah","النعيرية","nairiyah,nuayriyah"],["Taif","الطائف","taif,at taif,الطايف"],["Tabuk","تبوك","tabouk,tabuk city"],["Buraidah","بريدة","buraydah,buraida,braidah"],["Unaizah","عنيزة","unayzah,onaizah"],["Al Rass","الرس","ar rass,rass"],["Al Bukayriyah","البكيرية","bukairiyah"],["Al Mithnab","المذنب","mithnab"],["Hail","حائل","hayil,haeel,حايل"],["Abha","أبها","abha city,ابها"],["Khamis Mushait","خميس مشيط","khamis mushayt,khamis"],["Najran","نجران","nejran"],["Sharurah","شرورة","sharura"],["Jazan","جازان","jizan,gizan,jaizan,جيزان"],["Sabya","صبيا","sabia"],["Abu Arish","أبو عريش","abu areesh"],["Al Baha","الباحة","baha,al bahah"],["Bisha","بيشة","bishah"],["Al Namas","النماص","namas,an nimas"],["Muhayil Asir","محايل عسير","muhayil,mahayel"],["Arar","عرعر","ar ar"],["Rafha","رفحاء","rafha"],["Turaif","طريف","turayf"],["Sakaka","سكاكا","skaka,al jouf,aljouf,الجوف"],["Dumat Al Jandal","دومة الجندل","dawmat al jandal"],["Al Qurayyat","القريات","qurayyat,gurayat"],["Yanbu","ينبع","yenbo,yanbu al bahr"],["Rabigh","رابغ","rabig"],["Thuwal","ثول","thuwal kaust,kaust"],["King Abdullah Economic City","مدينة الملك عبدالله الاقتصادية","kaec"],["Al Lith","الليث","lith"],["Al Qunfudhah","القنفذة","qunfudah,qunfudhah"],["Al Ula","العلا","alula,al-ula,ula"],["Duba","ضباء","dhuba"],["Al Wajh","الوجه","wajh"],["Umluj","أملج","umlej"],["Al Kharj","الخرج","kharj"],["Diriyah","الدرعية","ad diriyah,dariyah"],["Al Majmaah","المجمعة","majmaah,majmaa"],["Al Zulfi","الزلفي","zulfi"],["Shaqra","شقراء","shaqraa"],["Al Dawadmi","الدوادمي","dawadmi,duwadimi"],["Afif","عفيف","afeef"],["Al Quwayiyah","القويعية","quwayiyah"],["Wadi Al Dawasir","وادي الدواسر","wadi dawasir"],["Al Aflaj","الأفلاج","aflaj,layla"],["Hotat Bani Tamim","حوطة بني تميم","hotat bani tameem"],["Al Muzahimiyah","المزاحمية","muzahmiyah"],["Al Hariq","الحريق","hareeq"],["Badr","بدر","badr hunain"],["Khulais","خليص","khulays"],["Al Jumum","الجموم","jumum"],["Al Kamil","الكامل","kamil"],["Tathlith","تثليث","tathleeth"],["Ahad Rafidah","أحد رفيدة","ahad rufaidah"],["Sarat Abidah","سراة عبيدة","sarat ubaidah"],["Al Majardah","المجاردة","majardah"],["Baljurashi","بلجرشي","baljurshi"],["Al Mikhwah","المخواة","mikhwah"],["Samtah","صامطة","samitah"],["Baish","بيش","bish"],["Al Darb","الدرب","darb"],["Farasan","فرسان","farasan island"]];
  function cityNorm(s) {
    s = String(s || '').toLowerCase().trim()
      .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/^(al|el|ad|ar|as|at|an|az)[\s-]+/, '').replace(/^ال/, '');
    return s.replace(/[^a-z\u0621-\u064A]/g, '');
  }
  function cityDist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  var cityIndex = null;
  function matchKsaCity(input) {
    var q = cityNorm(input);
    if (q.length < 3) return null;
    if (!cityIndex) {
      cityIndex = [];
      KSA_CITIES.forEach(function (c, k) {
        [c[0], c[1]].concat(c[2].split(',')).forEach(function (n) { var v = cityNorm(n); if (v) cityIndex.push([v, k]); });
      });
    }
    var best = null, bestD = 99, tie = false;
    for (var i = 0; i < cityIndex.length; i++) {
      if (cityIndex[i][0] === q) return KSA_CITIES[cityIndex[i][1]];
    }
    if (q.length < 4) return null;
    var max = q.length >= 7 ? 2 : 1;
    cityIndex.forEach(function (e) {
      var d = cityDist(q, e[0], max);
      if (d > max) return;
      if (d < bestD) { bestD = d; best = e[1]; tie = false; } else if (d === bestD && e[1] !== best) tie = true;
    });
    return best === null || tie ? null : KSA_CITIES[best];
  }
  function initCityField(el) {
    if (!el || el.dataset.cityReady) return;
    el.dataset.cityReady = '1';
    var ar = isAr();
    var dl = document.createElement('datalist');
    dl.id = 'b3d-ksa-cities';
    KSA_CITIES.slice().sort(function (a, b) { return (ar ? a[1] : a[0]).localeCompare(ar ? b[1] : b[0], ar ? 'ar' : 'en'); }).forEach(function (c) {
      var o = document.createElement('option');
      o.value = ar ? c[1] : c[0];
      o.label = ar ? c[0] : c[1];
      dl.appendChild(o);
    });
    el.parentNode.appendChild(dl);
    el.setAttribute('list', dl.id);
    el.addEventListener('change', function () { fixCityValue(el); });
    el.addEventListener('blur', function () { fixCityValue(el); });
  }
  function fixCityValue(el) {
    if (document.body.classList.contains('b3d-is-bahrain')) return;
    var c = matchKsaCity(el.value);
    if (!c) return;
    var arInput = /[\u0600-\u06FF]/.test(el.value);
    var want = arInput ? c[1] : c[0];
    if (el.value !== want) {
      el.value = want;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function updateFreeShippingUi(artworkSubtotal, orderSubtotal) {
    // The free-delivery threshold only ever waives Regular shipping — Fast
    // shipping always keeps its fee, so only that option's price gets overridden.
    var priceEls = document.querySelectorAll('[data-ship-price-display="regular"]');
    priceEls.forEach(function (el) {
      if (el.dataset.originalHtml === undefined) el.dataset.originalHtml = el.innerHTML;
      el.innerHTML = regularFree() ? T('js_free_ship_label') : el.dataset.originalHtml;
    });
    // Khobar / Dammam / Dhahran: Regular delivery arrives the same day.
    document.querySelectorAll('[data-i18n="checkout_shipping_regular_eta"]').forEach(function (el) {
      el.textContent = freeCityNow() ? T('checkout_shipping_local_eta') : T('checkout_shipping_regular_eta');
    });
    var noteEl = document.querySelector('[data-b3d-shipping-note]');
    if (!noteEl) noteEl = document.createElement('p');
    if (!noteEl.parentNode) { noteEl.hidden = true; document.createDocumentFragment().appendChild(noteEl); }
    // Progress bar right under the note: how close this cart is to free delivery.
    var bar = document.querySelector('[data-b3d-ship-bar]');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'b3d-ship-bar';
      bar.setAttribute('data-b3d-ship-bar', '');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', '100');
      bar.innerHTML = '<span class="b3d-ship-bar__fill"></span>';
      noteEl.parentNode.insertBefore(bar, noteEl.nextSibling);
    }
    function setBar(pct) {
      pct = Math.max(0, Math.min(100, Math.round(pct)));
      bar.querySelector('.b3d-ship-bar__fill').style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(pct));
      bar.classList.toggle('is-full', pct >= 100);
      bar.hidden = false;
    }
    if (!lastFreeShipping && freeCityNow()) {
      noteEl.textContent = T('js_free_ship_city');
      noteEl.className = 'b3d-shipping-note is-unlocked';
      noteEl.hidden = false;
      setBar(100);
      renderCartShipProgress(T('js_free_ship_city'), 100, true);
      return;
    }
    if (lastFreeShipping) {
      noteEl.textContent = T('js_free_ship_unlocked');
      noteEl.className = 'b3d-shipping-note is-unlocked';
      noteEl.hidden = false;
      setBar(100);
      renderCartShipProgress(T('js_free_ship_unlocked'), 100, true);
      return;
    }
    var remainArt = FREE_SHIP_ARTWORK_MIN - artworkSubtotal;
    var remainOrder = FREE_SHIP_PRINTER_MIN - orderSubtotal;
    if (artworkSubtotal > 0 && remainArt > 0 && orderSubtotal < FREE_SHIP_PRINTER_MIN) {
      noteEl.textContent = T('js_free_ship_progress_artwork').replace('{n}', Math.ceil(remainArt * 100) / 100);
      noteEl.className = 'b3d-shipping-note';
      noteEl.hidden = false;
      setBar(artworkSubtotal / FREE_SHIP_ARTWORK_MIN * 100);
      renderCartShipProgress(noteEl.textContent, artworkSubtotal / FREE_SHIP_ARTWORK_MIN * 100, false);
    } else if (orderSubtotal > 0 && remainOrder > 0) {
      noteEl.textContent = T('js_free_ship_progress_printer').replace('{n}', Math.ceil(remainOrder * 100) / 100);
      noteEl.className = 'b3d-shipping-note';
      noteEl.hidden = false;
      setBar(orderSubtotal / FREE_SHIP_PRINTER_MIN * 100);
      renderCartShipProgress(noteEl.textContent, orderSubtotal / FREE_SHIP_PRINTER_MIN * 100, false);
    } else {
      noteEl.hidden = true;
      bar.hidden = true;
      renderCartShipProgress(null);
    }
  }

  // Pay-later (Tabby / Tamara) service fee, per order: 5% of the items (less rewards) plus
  // delivery. The server (api/_lib/pricing.js, used by api/paymob/create-intention.js and
  // api/tabby/create-session.js) charges the same.
  var currentPayMethod = '';
  // Pay half to reserve (Afzal, 26 Dec 2026): an order with one of these pre-order products, paid by
  // bank transfer, pays half the grand total now and the rest before delivery. Same list as
  // api/_lib/pricing.js DEPOSIT_PRODUCTS. Card / Apple Pay / Tabby / Tamara / cash still pay in full.
  var DEPOSIT_PRODUCTS = ['bambu-lab-p3c'];
  function cartHasDepositItem() {
    var cart = getCart();
    return Object.keys(cart).some(function (id) { return DEPOSIT_PRODUCTS.indexOf(parseLineId(id).productId) !== -1; });
  }
  function depositSplit(grand) {
    if (currentPayMethod !== 'bank' || !cartHasDepositItem() || !(grand > 0)) return null;
    var now = Math.ceil(grand / 2);
    return { now: now, later: Math.round((grand - now) * 100) / 100 };
  }
  // Two rows under the total, and a note in the Bank Transfer box, while the split applies.
  function updateDepositUi(summaryEl, grand) {
    var ar = isAr();
    var split = depositSplit(grand);
    var box = summaryEl.querySelector('[data-b3d-deposit-rows]');
    if (!box) {
      box = document.createElement('div');
      box.className = 'b3d-deposit-rows';
      box.setAttribute('data-b3d-deposit-rows', '');
      var total = summaryEl.querySelector('.b3d-cart-summary__total');
      total.parentNode.insertBefore(box, total.nextSibling);
    }
    box.hidden = !split;
    if (split) {
      box.innerHTML = '<div class="b3d-cart-summary__row b3d-deposit-now"><span>' + (ar ? 'ادفع الآن للحجز (50%)' : 'Pay now to reserve (50%)') + '</span><span>' + money(split.now, 'SAR') + '</span></div>'
        + '<div class="b3d-cart-summary__row"><span>' + (ar ? 'الباقي قبل التسليم' : 'Pay before delivery') + '</span><span>' + money(split.later, 'SAR') + '</span></div>';
    }
    var detail = document.querySelector('[data-pm-detail="bank"]');
    if (detail) {
      var note = detail.querySelector('[data-b3d-deposit-note]');
      if (!note) {
        note = document.createElement('p');
        note.className = 'b3d-deposit-note';
        note.setAttribute('data-b3d-deposit-note', '');
        var bd = detail.querySelector('[data-b3d-bank-details]');
        detail.insertBefore(note, bd || detail.firstChild);
      }
      note.hidden = !split;
      if (split) note.innerHTML = ar
        ? 'حوّل <strong>' + money(split.now, 'SAR') + '</strong> الآن (نصف المبلغ) لحجز طلبك، وادفع الباقي <strong>' + money(split.later, 'SAR') + '</strong> قبل التسليم.'
        : 'Transfer <strong>' + money(split.now, 'SAR') + '</strong> now (half) to reserve your order, and pay the other <strong>' + money(split.later, 'SAR') + '</strong> before delivery.';
    }
    return split;
  }
  function bnplFee(base) { return bnplFeeFor(base); }

  // Delivery price of the option picked at checkout (0 while the checkout is not open or delivery is free).
  function chosenShippingPrice(checkout) {
    if (!checkout || checkout.hidden) return 0;
    var r = checkout.querySelector('input[name="shipping_choice"]:checked');
    if (!r || r.value === 'pickup' || (r.value === 'regular' && regularFree())) return 0;
    return parseInt(r.getAttribute('data-shipping-price'), 10) || 0;
  }

  // Bank transfer / cash saving: 1% off the items (after coupon / rewards, before delivery), with
  // the result rounded to the NEAREST even whole riyal. Every order gets a discount: if that would
  // leave the total unchanged (already even), it goes to the next even riyal down
  // (130 -> 128, 75 -> 74, 20 -> 18, 100 -> 98). Delivery fees are all even, so the total stays even.
  // Shown to the customer only as the amount saved. The server (api/bank-order.js) works out the same.
  var BANK_SAVE_RATE = 0.01;
  function bankSaving() {
    // Printer Starter Deal order (printer + filament): the filament already has its deal, so the
    // bank / cash saving is worked out on the rest of the order only (Afzal, 24 Dec 2026; same as api/bank-order.js).
    var base = lastSubtotal;
    if (lastOffer && lastOffer.kind === 'printer') base -= lastFilamentSubtotal;
    var cents = Math.round((base - couponDiscount() - rewardsDiscount()) * 100);
    if (cents <= 0) return 0;
    var pay = Math.round((cents - cents * BANK_SAVE_RATE) / 200) * 200;
    if (pay >= cents) pay = Math.ceil(cents / 200) * 200 - 200;
    if (pay <= 0) return 0;
    return (cents - pay) / 100;
  }

  // ---- Offers (29 Nov 2026; page /3d/offers/). Same rules as api/_lib/pricing.js (OFFERS, offerFor):
  //   Printer Starter Deal: any 3D printer in the cart -> every filament spool 5 SAR off (TPU too).
  //   Packs (no printer, any brands): Starter 5+ spools -> 2 SAR off each, Maker 10+ -> 4, Pro 15+ -> 5 (30 Nov 2026).
  //   TPU is not counted in packs. Never combined. The offer price replaces the spool's unit price.
  var OFFERS = { printerOff: 5, starterMin: 5, starterOff: 2, makerMin: 10, makerOff: 4, proMin: 15, proOff: 5 };
  var lastOffer = null;
  function isTpuProduct(p) { return /(^|-)tpu(-|$)/i.test(p.id || '') || /\bTPU\b/.test(p.name || ''); }
  // YARN PLA: launch price ended 27 Dec 2026 (84 SAR); it takes the pack and printer offers like other PLA.
  function isYarnProduct(p) { return false; }
  // A1 Combo gift (2 Dec 2026, Afzal). Same rule as api/_lib/pricing.js (GIFT, applyGift): every Bambu Lab A1
  // Combo makes one 1 kg eSUN spool free (PLA or PETG, any colour). The first eSUN spools in the cart, up to one
  // per Combo, cost 0; they take no other offer and do not count towards packs or the Printer Starter Deal.
  // A gift can end by itself with until: 'ISO date'. Only PLA and PETG spools are gifts, not ASA+ / ABS+.
  var GIFTS = [
    { printerId: 'bambu-lab-a1', variant: /^combo/i, label: 'Bambu Lab A1 Combo', short: 'A1 Combo', shortAr: 'A1 كومبو' }
  ];
  function giftOf(p) {
    return (p && GIFTS.filter(function (g) { return g.printerId === p.id && (!g.until || Date.now() < Date.parse(g.until)); })[0]) || null;
  }
  function isGiftPrinterLine(p, v) { var g = giftOf(p); return !!g && (!g.variant || (!!v && g.variant.test(v.label || ''))); }
  function isGiftSpool(p) { return !!p && p.category === 'Filament' && /^esun-(pla|petg)-/.test(p.id || ''); }
  // "A1 Combo", "Snapmaker U1", or both, for the printers in this cart that bring a gift.
  function giftNames(gift, key) { return (gift.from || []).map(function (g) { return g[key]; }).join(' / '); }
  function giftPlan(cart, byId) {
    var ids = Object.keys(cart), combos = 0, used = {}, total = 0, saved = 0, from = [];
    ids.forEach(function (id) {
      var pr = parseLineId(id), p = byId[pr.productId];
      var v = p && pr.variantIndex != null && p.variants ? p.variants[pr.variantIndex] : null;
      if (isGiftPrinterLine(p, v)) { combos += cart[id]; if (from.indexOf(giftOf(p)) < 0) from.push(giftOf(p)); }
    });
    var left = combos;
    ids.forEach(function (id) {
      if (!left) return;
      var pr = parseLineId(id), p = byId[pr.productId];
      if (!isGiftSpool(p)) return;
      var v = pr.variantIndex != null && p.variants ? p.variants[pr.variantIndex] : null;
      var free = Math.min(left, cart[id]);
      used[id] = free; total += free; left -= free;
      saved += (v ? v.price : currentPrice(p)) * free;
    });
    return { combos: combos, used: used, total: total, saved: saved, from: from };
  }
  function cartOffer(cart, byId) {
    var hasPrinter = false, spools = 0, packSpools = 0;
    var gift = giftPlan(cart, byId);
    Object.keys(cart).forEach(function (id) {
      var p = byId[parseLineId(id).productId];
      if (!p) return;
      if (p.category === '3D Printers') hasPrinter = true;
      var n = cart[id] - (gift.used[id] || 0);
      if (p.category === 'Filament') { spools += n; if (!isTpuProduct(p) && !isYarnProduct(p)) packSpools += n; }
    });
    var o = { kind: null, off: 0, spools: spools, packSpools: packSpools, hasPrinter: hasPrinter, saved: 0, gift: gift };
    if (!spools) return o;
    if (hasPrinter) { o.kind = 'printer'; o.off = OFFERS.printerOff; }
    else if (packSpools >= OFFERS.proMin) { o.kind = 'pro'; o.off = OFFERS.proOff; }
    else if (packSpools >= OFFERS.makerMin) { o.kind = 'maker'; o.off = OFFERS.makerOff; }
    else if (packSpools >= OFFERS.starterMin) { o.kind = 'starter'; o.off = OFFERS.starterOff; }
    return o;
  }
  function offerOffFor(offer, p, unit) {
    if (!offer || !offer.kind || p.category !== 'Filament' || isYarnProduct(p)) return 0;
    if (offer.kind !== 'printer' && isTpuProduct(p)) return 0;
    return Math.min(offer.off, unit);
  }
  function offerName(kind) {
    var ar = isAr();
    if (kind === 'printer') return ar ? 'عرض بداية الطابعة' : 'Printer Starter Deal';
    if (kind === 'pro') return ar ? 'باقة المحترفين' : 'Pro Pack';
    if (kind === 'starter') return ar ? 'باقة البداية' : 'Starter Pack';
    return ar ? 'باقة الصانع' : 'Maker Pack';
  }
  function offersUrl() { return isArPage() ? '/3d/ar/offers/' : '/3d/offers/'; }
  function sarNum(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US'); }
  // The banner above the cart lines: what the cart saves now, and how many more spools unlock the next pack.
  function renderOfferBar(listEl, offer) {
    var bar = document.querySelector('[data-b3d-offer-bar]');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'b3d-offer-bar';
      bar.setAttribute('data-b3d-offer-bar', '');
      bar.setAttribute('role', 'status');
      listEl.parentNode.insertBefore(bar, listEl);
    }
    var ar = isAr(), msg = '', pct = null, tone = 'amber';
    var link = ' <a href="' + offersUrl() + '">' + (ar ? 'تفاصيل العروض' : 'See offers') + '</a>';
    if (offer.kind === 'printer') {
      tone = 'green';
      msg = ar ? '<strong>عرض بداية الطابعة:</strong> وفّرت ' + sarNum(offer.saved) + ' ريال على الفلمنت (5 ريالات على كل بكرة).'
        : '<strong>Printer Starter Deal:</strong> you save ' + sarNum(offer.saved) + ' SAR on filament (5 SAR off every spool).';
    } else if (offer.hasPrinter) {
      tone = 'green';
      msg = ar ? '<strong>أضف الفلمنت الآن:</strong> كل بكرة أرخص بـ5 ريالات مع طابعتك.'
        : '<strong>Add filament now:</strong> every spool is 5 SAR off with your printer.';
    } else if (offer.kind === 'pro') {
      pct = 100;
      msg = ar ? '<strong>تم تفعيل باقة المحترفين:</strong> وفّرت ' + sarNum(offer.saved) + ' ريال (' + sarNum(OFFERS.proOff) + ' ريالات على كل بكرة).'
        : '<strong>Pro Pack unlocked:</strong> you save ' + sarNum(offer.saved) + ' SAR (' + sarNum(OFFERS.proOff) + ' SAR off every spool).';
    } else if (offer.kind === 'maker') {
      var need = OFFERS.proMin - offer.packSpools;
      pct = offer.packSpools / OFFERS.proMin * 100;
      msg = ar ? '<strong>تم تفعيل باقة الصانع:</strong> وفّرت ' + sarNum(offer.saved) + ' ريال. أضف ' + need + ' بكرات أخرى لباقة المحترفين ووفّر ' + sarNum(OFFERS.proMin * OFFERS.proOff) + ' ريالًا بدلًا من ذلك.'
        : '<strong>Maker Pack unlocked:</strong> you save ' + sarNum(offer.saved) + ' SAR. Add ' + need + ' more spool' + (need === 1 ? '' : 's') + ' for the Pro Pack and save ' + sarNum(OFFERS.proMin * OFFERS.proOff) + ' SAR instead.';
    } else if (offer.kind === 'starter') {
      var needS = OFFERS.makerMin - offer.packSpools;
      pct = offer.packSpools / OFFERS.makerMin * 100;
      msg = ar ? '<strong>تم تفعيل باقة البداية:</strong> وفّرت ' + sarNum(offer.saved) + ' ريال. أضف ' + needS + ' بكرات أخرى لباقة الصانع ووفّر ' + sarNum(OFFERS.makerMin * OFFERS.makerOff) + ' ريالًا بدلًا من ذلك.'
        : '<strong>Starter Pack unlocked:</strong> you save ' + sarNum(offer.saved) + ' SAR. Add ' + needS + ' more spool' + (needS === 1 ? '' : 's') + ' for the Maker Pack and save ' + sarNum(OFFERS.makerMin * OFFERS.makerOff) + ' SAR instead.';
    } else if (offer.packSpools > 0) {
      var needM = OFFERS.starterMin - offer.packSpools;
      pct = offer.packSpools / OFFERS.starterMin * 100;
      msg = ar ? 'أضف <strong>' + needM + '</strong> بكرات أخرى من أي علامة لباقة البداية ووفّر ' + sarNum(OFFERS.starterMin * OFFERS.starterOff) + ' ريالات.'
        : 'Add <strong>' + needM + ' more spool' + (needM === 1 ? '' : 's') + '</strong> of any brand for the Starter Pack and save ' + sarNum(OFFERS.starterMin * OFFERS.starterOff) + ' SAR.';
    }
    bar.hidden = !msg;
    if (!msg) return;
    bar.className = 'b3d-offer-bar b3d-offer-bar--' + tone;
    bar.innerHTML = '<p>' + msg + link + '</p>' + (pct != null ? '<div class="b3d-offer-bar__track" aria-hidden="true"><span style="width:' + Math.min(100, Math.round(pct)) + '%"></span></div>' : '');
  }
  var GIFT_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="1"/><path d="M3 12h18M12 8v13"/><path d="M12 8C10.5 4.5 6.5 4 6.5 6.8 6.5 8.5 9 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.2C17.5 8.5 15 8 12 8z"/></svg>';
  // Every eSUN colour that can be added now, for the gift picker: [{ id: lineId, label }].
  function giftChoices(byId) {
    var out = [];
    Object.keys(byId).forEach(function (pid) {
      var p = byId[pid];
      if (!isGiftSpool(p) || p.available === false || !p.variants) return;
      var kind = /petg/i.test(p.name) ? 'PETG' : 'PLA';
      p.variants.forEach(function (v, i) {
        if (v.available === false || v.maxQty === 0) return;
        out.push({ id: lineId(pid, i), label: 'eSUN ' + kind + ' · ' + LVariant(v), swatch: v.swatch || '' });
      });
    });
    return out;
  }
  // Cart: an A1 Combo whose free spool is not in the cart yet gets a colour picker above the lines.
  function renderGiftPicker(listEl, gift, byId, rerender) {
    var box = document.querySelector('[data-b3d-gift-pick]');
    var need = gift ? gift.combos - gift.total : 0;
    var choices = need > 0 ? giftChoices(byId) : [];
    if (!need || !choices.length) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'b3d-gift-pick';
      box.setAttribute('data-b3d-gift-pick', '');
      listEl.parentNode.insertBefore(box, listEl);
    }
    var ar = isAr();
    box.hidden = false;
    box.innerHTML = '<p class="b3d-gift-pick__title">' + GIFT_ICON + (ar
        ? 'طابعة ' + giftNames(gift, 'shortAr') + ' تأتي معها <strong>بكرة eSUN 1 كجم مجانًا</strong>. اختر لونك:'
        : 'Your ' + giftNames(gift, 'short') + ' comes with a <strong>free 1 kg eSUN spool</strong>. Pick your colour:') + '</p>'
      + '<div class="b3d-gift-pick__row"><label class="sr-only" for="b3d-gift-select">' + (ar ? 'لون الهدية' : 'Gift colour') + '</label>'
      + '<select id="b3d-gift-select" data-b3d-gift-select>' + choices.map(function (c) { return '<option value="' + c.id + '">' + c.label + '</option>'; }).join('') + '</select>'
      + '<button type="button" class="btn btn-primary" data-b3d-gift-add>' + (ar ? 'أضف الهدية المجانية' : 'Add my free spool') + '</button></div>';
    box.querySelector('[data-b3d-gift-add]').addEventListener('click', function () {
      var sel = box.querySelector('[data-b3d-gift-select]');
      if (sel && sel.value && addToCart(sel.value, 1)) rerender();
    });
  }
  // A1 product page: the gift, under the price.
  function giftBoxHtml(p) {
    if (!giftOf(p)) return '';
    var ar = isAr();
    return '<div class="b3d-pd-offer b3d-pd-gift"><p class="b3d-pd-offer__title">' + GIFT_ICON + ' ' + (ar ? 'هدية مجانية مع الكومبو' : 'Free gift with the Combo') + '</p><p>' + (ar
        ? 'اشترِ <strong>A1 كومبو</strong> واحصل على <strong>بكرة فلمنت eSUN 1 كجم مجانًا</strong>. أنت تختار PLA أو PETG واللون من الألوان المتوفرة، في السلة.'
        : 'Buy the <strong>A1 Combo</strong> and get a <strong>1 kg eSUN filament spool free</strong>. You choose PLA or PETG and the colour from the colours in stock, in your cart.')
      + '</p><a href="' + offersUrl() + '">' + (ar ? 'كل العروض' : 'See all offers') + ' →</a></div>';
  }
  // Product pages, filament only: the offer prices for this spool, under the price.
  function offerBoxHtml(p, price) {
    if (giftOf(p)) return giftBoxHtml(p);
    if (!p || p.category !== 'Filament' || p.comingSoon || !(price > 0) || isYarnProduct(p)) return '';
    var ar = isAr(), tpu = isTpuProduct(p);
    var each = function (n) { return '<strong>' + sarNum(Math.max(0, price - n)) + ' ' + (ar ? 'ريال' : 'SAR') + '</strong>'; };
    var rows = [];
    if (!tpu) {
      rows.push(ar ? '<strong>باقة البداية</strong>، 5 بكرات من أي علامة: ' + each(OFFERS.starterOff) + ' للبكرة' : '<strong>Starter Pack</strong>, 5 spools of any brands: ' + each(OFFERS.starterOff) + ' each');
      rows.push(ar ? '<strong>باقة الصانع</strong>، 10 بكرات: ' + each(OFFERS.makerOff) + ' للبكرة' : '<strong>Maker Pack</strong>, 10 spools: ' + each(OFFERS.makerOff) + ' each');
      rows.push(ar ? '<strong>باقة المحترفين</strong>، 15 بكرة: ' + each(OFFERS.proOff) + ' للبكرة' : '<strong>Pro Pack</strong>, 15 spools: ' + each(OFFERS.proOff) + ' each');
    }
    rows.push(ar ? '<strong>عرض بداية الطابعة</strong>: ' + each(OFFERS.printerOff) + ' للبكرة مع أي طابعة ثلاثية الأبعاد' : '<strong>Printer Starter Deal</strong>: ' + each(OFFERS.printerOff) + ' each with any 3D printer');
    return '<div class="b3d-pd-offer"><p class="b3d-pd-offer__title">' + (ar ? 'وفّر مع العروض' : 'Save with offers') + '</p><ul>'
      + rows.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul><a href="' + offersUrl() + '">' + (ar ? 'كل العروض' : 'See all offers') + ' →</a></div>';
  }

  var TAG_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></svg>';

  // Bank transfer discount, shown as an amount (never a percentage): a banner above the payment
  // methods, a chip on the Bank Transfer button, and a confirmation once it is picked.
  function updateBankSaveUi(saving) {
    var ar = isAr();
    var amount = '<strong>' + money(saving, 'SAR') + '</strong>';
    var methods = document.querySelector('.b3d-payment-methods');
    if (methods) {
      var promo = document.querySelector('[data-b3d-bank-promo]');
      if (!promo) {
        promo = document.createElement('button');
        promo.type = 'button';
        promo.className = 'b3d-bank-promo';
        promo.setAttribute('data-b3d-bank-promo', '');
        promo.addEventListener('click', function () { var b = document.querySelector('[data-pm="bank"]'); if (b) b.click(); });
        methods.parentNode.insertBefore(promo, methods);
      }
      promo.hidden = !saving || currentPayMethod === 'bank' || currentPayMethod === 'cash';
      promo.innerHTML = TAG_ICON + '<span>' + (ar
        ? 'ادفع بالتحويل البنكي واحصل على خصم ' + amount + ' فورًا'
        : 'Pay by bank transfer and get ' + amount + ' off instantly') + '</span>';
    }
    var btn = document.querySelector('[data-pm="bank"]');
    if (btn) {
      var chip = btn.querySelector('[data-b3d-save-chip]');
      if (!chip) {
        chip = document.createElement('span');
        chip.className = 'b3d-save-chip';
        chip.setAttribute('data-b3d-save-chip', '');
        btn.appendChild(chip);
      }
      chip.hidden = !saving;
      chip.innerHTML = (ar ? 'خصم ' : 'Get ') + money(saving, 'SAR') + (ar ? '' : ' off');
    }
    var detail = document.querySelector('[data-pm-detail="bank"]');
    if (detail) {
      var note = detail.querySelector('[data-b3d-bank-save-note]');
      if (!note) {
        note = document.createElement('p');
        note.className = 'b3d-bank-saved';
        note.setAttribute('data-b3d-bank-save-note', '');
        var h = detail.querySelector('h4');
        detail.insertBefore(note, h ? h.nextSibling : detail.firstChild);
      }
      note.hidden = !saving;
      note.innerHTML = TAG_ICON + '<span>' + (ar
        ? 'رائع! وفّرت ' + amount + ' بالدفع بالتحويل البنكي، وتم خصمها من الإجمالي.'
        : 'Nice! You save ' + amount + ' with bank transfer. Already taken off your total.') + '</span>';
    }
  }

  function updateBnplUi(fee) {
    var ar = isAr();
    ['tabby', 'tamara'].forEach(function (m) {
      var detail = document.querySelector('[data-pm-detail="' + m + '"]');
      if (!detail) return;
      var note = detail.querySelector('[data-b3d-bnpl-note]');
      if (!note) {
        note = document.createElement('p');
        note.className = 'b3d-bnpl-note';
        note.setAttribute('data-b3d-bnpl-note', '');
        detail.appendChild(note);
      }
      note.hidden = !fee;
      note.textContent = ar
        ? 'تُضاف رسوم خدمة الدفع لاحقًا بقيمة ' + bnplFeeStr(fee) + ' ريال (5% من الطلب) على هذا الطلب. لا تُضاف هذه الرسوم عند الدفع بالبطاقة أو Apple Pay أو التحويل البنكي.'
        : 'A pay-later service fee of ' + bnplFeeStr(fee) + ' SAR (5% of the order) is added to this order. Card, Apple Pay and bank transfer have no extra fee.';
    });
    ['card', 'applepay'].forEach(function (m) {
      var btn = document.querySelector('[data-pm="' + m + '"]');
      if (!btn) return;
      var chip = btn.querySelector('[data-b3d-save-chip]');
      if (!chip) {
        chip = document.createElement('span');
        chip.className = 'b3d-save-chip';
        chip.setAttribute('data-b3d-save-chip', '');
        btn.appendChild(chip);
      }
      chip.hidden = !fee;
      chip.textContent = ar ? 'بدون رسوم الدفع لاحقًا (' + fee + ' ريال)' : 'No pay-later fee (' + fee + ' SAR)';
    });
  }

  function updateOrderTotals() {
    var summaryEl = document.querySelector('[data-b3d-cart-summary]');
    var checkout = document.querySelector('[data-b3d-checkout]');
    if (!summaryEl) return;
    var shippingEl = summaryEl.querySelector('[data-cart-shipping]');
    var totalEl = summaryEl.querySelector('[data-cart-total]');
    if (shippingPlaceholderText === null && shippingEl) shippingPlaceholderText = shippingEl.textContent;

    var discount = couponDiscount();
    var discountRow = summaryEl.querySelector('[data-b3d-discount-row]');
    if (discountRow) {
      discountRow.hidden = !discount;
      if (discount) {
        summaryEl.querySelector('[data-b3d-discount-code]').textContent = appliedCoupon.code;
        summaryEl.querySelector('[data-cart-discount]').innerHTML = '\u2212' + money(discount, 'SAR');
      }
    }
    var couponForm = summaryEl.querySelector('[data-b3d-coupon]');
    if (couponForm) couponForm.hidden = !!discount;
    var couponField = document.querySelector('[data-b3d-coupon-field]');
    if (couponField) couponField.value = discount ? appliedCoupon.code + (appliedCoupon.redemption ? ' / ' + appliedCoupon.redemption : '') : '';
    var discountLine = discount ? '\nDiscount (' + appliedCoupon.code + (appliedCoupon.redemption ? ', redemption ' + appliedCoupon.redemption : '') + '): -' + discount + ' SAR' : '';
    renderRewardsRow(summaryEl);
    var rewardsUsed = rewardsDiscount();
    // 5% of what the order costs before the fee: items less discounts, plus the delivery picked.
    var payLaterBase = lastSubtotal - discount - rewardsUsed + chosenShippingPrice(checkout);
    var feeAmount = bnplFee(payLaterBase);
    tabbyTooBig = !tabbyOk(Math.round((payLaterBase + feeAmount) * 100) / 100);
    updateBnplUi(feeAmount);
    var fee = (currentPayMethod === 'tabby' || currentPayMethod === 'tamara') ? feeAmount : 0;
    var feeRow = summaryEl.querySelector('[data-b3d-bnpl-row]');
    if (!feeRow) {
      feeRow = document.createElement('div');
      feeRow.className = 'b3d-cart-summary__row';
      feeRow.setAttribute('data-b3d-bnpl-row', '');
      feeRow.innerHTML = '<span></span><span></span>';
      var totalRow = summaryEl.querySelector('.b3d-cart-summary__total');
      summaryEl.insertBefore(feeRow, totalRow);
    }
    feeRow.hidden = !fee;
    feeRow.firstChild.textContent = isAr() ? 'رسوم خدمة الدفع لاحقًا' : 'Pay-later service fee';
    feeRow.lastChild.innerHTML = money(fee, 'SAR');
    var feeLine = fee ? '\nPay-later service fee: ' + fee + ' SAR' : '';
    var rewardsLine = rewardsUsed ? '\nBlack Arrow Loyalty Rewards balance used: -' + rewardsUsed + ' SAR' : '';
    discountLine += rewardsLine;
    var savingAmount = bankSaving();
    updateBankSaveUi(savingAmount);
    var saving = (currentPayMethod === 'bank' || currentPayMethod === 'cash') ? savingAmount : 0;
    var saveRow = summaryEl.querySelector('[data-b3d-bank-save-row]');
    if (!saveRow) {
      saveRow = document.createElement('div');
      saveRow.className = 'b3d-cart-summary__row';
      saveRow.setAttribute('data-b3d-bank-save-row', '');
      saveRow.innerHTML = '<span></span><span></span>';
      summaryEl.insertBefore(saveRow, summaryEl.querySelector('.b3d-cart-summary__total'));
    }
    saveRow.hidden = !saving;
    saveRow.firstChild.textContent = currentPayMethod === 'cash'
      ? (isAr() ? 'خصم الدفع النقدي' : 'Cash payment discount')
      : (isAr() ? 'خصم التحويل البنكي' : 'Bank transfer discount');
    saveRow.lastChild.innerHTML = '−' + money(saving, 'SAR');
    if (saving) discountLine += '\n' + (currentPayMethod === 'cash' ? 'Cash payment saving' : 'Bank transfer saving') + ': -' + saving + ' SAR';
    // Cashback this order puts on the rewards card (display only; the CRM credits it when paid).
    var cbRow = summaryEl.querySelector('[data-b3d-cashback-row]');
    if (!cbRow) {
      cbRow = document.createElement('div');
      cbRow.className = 'b3d-cart-summary__row b3d-cashback-row';
      cbRow.setAttribute('data-b3d-cashback-row', '');
      cbRow.innerHTML = '<span></span><span></span>';
      summaryEl.insertBefore(cbRow, summaryEl.querySelector('.b3d-cart-summary__total'));
    }
    var cbAmount = orderCashback(memberTier());
    var cbPayLater = currentPayMethod === 'tabby' || currentPayMethod === 'tamara';
    var cbMember = !!(rewardsState && rewardsState.member);
    cbRow.hidden = !cbAmount;
    cbRow.firstChild.textContent = isAr()
      ? (cbMember ? 'نقاط المكافآت التي ستكسبها' : 'نقاط المكافآت (انضم إلى المكافآت)')
      : (cbMember ? 'Reward points you’ll earn' : 'Reward points (join Rewards to get them)');
    cbRow.lastChild.textContent = cbPayLater
      ? (isAr() ? 'لا نقاط مع تابي / تمارا' : 'No points with Tabby / Tamara')
      : '+' + pointsText(toPoints(cbAmount));
    var after =Math.round((lastSubtotal - discount - rewardsUsed + fee - saving) * 100) / 100;

    var showShipping = checkout && !checkout.hidden;
    if (!showShipping) {
      if (shippingEl) shippingEl.textContent = shippingPlaceholderText;
      if (totalEl) totalEl.innerHTML = money(after, 'SAR');
      updateDepositUi(summaryEl, after);
      return;
    }

    syncCountry(checkout);
    var checkedRadio = checkout.querySelector('input[name="shipping_choice"]:checked');
    // Free delivery only ever waives Regular shipping — Fast shipping keeps its fee
    // even once the order qualifies, so the override is gated on the chosen method too.
    // Self pickup: the "add X more for free delivery" messages and bars don't apply (CSS hides them).
    document.body.classList.toggle('b3d-is-pickup', !!(checkedRadio && checkedRadio.value === 'pickup'));
    syncPickupFields(checkout, !!(checkedRadio && checkedRadio.value === 'pickup'));
    syncLocalDeliveryNotice(checkout);
    // Tabby / Tamara: not for Bahrain; Tabby: up to TABBY_MAX; Cash: self pickup only (see
    // syncPayButtons). Unpicking a method has already worked the totals out again without it.
    if (syncPayButtons()) return;
    document.querySelectorAll('[data-ship-price-display="regular"]').forEach(function (el) {
      if (el.dataset.originalHtml !== undefined) el.innerHTML = regularFree() ? T('js_free_ship_label') : el.dataset.originalHtml;
    });
    var shipFree = checkedRadio && (checkedRadio.value === 'pickup' || (regularFree() && checkedRadio.value === 'regular'));
    var price = shipFree ? 0 : (checkedRadio ? parseInt(checkedRadio.getAttribute('data-shipping-price'), 10) : 0);
    var label = checkedRadio ? checkedRadio.getAttribute('data-shipping-label') : '';
    if (shippingEl) shippingEl.innerHTML = shipFree ? T('js_free_ship_label') : money(price, 'SAR');
    if (totalEl) totalEl.innerHTML = money(after + price, 'SAR');
    var depositSplitNow = updateDepositUi(summaryEl, after + price);

    var shipField = checkout.querySelector('[data-b3d-shipping-field]');
    if (shipField) shipField.value = label + ' — ' + (shipFree ? T('js_free_ship_label') : price + ' SAR');
    var summaryField = checkout.querySelector('[data-b3d-order-summary]');
    if (summaryField) {
      summaryField.value = lastOrderSummaryText + discountLine + feeLine +
        '\nShipping: ' + label + ' — ' + (shipFree ? T('js_free_ship_label') : price + ' SAR') +
        '\nGrand Total: ' + (after + price).toLocaleString('en-US') + ' SAR' +
        (depositSplitNow ? '\nPay now to reserve (50%, bank transfer): ' + depositSplitNow.now.toLocaleString('en-US') + ' SAR' +
          '\nPay before delivery: ' + depositSplitNow.later.toLocaleString('en-US') + ' SAR' : '');
    }
    renderCheckoutRecap(summaryEl, checkout);
    var barTotal = document.querySelector('[data-b3d-co-bar-total]');
    if (barTotal && totalEl) barTotal.innerHTML = totalEl.innerHTML;
  }

  // A copy of the order summary right above "Place Order", so after filling in the address and
  // picking delivery the buyer sees the final amounts without scrolling back up.
  function renderCheckoutRecap(summaryEl, checkout) {
    var submit = checkout.querySelector('button[type="submit"]');
    if (!submit) return;
    var recap = checkout.querySelector('[data-b3d-checkout-recap]');
    if (!recap) {
      recap = document.createElement('div');
      recap.className = 'b3d-checkout-recap';
      recap.setAttribute('data-b3d-checkout-recap', '');
      recap.setAttribute('aria-live', 'polite');
      submit.parentNode.insertBefore(recap, submit);
    }
    var html = '<h4 class="b3d-checkout-recap__title">' + (isAr() ? 'ملخص الطلب' : 'Order summary') + '</h4>';
    summaryEl.querySelectorAll('.b3d-cart-summary__row').forEach(function (row) {
      if (row.hidden || row.children.length < 2) return;
      if (row.hasAttribute('data-b3d-rewards-row')) {
        var used = rewardsDiscount();
        if (used) html += '<div class="b3d-checkout-recap__row"><span>' + (isAr() ? 'مكافآت الولاء المستخدمة' : 'Loyalty Rewards used') + '</span><span>−' + money(used, 'SAR') + '</span></div>';
        return;
      }
      var labelEl = row.children[0].cloneNode(true);
      labelEl.querySelectorAll('button').forEach(function (b) { b.remove(); });
      var label = labelEl.textContent.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
      html += '<div class="b3d-checkout-recap__row"><span>' + label + '</span><span>' + row.children[row.children.length - 1].innerHTML + '</span></div>';
    });
    var total = summaryEl.querySelector('.b3d-cart-summary__total');
    if (total && total.children.length >= 2) {
      html += '<div class="b3d-checkout-recap__row b3d-checkout-recap__total"><span>' + total.children[0].textContent + '</span><span>' + total.children[1].innerHTML + '</span></div>';
    }
    recap.innerHTML = html;
  }

  // Some products (e.g. a high-value pre-order) are sold with bank transfer, card and Apple Pay
  // only: no Tabby, Tamara or Cash at Pickup. The server refuses those methods for them too
  // (api/_lib/pricing.js buildOrder, api/bank-order.js).
  var lastNoPayLater = false, tabbyTooBig = false;
  function syncRestrictedPayments(restricted) {
    lastNoPayLater = restricted;
    syncPayButtons();
    var note = document.querySelector('[data-b3d-paylater-note]');
    if (!note) {
      var notice = document.querySelector('[data-b3d-preorder-notice]');
      if (!notice) return;
      note = document.createElement('p');
      note.setAttribute('data-b3d-paylater-note', '');
      note.className = 'b3d-paylater-note';
      notice.appendChild(note);
    }
    note.hidden = !restricted;
    note.textContent = T('cart_no_paylater_note');
  }

  var __snapCheckoutFired = false;
  function updateCheckoutFields(method) {
    var checkout = document.querySelector('[data-b3d-checkout]');
    if (!checkout) return;
    var purchasable = method === 'bank' || method === 'cash' || method === 'card' || method === 'applepay' || method === 'tabby' || method === 'tamara';
    // The form is always shown: payment is the last of the 4 steps, so no method may be picked yet.
    currentPayMethod = purchasable ? method : '';
    syncReceiptFields();
    var payRequired = document.querySelector('[data-b3d-pay-required]');
    if (payRequired && purchasable) payRequired.hidden = true;
    var payFieldNone = checkout.querySelector('[data-b3d-order-payment]');
    if (payFieldNone && !purchasable) payFieldNone.value = '';
    if (purchasable) {
      var payField = checkout.querySelector('[data-b3d-order-payment]');
      if (payField) payField.value = method === 'card' ? 'Card (Paymob)' : method === 'applepay' ? 'Apple Pay (Paymob)' : method === 'tabby' ? 'Tabby (Pay in 4)' : method === 'tamara' ? 'Tamara (Pay Later)' : method === 'cash' ? 'Cash at Pickup' : 'Bank Transfer';
      if (!__snapCheckoutFired) {
        __snapCheckoutFired = true;
        pushSnapEvent('START_CHECKOUT', snapCartPayload());
      }
    }
    updateOrderTotals();
  }

  // Step 1 of checkout: Saudi Arabia or Bahrain. It decides the delivery options (Saudi: regular,
  // fast, pickup; Bahrain: Bahrain delivery 200 SAR, pickup), the address fields, the phone hint and
  // the payment methods (no Tabby / Tamara for Bahrain; the server refuses them for Bahrain delivery).
  // The choice is remembered on this device.
  var COUNTRY_KEY = 'b3d_country_v1';
  function isBahrainOrder() {
    var r = document.querySelector('input[name="customer_country"]:checked');
    return !!(r && r.getAttribute('data-b3d-country') === 'bh');
  }
  function syncCountry(checkout) {
    if (!checkout) return;
    var bh = isBahrainOrder();
    document.body.classList.toggle('b3d-is-bahrain', bh);
    var want = bh ? 'bh' : 'sa';
    var checked = null, first = null;
    checkout.querySelectorAll('input[name="shipping_choice"]').forEach(function (r) {
      var co = r.getAttribute('data-co');
      var show = !co || co === want;
      var label = r.closest('label');
      if (label) label.hidden = !show;
      r.disabled = !show;
      if (show && !first && r.value !== 'pickup') first = r;
      if (show && r.checked) checked = r;
    });
    if (!checked && first) first.checked = true;
    var phone = checkout.querySelector('[name="customer_phone"]');
    if (phone) phone.placeholder = bh ? '+973 3XXX XXXX' : '05XXXXXXXX';
  }

  // Which payment buttons show: Tabby and Tamara not for Bahrain, Cash at Pickup only with self
  // pickup, none of the three for pay-later-restricted products. A hidden method that was picked
  // is unpicked, so the customer chooses again.
  function syncPayButtons() {
    var bh = isBahrainOrder();
    var ship = document.querySelector('input[name="shipping_choice"]:checked');
    var pickup = !!(ship && ship.value === 'pickup');
    var dropped = false;
    ['tabby', 'tamara', 'cash'].forEach(function (m) {
      var btn = document.querySelector('[data-pm="' + m + '"]');
      if (!btn) return;
      var hide = lastNoPayLater || (m === 'cash' ? !pickup : bh) || (m === 'tabby' && tabbyTooBig);
      btn.hidden = hide;
      if (hide && btn.getAttribute('aria-pressed') === 'true') { btn.setAttribute('aria-pressed', 'false'); dropped = true; }
    });
    if (dropped) {
      document.querySelectorAll('[data-pm-detail]').forEach(function (d) { d.hidden = true; });
      updateCheckoutFields(null);
    }
    var tabbyNote = document.querySelector('[data-b3d-tabby-max]');
    if (tabbyNote) tabbyNote.hidden = !tabbyTooBig || bh || lastNoPayLater;
    return dropped;
  }

  // Address fields: Saudi (National Address short code, building, apartment) or Bahrain (flat,
  // building, road, block); city and postal code for both. Self pickup needs no address at all.
  // Hidden fields are also switched off, so the browser skips their checks and they aren't sent.
  // Email is hidden too for a bank-transfer or cash pickup order (card, Apple Pay, Tabby and
  // Tamara need one). The optional Saudi number only shows for Bahrain.
  var ADDR_SA = ['national_address', 'street', 'apartment'];
  // "I don't know my short code": the order still goes through with a written address, marked so
  // the shop asks for the National Address before shipping (couriers may not carry a parcel
  // without one since 1 Jan 2026).
  var naUnknown = false;
  var ADDR_BH = ['bh_flat', 'bh_building', 'bh_road', 'bh_block'];
  var ADDR_ANY = ['city', 'postal_code'];
  function syncPickupFields(checkout, pickup) {
    var form = checkout && checkout.querySelector('#b3d-checkout-form');
    if (!form) return;
    var bh = isBahrainOrder();
    form.querySelectorAll('[data-b3d-field]').forEach(function (el) {
      var key = el.getAttribute('data-b3d-field');
      var off;
      if (ADDR_SA.indexOf(key) >= 0) off = pickup || bh || (key === 'national_address' && naUnknown) || (key === 'street' && !naUnknown);
      else if (ADDR_BH.indexOf(key) >= 0) off = pickup || !bh;
      else if (ADDR_ANY.indexOf(key) >= 0) off = pickup;
      else if (key === 'phone_sa') off = !bh;
      else if (key === 'email') off = pickup && (currentPayMethod === 'bank' || currentPayMethod === 'cash');
      else return;
      var label = el.closest('label');
      if (label) label.hidden = off;
      el.disabled = off;
    });
    var addr = form.querySelector('[data-b3d-co-addr]');
    if (addr) addr.hidden = pickup;
    var naHelp = form.querySelector('[data-b3d-na-help]');
    if (naHelp) {
      naHelp.hidden = pickup || bh;
      naHelp.querySelector('[data-b3d-na-toggle]').textContent = T(naUnknown ? 'co_na_have' : 'co_na_unknown');
      naHelp.querySelector('[data-b3d-na-note]').hidden = !naUnknown;
      naHelp.querySelector('a').hidden = naUnknown;
    }
    var pickupBox = form.querySelector('[data-b3d-co-pickup]');
    if (pickupBox) pickupBox.hidden = !pickup;
  }

  function bahrainPayBlocked() {
    return isBahrainOrder() && (currentPayMethod === 'tabby' || currentPayMethod === 'tamara');
  }
  function syncBahrainPayments() { syncPayButtons(); }

  // What the CRM and the payment pages get as the customer's address. Bahrain: "Road 2803, Block 428"
  // (plus the optional Saudi mobile) as the street, flat and building, and the area with ", Bahrain".
  function checkoutBilling(get) {
    var b = {
      firstName: get('customer_first_name'),
      lastName: get('customer_last_name'),
      email: get('email'),
      phone: get('customer_phone'),
      city: get('customer_city'),
      street: get('customer_national_address') || (get('customer_street') ? ('No short code yet, ask customer. ' + get('customer_street')).slice(0, 120) : ''),
      building: '',
      apartment: get('customer_apartment'),
      postalCode: get('customer_postal_code')
    };
    if (!isBahrainOrder()) return b;
    var parts = [];
    if (get('customer_bh_road')) parts.push('Road ' + get('customer_bh_road'));
    if (get('customer_bh_block')) parts.push('Block ' + get('customer_bh_block'));
    if (get('customer_phone_sa')) parts.push('Saudi mobile ' + get('customer_phone_sa'));
    b.street = parts.join(', ');
    b.building = get('customer_bh_building');
    b.apartment = get('customer_bh_flat');
    b.city = (b.city ? b.city + ', ' : '') + 'Bahrain';
    return b;
  }

  function initShippingMethods(root) {
    if (!root) return;
    root.querySelectorAll('input[name="shipping_choice"]').forEach(function (radio) {
      radio.addEventListener('change', updateOrderTotals);
    });
    try {
      if (localStorage.getItem(COUNTRY_KEY) === 'bh') {
        var savedBh = root.querySelector('[data-b3d-country="bh"]');
        if (savedBh) savedBh.checked = true;
      }
    } catch (e) {}
    root.querySelectorAll('input[name="customer_country"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        try { localStorage.setItem(COUNTRY_KEY, radio.getAttribute('data-b3d-country')); } catch (e) {}
        updateOrderTotals();
        updateFreeShippingUi(lastArtworkSubtotal, lastSubtotal);
      });
    });
    var cityEl = root.querySelector('[name="customer_city"]');
    if (cityEl) {
      initCityField(cityEl);
      var wasFree = null;
      cityEl.addEventListener('input', function () {
        var now = freeCityNow();
        if (now === wasFree) return;
        wasFree = now;
        updateFreeShippingUi(lastArtworkSubtotal, lastSubtotal);
        updateOrderTotals();
      });
    }
  }

  function initCheckoutAuth(root) {
    if (!root || !window.BlackArrow3DAuth || !window.BlackArrow3DAuth.isConfigured()) return;
    var loginRow = root.querySelector('[data-b3d-checkout-login]');
    var signedInRow = root.querySelector('[data-b3d-checkout-signedin]');
    // "Get your Rewards account" box above Delivery Details: for visitors who aren't signed in.
    var rewardsPromo = root.querySelector('[data-b3d-checkout-rewards]');
    var rewardsMore = root.querySelector('[data-b3d-rewards-more]');
    if (rewardsMore && document.documentElement.lang === 'ar') rewardsMore.setAttribute('href', '/3d/ar/rewards/');
    var emailEl = root.querySelector('[data-b3d-checkout-email]');
    var saveCheckbox = root.querySelector('[data-b3d-save-info]');
    var form = root.querySelector('#b3d-checkout-form');
    var currentUser = null;

    /* "Please log in first" box (Afzal, 3 Dec 2026): visitors who are not signed in are asked
       to log in or create an account before the order form appears, so orders land in an
       account. "Continue as guest" still opens the form (remembered for this tab). The login
       links store the cart as the page to come back to after signing in (3d-account.js). */
    var gate = root.querySelector('[data-b3d-checkout-gate]');
    var GUEST_KEY = 'b3d_guest_checkout';
    // 28 Dec 2026 (Afzal, checkout fixes): the gate is off - guests see the form straight away; the
    // "Already have an account? Log in" line above the form stays. Return the sessionStorage test to bring it back.
    function guestChosen() { return true; }
    function setGate(on) {
      if (gate) gate.hidden = !on;
      document.body.classList.toggle('b3d-login-gate', !!on);
    }
    // Before that choice is made, the bar at the bottom of a phone screen says "Checkout" and leads to it.
    var goBtn = document.querySelector('[data-b3d-co-go]');
    if (goBtn && gate) {
      goBtn.addEventListener('click', function () { gate.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) {
        document.body.classList.toggle('b3d-gate-seen', en[0].isIntersecting);
      }, { threshold: 0.6 }).observe(gate);
    }
    root.querySelectorAll('[data-b3d-login-next]').forEach(function (a) {
      a.addEventListener('click', function () {
        try { localStorage.setItem('b3d_after_login', JSON.stringify({ to: location.pathname, at: Date.now() })); } catch (e) {}
      });
    });
    var guestBtn = root.querySelector('[data-b3d-guest-continue]');
    if (guestBtn) {
      guestBtn.addEventListener('click', function () {
        try { sessionStorage.setItem(GUEST_KEY, '1'); } catch (e) {}
        setGate(false);
        if (loginRow) loginRow.hidden = false;
        if (rewardsPromo) rewardsPromo.hidden = false;
        if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    window.BlackArrow3DAuth.init(function (ok) {
      if (!ok) return;
      window.BlackArrow3DAuth.onAuthChange(function (user) {
        currentUser = user;
        setStaffUser(user);
        if (user) loadCartRewards();
        else { rewardsState = null; updateOrderTotals(); }
        var gated = !user && !guestChosen();
        setGate(gated);
        if (loginRow) loginRow.hidden = !!user || gated;
        if (rewardsPromo) rewardsPromo.hidden = !!user || gated;
        if (signedInRow) signedInRow.hidden = !user;
        var thanksAcc = document.querySelector('[data-b3d-thanks-account]');
        if (thanksAcc) thanksAcc.hidden = !!user;
        if (user && emailEl) emailEl.textContent = user.email;
        if (user) {
          var checkoutEmailField = form && form.querySelector('[data-b3d-field="email"]');
          if (checkoutEmailField && !checkoutEmailField.value) checkoutEmailField.value = user.email;
          window.BlackArrow3DAuth.getProfile(user.id).then(function (profile) {
            if (!profile || !form) return;
            var addr = profile.last_address || {};
            Object.keys(addr).forEach(function (key) {
              var field = form.querySelector('[data-b3d-field="' + key + '"]');
              if (field && !field.value) field.value = addr[key];
            });
            var fullEl = form.querySelector('[data-b3d-full-name]');
            if (fullEl && !fullEl.value) fullEl.value = [addr.first_name, addr.last_name].filter(Boolean).join(' ');
            var phoneField = form.querySelector('[data-b3d-field="phone"]');
            if (phoneField && !phoneField.value && profile.phone) phoneField.value = profile.phone;
          });
        }
      });
    });

    if (form) {
      form.addEventListener('submit', function () {
        if (!saveCheckbox || !saveCheckbox.checked || !currentUser) return;
        var addr = {};
        form.querySelectorAll('[data-b3d-field]').forEach(function (field) {
          addr[field.getAttribute('data-b3d-field')] = field.value;
        });
        window.BlackArrow3DAuth.saveProfile(currentUser.id, {
          phone: addr.phone,
          last_address: addr
        });
      });
    }
  }

  function loadEmailJsSdk(cb) {
    if (window.emailjs) { cb(true); return; }
    var script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
    script.onload = function () { cb(!!window.emailjs); };
    script.onerror = function () { cb(false); };
    document.head.appendChild(script);
  }

  // Catches obvious placeholder/test addresses (a@b.co, test@test.com, foo@example.com, ...):
  // a single-letter name and/or domain, or a handful of known fake/example domains.
  function isPlaceholderEmail(email) {
    var m = /^([^@]+)@([^@]+)$/.exec(String(email).trim().toLowerCase());
    if (!m) return false;
    var local = m[1], domain = m[2];
    if (local.length <= 1 || domain.replace(/\.[a-z.]+$/, '').length <= 1) return true;
    var fakeDomains = ['example.com', 'example.org', 'example.net', 'test.com', 'test.co', 'a.com', 'b.com', 'asdf.com', 'mailinator.com'];
    return fakeDomains.indexOf(domain) !== -1;
  }

  function sendCustomerConfirmation(form) {
    var cfg = window.BLACK_ARROW_EMAILJS_CONFIG;
    if (!cfg || !cfg.publicKey || !cfg.serviceId || !cfg.templateId) return;

    var field = function (name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? el.value : '';
    };
    var toEmail = field('email');
    if (!toEmail) return;
    // Placeholder addresses used while testing checkout (a@b.co, test@test.com, ...) are
    // syntactically valid so the browser's own email check passes them, but they don't exist -
    // sending to them fails days later and Gmail bounces the "Mail Delivery Subsystem" notice
    // back into the shop's inbox. Skip the send for those; the order itself still goes through
    // to Black Arrow either way, only the customer's own confirmation copy is skipped.
    if (isPlaceholderEmail(toEmail)) return;

    var payField = form.querySelector('[data-b3d-order-payment]');
    var shipField = form.querySelector('[data-b3d-shipping-field]');
    var summaryField = form.querySelector('[data-b3d-order-summary]');

    var params = {
      to_email: toEmail,
      to_name: (field('customer_first_name') + ' ' + field('customer_last_name')).trim(),
      order_id: field('order_id'),
      order_summary: summaryField ? summaryField.value : '',
      shipping_method: shipField ? shipField.value : '',
      payment_method: payField ? payField.value : '',
      order_total: document.querySelector('[data-cart-total]') ? document.querySelector('[data-cart-total]').textContent : ''
    };
    var copy = receivedCopy(params.order_id, params.to_name, false);
    Object.keys(copy).forEach(function (k) { params[k] = copy[k]; });
    sendEmailJs(params);
  }

  // "We have received your order" wording for the customer's email right after checkout. The
  // confirmation itself is emailed when the shop confirms the order in the CRM (same wording as
  // emailCopy('received') in api/_lib/order-emails.js).
  function receivedCopy(ref, name, paid) {
    var hi = name ? ' ' + String(name).split(' ')[0] : '';
    return {
      subject: 'Order received #' + ref + ' | Black Arrow 3D',
      heading: 'We have received your order · استلمنا طلبك',
      message: 'Thank you' + hi + '! We have received your order' + (paid ? ' and your payment' : '') + '. ' +
        'Our team is checking it now, and you will get a confirmation email as soon as it is approved.\n\n' +
        'شكرًا لك! استلمنا طلبك' + (paid ? ' ودفعتك' : '') + '، وفريقنا يراجعه الآن. ستصلك رسالة تأكيد فور اعتماد الطلب.'
    };
  }

  function sendEmailJs(params) {
    var cfg = window.BLACK_ARROW_EMAILJS_CONFIG;
    if (!cfg || !cfg.publicKey || !cfg.serviceId || !cfg.templateId) return;
    if (!params.to_email || isPlaceholderEmail(params.to_email)) return;
    loadEmailJsSdk(function (ok) {
      if (!ok) { console.warn('Black Arrow 3D: EmailJS SDK failed to load, customer confirmation not sent'); return; }
      try {
        window.emailjs.init({ publicKey: cfg.publicKey });
        window.emailjs.send(cfg.serviceId, cfg.templateId, params).catch(function (err) {
          console.warn('Black Arrow 3D: customer confirmation email failed', err);
        });
      } catch (e) {
        console.warn('Black Arrow 3D: customer confirmation email failed', e);
      }
    });
  }

  // Online payments (card, Apple Pay, Tamara, Tabby): before leaving for the
  // gateway the checkout saves the order details in sessionStorage. Once the
  // server confirms the payment, the shop and the customer each get an
  // "order confirmed" email with every item, colour and quantity.
  var PENDING_ORDER_KEY = 'b3d-pending-order';

  // Kept in both sessionStorage and localStorage, so a return in another tab
  // (or a later visit, see resumePendingOrder) can still send the emails.
  function readPendingOrder() {
    var o = null;
    try { o = JSON.parse(sessionStorage.getItem(PENDING_ORDER_KEY) || 'null'); } catch (e) {}
    if (!o) { try { o = JSON.parse(localStorage.getItem(PENDING_ORDER_KEY) || 'null'); } catch (e) {} }
    return o;
  }
  function savePendingOrder(o) {
    var json = JSON.stringify(o);
    try { sessionStorage.setItem(PENDING_ORDER_KEY, json); } catch (e) {}
    try { localStorage.setItem(PENDING_ORDER_KEY, json); } catch (e) {}
  }
  function clearPendingOrder() {
    try { sessionStorage.removeItem(PENDING_ORDER_KEY); } catch (e) {}
    try { localStorage.removeItem(PENDING_ORDER_KEY); } catch (e) {}
  }
  var W3F_ACCESS_KEY = '607593a3-caee-4a4c-b4e7-a6210a00af5f';

  // The server sends the "Order CONFIRMED" emails itself once the gateway
  // confirms the payment (api/_lib/order-emails.js). This waits a few seconds
  // for it, and only if the server did not send them does the browser send
  // them instead (e.g. server emails not set up yet).
  function confirmWhenServerDone(ref, method, emailsSent, statusUrl) {
    if (emailsSent) { confirmOnlineOrder(ref, method, true); return; }
    var n = 0;
    (function again() {
      n++;
      setTimeout(function () {
        fetch(statusUrl).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (d) {
          if (d.emailsSent) confirmOnlineOrder(ref, method, true);
          else if (n < 3) again();
          else confirmOnlineOrder(ref, method, false);
        });
      }, 2500);
    })();
  }

  // The shop's Web3Forms order email (full order, customer, address) always
  // goes out once the payment is confirmed. The customer's own confirmation
  // is sent from here only if the server did not already send it.
  function confirmOnlineOrder(ref, method, serverHandled) {
    var sentKey = 'b3d-confirmed-' + ref;
    try { if (localStorage.getItem(sentKey)) return; } catch (e) {}
    var o = readPendingOrder();
    if (!o || o.ref !== ref || !o.fields) {
      if (serverHandled) { try { localStorage.setItem(sentKey, '1'); } catch (e) {} clearPendingOrder(); }
      return;
    }
    var f = o.fields;
    var display = o.orderNumber || ref;
    if (confirmOnlineOrder._busy) return;
    confirmOnlineOrder._busy = true;

    var fd = new FormData();
    Object.keys(f).forEach(function (k) { fd.append(k, f[k]); });
    fd.set('access_key', W3F_ACCESS_KEY);
    fd.set('subject', 'Order CONFIRMED - paid by ' + method + ' - ' + display);
    fd.set('order_id', display);
    fd.set('payment_status', 'PAID - payment confirmed by ' + method + '. Amount: ' + o.total + ' SAR. Ready to prepare and ship.');
    // Only marked as sent once Web3Forms accepts it, so a failed send is retried
    // on the next visit (resumePendingOrder).
    fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return r.ok && d.success !== false; }); })
      .catch(function () { return false; })
      .then(function (ok) {
        confirmOnlineOrder._busy = false;
        if (!ok) return;
        try { localStorage.setItem(sentKey, '1'); } catch (e) {}
        clearPendingOrder();
      });

    if (!serverHandled) {
      var mailName = ((f.customer_first_name || '') + ' ' + (f.customer_last_name || '')).trim();
      var mail = receivedCopy(display, mailName, true);
      mail.to_email = f.email || '';
      mail.to_name = mailName;
      mail.order_id = display;
      mail.order_summary = f.order_summary || '';
      mail.shipping_method = f.shipping_method || '';
      mail.payment_method = method + ' (paid)';
      mail.order_total = o.total != null ? o.total + ' SAR' : '';
      sendEmailJs(mail);
    }
  }

  function showOnlineThanks(view) {
    ['[data-b3d-cart-header]', '[data-b3d-cart-empty]'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) el.hidden = true;
    });
    var layout = document.querySelector('.b3d-cart-layout');
    if (layout) layout.style.display = 'none';
    view.hidden = false;
    window.scrollTo(0, 0);
  }

  // The heading of the page a customer lands on after paying online: 'pending' while the payment is
  // being checked, 'paid', or 'failed' (declined / cancelled: nothing about delivery is shown).
  function setThanksState(view, state) {
    var h = view.querySelector('h2');
    var key = state === 'paid' ? 'thanks_h1' : state === 'failed' ? 'thanks_failed_h' : 'thanks_pending_h';
    h.setAttribute('data-i18n', key);
    h.textContent = T(key);
    view.classList.toggle('is-failed', state === 'failed');
    view.classList.toggle('is-pending', state === 'pending');
  }
  // Not paid: say so, and put the saved cart back under the message.
  function showPayFailed(view, leadKey) {
    setThanksState(view, 'failed');
    var lead = view.querySelector('[data-b3d-thanks-lead]');
    lead.setAttribute('data-i18n', leadKey);
    lead.textContent = T(leadKey);
    var layout = document.querySelector('.b3d-cart-layout');
    if (layout) layout.style.display = '';
    var hdr = document.querySelector('[data-b3d-cart-header]');
    if (hdr) hdr.hidden = false;
    view.hidden = false;
    window.scrollTo(0, 0);
  }

  function fillOnlineThanks(view, ref) {
    var o = readPendingOrder();
    if (!o || o.ref !== ref || !o.fields) return;
    var linesEl = view.querySelector('[data-b3d-thanks-lines]');
    if (linesEl) {
      linesEl.textContent = '';
      String(o.fields.order_summary || '').split('\n').forEach(function (line) {
        if (!line || /^(Grand Total|Total|Shipping):/.test(line)) return;
        var row = document.createElement('div');
        row.textContent = line;
        linesEl.appendChild(row);
      });
    }
    var shipEl = view.querySelector('[data-b3d-thanks-shipping]');
    if (shipEl) shipEl.textContent = o.fields.shipping_method || '';
    var totEl = view.querySelector('[data-b3d-thanks-total]');
    if (totEl && o.total != null) totEl.textContent = o.total + ' SAR';
    var emailEl = view.querySelector('[data-b3d-thanks-email]');
    if (emailEl) emailEl.textContent = o.fields.email || '';
  }

  // A paid order whose confirmation emails were not sent yet (tab closed on the
  // gateway, slow webhook, failed send): check once on the next cart visit.
  function resumePendingOrder() {
    var params = new URLSearchParams(window.location.search);
    if (params.get('paid') || params.get('tabby')) return;
    var o = readPendingOrder();
    if (!o || !o.ref || !/^[a-f0-9]{24}$/.test(o.ref)) return;
    if (o.at && Date.now() - o.at > 14 * 864e5) { clearPendingOrder(); return; }
    var url = o.gateway === 'tabby' ? '/api/tabby/verify?ref=' : '/api/paymob/status?ref=';
    fetch(url + o.ref).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (d) {
      if (d.status === 'paid') { confirmWhenServerDone(o.ref, o.method || 'Online payment', d.emailsSent, url + o.ref); }
      else if (d.status === 'failed') { clearPendingOrder(); }
    });
  }

  // Paymob (card, Apple Pay, Tamara) sends the customer back with ?paid=<ref>
  // on success and on failure alike, so the page asks the server, which only
  // trusts the signed webhook, before calling the order confirmed.
  function showCardReturn() {
    var params = new URLSearchParams(window.location.search);
    var ref = params.get('paid');
    if (!ref || !/^[a-f0-9]{24}$/.test(ref)) return;
    var pm = params.get('pm');
    var isTamara = pm === 'tamara';
    var method = isTamara ? 'Tamara (Pay Later)' : pm === 'applepay' ? 'Apple Pay (Paymob)' : 'Card (Paymob)';
    var view = document.querySelector('[data-b3d-thanks]');
    if (!view) return;
    var pendingNow = readPendingOrder();
    var orderIdEl = view.querySelector('[data-b3d-thanks-order-id]');
    orderIdEl.textContent = (pendingNow && pendingNow.ref === ref && pendingNow.orderNumber) || ref;
    view.querySelector('[data-b3d-thanks-payment]').textContent = method;
    fillOnlineThanks(view, ref);
    var lead = view.querySelector('[data-b3d-thanks-lead]');
    lead.removeAttribute('data-i18n');
    var ar = document.documentElement.lang === 'ar';
    lead.textContent = ar ? 'جارٍ تأكيد الدفع…' : 'Confirming your payment…';
    setThanksState(view, 'pending');
    showOnlineThanks(view);

    // Pass on Paymob's signed result (id, success, hmac...) so the server can
    // confirm the payment even if Paymob's webhook hasn't reached it.
    var statusQs = new URLSearchParams(window.location.search);
    statusQs.delete('paid'); statusQs.delete('pm'); statusQs.set('ref', ref);
    var statusUrl = '/api/paymob/status/?' + statusQs.toString();
    var tries = 0;
    var check = function () {
      tries++;
      fetch(statusUrl).then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (d) {
        if (d.orderNumber) orderIdEl.textContent = d.orderNumber;
        if (d.status === 'paid') {
          setThanksState(view, 'paid');
          lead.textContent = ar
            ? 'تم استلام طلبك ودفعتك. أرسلنا تفاصيل الطلب إلى بريدك الإلكتروني، وستصلك رسالة تأكيد فور اعتماد فريقنا للطلب.'
            : 'We have received your order and your payment. We have emailed you the order details, and you will get a confirmation email once our team approves the order.';
          var snapPayload = snapCartPayload();
          snapPayload.transaction_id = ref;
          snapPayload.success = 1;
          pushSnapEvent('PURCHASE', snapPayload);
          saveCart({});
          confirmWhenServerDone(ref, method, d.emailsSent, '/api/paymob/status?ref=' + ref);
        } else if (d.status === 'failed') {
          showPayFailed(view, 'thanks_failed_p');
        } else if (tries < 40) {
          if (tries === 8) {
            lead.textContent = ar
              ? 'شكرًا لطلبك. ما زلنا نؤكد الدفع، وسنرسل لك بريدًا إلكترونيًا فور اكتماله.'
              : 'Thank you for your order. We are still confirming your payment and will email you as soon as it is complete.';
          }
          setTimeout(check, tries < 8 ? 2500 : 10000);
        }
      });
    };
    check();
  }

  // Tabby sends the customer back with ?tabby=<order ref>. The server checks the
  // payment with Tabby before anything is shown as paid.
  function showTabbyReturn() {
    var params = new URLSearchParams(window.location.search);
    var ref = params.get('tabby');
    var view = document.querySelector('[data-b3d-thanks]');
    if (!view) return;
    // Cancelled on Tabby's page, or refused by Tabby: the cart is still there, say what happened.
    if (params.get('tabby_cancelled')) { showPayFailed(view, 'thanks_tabby_cancelled'); return; }
    if (params.get('tabby_failed')) { showPayFailed(view, 'thanks_tabby_failed'); return; }
    if (!ref || !/^[a-f0-9]{24}$/.test(ref)) return;
    var lead = view.querySelector('[data-b3d-thanks-lead]');
    lead.removeAttribute('data-i18n');
    fetch('/api/tabby/verify?ref=' + encodeURIComponent(ref)).then(function (res) {
      return res.json().catch(function () { return {}; });
    }).then(function (data) {
      var status = data.status;
      var display = data.orderNumber || ref;
      if (status === 'failed') {
        view.querySelector('[data-b3d-thanks-order-id]').textContent = display;
        showPayFailed(view, 'thanks_failed_p');
        return;
      }
      view.querySelector('[data-b3d-thanks-order-id]').textContent = display;
      view.querySelector('[data-b3d-thanks-payment]').textContent = 'Tabby (Pay in 4)';
      setThanksState(view, status === 'paid' ? 'paid' : 'pending');
      var snapPayload = snapCartPayload();
      try {
        var sum = JSON.parse(sessionStorage.getItem('b3d-tabby-summary') || 'null');
        if (sum) {
          var totEl = view.querySelector('[data-b3d-thanks-total]');
          if (totEl && sum.total != null) totEl.textContent = sum.total;
          var shipEl = view.querySelector('[data-b3d-thanks-shipping]');
          if (shipEl && sum.shipping) shipEl.textContent = sum.shipping;
          if (sum.total != null) snapPayload.price = sum.total;
          sessionStorage.removeItem('b3d-tabby-summary');
        }
      } catch (e) {}
      if (status === 'paid') {
        snapPayload.transaction_id = ref;
        snapPayload.success = 1;
        pushSnapEvent('PURCHASE', snapPayload);
        saveCart({});
        fillOnlineThanks(view, ref);
        confirmWhenServerDone(ref, 'Tabby (Pay in 4)', data.emailsSent, '/api/tabby/verify?ref=' + encodeURIComponent(ref));
      }
      lead.textContent = status === 'paid'
        ? (isAr() ? 'شكرًا لطلبك. تمت عملية الدفع عبر تابي. أرسلنا تفاصيل الطلب إلى بريدك الإلكتروني، وستصلك رسالة تأكيد فور اعتماد فريقنا للطلب.'
          : 'Thank you for your order. Your Tabby payment went through. We have emailed you the order details, and you will get a confirmation email once our team approves the order.')
        : T('thanks_tabby_pending');
      ['[data-b3d-cart-header]', '[data-b3d-cart-empty]'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) el.hidden = true;
      });
      var layout = document.querySelector('.b3d-cart-layout');
      if (layout) layout.style.display = 'none';
      view.hidden = false;
      window.scrollTo(0, 0);
    }).catch(function () {
      setThanksState(view, 'pending');
      lead.textContent = T('thanks_tabby_unknown');
      view.hidden = false;
    });
  }

  function showThankYou(form, mailOn) {
    var view = document.querySelector('[data-b3d-thanks]');
    if (!view) return;
    var val = function (sel) { var el = form.querySelector(sel); return el ? el.value : ''; };
    var snapPayload = snapCartPayload();
    snapPayload.transaction_id = val('[data-b3d-order-id]');
    snapPayload.success = 1;
    pushSnapEvent('PURCHASE', snapPayload);
    var summary = val('[data-b3d-order-summary]');
    var linesEl = view.querySelector('[data-b3d-thanks-lines]');
    linesEl.textContent = '';
    var grand = '';
    summary.split('\n').forEach(function (line) {
      if (!line) return;
      if (line.indexOf('Grand Total:') === 0) { grand = line.replace('Grand Total:', '').trim(); return; }
      if (line.indexOf('Shipping:') === 0) return;
      if (line.indexOf('Total:') === 0) return;
      var row = document.createElement('div');
      row.textContent = line;
      linesEl.appendChild(row);
    });
    view.querySelector('[data-b3d-thanks-order-id]').textContent = val('[data-b3d-order-id]');
    view.querySelector('[data-b3d-thanks-payment]').textContent = val('[data-b3d-order-payment]');
    view.querySelector('[data-b3d-thanks-shipping]').textContent = val('[data-b3d-shipping-field]');
    view.querySelector('[data-b3d-thanks-total]').textContent = grand;
    var lead = view.querySelector('[data-b3d-thanks-lead]');
    var emailEl = view.querySelector('[data-b3d-thanks-email]');
    if (mailOn && val('[name="email"]')) {
      lead.setAttribute('data-i18n', 'thanks_p_email');
      lead.textContent = T('thanks_p_email');
      emailEl.textContent = val('[name="email"]');
    } else {
      emailEl.textContent = '';
    }
    ['[data-b3d-cart-header]', '[data-b3d-cart-empty]'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) el.hidden = true;
    });
    var layout = document.querySelector('.b3d-cart-layout');
    if (layout) layout.style.display = 'none';
    view.hidden = false;
    window.scrollTo(0, 0);
    renderGoogleCustomerReviewsOptIn(val('[data-b3d-order-id]'), val('[name="email"]'));
  }

  // Google Customer Reviews opt-in: shows Google's own survey prompt after
  // checkout so customers can agree to be asked for a seller rating later.
  // Loaded lazily, only once an order actually succeeds.
  var GOOGLE_MERCHANT_ID = 5863134037;

  function renderGoogleCustomerReviewsOptIn(orderId, email) {
    if (!orderId || !email) return;
    var deliveryDate = new Date();
    deliveryDate.setDate(deliveryDate.getDate() + 6); // matches the site's "4-6 business days" shipping copy
    var yyyy = deliveryDate.getFullYear();
    var mm = String(deliveryDate.getMonth() + 1).padStart(2, '0');
    var dd = String(deliveryDate.getDate()).padStart(2, '0');

    window.renderOptIn = function () {
      window.gapi.load('surveyoptin', function () {
        window.gapi.surveyoptin.render({
          merchant_id: GOOGLE_MERCHANT_ID,
          order_id: orderId,
          email: email,
          delivery_country: 'SA',
          estimated_delivery_date: yyyy + '-' + mm + '-' + dd
        });
      });
    };

    if (window.gapi && window.gapi.surveyoptin) { window.renderOptIn(); return; }
    if (document.getElementById('b3d-gcr-optin-script')) return;
    var script = document.createElement('script');
    script.id = 'b3d-gcr-optin-script';
    script.src = 'https://apis.google.com/js/platform.js?onload=renderOptIn';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  // Card (Paymob) and Tabby share this flow; only the endpoint differs.
  // A bank transfer order also goes to the CRM's Online Orders inbox, where it waits to be
  // confirmed (as an unpaid invoice) or rejected. Fire and forget: the order email has already
  // gone, so a failure here never troubles the customer.
  function sendBankOrderToCrm(form, orderId) {
    try {
      var cart = getCart();
      var items = Object.keys(cart).map(function (id) {
        var parsed = parseLineId(id);
        return { productId: parsed.productId, variantIndex: parsed.variantIndex, qty: cart[id] };
      });
      var get = function (name) { var el = form.querySelector('[name="' + name + '"]'); return el && !el.disabled ? el.value : ''; };
      var shipping = form.querySelector('input[name="shipping_choice"]:checked');
      var shipFree = shipping && (shipping.value === 'pickup' || (regularFree() && shipping.value === 'regular'));
      var shipPrice = shipFree ? 0 : (shipping ? parseInt(shipping.getAttribute('data-shipping-price'), 10) || 0 : 0);
      // Captured now, synchronously - the caller clears rewardsState.redeemed and deducts the
      // balance right after calling this function (same tick), so by the time the token promise
      // below resolves and this body is actually built, rewardsDiscount() would already read the
      // post-redeem, post-clear state and silently return 0 (balance now under the usable minimum).
      // That dropped real 5 SAR redemptions off the order with no trace. Reading it here, before
      // any of that happens, is what fixes it.
      var rewardsUsedAmount = rewardsDiscount();
      var couponDiscountAmount = couponDiscount();
      var bankSavingAmount = bankSaving();
      // Customer details read now too, not after the token lookup below.
      var billing = checkoutBilling(get);
      var payment = currentPayMethod === 'cash' ? 'cash' : 'bank';
      var receiptUrl = payment === 'bank' ? receipt.url : '';
      var refEl = form.querySelector('[data-b3d-receipt-ref]');
      var transferRef = payment === 'bank' && refEl ? refEl.value : '';
      // The server checks the coupon, rewards and member delivery itself (by account and redemption).
      // Sent for every signed-in customer (not only rewards members): it also links the order to their
      // account, since a pickup order paid by bank transfer or cash has no Email box.
      var tokenP = window.BlackArrow3DAuth && window.BlackArrow3DAuth.getAccessToken
        ? Promise.resolve(window.BlackArrow3DAuth.getAccessToken()).catch(function () { return null; }) : Promise.resolve(null);
      // A transient failure here (dropped connection, a brief 502/503 from the CRM) must not be the
      // only chance the order gets: retry a couple of times before giving up. If every attempt
      // reaches the server and it still can't reach the CRM, the server itself saves the order (see
      // api/bank-order.js + supabase/3d-failed-bank-orders.sql) and alerts the shop - so this being
      // fire-and-forget (the customer's email already went out) no longer means silently lost.
      var postBankOrder = function (payload, attempt) {
        attempt = attempt || 1;
        return fetch('/api/bank-order/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify(payload)
        }).then(function (res) {
          if (res.ok) return res;
          if (attempt >= 3) {
            // A final attempt that reached the server but still failed (e.g. the CRM was briefly
            // unreachable) must not look like success: throwing here is what lets the outer catch
            // below actually log it, instead of this being lost with no trace anywhere.
            return res.text().catch(function () { return ''; }).then(function (body) {
              throw new Error('bank-order ' + res.status + ': ' + body.slice(0, 200));
            });
          }
          return new Promise(function (resolve) { setTimeout(resolve, attempt * 2000); })
            .then(function () { return postBankOrder(payload, attempt + 1); });
        }, function (err) {
          if (attempt >= 3) throw err;
          return new Promise(function (resolve) { setTimeout(resolve, attempt * 2000); })
            .then(function () { return postBankOrder(payload, attempt + 1); });
        });
      };
      tokenP.then(function (token) { return postBankOrder({
        orderId: orderId,
        authToken: token || undefined,
        couponRedemption: appliedCoupon && appliedCoupon.redemption ? appliedCoupon.redemption : '',
        items: items,
        shipping: shipping ? shipping.value : 'regular',
        shippingPrice: shipPrice,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
        couponDiscount: couponDiscountAmount,
        rewardsUsed: rewardsUsedAmount,
        bankSaving: bankSavingAmount,
        payment: payment,
        receiptUrl: receiptUrl || undefined,
        transferRef: transferRef || undefined,
        billing: billing
      }); }).catch(function (err) {
        // Order already has its email and its thank-you page; this is never allowed to interrupt
        // that. But it must leave a trace somewhere, or a dropped order is invisible to everyone
        // until a customer asks where it is (see api/bank-order.js's own failed_bank_orders net,
        // which this same failure may also have missed if it happened before reaching the server).
        console.error('Black Arrow 3D: order did not reach the CRM', orderId, err && err.message);
      });
    } catch (e) { /* never block the order */ }
  }

  // ---- Clear checkout problems (27 Nov 2026) ----
  // A customer whose order does not go through must see WHY, next to the button they pressed:
  // which fields are missing or wrong (also marked red under each field), or what went wrong with
  // the payment option they chose and what to do instead.
  var PAY_PROBLEMS = {
    invalid_billing: ['Please check your first name, last name, mobile number and email address, then try again.', 'يرجى التحقق من الاسم الأول واسم العائلة ورقم الجوال والبريد الإلكتروني، ثم المحاولة مرة أخرى.'],
    payment_not_configured: ['This payment option is not available right now. Please choose another payment method, for example card or bank transfer.', 'وسيلة الدفع هذه غير متاحة حاليًا. يرجى اختيار وسيلة دفع أخرى، مثل البطاقة أو التحويل البنكي.'],
    method_unavailable: ['This payment option is not available right now. Please choose another payment method, for example card or bank transfer.', 'وسيلة الدفع هذه غير متاحة حاليًا. يرجى اختيار وسيلة دفع أخرى، مثل البطاقة أو التحويل البنكي.'],
    gateway_rejected: ['The payment page could not be opened. Please try again in a moment, or choose another payment method.', 'تعذّر فتح صفحة الدفع. يرجى المحاولة بعد قليل أو اختيار وسيلة دفع أخرى.'],
    gateway_unreachable: ['The payment service is not responding. Please try again in a moment, or choose another payment method.', 'خدمة الدفع لا تستجيب حاليًا. يرجى المحاولة بعد قليل أو اختيار وسيلة دفع أخرى.'],
    crm_unavailable: ['We could not start your order just now. Please try again in a moment.', 'تعذّر بدء طلبك الآن. يرجى المحاولة مرة أخرى بعد قليل.'],
    order_store_unavailable: ['We could not start your order just now. Please try again in a moment.', 'تعذّر بدء طلبك الآن. يرجى المحاولة مرة أخرى بعد قليل.'],
    invalid_cart: ['Something in your cart has changed. Please refresh the page and try again.', 'تغيّر شيء في سلتك. يرجى تحديث الصفحة والمحاولة مرة أخرى.'],
    too_many_lines: ['Your cart has too many different items for one order. Please remove some items, or split this into more than one order.', 'سلتك تحتوي على عدد كبير جدًا من المنتجات المختلفة لطلب واحد. يرجى إزالة بعض المنتجات أو تقسيم الطلب إلى أكثر من طلب.'],
    invalid_shipping: ['Please choose a delivery option above.', 'يرجى اختيار طريقة التوصيل في الأعلى.'],
    pay_later_not_available: ['Tabby and Tamara are not available for this order. Please choose card, Apple Pay or bank transfer.', 'تابي وتمارا غير متاحتين لهذا الطلب. يرجى اختيار البطاقة أو Apple Pay أو التحويل البنكي.'],
    amount_out_of_range: ['This order total is outside what Tabby allows. Please choose another payment method.', 'مبلغ الطلب خارج الحد المسموح في تابي. يرجى اختيار وسيلة دفع أخرى.'],
    too_many_orders: ['Too many attempts in a short time. Please wait a few minutes, or message us on WhatsApp.', 'محاولات كثيرة خلال وقت قصير. يرجى الانتظار بضع دقائق أو مراسلتنا عبر واتساب.'],
    network: ['No connection. Please check your internet and try again.', 'لا يوجد اتصال. يرجى التحقق من الإنترنت والمحاولة مرة أخرى.']
  };
  function payProblemText(code) {
    var m = PAY_PROBLEMS[code] || ['The payment could not be started. Please try again or choose another payment method. If it keeps happening, WhatsApp us on 056 022 4715.',
      'تعذّر بدء الدفع. يرجى المحاولة مرة أخرى أو اختيار وسيلة دفع أخرى. إذا تكرر ذلك، راسلنا عبر واتساب على 056 022 4715.'];
    return isAr() ? m[1] : m[0];
  }
  // One note by the Place Order button for problems found before or after pressing it.
  function coProblemEl(form) {
    var el = form.querySelector('[data-b3d-co-problem]');
    if (!el) {
      el = document.createElement('p');
      el.className = 'b3d-checkout__error b3d-co-problem';
      el.setAttribute('data-b3d-co-problem', '');
      el.setAttribute('role', 'alert');
      el.hidden = true;
      var btn = form.querySelector('.b3d-co__submit') || form.querySelector('[type="submit"]');
      if (btn && btn.parentNode) btn.parentNode.insertBefore(el, btn.nextSibling); else form.appendChild(el);
    }
    return el;
  }
  function showCoProblem(form, text, scroll) {
    var el = coProblemEl(form);
    el.textContent = text;
    el.hidden = !text;
    if (text && scroll !== false) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  // The visible name of a field ("First Name", "Phone"...), from its label.
  function coFieldName(el) {
    var lab = el.closest('label');
    if (lab) {
      var spans = [].filter.call(lab.querySelectorAll('span'), function (sp) { return !sp.classList.contains('b3d-field-msg') && sp.offsetParent !== null && sp.textContent.trim(); });
      if (spans.length) return spans[0].textContent.trim();
    }
    return el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || '';
  }
  // Missing / wrong fields: red outline + a short message under each, a list by the button,
  // and the first one brought into view.
  function reportCheckoutFields(form) {
    var bad = [].filter.call(form.elements, function (el) { return el.willValidate && !el.validity.valid && el.offsetParent !== null; });
    if (!bad.length) { form.reportValidity(); return; }
    var names = [];
    bad.forEach(function (el) {
      var why = el.validity.valueMissing ? (isAr() ? 'هذا الحقل مطلوب' : 'This field is required')
        : el.validity.customError ? el.validationMessage
        : el.validity.typeMismatch && el.type === 'email' ? (isAr() ? 'أدخل بريدًا إلكترونيًا صحيحًا، مثل name@gmail.com' : 'Enter a valid email, e.g. name@gmail.com')
        : (el.validationMessage || (isAr() ? 'تحقق من هذا الحقل' : 'Check this field'));
      el.classList.add('b3d-field-bad');
      var lab = el.closest('label') || el.parentNode;
      var msg = lab.querySelector('.b3d-field-msg');
      if (!msg) { msg = document.createElement('span'); msg.className = 'b3d-field-msg'; lab.appendChild(msg); }
      msg.textContent = why;
      if (!el._b3dClear) {
        el._b3dClear = true;
        var clear = function () {
          if (!el.validity.valid) return;
          el.classList.remove('b3d-field-bad');
          var m = (el.closest('label') || el.parentNode).querySelector('.b3d-field-msg');
          if (m) m.remove();
          if (!form.querySelector('.b3d-field-bad')) showCoProblem(form, '', false);
        };
        el.addEventListener('input', clear);
        el.addEventListener('change', clear);
      }
      var n = coFieldName(el);
      if (n && names.indexOf(n) < 0) names.push(n);
    });
    showCoProblem(form, (isAr() ? 'لم يُرسل الطلب بعد. يرجى إكمال: ' : 'Your order has not been placed yet. Please complete: ') + names.join(isAr() ? '، ' : ', '), false);
    bad[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    try { bad[0].focus({ preventScroll: true }); } catch (e) { bad[0].focus(); }
  }

  function startCardPayment(form, btn, errorEl, endpoint, extraBody) {
    var cm = document.querySelector('[data-b3d-coupon-msg]');
    if (appliedCoupon) {
      if (cm) { cm.textContent = 'Online payment does not support coupons yet. Remove the code or pay by bank transfer.'; cm.className = 'b3d-coupon__msg is-err'; }
      return;
    }
    var cart = getCart();
    var items = Object.keys(cart).map(function (id) {
      var parsed = parseLineId(id);
      var product = __b3dProductsById[parsed.productId];
      var item = { productId: parsed.productId, variantIndex: parsed.variantIndex, qty: cart[id] };
      if (product && product.bundlePick) {
        var picks = getBundlePicks(product.id);
        var expectedPickCount = product.bundlePick.min + (parsed.variantIndex || 0);
        if (picks.length === expectedPickCount) {
          item.bundlePicks = picks.map(function (pid) { var bp = __b3dProductsById[pid]; return bp ? L(bp, 'name') : pid; });
        }
      }
      return item;
    });
    var shipping = form.querySelector('input[name="shipping_choice"]:checked');
    var get = function (name) { var el = form.querySelector('[name="' + name + '"]'); return el && !el.disabled ? el.value : ''; };
    var label = btn ? btn.textContent : '';
    if (btn) { btn.textContent = '...'; btn.disabled = true; }
    if (errorEl) errorEl.hidden = true;
    showCoProblem(form, '', false);
    var payload = {
      items: items,
      shipping: shipping ? shipping.value : 'regular',
      lang: document.documentElement.lang === 'ar' ? 'ar' : 'en',
      billing: checkoutBilling(get)
    };
    if (extraBody) { for (var k in extraBody) { payload[k] = extraBody[k]; } }
    // Members: the server checks the account itself and applies their balance
    // (if ticked) and Gold/Platinum free delivery to the real charge.
    payload.useRewards = rewardsDiscount() > 0;
    var tokenP = rewardsState && rewardsState.member && window.BlackArrow3DAuth
      ? window.BlackArrow3DAuth.getAccessToken() : Promise.resolve(null);
    tokenP.then(function (token) {
      if (token) payload.authToken = token;
      return fetch(endpoint || '/api/paymob/create-intention', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.checkoutUrl) {
          var failErr = new Error(data.error || 'failed');
          failErr.item = data.item; failErr.itemId = data.itemId; failErr.variantIndex = data.variantIndex; failErr.max = data.max;
          throw failErr;
        }
        try { sessionStorage.setItem('b3d-tabby-summary', JSON.stringify({ total: data.amount_sar, shipping: (form.querySelector('[data-b3d-shipping-field]') || {}).value || '' })); } catch (e) {}
        // No email is sent here on purpose: a customer who starts checkout but
        // never finishes paying (closes the gateway tab, card declined, abandons
        // Tabby/Tamara) should never generate an order notification. The order
        // is only saved locally (so the confirmed-payment flow below can find it
        // again) and the shop/customer emails only fire from confirmOnlineOrder(),
        // once the gateway has actually confirmed the payment.
        try {
          var fd = new FormData(form);
          var method = (form.querySelector('[data-b3d-order-payment]') || {}).value || 'Online payment';
          var keep = {};
          fd.forEach(function (v, k) { if (k !== 'access_key' && k !== 'botcheck' && typeof v === 'string') keep[k] = v; });
          keep.order_id = data.orderNumber || data.orderRef;
          savePendingOrder({ ref: data.orderRef, orderNumber: data.orderNumber || null, total: data.amount_sar, method: method, gateway: endpoint && endpoint.indexOf('tabby') !== -1 ? 'tabby' : 'paymob', at: Date.now(), fields: keep });
        } catch (e) {}
        window.location.href = data.checkoutUrl;
      });
    }).catch(function (err) {
      var code = err && err.message;
      if (err && err.name === 'TypeError') code = 'network'; // fetch could not reach the site
      // Said by the button they pressed, in plain words, with what to do next.
      if (code === 'tabby_rejected') showCoProblem(form, T('js_tabby_rejected'));
      else if (code === 'not_enough_stock' || code === 'invalid_cart' || code === 'qty_limit') {
        var itemName = err && err.item;
        // Fix the cart right now, from what the server just told us, instead of waiting on a
        // reload to notice: a customer who sees "removed" and "running out of stock" happen
        // at the same moment as the error trusts it more than a vague "please try again".
        // qty_limit is a per-order cap (MAX_QTY in pricing.js), not real stock, so it's capped
        // the same way as not_enough_stock rather than treated as sold out.
        var removed = false;
        if (err && err.itemId) {
          var cart = getCart();
          var lid = lineId(err.itemId, err.variantIndex == null ? null : err.variantIndex);
          if (cart[lid] != null) {
            if ((code === 'not_enough_stock' || code === 'qty_limit') && err.max > 0) { cart[lid] = err.max; }
            else { delete cart[lid]; removed = true; }
            saveCart(cart);
          }
        }
        var msg = itemName
          ? itemName + ' ' + T(removed ? 'js_item_removed_oos' : 'js_item_qty_reduced')
          : T('js_cart_stock_changed');
        showCoProblem(form, msg);
        setTimeout(function () { location.reload(); }, 3500);
      } else showCoProblem(form, payProblemText(code));
      if (btn) { btn.textContent = label; btn.disabled = false; }
    });
  }

  // National Address short code (4 letters + 4 numbers, e.g. RRRD2929) and the building number (any number, e.g. 8 or 7584)
  // number: tidied as typed (capitals, no spaces; English digits) and checked with a clear message.
  function toLatinDigits(v) {
    return String(v || '').replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function initAddressChecks(form) {
    var rules = [
      { name: 'customer_national_address', tidy: function (v) { return toLatinDigits(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }, ok: /^[A-Z]{4}[0-9]{4}$/, msg: 'checkout_national_invalid' },
      { name: 'customer_street', tidy: function (v) { return v.replace(/^\s+/, ''); }, ok: /\S.{5,}/, msg: 'co_street_invalid' }
    ];
    rules.forEach(function (r) {
      var el = form.querySelector('[name="' + r.name + '"]');
      if (!el) return;
      var check = function () {
        if (el.disabled || document.body.classList.contains('b3d-is-bahrain')) { el.setCustomValidity(''); return; }
        var tidy = r.tidy(el.value);
        if (tidy !== el.value) el.value = tidy;
        el.setCustomValidity(!tidy || r.ok.test(tidy) ? '' : T(r.msg));
      };
      el.addEventListener('input', check);
      el.addEventListener('blur', check);
      el._b3dCheck = check;
    });
    // One "Full name" box; the first word and the rest fill the two name fields the payment
    // pages and the CRM expect.
    var full = form.querySelector('[data-b3d-full-name]');
    var first = form.querySelector('[name="customer_first_name"]'), family = form.querySelector('[name="customer_last_name"]');
    if (full) {
      var splitName = function () {
        var words = full.value.trim().split(/\s+/).filter(Boolean);
        first.value = words[0] || '';
        family.value = words.slice(1).join(' ');
        full.setCustomValidity(words.length === 1 ? T('co_full_name_two') : '');
      };
      full.addEventListener('input', splitName);
      full.addEventListener('change', splitName);
      full._b3dSplit = splitName;
    }
    var naBtn = form.querySelector('[data-b3d-na-toggle]');
    if (naBtn) naBtn.addEventListener('click', function () {
      naUnknown = !naUnknown;
      updateOrderTotals();
      var next = form.querySelector('[name="' + (naUnknown ? 'customer_street' : 'customer_national_address') + '"]');
      if (next) next.focus();
    });
    return function () { if (full) full._b3dSplit(); rules.forEach(function (r) { var el = form.querySelector('[name="' + r.name + '"]'); if (el && el._b3dCheck) el._b3dCheck(); }); };
  }

  // ---- Bank transfer receipt (Afzal, 4 Dec 2026) ----
  // Bank Transfer needs a screenshot or PDF of the transfer before Place Order goes through, so the
  // shop knows the customer has paid without checking the bank first. Photos and screenshots are
  // shrunk to a JPEG here (max 2000 px); PDFs up to 3 MB are sent as they are. On Place Order the
  // file is uploaded first (api/bank-order.js, action 'receipt', private storage) and its link goes
  // into the shop's order email (payment_receipt) and the CRM order notes.
  var RECEIPT_PDF_MAX = 3 * 1024 * 1024;
  var receipt = { blob: null, name: '', url: '', thumb: '' };
  function receiptEls() {
    var box = document.querySelector('[data-b3d-receipt]');
    if (!box) return null;
    return {
      box: box,
      input: box.querySelector('[data-b3d-receipt-input]'),
      drop: box.querySelector('[data-b3d-receipt-drop]'),
      file: box.querySelector('[data-b3d-receipt-file]'),
      thumb: box.querySelector('[data-b3d-receipt-thumb]'),
      name: box.querySelector('[data-b3d-receipt-name]'),
      err: box.querySelector('[data-b3d-receipt-err]'),
      ref: box.querySelector('[data-b3d-receipt-ref]'),
      urlField: box.querySelector('[data-b3d-receipt-url]')
    };
  }
  function receiptError(key) {
    var e = receiptEls();
    if (!e || !e.err) return;
    e.err.textContent = key ? T(key) : '';
    e.err.hidden = !key;
  }
  // The receipt's own fields are only sent with a Bank Transfer order.
  function syncReceiptFields() {
    var e = receiptEls();
    if (!e) return;
    var on = currentPayMethod === 'bank';
    if (e.ref) e.ref.disabled = !on;
    if (e.urlField) e.urlField.disabled = !on;
  }
  function resetReceipt() {
    var e = receiptEls();
    if (receipt.thumb) { try { URL.revokeObjectURL(receipt.thumb); } catch (x) {} }
    receipt = { blob: null, name: '', url: '', thumb: '' };
    if (!e) return;
    if (e.input) e.input.value = '';
    if (e.urlField) e.urlField.value = '';
    if (e.thumb) { e.thumb.style.backgroundImage = ''; e.thumb.textContent = ''; }
    if (e.file) e.file.hidden = true;
    if (e.drop) e.drop.hidden = false;
  }
  function shrinkImage(file) {
    return new Promise(function (resolve, reject) {
      var src = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, 2000 / Math.max(w, h));
          if (!w || !h) throw new Error('empty');
          var c = document.createElement('canvas');
          c.width = Math.round(w * s); c.height = Math.round(h * s);
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(src);
          c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('blob')); }, 'image/jpeg', 0.85);
        } catch (err) { URL.revokeObjectURL(src); reject(err); }
      };
      img.onerror = function () { URL.revokeObjectURL(src); reject(new Error('decode')); };
      img.src = src;
    });
  }
  function takeReceipt(file) {
    if (!file) return;
    var e = receiptEls();
    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    var ready;
    if (isPdf) {
      if (file.size > RECEIPT_PDF_MAX) { receiptError('rc_too_big'); return; }
      ready = Promise.resolve(file);
    } else if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name || '')) {
      ready = shrinkImage(file);
    } else {
      receiptError('rc_bad_type');
      return;
    }
    ready.then(function (blob) {
      resetReceipt();
      receiptError('');
      receipt.blob = blob;
      receipt.name = file.name || (isPdf ? 'receipt.pdf' : 'receipt.jpg');
      if (!e) return;
      if (isPdf) { e.thumb.textContent = 'PDF'; }
      else { receipt.thumb = URL.createObjectURL(blob); e.thumb.style.backgroundImage = 'url("' + receipt.thumb + '")'; }
      var kb = blob.size / 1024;
      e.name.textContent = receipt.name + ' · ' + (kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(kb)) + ' KB');
      e.drop.hidden = true;
      e.file.hidden = false;
      showCoProblem(document.getElementById('b3d-checkout-form'), '', false);
    }, function () {
      receiptError('rc_bad_type');
    });
  }
  function initReceipt() {
    var e = receiptEls();
    if (!e || !e.input) return;
    e.input.addEventListener('change', function () { takeReceipt(e.input.files && e.input.files[0]); });
    ['dragenter', 'dragover'].forEach(function (ev) {
      e.drop.addEventListener(ev, function (x) { x.preventDefault(); e.drop.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      e.drop.addEventListener(ev, function (x) { x.preventDefault(); e.drop.classList.remove('is-over'); });
    });
    e.drop.addEventListener('drop', function (x) { takeReceipt(x.dataTransfer && x.dataTransfer.files && x.dataTransfer.files[0]); });
    var change = e.box.querySelector('[data-b3d-receipt-change]');
    if (change) change.addEventListener('click', function () { resetReceipt(); e.input.click(); });
    syncReceiptFields();
  }
  // Uploads the receipt for this order (once; a retry of the same order reuses the link).
  function uploadReceipt(orderId) {
    if (receipt.url && receipt.forOrder === orderId) return Promise.resolve(receipt.url);
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { reject(new Error('read')); };
      r.readAsDataURL(receipt.blob);
    }).then(function (data) {
      return fetch('/api/bank-order/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'receipt', orderId: orderId, data: data })
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok || !d.url) throw new Error('receipt');
        receipt.url = d.url;
        receipt.forOrder = orderId;
        var e = receiptEls();
        if (e && e.urlField) e.urlField.value = d.url;
        return d.url;
      });
    }).catch(function () { throw new Error('receipt'); });
  }

  function initCheckoutSubmit(form) {
    if (!form) return;
    initReceipt();
    // The browser's own check stops the submit before this code runs and shows only a small bubble
    // (easy to miss, and hidden on some iPhones). reportCheckoutFields() says what is wrong instead.
    form.noValidate = true;
    var checkAddress = initAddressChecks(form);
    var successEl = document.getElementById('b3d-checkout-success');
    var errorEl = document.getElementById('b3d-checkout-error');
    var submitBtn = form.querySelector('[type="submit"]');
    // Phones: the total and a Place Order button stay pinned at the bottom of the screen, and slide
    // away while the real Place Order button is on screen.
    var coBar = document.querySelector('[data-b3d-co-bar]');
    if (coBar && submitBtn && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        coBar.classList.toggle('is-away', entries[0].isIntersecting);
      }).observe(submitBtn);
    }
    // Phones: until every required box and a payment method are filled, the bar says "Continue"
    // and jumps to the next thing that is missing; only then does it become "Place Order".
    if (coBar) {
      var coGo = coBar.querySelector('[data-b3d-co-go]');
      var syncCoBar = function () {
        var ready = form.checkValidity() && !!currentPayMethod;
        coBar.classList.toggle('is-ready', ready);
      };
      if (coGo) {
        coGo.addEventListener('click', function () {
          var gateEl = document.querySelector('[data-b3d-checkout-gate]');
          if (gateEl && !gateEl.hidden) return;
          var bad = Array.prototype.filter.call(form.querySelectorAll('input, select, textarea'), function (el) {
            return !el.disabled && el.type !== 'hidden' && !el.closest('[hidden]') && el.offsetParent !== null && !el.checkValidity();
          })[0];
          var target = bad || (!currentPayMethod ? form.querySelector('[data-b3d-step="4"]') : null);
          if (!target) { syncCoBar(); return; }
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (bad) { try { bad.focus({ preventScroll: true }); } catch (e) { bad.focus(); } }
        });
      }
      ['input', 'change', 'click'].forEach(function (ev) { form.addEventListener(ev, function () { setTimeout(syncCoBar, 0); }); });
      syncCoBar();
    }

    // Phones: the order summary above the form folds to one line (Total + Details); the full
    // breakdown is shown once, next to the Place Order button.
    var sumBox = document.querySelector('.b3d-co > [data-b3d-cart-summary]');
    if (sumBox && !sumBox.querySelector('[data-b3d-sum-toggle]')) {
      var sumBtn = document.createElement('button');
      sumBtn.type = 'button';
      sumBtn.className = 'b3d-sum-toggle';
      sumBtn.setAttribute('data-b3d-sum-toggle', '');
      var setSumLabel = function () {
        var open = !sumBox.classList.contains('is-folded');
        sumBtn.setAttribute('aria-expanded', String(open));
        sumBtn.textContent = isAr() ? (open ? 'إخفاء التفاصيل' : 'عرض التفاصيل') : (open ? 'Hide details' : 'Show details');
      };
      sumBtn.addEventListener('click', function () { sumBox.classList.toggle('is-folded'); setSumLabel(); });
      sumBox.appendChild(sumBtn);
      sumBox.classList.add('is-folded');
      setSumLabel();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      checkAddress();
      if (!form.checkValidity()) { reportCheckoutFields(form); return; }
      if (!currentPayMethod) {
        var payRequired = form.querySelector('[data-b3d-pay-required]');
        showCoProblem(form, isAr() ? 'لم يُرسل الطلب بعد. يرجى اختيار طريقة الدفع في الأعلى.' : 'Your order has not been placed yet. Please choose a payment method above.', false);
        if (payRequired) {
          payRequired.hidden = false;
          var pmList = form.querySelector('.b3d-payment-methods') || payRequired;
          pmList.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }
      if (bahrainPayBlocked()) {
        syncBahrainPayments(true);
        var bnote = document.querySelector('[data-b3d-bahrain-pay-note]');
        if (bnote) bnote.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var payField = form.querySelector('[data-b3d-order-payment]');
      if (payField && payField.value === 'Card (Paymob)') { startCardPayment(form, submitBtn, errorEl); return; }
      if (payField && payField.value === 'Tabby (Pay in 4)') { startCardPayment(form, submitBtn, errorEl, '/api/tabby/create-session'); return; }
      if (payField && payField.value === 'Apple Pay (Paymob)') { startCardPayment(form, submitBtn, errorEl, '/api/paymob/create-intention', { channel: 'applepay' }); return; }
      if (payField && payField.value === 'Tamara (Pay Later)') { startCardPayment(form, submitBtn, errorEl, '/api/paymob/create-intention', { channel: 'tamara' }); return; }
      var needsReceipt = currentPayMethod === 'bank' && !!receiptEls();
      if (needsReceipt && !receipt.blob) {
        showCoProblem(form, T('rc_missing'), false);
        receiptError('rc_missing');
        var rbox = receiptEls().box;
        rbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      var label = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.textContent = '...'; submitBtn.disabled = true; }
      if (errorEl) errorEl.hidden = true;
      if (successEl) successEl.hidden = true;

      // A retry after a failed send keeps the same order id, so rewards
      // balance already spent on it is reused instead of spent twice.
      var orderIdP = rewardsState && rewardsState.redeemed
        ? Promise.resolve(rewardsState.redeemed.orderId) : nextOrderId();
      var orderId = null;
      orderIdP.then(function (id) {
        orderId = id;
        var orderIdField = form.querySelector('[data-b3d-order-id]');
        if (orderIdField) orderIdField.value = orderId;
        // The receipt goes up first, before any coupon or rewards are spent on this order.
        return needsReceipt ? uploadReceipt(orderId) : null;
      }).then(function () {
        return redeemAppliedCoupon();
      }).then(function (r) {
        if (!r.ok) {
          appliedCoupon = null;
          try { sessionStorage.removeItem(COUPON_KEY); } catch (e) {}
          updateOrderTotals();
          var cm = document.querySelector('[data-b3d-coupon-msg]');
          if (cm) { cm.textContent = T('coupon_gone'); cm.className = 'b3d-coupon__msg is-err'; }
          throw new Error('coupon');
        }
        var wanted = rewardsDiscount();
        if (!wanted || rewardsState.redeemed) return null;
        return window.BlackArrow3DRewards.redeemForOrder(orderId, wanted).then(function (used) {
          rewardsState.redeemed = { orderId: orderId, used: used };
          updateOrderTotals();
        }, function () {
          rewardsState.use = false;
          updateOrderTotals();
          var cm = document.querySelector('[data-b3d-coupon-msg]');
          if (cm) {
            cm.textContent = isAr()
              ? 'تعذّر استخدام رصيد المكافآت الآن، فأزلناه من الطلب. راجع المجموع ثم أرسل الطلب مرة أخرى.'
              : 'Your rewards balance could not be used just now, so it was removed from this order. Check the total and place the order again.';
            cm.className = 'b3d-coupon__msg is-err';
          }
          throw new Error('coupon');
        });
      }).then(function () {
        return fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || data.success === false) throw new Error(data.message || 'failed');
          sendBankOrderToCrm(form, orderId);
          var mailCfg = window.BLACK_ARROW_EMAILJS_CONFIG;
          var mailOn = !!(mailCfg && mailCfg.publicKey && mailCfg.serviceId && mailCfg.templateId);
          showThankYou(form, mailOn);
          sendCustomerConfirmation(form);
          saveCart({});
          resetReceipt();
          if (rewardsState && rewardsState.redeemed) {
            rewardsState.member.balance = Math.max(0, rewardsState.member.balance - rewardsState.redeemed.used);
            rewardsState.redeemed = null;
          }
        });
      }).catch(function (err) {
        if (err && err.message === 'receipt') {
          receiptError('rc_upload_failed');
          showCoProblem(form, T('rc_upload_failed'));
          return;
        }
        if (errorEl && !(err && err.message === 'coupon')) errorEl.hidden = false;
      }).then(function () {
        if (submitBtn) { submitBtn.textContent = label; submitBtn.disabled = false; }
      });
    });
  }

  // ---- Staff only: turn this cart into a CRM invoice (Afzal, 8 Dec 2026) ----
  // For customers who did not order on the website: staff fill the cart like a customer, then
  // "Make CRM invoice" opens CRM > BAV 3D Accounting > Invoices > New invoice with these lines.
  // Shown only to an account the database lists as staff (is_review_admin); nothing is sent anywhere,
  // the cart travels in the CRM link and the CRM still needs its own sign-in.
  var CRM_INVOICE_URL = 'https://crm.blackarrowksa.com/';
  var lastStaffCart = null;
  var staffState = null; // null = not checked yet, true / false
  function b64url(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Called from the checkout sign-in watcher (initCheckoutAuth) with the signed-in user or null.
  function setStaffUser(user) {
    var summaryEl = document.querySelector('[data-b3d-cart-summary]');
    var auth = window.BlackArrow3DAuth;
    if (!user || !auth || !auth.reviewAdminInfo) { staffState = false; renderStaffInvoiceButton(summaryEl); return; }
    auth.reviewAdminInfo().then(function (info) { staffState = !!(info && info.isAdmin); renderStaffInvoiceButton(summaryEl); });
  }
  var STAFF_CUST_KEY = 'b3d_staff_invoice_customer';
  function staffCustomer() {
    try { return JSON.parse(sessionStorage.getItem(STAFF_CUST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function staffInvoiceHref() {
    var c = staffCustomer();
    var data = Object.assign({}, lastStaffCart);
    var n = (c.n || '').trim(), m = (c.m || '').trim(), e = (c.e || '').trim();
    if (m) data.c = { n: n.slice(0, 120), m: m.slice(0, 30), e: e.slice(0, 120) };
    return CRM_INVOICE_URL + '?webcart=' + b64url(JSON.stringify(data)) + '#bav-3d-accounting/orders';
  }

  function renderStaffInvoiceButton(summaryEl) {
    if (!summaryEl) return;
    var box = summaryEl.querySelector('[data-b3d-staff-invoice]');
    var show = staffState === true && lastStaffCart && lastStaffCart.lines.length;
    if (!show) { if (box) box.hidden = true; return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'b3d-staff-invoice';
      box.setAttribute('data-b3d-staff-invoice', '');
      box.innerHTML = '<span class="b3d-staff-invoice__tag">Staff only</span>' +
        '<label>Customer name<input type="text" id="b3d-staff-cust-name" data-k="n" autocomplete="off" maxlength="120"></label>' +
        '<label>Mobile<input type="tel" id="b3d-staff-cust-mobile" data-k="m" autocomplete="off" maxlength="30" placeholder="05xxxxxxxx"></label>' +
        '<label><span>Email <em>(optional)</em></span><input type="email" id="b3d-staff-cust-email" data-k="e" autocomplete="off" maxlength="120"></label>' +
        '<a class="btn btn-outline b3d-staff-invoice__btn" target="_blank" rel="noopener">Make CRM invoice →</a>' +
        '<small>Opens a new invoice in the CRM with these items, prices and customer. A new mobile number is saved as a new customer.</small>';
      summaryEl.appendChild(box);
      var saved = staffCustomer();
      Array.prototype.forEach.call(box.querySelectorAll('input[data-k]'), function (inp) {
        inp.value = saved[inp.getAttribute('data-k')] || '';
        inp.addEventListener('input', function () {
          var c = staffCustomer();
          c[inp.getAttribute('data-k')] = inp.value;
          try { sessionStorage.setItem(STAFF_CUST_KEY, JSON.stringify(c)); } catch (e) {}
          box.querySelector('a').href = staffInvoiceHref();
        });
      });
    }
    box.hidden = false;
    box.querySelector('a').href = staffInvoiceHref();
  }

  function renderCartPage(listEl, summaryEl, emptyEl) {
    fetchProducts().then(function (products) {
      // Already trimmed by fetchProducts() itself; re-read in case it changed something.
      var cart = getCart();
      var ids = Object.keys(cart);
      if (ids.length === 0) {
        listEl.hidden = true;
        summaryEl.hidden = true;
        // Emptied because the order went through: the thank-you message stands alone.
        emptyEl.hidden = !!document.querySelector('[data-b3d-thanks]:not([hidden]):not(.is-failed)');
        var coEmpty = document.querySelector('[data-b3d-co]');
        if (coEmpty) coEmpty.hidden = true;
        return;
      }
      emptyEl.hidden = true;
      listEl.hidden = false;
      summaryEl.hidden = false;
      var coShow = document.querySelector('[data-b3d-co]');
      if (coShow) coShow.hidden = false;

      var byId = {};
      products.forEach(function (p) { byId[p.id] = p; });
      var offer = cartOffer(cart, byId);

      var subtotal = 0;
      var artworkSubtotal = 0;
      var filamentSubtotal = 0;
      lastCashbackLines = [];
      var summaryLines = [];
      var hasPreorder = false;
      var noPayLater = false;
      var staffLines = [];
      listEl.innerHTML = ids.map(function (id) {
        var parsed = parseLineId(id);
        var p = byId[parsed.productId];
        if (!p) return '';
        var variant = parsed.variantIndex != null && p.variants ? p.variants[parsed.variantIndex] : null;
        var qty = cart[id];
        var unit = variant ? variant.price : ((p.onSale && p.salePrice != null) ? p.salePrice : p.price);
        var baseUnit = unit;
        var off = offerOffFor(offer, p, unit);
        var freeN = offer.gift.used[id] || 0;
        var paidN = qty - freeN;
        if (!paidN) off = 0;
        unit = Math.round((unit - off) * 100) / 100;
        offer.saved += off * paidN;
        var lineTotal = Math.round(unit * paidN * 100) / 100;
        subtotal += lineTotal;
        if (p.category === '3D Artwork') artworkSubtotal += lineTotal;
        if (p.category === 'Filament') filamentSubtotal += lineTotal;
        lastCashbackLines.push({ kind: cashbackKind(p), amount: lineTotal, qty: qty });
        if (p.preorder) hasPreorder = true;
        if (p.noPayLater) noPayLater = true;
        var displayName = L(p, 'name') + (variant ? ' — ' + LVariant(variant) : '');
        var bundleLineHtml = '';
        var pickNames = null;
        if (p.bundlePick) {
          var picks = getBundlePicks(p.id);
          var expectedCount = p.bundlePick.min + (parsed.variantIndex || 0);
          if (picks.length === expectedCount) {
            pickNames = picks.map(function (pid) { var bp = byId[pid]; return bp ? L(bp, 'name') : pid; });
            bundleLineHtml = '<div class="b3d-cart-item__bundle">' + pickNames.join(', ') + '</div>';
          } else {
            bundleLineHtml = '<div class="b3d-cart-item__bundle b3d-cart-item__bundle--warn">' + T('js_cart_bundle_missing') + '</div>';
          }
          bundleLineHtml += '<a class="b3d-cart-item__bundle-edit" href="' + productUrl(p) + '">' + T('js_cart_bundle_edit') + '</a>';
        }
        summaryLines.push({ p: p, variant: variant ? LVariant(variant) : '', qty: qty, total: lineTotal, picks: pickNames });
        // Staff "Make CRM invoice": the same lines at the price this cart charges (offer price per unit,
        // A1 Combo gift spools as their own 0 SAR line). English names, like the CRM catalog.
        var staffBase = { s: p.id, n: p.name, l: variant ? (variant.label || '') : '' };
        if (pickNames) staffBase.x = getBundlePicks(p.id).map(function (pid) { var bp = byId[pid]; return bp ? bp.name : pid; }).join(', ');
        if (paidN) staffLines.push(Object.assign({ q: paidN, p: unit }, staffBase));
        if (freeN) staffLines.push(Object.assign({ q: freeN, p: 0, g: 1 }, staffBase));
        var giftNote = freeN ? '<div class="b3d-cart-item__gift">' + GIFT_ICON + (isAr()
          ? (freeN === qty ? 'هدية مجانية مع ' : freeN + ' مجانًا كهدية مع ') + giftNames(offer.gift, 'shortAr')
          : (freeN === qty ? 'Free gift with your ' : freeN + ' free with your ') + giftNames(offer.gift, 'short')) + '</div>' : '';
        return '' +
          '<div class="b3d-cart-item" data-line-id="' + id + '">' +
            '<div class="b3d-cart-item__visual">' + visual(p, variant && variant.image) + '</div>' +
            '<div>' +
              '<div class="b3d-cart-item__name">' + displayName + '</div>' +
              giftNote +
              (off ? '<div class="b3d-cart-item__offer">' + offerName(offer.kind) + ': ' + money(unit, p.currency) + (isAr() ? ' للبكرة' : ' each') + '</div>' : '') +
              '<div class="b3d-cart-item__cat">' + categoryLabel(p.category) + (p.preorder ? ' · <span class="b3d-cart-item__preorder">' + T('js_pre_order') + '</span>' : '') + '</div>' +
              bundleLineHtml +
              '<button class="b3d-cart-item__remove" data-remove-id="' + id + '">' + T('js_remove') + '</button>' +
            '</div>' +
            '<div class="b3d-qty-wrap"><div class="b3d-qty">' +
              '<button data-qty-btn="minus" data-id="' + id + '" aria-label="' + T('js_qty_decrease') + '">−</button>' +
              '<input type="text" readonly value="' + qty + '" data-qty-val="' + id + '" aria-label="' + T('js_qty_label') + '">' +
              '<button data-qty-btn="plus" data-id="' + id + '" aria-label="' + T('js_qty_increase') + '"' + (maxQtyOf(id) != null && qty >= maxQtyOf(id) ? ' disabled' : '') + '>+</button>' +
            '</div>' +
            (maxQtyOf(id) != null && qty >= maxQtyOf(id) ? '<small class="b3d-qty__limit">' + T('js_only_n_in_stock').replace('{n}', maxQtyOf(id)) + '</small>' : '')+ '</div>' +
            '<div class="b3d-cart-item__price">' + (off || freeN ? '<s class="b3d-cart-item__was">' + money(baseUnit * qty, p.currency) + '</s>' : '') + (freeN && !paidN ? '<span class="b3d-cart-item__free">' + (isAr() ? 'مجانًا' : 'FREE') + '</span>' : money(lineTotal, p.currency)) + '</div>' +
          '</div>';
      }).join('');

      subtotal = Math.round(subtotal * 100) / 100;
      summaryEl.querySelector('[data-cart-subtotal]').innerHTML = money(subtotal, 'SAR');
      offer.saved = Math.round(offer.saved * 100) / 100;
      lastOffer = offer;
      renderOfferBar(listEl, offer);
      renderGiftPicker(listEl, offer.gift, byId, function () { renderCartPage(listEl, summaryEl, emptyEl); });

      var preorderNotice = document.querySelector('[data-b3d-preorder-notice]');
      if (preorderNotice) preorderNotice.hidden = !hasPreorder;
      syncRestrictedPayments(noPayLater);

      var crosssell = document.querySelector('[data-b3d-cart-crosssell]');
      if (crosssell) {
        var inCartIds = ids.map(function (id) { return parseLineId(id).productId; });
        var hasPrinter = inCartIds.some(function (pid) { var p = byId[pid]; return p && p.category === '3D Printers'; });
        if (hasPrinter) {
          // Afzal, 15 Dec 2026: a printer buyer prints their own artwork, so suggest what
          // the printer needs: filament first (one spool per brand, the printer's own brand
          // first), plus up to 2 parts that fit the printers in the cart.
          var cartPrinters = inCartIds.map(function (pid) { return byId[pid]; })
            .filter(function (p) { return p && p.category === '3D Printers'; });
          var buyable = function (p) {
            return p.available !== false && !p.comingSoon && !p.preorder && inCartIds.indexOf(p.id) === -1;
          };
          var parts = products.filter(function (p) {
            return p.category === 'Accessories' && buyable(p) && currentPrice(p) <= 400 &&
              (p.compatibility || []).some(function (c) {
                return cartPrinters.some(function (pr) { return (pr.name || '').indexOf(c) === 0; });
              });
          }).slice(0, 2);
          var brandOrder = ['KINGROON', 'eSUN', 'SUNLU', 'Bambu Lab'];
          var printerBrands = cartPrinters.map(function (pr) { return pr.brand; });
          var rankBrand = function (b) {
            if (printerBrands.indexOf(b) !== -1) return -1;
            var i = brandOrder.indexOf(b); return i === -1 ? 50 : i;
          };
          var spools = products.filter(function (p) { return p.category === 'Filament' && buyable(p) && !isTpuProduct(p); })
            .sort(function (x, y) { return rankBrand(x.brand) - rankBrand(y.brand); });
          var seenBrand = {}, firstPass = [], rest = [];
          spools.forEach(function (p) { if (seenBrand[p.brand]) rest.push(p); else { seenBrand[p.brand] = 1; firstPass.push(p); } });
          var picks = firstPass.concat(rest).slice(0, 4 - parts.length).concat(parts);
          if (picks.length) {
            var crosssellGrid = crosssell.querySelector('[data-b3d-cart-crosssell-grid]');
            renderGrid(picks, crosssellGrid);
            if (!crosssellGrid._b3dBound) {
              crosssellGrid._b3dBound = true;
              crosssellGrid.addEventListener('click', function (e) {
                if (e.target.closest && e.target.closest('[data-card-add]')) {
                  setTimeout(function () { renderCartPage(listEl, summaryEl, emptyEl); }, 50);
                }
              });
            }
            crosssell.hidden = false;
          } else {
            crosssell.hidden = true;
          }
        } else {
          crosssell.hidden = true;
        }
      }

      lastSubtotal = subtotal;
      lastArtworkSubtotal = artworkSubtotal;
      lastFilamentSubtotal = Math.round(filamentSubtotal * 100) / 100;
      lastStaffCart = { v: 1, lines: staffLines, offer: offer.kind && offer.saved ? { kind: offer.kind, saved: offer.saved } : null, gift: offer.gift.total ? { spools: offer.gift.total, saved: Math.round(offer.gift.saved * 100) / 100 } : null };
      renderStaffInvoiceButton(summaryEl);
      // Free Regular delivery with any 3D printer in the order (same rule as api/_lib/pricing.js).
      var hasPrinter = Object.keys(cart).some(function (id) { var pp = __b3dProductsById[parseLineId(id).productId]; return !!pp && pp.category === '3D Printers'; });
      lastFreeShipping = hasPrinter || artworkSubtotal >= FREE_SHIP_ARTWORK_MIN || subtotal >= FREE_SHIP_PRINTER_MIN || memberFreeDelivery();
      updateFreeShippingUi(artworkSubtotal, subtotal);
      lastOrderSummaryText = groupedSummary(summaryLines, function (p) { return L(p, 'name'); })
        + (offer.gift.total ? '\nGift: ' + offer.gift.total + ' x 1 kg eSUN filament free with the ' + giftNames(offer.gift, 'label') + ', saved ' + sarNum(offer.gift.saved) + ' SAR, already in the prices above' : '')
        + (offer.kind && offer.saved ? '\nOffer: ' + ({ printer: 'Printer Starter Deal', pro: 'Pro Pack', maker: 'Maker Pack', starter: 'Starter Pack' })[offer.kind] + ' (' + (offer.kind === 'printer' ? offer.spools : offer.packSpools) + ' filament spools), saved ' + sarNum(offer.saved) + ' SAR, already in the prices above' : '')
        + '\nTotal: ' + subtotal.toLocaleString('en-US') + ' SAR';
      if (summaryEl._recheckCoupon) summaryEl._recheckCoupon(); else updateOrderTotals();

      listEl.querySelectorAll('[data-remove-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          removeFromCart(btn.getAttribute('data-remove-id'));
          renderCartPage(listEl, summaryEl, emptyEl);
        });
      });
      listEl.querySelectorAll('[data-qty-btn]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-id');
          var current = getCart()[id] || 0;
          var next = btn.getAttribute('data-qty-btn') === 'plus' ? current + 1 : current - 1;
          setQty(id, next);
          renderCartPage(listEl, summaryEl, emptyEl);
        });
      });
    });
  }

  function initPaymentMethods(root) {
    if (!root) return;
    // Apple Pay is only offered where the device can actually use it.
    var applePayBtn = root.querySelector('[data-b3d-applepay]');
    if (applePayBtn) {
      try { applePayBtn.hidden = !(window.ApplePaySession && window.ApplePaySession.canMakePayments()); } catch (e) { applePayBtn.hidden = true; }
    }
    var methods = root.querySelectorAll('[data-pm]');
    function select(el) {
      if (el.hasAttribute('disabled')) return;
      methods.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
      el.setAttribute('aria-pressed', 'true');
      var method = el.getAttribute('data-pm');
      root.querySelectorAll('[data-pm-detail]').forEach(function (d) {
        d.hidden = d.getAttribute('data-pm-detail') !== method;
      });
      updateCheckoutFields(method);
    }
    // After a customer picks a method, take them straight to the next step instead of leaving
    // them on the method list: the Delivery Details form (Bank Transfer: its bank-details box, which
    // holds the IBAN, with the form right below it). The target lands just under the sticky header.
    // On mouse/keyboard devices the first empty field is focused too; on touch devices it isn't,
    // so the on-screen keyboard doesn't jump up over the form.
    function goToNextStep(method) {
      var target = (method === 'bank' && root.querySelector('[data-pm-detail="bank"]:not([hidden])')) ||
        root.querySelector('[data-b3d-checkout]:not([hidden]) [data-i18n="checkout_h4"]') ||
        root.querySelector('[data-b3d-checkout]:not([hidden])');
      if (!target) return;
      var header = document.querySelector('header');
      var offset = (header && getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().height : 0) + 12;
      var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try { window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, top)); }
      if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        var first = root.querySelector('#b3d-checkout-form input:not([type="hidden"]):not([type="checkbox"]):not([disabled]):not([readonly])');
        var fields = root.querySelectorAll('#b3d-checkout-form input:not([type="hidden"]):not([type="checkbox"]):not([disabled]):not([readonly])');
        for (var i = 0; i < fields.length; i++) { if (!fields[i].value && fields[i].offsetParent) { first = fields[i]; break; } }
        if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }, reduce ? 0 : 450);
      }
    }
    methods.forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.hasAttribute('disabled')) return;
        select(el);
      });
    });
    // Bank Transfer is the only method now, so there's no real "choice" to
    // make — pre-select it instead of hiding the checkout form behind an
    // extra click.
    if (methods.length === 1) select(methods[0]);
  }

  /* ---------------- Product detail ---------------- */

  function absUrl(path) {
    if (!path) return '';
    return path.indexOf('http') === 0 ? path : 'https://www.blackarrowksa.com' + path;
  }

  function updateProductSeo(p) {
    var name = L(p, 'name');
    var desc = L(p, 'shortDesc') || L(p, 'description') || '';
    var img = primaryImage(p) || '';
    var pageUrl = 'https://www.blackarrowksa.com' + productUrl(p);

    // Pre-rendered product pages already carry a keyword-rich title/description; only fill them in on the generic template.
    var generic = document.title.indexOf('Product') === 0;
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && generic) metaDesc.setAttribute('content', desc);

    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && generic) ogTitle.setAttribute('content', name + ' — Black Arrow 3D');
    var ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && generic) ogDesc.setAttribute('content', desc);
    var ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', pageUrl);
    var ogImg = document.querySelector('meta[property="og:image"]');
    if (ogImg && img) ogImg.setAttribute('content', absUrl(img));

    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', pageUrl);

    var priceValue = currentPrice(p);
    // Unused printers and filament: 7 days; everything else: defects / wrong item / shipping damage within 3 days.
    var sevenDay = p.category === '3D Printers' || p.category === 'Filament';
    var returnPolicy = {
      '@type': 'MerchantReturnPolicy',
      'applicableCountry': 'SA',
      'returnPolicyCategory': 'https://schema.org/MerchantReturnFiniteReturnWindow',
      'merchantReturnDays': sevenDay ? 7 : 3,
      'merchantReturnLink': 'https://www.blackarrowksa.com/3d/returns/',
      'returnMethod': 'https://schema.org/ReturnByMail',
      'returnFees': sevenDay ? 'https://schema.org/ReturnFeesCustomerResponsibility' : 'https://schema.org/FreeReturn'
    };
    var stockUrl = function (unavailable) {
      return unavailable ? 'https://schema.org/OutOfStock' : (p.preorder ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock');
    };
    function shipOption(label, price, lo, hi) {
      return {
        '@type': 'OfferShippingDetails',
        'shippingLabel': label,
        'shippingRate': { '@type': 'MonetaryAmount', 'value': price, 'currency': 'SAR' },
        'shippingDestination': { '@type': 'DefinedRegion', 'addressCountry': 'SA' },
        'deliveryTime': { '@type': 'ShippingDeliveryTime', 'handlingTime': { '@type': 'QuantitativeValue', 'minValue': 0, 'maxValue': 1, 'unitCode': 'DAY' }, 'transitTime': { '@type': 'QuantitativeValue', 'minValue': lo, 'maxValue': hi, 'unitCode': 'DAY' } }
      };
    }
    var shippingDetails = [shipOption('Standard shipping', 30, 4, 6), shipOption('Fast shipping', 50, 2, 3)];
    var offers = (p.variants && p.variants.length)
      ? p.variants.map(function (v) {
          return {
            '@type': 'Offer',
            'price': v.price,
            'priceCurrency': p.currency || 'SAR',
            'availability': stockUrl(v.available === false),
            'itemCondition': 'https://schema.org/NewCondition',
            'url': pageUrl,
            'hasMerchantReturnPolicy': returnPolicy,
            'shippingDetails': shippingDetails
          };
        })
      : {
          '@type': 'Offer',
          'price': priceValue,
          'priceCurrency': p.currency || 'SAR',
          'availability': stockUrl(p.available === false),
          'itemCondition': 'https://schema.org/NewCondition',
          'url': pageUrl,
          'hasMerchantReturnPolicy': returnPolicy,
          'shippingDetails': shippingDetails
        };

    // Pre-built product pages already carry the full Product + breadcrumb JSON-LD; a second copy made
    // Search Console list every product twice (Dec 2026).
    if (document.querySelector('script[data-b3d-static-ld]')) return;
    var jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      'name': name,
      'description': desc,
      'url': pageUrl,
      'sku': p.sku || p.id,
      'brand': { '@type': 'Brand', 'name': p.brand || 'Black Arrow 3D' },
      'image': (p.images || []).map(absUrl),
      'offers': offers
    };

    var breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Black Arrow Venture', 'item': 'https://www.blackarrowksa.com/' },
        { '@type': 'ListItem', 'position': 2, 'name': 'Black Arrow 3D', 'item': 'https://www.blackarrowksa.com/3d/' },
        { '@type': 'ListItem', 'position': 3, 'name': 'Shop', 'item': 'https://www.blackarrowksa.com/3d/shop/' },
        { '@type': 'ListItem', 'position': 4, 'name': name, 'item': pageUrl }
      ]
    };

    var script = document.getElementById('pd-jsonld-product');
    if (!script) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = 'pd-jsonld-product';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);

    var bscript = document.getElementById('pd-jsonld-breadcrumb');
    if (!bscript) {
      bscript = document.createElement('script');
      bscript.type = 'application/ld+json';
      bscript.id = 'pd-jsonld-breadcrumb';
      document.head.appendChild(bscript);
    }
    bscript.textContent = JSON.stringify(breadcrumbLd);
  }

  function openImageZoom(src, name) {
    var overlay = document.querySelector('[data-b3d-zoom-overlay]');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'b3d-zoom-overlay';
      overlay.setAttribute('data-b3d-zoom-overlay', '');
      overlay.hidden = true;
      overlay.innerHTML = '<button type="button" class="b3d-zoom-overlay__close" aria-label="Close">&times;</button><img alt="">';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('.b3d-zoom-overlay__close')) closeImageZoom();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !overlay.hidden) closeImageZoom();
      });
    }
    overlay.querySelector('img').src = src;
    overlay.querySelector('img').alt = name || '';
    overlay.hidden = false;
  }

  function closeImageZoom() {
    var overlay = document.querySelector('[data-b3d-zoom-overlay]');
    if (overlay) overlay.hidden = true;
  }

  function renderProductDetail(container) {
    var slug = new URLSearchParams(location.search).get('slug');
    if (!slug) {
      var pathMatch = location.pathname.match(/\/product\/([^\/]+)\/?$/);
      if (pathMatch) slug = decodeURIComponent(pathMatch[1]);
    }
    fetchProducts().then(function (products) {
      var p = products.filter(function (x) { return x.id === slug; })[0];
      if (!p) {
        container.innerHTML = '<div class="b3d-empty"><h2 style="color:#fff;">' + T('js_product_not_found') + '</h2><p>' + T('js_product_not_found_desc') + ' <a href="/3d/shop/" style="color:var(--clr-accent);">' + T('js_back_to_shop') + '</a></p></div>';
        return;
      }
      updateProductSeo(p);
      if (document.title.indexOf('Product') === 0) document.title = L(p, 'name') + ' — Black Arrow 3D';
      var crumbEl = document.querySelector('[data-b3d-crumb]');
      if (crumbEl) crumbEl.textContent = L(p, 'name');
      var specsHtml = LSpecs(p).map(function (row) {
        return '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>';
      }).join('');
      var compatList = LCompat(p);
      var compatHtml = compatList.length
        ? '<div class="b3d-pd__compat"><h2>' + T('js_compatibility_heading') + '</h2><ul>' + compatList.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul></div>'
        : '';
      var images = (p.images && p.images.length) ? p.images : (p.image ? [p.image] : []);
      var heroImg = p.cardImage || firstAvailableVariantImage(p) || (images.length ? images[0] : null);
      var thumbsHtml = images.length > 1
        ? '<div class="b3d-pd__thumbs">' + images.map(function (src, i) {
            var thumbLabel = T('js_view_image') + ' ' + (i + 1) + ' — ' + L(p, 'name');
            return '<button class="b3d-pd__thumb' + (src === heroImg ? ' is-active' : '') + '" data-thumb-src="' + src + '" aria-label="' + thumbLabel + '"><img src="' + thumbSrc(src) + '" alt="' + thumbLabel + '" loading="lazy" decoding="async" width="80" height="80"></button>';
          }).join('') + '</div>'
        : '';
      var pdAvailable = p.available !== false;
      var heroSet = heroImg ? imgSrcset(heroImg) : '', heroDim = imgSize(heroImg);
      var mainVisual = heroImg ? '<img src="' + heroImg + '"' + (heroSet ? ' srcset="' + heroSet + '" sizes="(max-width: 860px) 92vw, 560px"' : '') +
        (heroDim ? ' width="' + heroDim[0] + '" height="' + heroDim[1] + '"' : '') + ' fetchpriority="high" decoding="async" alt="' + L(p, 'name') + '" data-pd-main-img>' : '<div class="b3d-card__visual-placeholder">' + T('js_product_image') + '</div>';

      var hasVariants = !!(p.variants && p.variants.length);
      var hasSwatches = hasVariants && p.variants.some(function (v) { return !!v.swatch; });
      var firstOk = hasVariants ? p.variants.findIndex(function (v) { return v.available !== false && isBaseVariant(p, v); }) : 0;
      if (firstOk < 0) firstOk = 0;
      var selectedVariant = firstOk;
      var initV = hasVariants ? p.variants[firstOk] : null;
      var hasOptions = hasVariants && !!baseOption(p);
      var optionList = [];
      if (hasOptions) p.variants.forEach(function (v) { if (v.option && optionList.indexOf(v.option) < 0) optionList.push(v.option); });
      var variantSelectorHtml = hasVariants
        ? (hasSwatches ? '<div class="b3d-pd__swatch-label" data-pd-swatch-label style="color:rgba(255,255,255,.75);font-size:.85rem;margin:0 0 8px;">' + LVariant(initV) + '</div>' : '') +
          '<div class="b3d-pd__variants' + (hasSwatches ? ' b3d-pd__swatches' : '') + '" data-pd-variants style="display:flex;gap:' + (hasSwatches ? '10px' : '8px') + ';flex-wrap:wrap;margin-bottom:20px;align-items:center;">' +
            p.variants.map(function (v, i) {
              if (hasOptions && !isBaseVariant(p, v)) return '';
              if (v.swatch) {
                return '<button type="button" class="b3d-swatch' + (v.available === false ? ' is-unavailable' : '') + '" data-variant-idx="' + i + '"' + (v.color ? ' data-color="' + v.color + '"' : '') + ' aria-pressed="' + (i === firstOk) + '" title="' + LVariant(v) + (v.available === false ? ' (' + outText(p) + ')' : '') + '" data-name="' + LVariant(v).replace(/"/g, '&quot;') + '" style="background:' + v.swatch + ';"></button>';
              }
              var pOut = v.available === false;
              return '<button type="button" class="b3d-quick-pill' + (pOut ? ' is-out' : '') + '" data-variant-idx="' + i + '" aria-pressed="' + (i === firstOk) + '">' + LVariant(v) + (pOut ? ' (' + T('js_out_of_stock') + ')' : '') + '</button>';
            }).join('') +
          '</div>' +
          (hasOptions ? '<div class="b3d-pd__variants" data-pd-options role="group" aria-label="' + T('js_options') + '" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;align-items:center;">' +
            optionList.map(function (o) {
              var v = p.variants.filter(function (x) { return x.option === o && x.color === initV.color; })[0];
              var i = p.variants.indexOf(v);
              var out = !v || v.available === false;
              return '<button type="button" class="b3d-quick-pill' + (out ? ' is-out' : '') + '" data-pd-option="' + o + '" data-variant-idx="' + i + '" aria-pressed="' + (o === initV.option) + '">' +
                (v ? LOption(v) : o) + (out ? ' (' + outText(p) + ')' : '') + '</button>';
            }).join('') + '</div>' : '')
        : '';
      // Combo-builder products pick their tier by how many items are added
      // below, not from the raw variant pills — the tiers are still real
      // variants underneath (for trusted, correct checkout pricing).
      if (p.bundlePick) variantSelectorHtml = '';
      function buyState(v) {
        var out = !pdAvailable || !!(v && v.available === false);
        var pre = p.preorder || !!(v && v.preorder && !out);
        return { disabled: out && !p.preorder, label: pre ? T('js_pre_order') : (out ? outText(p) : T('js_add_to_cart')) };
      }
      var initBuy = buyState(initV);

      var bundleItems = p.bundlePick ? p.bundlePick.fromIds.map(function (id) {
        return products.filter(function (x) { return x.id === id; })[0];
      }).filter(Boolean) : [];
      var bundleMin = p.bundlePick ? p.bundlePick.min : 0;
      var bundleMax = p.bundlePick ? (bundleMin + p.variants.length - 1) : 0;
      var bundleSelected = p.bundlePick ? getBundlePicks(p.id).filter(function (id) {
        return bundleItems.some(function (b) { return b.id === id; });
      }).slice(0, bundleMax) : [];
      function bundleTierPrice(count) {
        return p.variants[Math.max(0, Math.min(count, bundleMax) - bundleMin)].price;
      }
      function bundleSeparateTotal(ids) {
        return ids.reduce(function (sum, id) {
          var it = bundleItems.filter(function (b) { return b.id === id; })[0];
          return sum + (it ? currentPrice(it) : 0);
        }, 0);
      }
      function bundlePriceRowHtml(selectedIds) {
        if (selectedIds.length < bundleMin) return '';
        var comboPrice = bundleTierPrice(selectedIds.length);
        var separate = bundleSeparateTotal(selectedIds);
        var save = separate - comboPrice;
        return '<div class="b3d-bundle-pick__price-row" data-bundle-price-row>' +
          '<span>' + T('js_bundle_pick_you_pay') + ' <b>' + money(comboPrice, p.currency) + '</b></span>' +
          (save > 0 ? '<span class="b3d-bundle-pick__save">' + T('js_bundle_pick_save') + ' ' + money(save, p.currency) + '</span>' : '') +
          '</div>';
      }
      if (p.bundlePick && bundleSelected.length >= bundleMin) {
        selectedVariant = bundleSelected.length - bundleMin;
        initV = p.variants[selectedVariant];
      }
      var bundlePickHtml = p.bundlePick
        ? '<div class="b3d-bundle-pick" data-bundle-pick>' +
            '<h2>' + T('js_bundle_pick_title') + ' <span class="b3d-bundle-pick__count" data-bundle-count>' + bundleSelected.length + ' ' + T('js_bundle_pick_selected') + '</span></h2>' +
            '<p class="b3d-bundle-pick__hint">' + T('js_bundle_pick_hint') + '</p>' +
            '<div class="b3d-bundle-pick__grid">' +
              bundleItems.map(function (b) {
                var isSel = bundleSelected.indexOf(b.id) !== -1;
                var img = primaryImage(b);
                return '<button type="button" class="b3d-bundle-pick__item' + (isSel ? ' is-selected' : '') + '" data-bundle-item="' + b.id + '" aria-pressed="' + isSel + '">' +
                  (img ? '<img src="' + img + '" alt="" loading="lazy">' : '') +
                  '<span class="b3d-bundle-pick__name">' + L(b, 'name') + '</span>' +
                  '<span class="b3d-bundle-pick__check" aria-hidden="true">&#10003;</span>' +
                '</button>';
              }).join('') +
            '</div>' +
            '<div data-bundle-price-row-wrap>' + bundlePriceRowHtml(bundleSelected) + '</div>' +
          '</div>'
        : '';
      /* Out of stock right now? (whole product, or the option currently picked) */
      function selectionOut() {
        if (p.preorder || p.bundlePick) return false;
        return !pdAvailable || !!(hasVariants && p.variants[selectedVariant] && p.variants[selectedVariant].available === false);
      }

      /* Back-in-stock alert: shown only while the current selection is out of stock. */
      var restockHtml = p.bundlePick ? '' :
        '<div class="b3d-restock" data-restock' + (selectionOut() ? '' : ' hidden') + '>' +
          '<button type="button" class="b3d-restock__open" data-restock-open>' + ico('bell') + T(p.comingSoon ? 'js_restock_btn_soon' : 'js_restock_btn') + '</button>' +
          '<form class="b3d-restock__form" data-restock-form hidden novalidate>' +
            '<label for="b3d-restock-contact">' + T(p.comingSoon ? 'js_restock_title_soon' : 'js_restock_title') + '</label>' +
            '<div class="b3d-restock__row">' +
              '<input id="b3d-restock-contact" type="text" inputmode="email" autocomplete="email" maxlength="80" placeholder="' + T('js_restock_placeholder') + '">' +
              '<button type="submit" class="btn btn-primary">' + T('js_restock_submit') + '</button>' +
            '</div>' +
            '<p class="b3d-restock__msg" data-restock-msg role="status"></p>' +
          '</form>' +
        '</div>';

      /* Frequently bought together: ids (or "id::variantIndex") listed in p.boughtTogether.
         Anything out of stock is left out automatically. */
      var fbtItems = p.bundlePick ? [] : (p.boughtTogether || []).map(function (ref) {
        var parts = String(ref).split('::');
        var bp = products.filter(function (x) { return x.id === parts[0]; })[0];
        if (!bp || bp.available === false || bp.bundlePick) return null;
        var vi = null;
        if (bp.variants && bp.variants.length) {
          vi = parts.length > 1 ? parseInt(parts[1], 10) : bp.variants.findIndex(function (v) { return v.available !== false; });
          if (vi < 0 || !bp.variants[vi] || bp.variants[vi].available === false) return null;
        }
        return { p: bp, vi: vi, price: vi == null ? currentPrice(bp) : bp.variants[vi].price };
      }).filter(Boolean).slice(0, 3);
      function mainPrice() { return hasVariants ? p.variants[selectedVariant].price : currentPrice(p); }
      var fbtHtml = fbtItems.length ?
        '<div class="b3d-fbt" data-fbt>' +
          '<h2>' + T('js_fbt_title') + '</h2>' +
          '<ul class="b3d-fbt__list">' +
            '<li><label class="b3d-fbt__item"><input type="checkbox" data-fbt-main' + (selectionOut() ? ' disabled' : ' checked') + '>' +
              (primaryImage(p) ? '<img src="' + thumbSrc(primaryImage(p)) + '" alt="" loading="lazy" width="56" height="56">' : '') +
              '<span class="b3d-fbt__name"><small>' + T('js_fbt_this') + '</small>' + L(p, 'name') + '</span>' +
              '<span class="b3d-fbt__price" data-fbt-main-price>' + money(mainPrice(), p.currency) + '</span></label></li>' +
            fbtItems.map(function (it, i) {
              var img = (it.vi != null && it.p.variants[it.vi].image) || primaryImage(it.p);
              return '<li><label class="b3d-fbt__item"><input type="checkbox" data-fbt-idx="' + i + '" checked>' +
                (img ? '<img src="' + thumbSrc(img) + '" alt="" loading="lazy" width="56" height="56">' : '') +
                '<span class="b3d-fbt__name"><a href="' + productUrl(it.p) + '">' + L(it.p, 'name') + '</a>' +
                (it.vi != null ? '<small>' + LVariant(it.p.variants[it.vi]) + '</small>' : '') + '</span>' +
                '<span class="b3d-fbt__price">' + money(it.price, it.p.currency) + '</span></label></li>';
            }).join('') +
          '</ul>' +
          '<div class="b3d-fbt__foot"><span>' + T('js_fbt_total') + ': <b data-fbt-total></b></span>' +
            '<button type="button" class="btn btn-primary" data-fbt-add>' + T('js_fbt_add') + '</button></div>' +
        '</div>' : '';

      var initialPriceHtml = hasVariants
        ? variantPriceHtml(initV, p)
        : priceBlock(p);
      var initialSaveHtml = hasVariants
        ? (initV.oldPrice ? saveAmountHtml(initV.oldPrice, initV.price, p.currency) : '')
        : ((p.onSale && p.salePrice != null) ? saveAmountHtml(p.price, p.salePrice, p.currency) : '');

      // Quantity, Add to Cart, Buy now and WhatsApp sit right under the price and options on
      // ordinary products (audit 13 Dec 2026: on phones they used to come after the whole
      // description). Bundle-pick products keep them after the picker, which must be filled first.
      var pdActionsHtml = '' +
          '<div class="b3d-pd__actions">' +
            '<div class="b3d-qty">' +
              '<button type="button" data-pd-qty="minus" aria-label="' + T('js_qty_decrease') + '">−</button>' +
              '<input type="text" readonly value="1" data-pd-qty-val aria-label="' + T('js_qty_label') + '">' +
              '<button type="button" data-pd-qty="plus" aria-label="' + T('js_qty_increase') + '">+</button>' +
            '</div>' +
            '<button class="btn btn-primary b3d-pd__buy" data-pd-add ' + ((p.bundlePick ? bundleSelected.length < bundleMin : initBuy.disabled) ? 'disabled' : '') + '>' + (p.bundlePick ? T('js_add_to_cart') : initBuy.label) + '</button>' +
            (p.preorder || p.bundlePick ? '' : '<button type="button" class="btn b3d-pd__buynow" data-pd-buynow' + (initBuy.disabled ? ' hidden' : '') + '>' + T('js_buy_now') + '</button>') +
          '</div>' +
          (p.bundlePick ? '<p class="b3d-bundle-pick__disabled-hint" data-bundle-hint' + (bundleSelected.length >= bundleMin ? ' hidden' : '') + '>' + T('js_bundle_pick_disabled_hint') + '</p>' : '') +
          restockHtml +
          '<a class="b3d-pd__wa" data-pd-wa href="' + waHref(p, hasVariants ? initV : null) + '" target="_blank" rel="noopener noreferrer">' + WA_ICON + '<span>' + waLabel(p) + '</span></a>' +
          '<div class="b3d-pd__contact-actions">' +
            '<a href="/3d/cart/">' + T('js_view_cart') + '</a>' +
            (p.category === '3D Artwork' ? '' : '<button type="button" data-pd-compare="' + p.id + '">' + T('js_compare_btn') + '</button>') +
          '</div>';

      container.innerHTML = '' +
        '<div>' +
          '<div class="b3d-pd__visual' + (p.category === '3D Artwork' ? ' b3d-pd__visual--art' : '') + '" data-pd-zoom>' +
            badgesHtml(p, hasVariants ? initV : null) +
            mainVisual +
            spoolBadgeHtml(p, hasVariants ? initV : null) +
          '</div>' +
          thumbsHtml +
        '</div>' +
        '<div>' +
          '<div class="b3d-pd__cat">' + (p.brand ? (BRAND_PAGES[p.brand]
            ? '<a href="' + (isArPage() ? '/3d/ar' : '/3d') + '/brands/' + BRAND_PAGES[p.brand] + '/" style="color:inherit">' + p.brand + '</a>' : p.brand) + ' &middot; ' : '') + categoryLabel(p.category) + '</div>' +
          '<h1 class="b3d-pd__title">' + L(p, 'name') + '</h1>' +
          '<a class="b3d-pd__rating" href="#b3d-pd-reviews" data-pd-rating hidden></a>' +
          '<div class="b3d-pd__price-row"><div class="b3d-pd__price" data-pd-price>' + initialPriceHtml + '</div><span data-pd-save>' + initialSaveHtml + '</span></div>' + vatNoteHtml(p) +
          '<div class="b3d-pd__top"><div class="b3d-pd__extras">' +
          productCashbackHtml(p, hasVariants ? initV.price : currentPrice(p)) +
          '<div data-pd-bnpl>' + (selectionOut() ? '' : bnplHtml(hasVariants ? initV.price : currentPrice(p), p.currency, p.category, p)) + '</div>' +
          '<div data-pd-offer>' + offerBoxHtml(p, hasVariants ? initV.price : currentPrice(p)) + '</div>' +
          '</div><div class="b3d-pd__buybox">' + variantSelectorHtml +
          (p.bundlePick ? '' : pdActionsHtml) + '</div></div>' +
          trustRowHtml(p) +
          '<div data-pd-eta>' + (p.preorder ? preorderEtaHtml(p) : selectionOut() ? '' : etaHtml(p)) + '</div>' +
          '<p class="b3d-pd__desc">' + (L(p, 'description') || '') + '</p>' +
          featuresHtml(p) +
          kitBoxHtml(p) +
          kitUpsellHtml(p, products) +
          bundlePickHtml +
          (p.bundlePick ? pdActionsHtml : '') +
          videosHtml(p) +
          (specsHtml ? '<div class="b3d-pd__specs"><h2>' + T('js_specs_heading') + '</h2><table class="b3d-spec-table"><tbody>' + specsHtml + '</tbody></table></div>' : '') +
          inTheBoxHtml(p) +
          fbtHtml +
          compatHtml +
          (L(p, 'warranty') ? '<div class="b3d-pd__warranty"><h2>' + T('js_warranty_heading') + '</h2><p>' + L(p, 'warranty') + '</p></div>' : '') +
          guidesHtml(p) +
          productFaqHtml(p) +
          '<div class="b3d-pd__shipreturn">' +
            '<div><strong>' + T('js_shipping_heading') + '</strong><p>' + T('js_shipping_desc') + '</p></div>' +
            '<div><strong>' + T('js_returns_heading') + '</strong><p>' + T('js_returns_desc_prefix') + ' <a href="/3d/returns/">' + T('footer_returns') + '</a> ' + T('js_returns_desc_suffix') + '</p></div>' +
          '</div>' +
        '</div>';

      // Phones: sold-out colours wait behind a "Show sold-out colours" button (the CSS hides them).
      var swatchBox = container.querySelector('.b3d-pd__swatches');
      var soldBtn = null;
      function syncSold() {
        if (!swatchBox) return;
        var all = swatchBox.querySelectorAll('[data-variant-idx]').length;
        var sold = swatchBox.querySelectorAll('.is-unavailable').length;
        var fold = sold > 0 && sold < all;
        swatchBox.classList.toggle('has-sold', fold);
        if (!soldBtn) {
          soldBtn = document.createElement('button');
          soldBtn.type = 'button';
          soldBtn.className = 'b3d-sold-toggle';
          soldBtn.addEventListener('click', function () { swatchBox.classList.toggle('is-all'); syncSold(); });
          swatchBox.appendChild(soldBtn);
        }
        soldBtn.hidden = !fold;
        soldBtn.setAttribute('aria-expanded', String(swatchBox.classList.contains('is-all')));
        soldBtn.textContent = T(swatchBox.classList.contains('is-all') ? 'js_sold_hide' : 'js_sold_show').replace('{n}', sold);
      }
      syncSold();

      // Phones: swipe the main photo left/right to move through the photos (the strip becomes dots).
      var pdVisual = container.querySelector('.b3d-pd__visual');
      var thumbList = Array.prototype.slice.call(container.querySelectorAll('[data-thumb-src]'));
      if (pdVisual && thumbList.length > 1) {
        var sx = null, sy = null;
        pdVisual.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
        pdVisual.addEventListener('touchend', function (e) {
          if (sx === null) return;
          var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
          if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          var cur = thumbList.findIndex(function (b) { return b.classList.contains('is-active'); });
          var rtl = document.documentElement.dir === 'rtl';
          var step = (dx < 0) !== rtl ? 1 : -1;
          var next = thumbList[(Math.max(cur, 0) + step + thumbList.length) % thumbList.length];
          next.click();
        }, { passive: true });
      }
      container.querySelectorAll('[data-thumb-src]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          container.querySelectorAll('[data-thumb-src]').forEach(function (b) { b.classList.remove('is-active'); });
          btn.classList.add('is-active');
          // A colour photo picks that colour too, so the photo and the chosen colour never disagree.
          var src = btn.getAttribute('data-thumb-src');
          var sw = Array.prototype.filter.call(container.querySelectorAll('.b3d-swatch[data-variant-idx]'), function (s) {
            var vv = p.variants && p.variants[+s.getAttribute('data-variant-idx')]; return vv && vv.image === src;
          })[0];
          if (sw && sw.getAttribute('aria-pressed') !== 'true') sw.click();
          var mainImg = container.querySelector('[data-pd-main-img]');
          if (mainImg) setMainImg(mainImg, btn.getAttribute('data-thumb-src'));
        });
      });

      var zoomTarget = container.querySelector('[data-pd-zoom]');
      var mainImgEl = container.querySelector('[data-pd-main-img]');
      // near-square or wide artwork (marketing renders with text) is shown whole instead of cropped to the 4:5 frame
      var fitFrame = function () {
        if (mainImgEl && mainImgEl.naturalHeight) mainImgEl.parentNode.classList.toggle('is-wide', mainImgEl.naturalWidth / mainImgEl.naturalHeight > 0.85);
      };
      if (mainImgEl) { mainImgEl.addEventListener('load', fitFrame); fitFrame(); }
      if (zoomTarget && mainImgEl) {
        zoomTarget.classList.add('is-zoomable');
        zoomTarget.setAttribute('role', 'button');
        zoomTarget.setAttribute('tabindex', '0');
        // Name comes from the content (stock badge + photo alt) plus this hidden hint, so the
        // spoken name always contains the visible text.
        if (!zoomTarget.querySelector('.sr-only')) zoomTarget.insertAdjacentHTML('beforeend', '<span class="sr-only">' + T('js_zoom_image') + '</span>');
        var openZoom = function () { openImageZoom(mainImgEl.src, L(p, 'name')); };
        zoomTarget.addEventListener('click', openZoom);
        zoomTarget.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openZoom(); }
        });
      }

      var qtyInput = container.querySelector('[data-pd-qty-val]');
      // How many more of the chosen option can go in the cart (null = no limit).
      var roomLeft = function () {
        var id = hasVariants ? lineId(p.id, selectedVariant) : p.id;
        var max = maxQtyOf(id);
        return max == null ? null : Math.max(0, max - (getCart()[id] || 0));
      };
      var qtyNote = document.createElement('small');
      qtyNote.className = 'b3d-qty__limit';
      qtyNote.setAttribute('role', 'status');
      qtyNote.hidden = true;
      if (qtyInput && qtyInput.parentNode) qtyInput.parentNode.parentNode.insertBefore(qtyNote, qtyInput.parentNode.nextSibling);
      var syncQtyLimit = function () {
        if (!qtyInput) return;
        var room = roomLeft();
        var current = parseInt(qtyInput.value, 10) || 1;
        if (room != null && current > Math.max(1, room)) qtyInput.value = Math.max(1, room);
        var max = maxQtyOf(hasVariants ? lineId(p.id, selectedVariant) : p.id);
        // Every unit is already in the cart: say so, or the buttons look broken.
        var full = room === 0 && max > 0;
        qtyNote.hidden = !max || (max > 5 && !full); // 0 in stock: the button already says Out of Stock
        qtyNote.textContent = max == null ? '' : T(!full ? 'js_only_n_in_stock' : max === 1 ? 'js_card_one_in_cart' : 'js_card_all_in_cart').replace(/\{n\}/g, max);
      };
      container.querySelectorAll('[data-pd-qty]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var current = parseInt(qtyInput.value, 10) || 1;
          var room = roomLeft();
          var next = btn.getAttribute('data-pd-qty') === 'plus' ? current + 1 : Math.max(1, current - 1);
          if (room === 0) {
            next = 1;
            syncQtyLimit();
          } else if (room != null && next > room) {
            next = room;
            qtyNote.textContent = T('js_only_n_in_stock').replace('{n}', maxQtyOf(hasVariants ? lineId(p.id, selectedVariant) : p.id));
            qtyNote.hidden = false;
          }
          qtyInput.value = next;
        });
      });
      syncQtyLimit();
      // Back from the cart page: the cart may have changed.
      window.addEventListener('pageshow', function (e) { if (e.persisted) syncQtyLimit(); });
      // Colour dots and option pills point at the variant for (that colour, current option)
      // and (current colour, that option); re-pointed after every pick.
      function syncOptions() {
        if (!hasOptions) return;
        var cur = p.variants[selectedVariant];
        var find = function (color, option) {
          for (var k = 0; k < p.variants.length; k++) { if (p.variants[k].color === color && p.variants[k].option === option) return k; }
          return -1;
        };
        container.querySelectorAll('[data-color]').forEach(function (b) {
          var k = find(b.getAttribute('data-color'), cur.option);
          if (k < 0) k = find(b.getAttribute('data-color'), optionList[0]);
          b.setAttribute('data-variant-idx', k);
          b.setAttribute('aria-pressed', String(b.getAttribute('data-color') === cur.color));
          b.classList.toggle('is-unavailable', p.variants[k].available === false);
        });
        container.querySelectorAll('[data-pd-option]').forEach(function (b) {
          var o = b.getAttribute('data-pd-option'), k = find(cur.color, o), v = p.variants[k];
          var out = !v || v.available === false;
          b.setAttribute('data-variant-idx', k);
          b.setAttribute('aria-pressed', String(o === cur.option));
          b.classList.toggle('is-out', out);
          b.textContent = (v ? LOption(v) : o) + (out ? ' (' + outText(p) + ')' : '');
        });
      }
      if (hasVariants) {
        container.querySelectorAll('[data-variant-idx]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            container.querySelectorAll('[data-variant-idx]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
            btn.setAttribute('aria-pressed', 'true');
            selectedVariant = parseInt(btn.getAttribute('data-variant-idx'), 10);
            if (selectedVariant < 0) return;
            syncOptions();
            syncSold();
            syncQtyLimit();
            var v = p.variants[selectedVariant];
            container.querySelector('[data-pd-price]').innerHTML = variantPriceHtml(v, p);
            var saveEl = container.querySelector('[data-pd-save]');
            if (saveEl) saveEl.innerHTML = v.oldPrice ? saveAmountHtml(v.oldPrice, v.price, p.currency) : '';
            var cbEl = container.querySelector('[data-pd-cashback]');
            if (cbEl) cbEl.outerHTML = productCashbackHtml(p, v.price);
            var swatchLabel = container.querySelector('[data-pd-swatch-label]');
            if (swatchLabel) swatchLabel.textContent = LVariant(v) + (v.available === false ? ' (' + outText(p) + ')' : '');
            var buyBtn = container.querySelector('[data-pd-add]');
            if (buyBtn) { var bs = buyState(v); buyBtn.disabled = bs.disabled; setLabel(buyBtn, bs.label); }
            refreshStockUi();
            syncSpoolBadge(container, p, v);
            if (v.image) {
              var mainImg = container.querySelector('[data-pd-main-img]');
              if (mainImg) setMainImg(mainImg, v.image);
              container.querySelectorAll('[data-thumb-src]').forEach(function (t) {
                t.classList.toggle('is-active', t.getAttribute('data-thumb-src') === v.image);
              });
            }
          });
        });
      }

      if (p.bundlePick) {
        var picked = bundleSelected.slice();
        var countEl = container.querySelector('[data-bundle-count]');
        var hintEl = container.querySelector('[data-bundle-hint]');
        var priceRowWrap = container.querySelector('[data-bundle-price-row-wrap]');
        var addBtnEl = container.querySelector('[data-pd-add]');
        var pdPriceEl = container.querySelector('[data-pd-price]');
        function refreshBundleUi() {
          if (countEl) countEl.textContent = picked.length + ' ' + T('js_bundle_pick_selected');
          var ok = picked.length >= bundleMin;
          if (addBtnEl) addBtnEl.disabled = !ok;
          if (hintEl) hintEl.hidden = ok;
          if (priceRowWrap) priceRowWrap.innerHTML = bundlePriceRowHtml(picked);
          if (ok) {
            selectedVariant = picked.length - bundleMin;
            if (pdPriceEl) pdPriceEl.innerHTML = variantPriceHtml(p.variants[selectedVariant], p);
            var bnplWrapB = container.querySelector('[data-pd-bnpl]');
            if (bnplWrapB) bnplWrapB.innerHTML = bnplHtml(p.variants[selectedVariant].price, p.currency, p.category, p);
          }
        }
        container.querySelectorAll('[data-bundle-item]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-bundle-item');
            var idx = picked.indexOf(id);
            if (idx !== -1) {
              picked.splice(idx, 1);
              btn.classList.remove('is-selected');
              btn.setAttribute('aria-pressed', 'false');
            } else {
              if (picked.length >= bundleMax) return;
              picked.push(id);
              btn.classList.add('is-selected');
              btn.setAttribute('aria-pressed', 'true');
            }
            refreshBundleUi();
          });
        });
      }

      /* --- restock alert + bought-together: keep in step with the selected option --- */
      var restockEl = container.querySelector('[data-restock]');
      var fbtEl = container.querySelector('[data-fbt]');
      function refreshFbt() {
        if (!fbtEl) return;
        var mainBox = fbtEl.querySelector('[data-fbt-main]');
        var out = selectionOut();
        if (out) mainBox.checked = false;
        else if (mainBox.disabled) mainBox.checked = true;   // back in stock option picked: include it again
        mainBox.disabled = out;
        fbtEl.querySelector('[data-fbt-main-price]').innerHTML = money(mainPrice(), p.currency);
        var total = mainBox.checked ? mainPrice() : 0, any = mainBox.checked;
        fbtEl.querySelectorAll('[data-fbt-idx]').forEach(function (box) {
          if (box.checked) { total += fbtItems[+box.getAttribute('data-fbt-idx')].price; any = true; }
        });
        fbtEl.querySelector('[data-fbt-total]').innerHTML = money(Math.round(total * 100) / 100, p.currency);
        fbtEl.querySelector('[data-fbt-add]').disabled = !any;
      }
      function refreshStockUi() {
        syncStockBadge(container.querySelector('.b3d-pd__visual'), p, hasVariants ? p.variants[selectedVariant] : null);
        if (restockEl) restockEl.hidden = !selectionOut();
        var etaWrap = container.querySelector('[data-pd-eta]');
        if (etaWrap) etaWrap.innerHTML = p.preorder ? preorderEtaHtml(p) : selectionOut() ? '' : etaHtml(p);
        var waBtn = container.querySelector('[data-pd-wa]');
        if (waBtn && hasVariants) waBtn.href = waHref(p, p.variants[selectedVariant]);
        var bnplWrap = container.querySelector('[data-pd-bnpl]');
        if (bnplWrap) bnplWrap.innerHTML = selectionOut() ? '' : bnplHtml(mainPrice(), p.currency, p.category, p);
        var offerWrap = container.querySelector('[data-pd-offer]');
        if (offerWrap) offerWrap.innerHTML = offerBoxHtml(p, mainPrice());
        refreshFbt();
      }
      if (fbtEl) {
        fbtEl.addEventListener('change', refreshFbt);
        var fbtAdd = fbtEl.querySelector('[data-fbt-add]');
        fbtAdd.addEventListener('click', function () {
          if (fbtEl.querySelector('[data-fbt-main]').checked) addToCart(hasVariants ? lineId(p.id, selectedVariant) : p.id, 1);
          fbtEl.querySelectorAll('[data-fbt-idx]').forEach(function (box) {
            if (!box.checked) return;
            var it = fbtItems[+box.getAttribute('data-fbt-idx')];
            addToCart(lineId(it.p.id, it.vi), 1);
          });
          fbtAdd.textContent = T('js_fbt_added');
          setTimeout(function () { fbtAdd.textContent = T('js_fbt_add'); }, 1500);
        });
        refreshFbt();
      }
      if (restockEl) {
        var rsForm = restockEl.querySelector('[data-restock-form]');
        var rsMsg = restockEl.querySelector('[data-restock-msg]');
        restockEl.querySelector('[data-restock-open]').addEventListener('click', function () {
          rsForm.hidden = false;
          this.hidden = true;
          rsForm.querySelector('input').focus();
        });
        rsForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var contact = normalizeContact(rsForm.querySelector('input').value);
          if (!contact) { rsMsg.textContent = T('js_restock_invalid'); return; }
          var variantLabel = hasVariants ? (p.variants[selectedVariant].label || '') : '';
          var btn = rsForm.querySelector('button');
          btn.disabled = true;
          submitRestockAlert(p.id, variantLabel, contact).then(function (ok) {
            if (ok) {
              rsForm.innerHTML = '<p class="b3d-restock__msg is-done">' + T(p.comingSoon ? 'js_restock_done_soon' : 'js_restock_done') + '</p>';
              if (window.dataLayer) window.dataLayer.push({ event: 'restock_alert', item_id: p.id });
              return;
            }
            // Service not set up / offline: hand the request over on WhatsApp instead.
            var text = 'Hello! Please notify me when ' + p.name + (variantLabel ? ' (' + variantLabel + ')' : '') + ' is back in stock. My contact: ' + contact;
            rsMsg.innerHTML = '<a class="btn btn-outline" href="https://wa.me/966560224715?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener noreferrer">' + T('js_ask_whatsapp') + '</a>';
            btn.disabled = false;
          });
        });
      }

      paintRatingBadge(container);
      document.addEventListener('b3d:reviews', function () { paintRatingBadge(container); });

      var addBtn = container.querySelector('[data-pd-add]');
      initStickyAtc(container, p, addBtn);
      if (addBtn) {
        // "Buy now" makes sure the chosen quantity is in the cart, then opens the cart. Units already
        // there count, so it still works when the cart holds all the stock, and pressing it twice
        // does not order twice. It is hidden whenever the Add to Cart button is disabled.
        var buyNowBtn = container.querySelector('[data-pd-buynow]');
        if (buyNowBtn) {
          buyNowBtn.addEventListener('click', function () {
            if (addBtn.disabled) return;
            var id = hasVariants ? lineId(p.id, selectedVariant) : p.id;
            var missing = (parseInt(qtyInput.value, 10) || 1) - (getCart()[id] || 0);
            if (missing > 0) addToCart(id, missing);
            if (getCart()[id]) location.href = '/3d/cart/';
            else syncQtyLimit();
          });
          // Shown only when the item can be bought: a second grey button next to "Out of stock" is noise.
          new MutationObserver(function () { buyNowBtn.hidden = addBtn.disabled; })
            .observe(addBtn, { attributes: true, attributeFilter: ['disabled'] });
        }
        addBtn.addEventListener('click', function () {
          if (addBtn.disabled) return;
          if (p.bundlePick) {
            if (picked.length < bundleMin) return;
            setBundlePicks(p.id, picked);
          }
          var cartId = hasVariants ? lineId(p.id, selectedVariant) : p.id;
          var asked = parseInt(qtyInput.value, 10) || 1;
          var added = addToCart(cartId, asked);
          syncQtyLimit();
          if (added < asked) {
            // Stock ran out: say how many there are instead of "Added".
            flashLabel(addBtn, T('js_only_n_in_stock').replace('{n}', maxQtyOf(cartId)), 2200);
            if (!added || !p.preorder) return;
          }
          if (p.preorder) {
            location.href = '/3d/cart/';
            return;
          }
          flashLabel(addBtn, T('js_added'), 1200);
        });
      }
      var compareBtn = container.querySelector('[data-pd-compare]');
      if (compareBtn) {
        compareBtn.addEventListener('click', function () {
          toggleCompare(p.id);
          compareBtn.textContent = getCompareList().indexOf(p.id) !== -1 ? T('js_added_to_compare') : T('js_compare_btn');
        });
      }

      phoneProduct(container);
      renderRelated(container, products, p);
    });
  }

  /* Restock alerts: a Saudi mobile (05…, 5…, 9665…, +9665…) becomes 9665XXXXXXXX; emails are kept as typed. */
  function normalizeContact(raw) {
    var v = String(raw || '').trim();
    if (v.indexOf('@') !== -1) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? v.toLowerCase() : null;
    var d = v.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); });
    if (/^009665\d{8}$/.test(d)) d = d.slice(2);
    if (/^05\d{8}$/.test(d)) d = '966' + d.slice(1);
    if (/^5\d{8}$/.test(d)) d = '966' + d;
    return /^9665\d{8}$/.test(d) ? d : null;
  }

  function submitRestockAlert(productId, variant, contact) {
    var cfg = window.BLACK_ARROW_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return Promise.resolve(false);
    return fetch(cfg.url + '/rest/v1/rpc/submit_restock_alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
      body: JSON.stringify({ p_product_id: productId, p_variant: variant, p_contact: contact, p_lang: isAr() ? 'ar' : 'en' })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return !!(j && j.ok); })
      .catch(function () { return false; });
  }

  /* Store rating next to the product title, from the approved customer
     reviews that 3d-reviews.js loads (it fires "b3d:reviews" when ready). */
  function paintRatingBadge(container) {
    var el = container.querySelector('[data-pd-rating]');
    var st = window.__b3dReviewStats;
    if (!el || !st || !st.count) return;
    var full = Math.round(st.avg);
    // Labelled "Store rating": these are reviews of our service, not of this one product.
    el.innerHTML = '<span class="b3d-pd__rating-label">' + T('js_store_rating') + '</span> <span class="b3d-pd__stars" aria-hidden="true">' + '★★★★★'.slice(0, full) + '<span>' + '★★★★★'.slice(full) + '</span></span>' +
      '<b>' + st.avg.toFixed(1) + '</b> · ' + st.count + ' ' + T('js_rating_reviews');
    el.hidden = false;
  }

  function renderRelated(container, products, current) {
    var related = products.filter(function (p) {
      return p.id !== current.id && (p.category === current.category || p.brand === current.brand);
    }).slice(0, 4);
    var host = document.querySelector('[data-b3d-related]');
    if (!host) return;
    if (!related.length) { host.innerHTML = ''; return; }
    host.innerHTML = '<h2 class="b3d-related__title">' + T('js_related_products') + '</h2><div class="b3d-grid">' +
      related.map(productCard).join('') + '</div>';
    updateCartBadges();
    host.querySelectorAll('[data-add-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addToCart(btn.getAttribute('data-add-id'), 1);
        btn.textContent = T('js_added');
      });
    });
  }

  /* ---------------- Homepage: "Which printer is right for you?" ----------------
     Curated persona -> product mapping. The persona copy is editorial judgment
     grounded in each product's own real specs/price (see 3d-i18n.js picker_why_*
     for the reasoning), not a claim about anything not already in the catalog
     data. Product names/prices are pulled live from fetchProducts() so this
     never drifts out of sync if pricing changes. */
  /* Reduced to the 4 clearest, non-overlapping use cases (was 7 — an
     uneven second row that repeated most of the catalog already shown
     elsewhere on the homepage). A "Compare All 3D Printers" link below
     covers visitors who want the full lineup side by side. */
  var PRINTER_PICKER = [
    { id: 'bambu-lab-a1-mini', tagKey: 'picker_tag_1', whyKey: 'picker_why_1' },
    { id: 'creality-sparkx-i7', tagKey: 'picker_tag_2', whyKey: 'picker_why_2' },
    { id: 'bambu-lab-a2l', tagKey: 'picker_tag_4', whyKey: 'picker_why_4' },
    { id: 'bambu-lab-h2c-combo', tagKey: 'picker_tag_7', whyKey: 'picker_why_7' }
  ];

  function renderPrinterPicker(container) {
    if (!container) return;
    fetchProducts().then(function (products) {
      var byId = {};
      products.forEach(function (p) { byId[p.id] = p; });
      var matched = PRINTER_PICKER.map(function (item) { return byId[item.id]; }).filter(Boolean);
      container.innerHTML = PRINTER_PICKER.map(function (item) {
        var p = byId[item.id];
        if (!p) return '';
        var img = primaryImage(p);
        return '' +
          '<div class="b3d-picker-card">' +
            (img ? '<div class="b3d-picker-card__visual"><img src="' + img + '"' + (imgSrcset(img) ? ' srcset="' + imgSrcset(img) + '" sizes="(max-width: 700px) 90vw, 340px"' : '') + ' alt="' + L(p, 'name') + '" loading="lazy" width="300" height="300"></div>' : '') +
            '<div class="b3d-picker-card__body">' +
              '<span class="b3d-picker-card__tag">' + T(item.tagKey) + '</span>' +
              '<h3>' + L(p, 'name') + '</h3>' +
              '<p>' + T(item.whyKey) + '</p>' +
              '<div class="b3d-picker-card__meta">' + priceBlock(p) + '</div>' +
              '<a href="' + productUrl(p) + '" class="btn btn-outline">' + T('js_view_product') + '</a>' +
            '</div>' +
          '</div>';
      }).join('');
      injectItemListSeo(matched, 'home-jsonld-picker', 'Which Printer Is Right for You?');

      var compareAllBtn = document.querySelector('[data-b3d-compare-all]');
      if (compareAllBtn) {
        compareAllBtn.addEventListener('click', function () {
          try { localStorage.setItem(COMPARE_KEY, JSON.stringify(matched.map(function (p) { return p.id; }))); } catch (e) {}
        });
      }
    });
  }

  /* ---------------- Wishlist panel (account page) ---------------- */

  function renderWishlistPanel(container) {
    if (!container) return;
    var ids = getWishlist();
    if (!ids.length) return;
    fetchProducts().then(function (products) {
      var items = ids.map(function (id) { return products.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
      if (!items.length) return;
      container.innerHTML = '<div class="b3d-grid">' + items.map(productCard).join('') + '</div>';
      updateCartBadges();
      container.querySelectorAll('[data-wishlist-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          toggleWishlist(btn.getAttribute('data-wishlist-id'));
          renderWishlistPanel(container);
        });
      });
      container.querySelectorAll('[data-compare-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          toggleCompare(btn.getAttribute('data-compare-id'));
          btn.classList.toggle('is-active');
        });
      });
      container.querySelectorAll('[data-add-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          addToCart(btn.getAttribute('data-add-id'), 1);
          flashLabel(btn, T('js_added'), 1200);
        });
      });
    });
  }

  /* ---------------- Compare page ---------------- */

  /* Up to 4 products side by side (20 Dec 2026). Each column has a picker, its options (Standalone /
     Combo), live price and stock, and Add to Cart. The list is the same one the ⇄ buttons use, and it is
     also kept in the address (?p=id,id) so a comparison can be shared. ?all=printers shows every printer. */
  var CMP_MAX = 4;
  // One row per fact. The same fact has different names in the catalog ("Max Speed", "Print Speed"...):
  // the first name a product has is used. The last value is the row's label.
  var CMP_ROWS = [
    [['Build Volume'], 'cmp_r_volume'],
    [['Multi-Color Printing', 'Multi-Colour', 'Toolheads', 'Filament System', 'Tool System'], 'cmp_r_multi'],
    [['Max Speed', 'Max Speed / Acceleration', 'Print Speed'], 'cmp_r_speed'],
    [['Max Acceleration', 'Acceleration'], 'cmp_r_accel'],
    [['Nozzle'], 'cmp_r_nozzle'],
    [['Max Hot End Temperature', 'Max Nozzle Temperature'], 'cmp_r_hotend'],
    [['Max Bed Temperature'], 'cmp_r_bed'],
    [['Chamber', 'Active Chamber Heating', 'Max Chamber Temperature', 'Enclosure'], 'cmp_r_chamber'],
    [['Supported Filament'], 'cmp_r_filament'],
    [['Bed Leveling', 'Calibration', 'Auto Features'], 'cmp_r_level'],
    [['Filtration'], 'cmp_r_filter'],
    [['Display'], 'cmp_r_display'],
    [['Connectivity'], 'cmp_r_connect'],
    [['Software', 'Slicer'], 'cmp_r_software'],
    [['Dimensions', 'Full Dimensions'], 'cmp_r_size'],
    [['Weight'], 'cmp_r_weight']
  ];

  function renderComparePage(container) {
    fetchProducts().then(function (products) {
      var allPrinters = /[?&]all=printers(&|$)/.test(location.search);
      var byId = {}, picked = {}, diffOnly = false;
      products.forEach(function (p) { byId[p.id] = p; });
      var printers = products.filter(function (p) { return p.category === '3D Printers'; });
      var known = function (id, i, list) { return byId[id] && list.indexOf(id) === i; };

      function startList() {
        if (allPrinters) return printers.map(function (p) { return p.id; });
        var shared = /[?&]p=([^&]*)/.exec(location.search);
        if (shared) return shared[1].replace(/%2C/gi, ',').split(',').filter(known).slice(0, CMP_MAX);
        var saved = null;
        try { saved = localStorage.getItem(COMPARE_KEY); } catch (e) {}
        if (saved !== null) return getCompareList().filter(known).slice(0, CMP_MAX);
        // First visit: three popular printers that can be ordered (stock or pre-order), so the page is never empty.
        var ready = printers.filter(function (p) { var st = optionState(p, firstOption(p)); return st === 'in' || st === 'pre'; }).map(function (p) { return p.id; });
        return ['bambu-lab-a1-mini', 'bambu-lab-a1', 'bambu-lab-a2l', 'bambu-lab-p2s', 'elegoo-centauri-carbon-2', 'bambu-lab-p1s', 'snapmaker-u1'].filter(function (id) { return ready.indexOf(id) !== -1; })
          .concat(ready).filter(known).slice(0, 3);
      }
      function firstOption(p) {
        if (!p.variants || !p.variants.length) return null;
        for (var i = 0; i < p.variants.length; i++) if (p.variants[i].available !== false) return i;
        return 0;
      }
      function optionState(p, vi) { return stockState(p, vi == null ? null : p.variants[vi]); }
      // Colours and build-your-own packs are chosen on the product page, not in a small column.
      function needsPage(p) { return !!p.bundlePick || (p.variants || []).some(function (v) { return v.swatch; }); }

      var ids = startList();
      function optionOf(p) { if (!(p.id in picked)) picked[p.id] = firstOption(p); return picked[p.id]; }
      function save() {
        if (allPrinters) return;
        try { localStorage.setItem(COMPARE_KEY, JSON.stringify(ids)); } catch (e) {}
        try { history.replaceState(null, '', location.pathname + (ids.length ? '?p=' + ids.join(',') : '')); } catch (e) {}
      }

      function selectHtml(slot) {
        var cur = ids[slot], cat = cur || ids.length ? byId[cur || ids[0]].category : '3D Printers', brands = [];
        var word = T(cat === '3D Printers' ? 'cmp_choose' : 'cmp_choose_other');
        // On a phone the brand is only in the list's group title, so the model name fits the box.
        var label = function (p) { return isPhone() && cat === '3D Printers' ? p.name.replace((p.brand || '') + ' ', '') : L(p, 'name'); };
        var pool = products.filter(function (p) { return p.category === cat; });
        pool.forEach(function (p) { if (brands.indexOf(p.brand || '') === -1) brands.push(p.brand || ''); });
        return '<select class="b3d-cmp__select" data-cmp-pick="' + slot + '" aria-label="' + word + ' ' + (slot + 1) + '">' +
          (cur ? '' : '<option value="">' + word + '</option>') +
          brands.map(function (b) {
            return '<optgroup label="' + pdEsc(b || categoryLabel(cat)) + '">' + pool.filter(function (p) { return (p.brand || '') === b; }).map(function (p) {
              return '<option value="' + p.id + '"' + (p.id === cur ? ' selected' : ids.indexOf(p.id) !== -1 ? ' disabled' : '') + '>' + pdEsc(label(p)) + '</option>';
            }).join('') + '</optgroup>';
          }).join('') + '</select>';
      }

      // "Anycubic Kobra 3 Max Combo" under the Kobra 3 Max reads better as "Combo".
      function optionName(p, v) {
        var short = cardPillLabel(LVariant(v));
        [L(p, 'name'), p.name, p.name.replace((p.brand || '') + ' ', '')].forEach(function (n) { short = short.replace(n, '').trim(); });
        return short || T('cmp_printer_only');
      }
      function cardHtml(p, slot) {
        var vi = optionOf(p), v = vi == null ? null : p.variants[vi], st = optionState(p, vi), name = L(p, 'name');
        var img = (v && v.image) || primaryImage(p), page = needsPage(p), blocked = st === 'out' || st === 'soon';
        return '<div class="b3d-cmp__cell b3d-cmp__card" role="columnheader"><div class="b3d-cmp__box">' +
          '<a class="b3d-cmp__img" href="' + productUrl(p) + '" tabindex="-1" aria-hidden="true">' +
            (img ? '<img src="' + img + '"' + (imgSrcset(img) ? ' srcset="' + imgSrcset(img) + '" sizes="240px"' : '') + ' alt="" width="240" height="240">' : '') + '</a>' +
          (allPrinters ? '' : '<button type="button" class="b3d-cmp__x" data-cmp-remove="' + p.id + '" aria-label="' + T('cmp_remove') + ' ' + pdEsc(name) + '"><span aria-hidden="true">&times;</span></button>') +
          (allPrinters ? '<a class="b3d-cmp__name" href="' + productUrl(p) + '">' + name + '</a>' : selectHtml(slot)) +
          (p.variants && p.variants.length > 1 && !page
            ? '<div class="b3d-cmp__opts" role="group" aria-label="' + T('js_options') + '">' + p.variants.map(function (x, i) {
                return '<button type="button" data-cmp-opt="' + p.id + '|' + i + '" aria-pressed="' + (i === vi) + '" title="' + pdEsc(LVariant(x)) + '"' + (optionState(p, i) === 'out' ? ' class="is-out"' : '') + '>' + pdEsc(optionName(p, x)) + '</button>';
              }).join('') + '</div>' : '') +
          (page ? '<a class="b3d-cmp__buy" href="' + productUrl(p) + '"><span>' + T('js_view_product') + '</span></a>'
            : '<button type="button" class="b3d-cmp__buy" data-cmp-buy="' + p.id + '"' + (blocked ? ' disabled' : '') + '>' + (blocked ? '' : CART_SVG) + '<span>' + (blocked ? outText(p) : cardActionLabel(p, false)) + '</span></button>') +
          '<a class="b3d-cmp__more" href="' + productUrl(p) + '" aria-label="' + T('cmp_full') + ': ' + pdEsc(name) + '">' + T('cmp_full') + '</a>' +
        '</div></div>';
      }
      function emptyHtml(slot, extra) {
        return '<div class="b3d-cmp__cell b3d-cmp__card' + (extra ? ' is-extra' : '') + '" role="columnheader"><label class="b3d-cmp__box b3d-cmp__box--empty">' +
          '<span class="b3d-cmp__plus" aria-hidden="true">+</span><b>' + T(ids.length && byId[ids[0]].category !== '3D Printers' ? 'cmp_add_other' : 'cmp_add') + '</b>' + selectHtml(slot) + '</label></div>';
      }

      function priceCell(p) {
        var vi = optionOf(p), v = vi == null ? null : p.variants[vi];
        var now = v ? v.price : currentPrice(p), was = v ? v.oldPrice : (p.onSale && p.salePrice != null ? p.price : 0);
        return '<b class="b3d-cmp__price">' + money(now, p.currency) + '</b>' +
          (was > now ? ' <s>' + money(was, p.currency) + '</s> <span class="b3d-cmp__off" dir="ltr">-' + Math.round((was - now) / was * 100) + '%</span>' : '');
      }
      function stockCell(p) {
        var vi = optionOf(p), st = optionState(p, vi), left = needsPage(p) ? null : maxQtyOf(lineId(p.id, vi));
        return '<span class="b3d-cmp__stock is-' + st + '">' + (st === 'in' && left && left <= 3 ? T('js_only_n_in_stock').replace('{n}', left) : T(STOCK_LABEL[st])) + '</span>';
      }
      function deliveryCell(p) {
        var st = optionState(p, optionOf(p));
        if (st === 'pre') return L(p, 'preorderEta');
        if (st !== 'in') return '';
        return T(p.category === '3D Printers' ? 'cmp_del_printer' : 'cmp_del_other');
      }
      // Arabic rows are in the same order as the English ones, so facts are found by their English name.
      function spec(p, names) {
        var en = p.specs || [], out = LSpecs(p);
        for (var n = 0; n < names.length; n++) for (var i = 0; i < en.length; i++) if (en[i][0] === names[n]) return (out[i] || en[i])[1];
        return '';
      }
      function multi(p) {
        var t = spec(p, CMP_ROWS[1][0]);
        if (t) return t;
        var combo = (p.variants || []).filter(function (v) { return /combo/i.test(v.label); })[0];
        return combo ? LVariant(combo) : '';
      }

      function rows(items) {
        var isPrinter = function (p) { return p.category === '3D Printers'; };
        var list = [[T('js_cmp_price'), priceCell], [T('js_cmp_availability'), stockCell], [T('cmp_r_delivery'), deliveryCell], [T('js_cmp_brand'), function (p) { return p.brand || ''; }]];
        if (items.some(isPrinter)) {
          CMP_ROWS.forEach(function (r) { list.push([T(r[1]), r[1] === 'cmp_r_multi' ? multi : function (p) { return spec(p, r[0]); }]); });
        }
        // Filament, accessories: their own rows, as written in the catalog.
        var used = items.some(isPrinter) ? [].concat.apply([], CMP_ROWS.map(function (r) { return r[0]; })) : [];
        items.forEach(function (p) {
          if (isPrinter(p)) return;
          (p.specs || []).forEach(function (r, i) {
            if (used.indexOf(r[0]) !== -1) return;
            used.push(r[0]);
            list.push([(LSpecs(p)[i] || r)[0], function (q) { return spec(q, [r[0]]); }]);
          });
        });
        return list.map(function (r) { return [r[0], items.map(function (p) { return r[1](p) || '—'; })]; })
          .filter(function (r) { return r[1].some(function (c) { return c !== '—'; }); });
      }
      function same(cells) {
        var norm = cells.map(function (c) { return c.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, ''); });
        return norm.length > 1 && norm.every(function (c) { return c === norm[0]; });
      }

      function draw(focus) {
        var items = ids.map(function (id) { return byId[id]; });
        // Wide screens always show 4 places; phones show one free place, next to the chosen printers.
        var free = allPrinters ? 0 : CMP_MAX - items.length, cols = items.length + free;
        var scroller = container.querySelector('.b3d-cmp__scroll'), x = scroller ? scroller.scrollLeft : 0;
        var head = items.map(cardHtml).join(''), blanks = '';
        for (var i = 0; i < free; i++) {
          head += emptyHtml(items.length + i, i > 0);
          blanks += '<div class="b3d-cmp__cell' + (i ? ' is-extra' : '') + '" role="cell"></div>';
        }
        var body = !items.length ? '' : rows(items).filter(function (r) { return !diffOnly || !same(r[1]); }).map(function (r) {
          return '<div class="b3d-cmp__row" role="row"><div class="b3d-cmp__label" role="rowheader"><span>' + r[0] + '</span></div>' +
            r[1].map(function (c) { return '<div class="b3d-cmp__cell" role="cell">' + c + '</div>'; }).join('') + blanks + '</div>';
        }).join('');
        container.innerHTML = '<div class="b3d-cmp" style="--cols:' + cols + ';--filled:' + (items.length + (free ? 1 : 0)) + '">' +
          '<div class="b3d-cmp__tools"><label><input type="checkbox" data-cmp-diff' + (diffOnly ? ' checked' : '') + (items.length < 2 ? ' disabled' : '') + '> <span>' + T('cmp_diff') + '</span></label>' +
            (allPrinters ? '<a href="/3d/compare/">' + T('cmp_back') + '</a>' : '<a href="/3d/compare/?all=printers">' + T('js_compare_all_printers') + '</a>') + '</div>' +
          '<div class="b3d-cmp__bar" aria-hidden="true"><div class="b3d-cmp__bar-in"><span class="b3d-cmp__bar-pad"></span>' + items.map(function (p) { return '<span>' + L(p, 'name') + '</span>'; }).join('') + '</div></div>' +
          '<div class="b3d-cmp__scroll" tabindex="0" role="region" aria-label="' + T('compare_h1') + '"><div class="b3d-cmp__table" role="table" aria-label="' + T('compare_h1') + '">' +
            '<div class="b3d-cmp__row b3d-cmp__head" role="row"><div class="b3d-cmp__label" role="columnheader"><span class="sr-only">' + T('cmp_r_spec') + '</span></div>' + head + '</div>' + body +
          '</div></div>' +
          (items.length < 2 ? '<p class="b3d-cmp__hint">' + T('cmp_hint') + '</p>' : '') + '</div>';
        scroller = container.querySelector('.b3d-cmp__scroll');
        scroller.scrollLeft = x;
        scroller.addEventListener('scroll', placeBar, { passive: true });
        placeBar();
        var el = focus && container.querySelector(focus);
        if (el) el.focus({ preventScroll: true });
      }
      // Printer names stay under the menu while the rows scroll past.
      function placeBar() {
        var strip = container.querySelector('.b3d-cmp__bar'), head = container.querySelector('.b3d-cmp__head'), nav = document.querySelector('.navbar');
        if (!strip || !head) return;
        var top = nav ? Math.max(0, Math.round(nav.getBoundingClientRect().bottom)) : 0;
        var box = container.getBoundingClientRect();
        strip.parentNode.style.setProperty('--w', box.width + 'px');
        strip.style.top = top + 'px';
        strip.style.left = box.left + 'px';
        strip.style.width = box.width + 'px';
        strip.classList.toggle('is-on', ids.length > 0 && head.getBoundingClientRect().bottom < top + 10 && box.bottom > top + 120);
        strip.scrollLeft = container.querySelector('.b3d-cmp__scroll').scrollLeft;
      }
      window.addEventListener('scroll', placeBar, { passive: true });
      window.addEventListener('resize', placeBar);

      container.addEventListener('change', function (e) {
        if (e.target.matches('[data-cmp-diff]')) { diffOnly = e.target.checked; draw('[data-cmp-diff]'); return; }
        if (!e.target.matches('[data-cmp-pick]') || !byId[e.target.value]) return;
        var slot = Math.min(+e.target.getAttribute('data-cmp-pick'), ids.length);
        ids[slot] = e.target.value;
        save();
        draw('[data-cmp-pick="' + slot + '"]');
      });
      container.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-cmp-remove')) {
          ids = ids.filter(function (id) { return id !== b.getAttribute('data-cmp-remove'); });
          save();
          draw('[data-cmp-pick]');
        } else if (b.hasAttribute('data-cmp-opt')) {
          var o = b.getAttribute('data-cmp-opt').split('|');
          picked[o[0]] = +o[1];
          draw('[data-cmp-opt="' + b.getAttribute('data-cmp-opt') + '"]');
        } else if (b.hasAttribute('data-cmp-buy')) {
          var p = byId[b.getAttribute('data-cmp-buy')], line = lineId(p.id, optionOf(p));
          flashLabel(b.querySelector('span'), addToCart(line, 1) ? T('js_added') : T('js_only_n_available').replace('{n}', maxQtyOf(line)), 1600);
        }
      });
      draw();
    });
  }

  // After pressing ⇄ in the shop: a small bar with the number picked and a link to the comparison.
  function showComparePill() {
    if (document.querySelector('[data-b3d-compare]')) return;
    var n = getCompareList().length, bar = document.querySelector('.b3d-cmp-pill');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'b3d-cmp-pill';
      bar.setAttribute('role', 'status');
      document.body.appendChild(bar);
    }
    bar.innerHTML = '<span>' + T('cmp_pill').replace('{n}', n) + '</span><a href="/3d/compare/">' + T('js_compare_btn') + '</a>';
    bar.classList.toggle('is-on', n > 0);
  }

  /* ---------------- Announcement bar ---------------- */

  function initAnnouncementBar() {
    var bar = document.querySelector('[data-b3d-announce]');
    if (!bar) return;
    var track = bar.querySelector('[data-b3d-announce-track]');
    if (!track) return;
    // One message at a time (audit 13 Dec 2026): a ticker of 8+ moving links was hard to read
    // and to tap on phones. Messages rotate every 5 s, pause while pointed at or focused, and
    // the visitor can pause them with the button. The site's Motion toggle also pauses them.
    // Phones get their own short wording (announce_phone) so each message fits on one line.
    var msg = isPhone() ? T('announce_phone') : 'announce_phone';
    if (!msg || msg === 'announce_phone') msg = T('announce_1');
    if (!msg || msg === 'announce_1') return;
    var AR = document.documentElement.getAttribute('dir') === 'rtl';
    // A message may start with [until=ISO date]: it is dropped after that moment.
    var parts = msg.split(' · ').map(function (t) {
      var m = /^\[until=([^\]]+)\]\s*/.exec(t);
      return !m ? t : Date.now() < Date.parse(m[1]) ? t.slice(m[0].length) : '';
    }).filter(Boolean);
    track.textContent = '';
    track.classList.add('b3d-announce__track--rotate');
    var items = parts.map(function (text) {
      var bits = text.split(' => ');
      var item = document.createElement('span');
      item.className = 'b3d-announce__item';
      if (bits.length === 2 && bits[1].charAt(0) === '/') {
        var a = document.createElement('a');
        a.href = bits[1];
        a.textContent = bits[0];
        item.appendChild(a);
      } else {
        item.textContent = text;
      }
      track.appendChild(item);
      return item;
    });
    var index = 0, timer = null, hold = false, userPaused = false;
    function show(i) {
      items.forEach(function (it, k) {
        var on = k === i;
        it.classList.toggle('is-active', on);
        if (on) { it.removeAttribute('aria-hidden'); it.inert = false; }
        else { it.setAttribute('aria-hidden', 'true'); it.inert = true; }
      });
    }
    show(0);
    if (items.length < 2) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'b3d-announce__pause';
    bar.appendChild(btn);
    function paused() { return hold || userPaused || bar.getAttribute('data-paused') === 'true'; }
    function label() {
      var off = userPaused || bar.getAttribute('data-paused') === 'true';
      btn.setAttribute('aria-label', off ? (AR ? 'تشغيل الإعلانات' : 'Play announcements') : (AR ? 'إيقاف الإعلانات مؤقتًا' : 'Pause announcements'));
      btn.setAttribute('aria-pressed', off ? 'true' : 'false');
      btn.innerHTML = off
        ? '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>'
        : '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>';
    }
    function tick() {
      timer = setTimeout(function () {
        if (!paused()) { index = (index + 1) % items.length; show(index); }
        tick();
      }, 5000);
    }
    try { if (localStorage.getItem(MOTION_KEY) === 'off') bar.setAttribute('data-paused', 'true'); } catch (e) {}
    label();
    tick();
    btn.addEventListener('click', function () {
      if (bar.getAttribute('data-paused') === 'true') { bar.setAttribute('data-paused', 'false'); userPaused = false; }
      else userPaused = !userPaused;
      label();
    });
    bar.addEventListener('mouseenter', function () { hold = true; });
    bar.addEventListener('mouseleave', function () { hold = false; });
    bar.addEventListener('focusin', function () { hold = true; });
    bar.addEventListener('focusout', function () { hold = false; });
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-motion-toggle]')) {
        bar.setAttribute('data-paused', motionEnabled() ? 'false' : 'true');
        label();
      }
    });
  }

  /* ---------------- Mobile sticky Add to Cart (product pages) ----------------
     On phones, once the page's own Add to Cart button scrolls out of view, a slim bar with the
     product name, the current price and an Add to Cart button stays at the bottom. Its button
     simply clicks the real one, so options, quantity, stock limits and coming-soon / out-of-stock
     rules are exactly the same. The WhatsApp button is lifted above it (CSS). */
  function initStickyAtc(container, p, addBtn) {
    if (!addBtn || p.bundlePick) return;
    var bar = document.createElement('div');
    bar.className = 'b3d-sticky-atc';
    bar.hidden = true;
    bar.innerHTML = '<div class="b3d-sticky-atc__info"><span class="b3d-sticky-atc__name"></span><span class="b3d-sticky-atc__price"></span></div>' +
      '<button type="button" class="btn btn-primary b3d-sticky-atc__btn"></button>';
    document.body.appendChild(bar);
    var nameEl = bar.querySelector('.b3d-sticky-atc__name');
    var priceEl = bar.querySelector('.b3d-sticky-atc__price');
    var btn = bar.querySelector('.b3d-sticky-atc__btn');
    function sync() {
      // The chosen colour or option is named here: this bar can be used before scrolling to them.
      var picked = container.querySelector('[data-pd-variants] [aria-pressed="true"]');
      var v = picked && p.variants ? p.variants[+picked.getAttribute('data-variant-idx')] : null;
      nameEl.textContent = (v ? LVariant(v) + ' · ' : '') + L(p, 'name');
      btn.textContent = addBtn.textContent;
      btn.disabled = addBtn.disabled;
      var pr = container.querySelector('[data-pd-price] .b3d-price') || container.querySelector('[data-pd-price]');
      priceEl.innerHTML = pr ? pr.innerHTML : '';
    }
    sync();
    new MutationObserver(sync).observe(addBtn, { attributes: true, childList: true, characterData: true, subtree: true });
    var priceBox = container.querySelector('[data-pd-price]');
    if (priceBox) new MutationObserver(sync).observe(priceBox, { childList: true, characterData: true, subtree: true });
    btn.addEventListener('click', function () { addBtn.click(); sync(); });
    var mq = window.matchMedia('(max-width: 700px)');
    var offScreen = false;
    function show() {
      var on = mq.matches && offScreen;
      bar.hidden = !on;
      document.body.classList.toggle('b3d-has-sticky-atc', on);
      if (on) sync();
    }
    // Checked on scroll (throttled to one check per frame) rather than with an
    // IntersectionObserver, which misses jumps that skip over the button entirely.
    var ticking = false;
    function check() {
      ticking = false;
      var box = addBtn.getBoundingClientRect();
      var now = addBtn.isConnected && (box.bottom < 60 || box.top > window.innerHeight - 20);
      if (now !== offScreen) { offScreen = now; show(); }
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
    var varBox = container.querySelector('[data-pd-variants]');
    if (varBox) new MutationObserver(sync).observe(varBox, { attributes: true, attributeFilter: ['aria-pressed'], subtree: true });
    if (mq.addEventListener) mq.addEventListener('change', show);
    check();
  }

  /* ---------------- Promo slider ---------------- */

  /* Adds one slide per product flagged "newArrival": true in
     3d-products.json to the hero slider, so uploading a new product and
     setting that flag is enough to get it on the homepage slider — no
     HTML edit required. The first (workshop photo) slide already in the
     markup is left as a permanent brand anchor and never removed. */
  function populateHeroSlider() {
    var slider = document.querySelector('.b3d-slider--hero[data-b3d-slider]');
    if (!slider) return Promise.resolve();
    var track = slider.querySelector('[data-slider-track]');
    return fetchProducts().then(function (products) {
      // Items built on other companies' characters or brands (Spider-Man, One Piece, Naruto, GTA,
      // Mario, ...) stay in the shop but are not promoted in the hero slider (trademark risk,
      // audit 13 Dec 2026).
      var THIRD_PARTY = /spider-?man|one piece|luffy|zoro|sanji|naruto|gta|rockstar|mario|question block|demon slayer|oni mask|straw hat|leonidas/i;
      var picks = products.filter(function (p) {
        return p.newArrival && p.available !== false && !THIRD_PARTY.test((p.id || '') + ' ' + (p.name || ''));
      }).reverse().slice(0, 7);
      picks.forEach(function (p) {
        var img = primaryImage(p);
        if (!img) return;
        // A product that already has a hand-made promo slide is not added twice.
        if (track.querySelector('a[href$="/product/' + p.id + '/"]')) return;
        var slide = document.createElement('div');
        slide.className = 'b3d-slide b3d-slide--img-only';
        slide.setAttribute('data-slide', '');
        var alt = ((p.name || 'New arrival') + ' — new arrival').replace(/"/g, '&quot;');
        slide.innerHTML = '<a href="' + productUrl(p) + '"><img src="' + img + '" alt="' + alt + '" width="700" height="700" loading="lazy"></a>';
        track.appendChild(slide);
      });
    }).catch(function () {});
  }

  function initPromoSlider() {
    var slider = document.querySelector('[data-b3d-slider]');
    if (!slider) return;
    var track = slider.querySelector('[data-slider-track]');
    var slides = Array.prototype.slice.call(slider.querySelectorAll('[data-slide]'));
    var dotsWrap = slider.querySelector('[data-slider-dots]');
    if (!slides.length) return;
    var index = 0;
    var timer = null;

    dotsWrap.innerHTML = slides.map(function (_, i) {
      return '<button class="b3d-slider__dot' + (i === 0 ? ' is-active' : '') + '" data-dot="' + i + '" aria-label="Go to slide ' + (i + 1) + '"></button>';
    }).join('');

    // Only the visible slide's link can be tabbed to; off-screen slides are inert and hidden
    // from screen readers, so keyboard users don't tab through 12 invisible slides.
    function setSlideFocus() {
      slides.forEach(function (s, si) {
        var off = si !== index;
        if (off) s.setAttribute('aria-hidden', 'true'); else s.removeAttribute('aria-hidden');
        s.inert = off;
        s.querySelectorAll('a, button').forEach(function (el) { if (off) el.setAttribute('tabindex', '-1'); else el.removeAttribute('tabindex'); });
      });
    }

    // Phones show "1 / 12" instead of a long row of tiny dots.
    var counter = document.createElement('span');
    counter.className = 'b3d-slider__count';
    counter.setAttribute('aria-hidden', 'true');
    counter.textContent = '1 / ' + slides.length;
    dotsWrap.parentNode.appendChild(counter);

    function go(i) {
      index = (i + slides.length) % slides.length;
      counter.textContent = (index + 1) + ' / ' + slides.length;
      track.style.transform = 'translateX(-' + (index * 100) + '%)';
      setSlideFocus();
      dotsWrap.querySelectorAll('[data-dot]').forEach(function (d, di) {
        d.classList.toggle('is-active', di === index);
      });
    }

    slider.querySelector('[data-slider-prev]').addEventListener('click', function () { go(index - 1); resetTimer(); });
    slider.querySelector('[data-slider-next]').addEventListener('click', function () { go(index + 1); resetTimer(); });
    dotsWrap.querySelectorAll('[data-dot]').forEach(function (d) {
      d.addEventListener('click', function () { go(parseInt(d.getAttribute('data-dot'), 10)); resetTimer(); });
    });

    slider.setAttribute('tabindex', '0');
    slider.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(index - 1); resetTimer(); }
      if (e.key === 'ArrowRight') { go(index + 1); resetTimer(); }
    });

    // Swipe: touch events on phones (pointer events get cancelled by the browser's own
    // scrolling there), pointer events for mouse/pen. A swipe never also opens the slide link.
    var startX = null, startY = null, swiped = false;
    function endSwipe(x, y) {
      if (startX == null) return;
      var dx = x - startX, dy = y - startY;
      startX = startY = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true;
        setTimeout(function () { swiped = false; }, 400);
        go(dx < 0 ? index + 1 : index - 1); resetTimer();
      }
    }
    slider.addEventListener('touchstart', function (e) { var t = e.touches[0]; startX = t.clientX; startY = t.clientY; }, { passive: true });
    slider.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; endSwipe(t.clientX, t.clientY); }, { passive: true });
    slider.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') return; startX = e.clientX; startY = e.clientY; });
    slider.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') return; endSwipe(e.clientX, e.clientY); });
    slider.addEventListener('dragstart', function (e) { e.preventDefault(); });
    slider.addEventListener('click', function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); } }, true);

    var paused = false;
    var interacting = false;

    function resetTimer() {
      /* Autoplay is gated on paused (the play/pause button) and interacting
         (hover/focus, below) but never permanently disabled by
         prefers-reduced-motion — a visitor with that preference still has
         a working play button, they just don't get an unrequested start. */
      if (timer) clearInterval(timer);
      if (paused || interacting) return;
      timer = setInterval(function () { go(index + 1); }, 5500);
    }

    slider.addEventListener('mouseenter', function () { interacting = true; resetTimer(); });
    slider.addEventListener('mouseleave', function () { interacting = false; resetTimer(); });
    slider.addEventListener('focusin', function () { interacting = true; resetTimer(); });
    slider.addEventListener('focusout', function () { interacting = false; resetTimer(); });

    var playPauseBtn = slider.querySelector('[data-slider-playpause]');
    if (playPauseBtn) {
      playPauseBtn.addEventListener('click', function () {
        paused = !paused;
        playPauseBtn.setAttribute('aria-pressed', String(paused));
        playPauseBtn.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
        playPauseBtn.innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
        if (paused) { if (timer) clearInterval(timer); } else { resetTimer(); }
      });
    }

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paused = true;
      if (playPauseBtn) {
        playPauseBtn.setAttribute('aria-pressed', 'true');
        playPauseBtn.setAttribute('aria-label', 'Play slideshow');
        playPauseBtn.innerHTML = '&#9654;';
      }
    }

    setSlideFocus();
    resetTimer();
  }

  window.BlackArrow3D = {
    fetchProducts: fetchProducts,
    renderGrid: renderGrid,
    renderCartPage: renderCartPage,
    renderProductDetail: renderProductDetail,
    renderComparePage: renderComparePage,
    initShopPage: initShopPage,
    getCart: getCart,
    cartCount: cartCount,
    updateCartBadges: updateCartBadges,
    getCompareList: getCompareList,
    toggleCompare: toggleCompare,
    getWishlist: getWishlist,
    isWishlisted: isWishlisted,
    toggleWishlist: toggleWishlist,
    renderWishlistPanel: renderWishlistPanel,
    motionEnabled: motionEnabled,
    CART_SVG: CART_SVG
  };

  function brandList() {
    return (window.BlackArrow3DBrands && window.BlackArrow3DBrands.length) ? window.BlackArrow3DBrands : [];
  }

  // Brands with no products (or our own / generic labels) are not listed.
  // A brand with a full landing page links there; a single-product brand goes
  // straight to that product, so the menu never points at a thin filter URL.
  var BRAND_PAGES = { 'Bambu Lab': 'bambu-lab' };
  var BRAND_PAGE_MIN = 3;

  // Logo files for the brand dropdown: [file, width, height]. Brands without a file show the name only.
  var BRAND_LOGOS = {
    'Bambu Lab': ['bambu-lab.svg', 62, 18],
    'Creality': ['creality.svg', 400, 92],
    'Elegoo': ['elegoo.webp', 372, 70],
    'Anycubic': ['anycubic.png', 187, 48],
    'Snapmaker': ['snapmaker.svg', 125, 24],
    'Flashforge': ['flashforge.png', 600, 120],
    'KINGROON': ['kingroon.png', 530, 120],
    'eSUN': ['esun.png', 215, 52],
    'SUNLU': ['sunlu.png', 284, 65],
    'YARN': ['yarn.png', 440, 120]
  };

  function initMobileNav() {
    var toggle = document.querySelector('[data-b3d-nav-toggle]');
    var links = document.getElementById('b3d-navbar-links');
    if (!toggle || !links) return;

    function close() {
      links.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
    function open() {
      links.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
    }

    toggle.addEventListener('click', function () {
      if (links.classList.contains('is-open')) close(); else open();
    });

    document.addEventListener('click', function (e) {
      if (!links.classList.contains('is-open')) return;
      if (links.contains(e.target) || toggle.contains(e.target)) return;
      close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });

    // A real navigation (not the Brands <details> toggle) closes the panel
    // the same way clicking outside it would.
    links.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (a) close();
    });
  }

  // Below 560px the AR/EN pill shrinks to an icon-only control (CSS) so it
  // can stay in the header instead of being tucked inside the hamburger
  // panel — mark it so CSS can target it without relying on an attribute
  // that generated Arabic pages' plain-link version doesn't carry.
  function markLangPill() {
    var right = document.querySelector('.navbar__right');
    if (!right) return;
    var langPill = right.querySelector('.navbar__pill:not([aria-label])');
    if (langPill) langPill.classList.add('navbar__pill--lang');
  }

  // First-time visitors (no saved sign-in and never signed in on this browser) see a bold
  // "Create account" button instead of the Profile icon (Afzal, 8 Dec 2026).
  function markJoinPill() {
    var pill = document.querySelector('.navbar__right a.navbar__pill[href$="/3d/account/"]');
    if (!pill) return;
    try {
      if (localStorage.getItem('b3d_has_account') === '1') return;
      for (var i = 0; i < localStorage.length; i++) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) return;
      }
    } catch (e) { return; }
    var I = window.BlackArrow3DI18n;
    var tx = function (k, f) { var v = I && I.t ? I.t(k) : ''; return v && v !== k ? v : f; };
    pill.classList.add('navbar__pill--join');
    pill.setAttribute('href', '/3d/account/?tab=signup');
    pill.setAttribute('aria-label', tx('nav_join', 'Create account'));
    var label = pill.querySelector('.navbar__pill-label');
    if (label) {
      label.setAttribute('data-i18n', 'nav_join');
      label.textContent = tx('nav_join', 'Create account');
      var short = document.createElement('span');
      short.className = 'navbar__pill-short';
      short.setAttribute('data-i18n', 'nav_join_short');
      short.textContent = tx('nav_join_short', 'Sign up');
      label.after(short);
    }
  }

  function initBrandNavMenu() {
    var menu = document.querySelector('[data-b3d-brand-menu]');
    if (!menu) return;
    var base = isArPage() ? '/3d/ar' : '/3d';
    fetchProducts().then(function (products) {
      // Static brand-page links in the HTML are for crawlers; the list below rebuilds them with logos.
      [].forEach.call(menu.querySelectorAll('[data-b3d-brand-static]'), function (a) { a.remove(); });
      var html = menu.innerHTML;
      brandList().forEach(function (brand) {
        if (brand === 'Black Arrow' || brand === 'Generic') return;
        // Every brand we sell is listed, in stock or not (the shop shows out-of-stock items too).
        var items = products.filter(function (p) { return p.brand === brand; });
        if (!items.length) return;
        var href;
        if (BRAND_PAGES[brand] && items.length >= BRAND_PAGE_MIN) href = base + '/brands/' + BRAND_PAGES[brand] + '/';
        // Brands without their own page always open the shop filtered to that brand (never a single product).
        else href = base + '/shop/?brand=' + encodeURIComponent(brand);
        var logo = BRAND_LOGOS[brand];
        html += '<a href="' + href + '">' + '<span>' + brand + '</span>' +
          (logo ? '<img class="navbar__brand-logo" src="/3d/assets/images/brands/' + logo[0] + '" alt="" width="' + logo[1] + '" height="' + logo[2] + '" loading="lazy">' : '') + '</a>';
      });
      menu.innerHTML = html;
    });
  }

  /* Build a below-the-fold grid only when the visitor scrolls near it, so the first screen
     paints without waiting for every product grid on the page. The prerendered links in the
     HTML stay visible (and crawlable) until then. */
  function whenNear(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); }
    }, { rootMargin: '700px 0px' });
    io.observe(el);
  }

  // Home "Featured Products": pinned first, then new arrivals, then the rest (max 8).
  // Coming-soon products stay visible here (marked "Coming Soon", not orderable).
  function homeFeatured(products) {
    var available = products.filter(function (p) { return p.available !== false || p.comingSoon; });
    var pinned = available.filter(function (p) { return !!p.featured; });
    var fresh = available.filter(function (p) { return !p.featured && p.newArrival; }).reverse();
    var rest = available.filter(function (p) { return !p.featured && !p.newArrival; });
    return pinned.concat(fresh, rest).slice(0, 8);
  }
  function homeFeaturedIds(products) {
    var ids = {};
    homeFeatured(products).forEach(function (p) { ids[p.id] = true; });
    return ids;
  }

  // ---- Pack builder (30 Nov 2026): "Build your pack" on /3d/offers/ opens a pop-up. The customer picks
  // the Maker Pack (10) or Pro Pack (15), then colours of any brands; a counter shows how many are left,
  // a full Maker Pack offers the upgrade to Pro, and "Add pack to cart" moves the spools to the cart,
  // where cartOffer() / api/_lib/pricing.js apply the pack price as usual (TPU is left out, as in packs).
  function packShortName(p) {
    var n = L(p, 'name') || p.name || '';
    if (isAr()) return n.replace(/^(فيلامنت|فلمنت)\s+/, '').replace(/\s+بقطر.*$/, '').replace(/\s+1\s*كجم$/, '');
    return n.replace(/\s*Filament.*$/i, '').replace(/\s*1\.75.*$/, '') || p.brand;
  }
  function packItems(list) {
    var out = [];
    list.forEach(function (p) {
      if (p.category !== 'Filament' || p.available === false || isTpuProduct(p) || isYarnProduct(p) || p.comingSoon) return;
      var vs = p.variants && p.variants.length ? p.variants : null;
      (vs || [null]).forEach(function (v, i) {
        if (v && v.available === false) return;
        var price = v && v.price != null ? Number(v.price) : Number(p.price);
        if (!(price > 0)) return;
        var img = (v && v.image) || '';
        out.push({
          id: lineId(p.id, v ? i : null), p: p, brand: p.brand || 'Generic',
          name: packShortName(p), colour: v ? LVariant(v) : '', swatch: v && v.swatch || '',
          img: img && imgSize(img) ? smallImg(img, 160) : '', price: price, preorder: !!(v ? v.preorder : p.preorder)
        });
      });
    });
    return out;
  }
  function initPackBuilder(openers) {
    var ar = isAr(), S = ar ? 'ريال' : 'SAR';
    var PACKS = {
      starter: { n: OFFERS.starterMin, off: OFFERS.starterOff, name: ar ? 'باقة البداية' : 'Starter Pack', next: 'maker' },
      maker: { n: OFFERS.makerMin, off: OFFERS.makerOff, name: ar ? 'باقة الصانع' : 'Maker Pack', next: 'pro' },
      pro: { n: OFFERS.proMin, off: OFFERS.proOff, name: ar ? 'باقة المحترفين' : 'Pro Pack' }
    };
    var state = { pack: null, qty: {}, brand: 'all' }, items = null, dlg = null, lastFocus = null;
    var BRAND_ORDER = ['KINGROON', 'eSUN', 'SUNLU', 'Bambu Lab', 'Generic'];

    function count() { var n = 0; for (var k in state.qty) n += state.qty[k]; return n; }
    function packFor(n) { return n >= OFFERS.proMin ? 'pro' : (n >= OFFERS.makerMin ? 'maker' : (n >= OFFERS.starterMin ? 'starter' : null)); }
    function room(it) {
      var max = maxQtyOf(it.id);
      if (max == null) return Infinity;
      return Math.max(0, max - (getCart()[it.id] || 0));
    }
    function close() {
      if (!dlg) return;
      dlg.hidden = true;
      document.documentElement.classList.remove('b3d-pk-open');
      if (lastFocus) try { lastFocus.focus(); } catch (e) {}
    }
    function open(e) {
      if (e) e.preventDefault();
      lastFocus = document.activeElement;
      if (!dlg) {
        dlg = document.createElement('div');
        dlg.className = 'b3d-pk';
        dlg.setAttribute('role', 'dialog');
        dlg.setAttribute('aria-modal', 'true');
        dlg.setAttribute('aria-label', ar ? 'كوّن باقتك' : 'Build your pack');
        document.body.appendChild(dlg);
        dlg.addEventListener('click', onClick);
        dlg.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') close(); });
      }
      dlg.hidden = false;
      document.documentElement.classList.add('b3d-pk-open');
      render();
      if (!items) {
        fetchProducts().then(function (list) {
          items = packItems(list);
          items.sort(function (a, b) {
            var ia = BRAND_ORDER.indexOf(a.brand), ib = BRAND_ORDER.indexOf(b.brand);
            return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib);
          });
          render();
        }).catch(function () { items = []; render(); });
      }
    }
    function head(title, back) {
      return '<div class="b3d-pk__top">' + (back ? '<button type="button" class="b3d-pk__back" data-pk="back" aria-label="' + (ar ? 'تغيير الباقة' : 'Change pack') + '">' + (ar ? '→' : '←') + '</button>' : '') + '<p class="b3d-pk__title">' + title + '</p><button type="button" class="b3d-pk__x" data-pk="close" aria-label="' + (ar ? 'إغلاق' : 'Close') + '">×</button></div>';
    }
    function choiceHtml() {
      function card(k) {
        var P = PACKS[k];
        return '<button type="button" class="b3d-pk__choice' + (k === 'pro' ? ' b3d-pk__choice--pro' : '') + '" data-pk="pick" data-pack="' + k + '">'
          + (k === 'pro' ? '<span class="b3d-pk__badge">' + (ar ? 'الأفضل قيمة' : 'Best value') + '</span>' : '')
          + '<span class="b3d-pk__cname">' + P.name + '</span>'
          + '<span class="b3d-pk__cn">' + P.n + (ar ? ' بكرة' : ' spools') + '</span>'
          + '<span class="b3d-pk__csave">' + (ar ? 'وفّر ' + sarNum(P.n * P.off) + ' ريال' : 'Save ' + sarNum(P.n * P.off) + ' SAR') + '</span>'
          + '<span class="b3d-pk__cn">' + (ar ? sarNum(P.off) + ' ريال على كل بكرة' : sarNum(P.off) + ' SAR off every spool') + '</span>'
          + '<span class="b3d-pk__cgo">' + (ar ? 'اختر الألوان ←' : 'Choose colours →') + '</span></button>';
      }
      return head(ar ? 'أي باقة تريد؟' : 'Which pack do you want?')
        + '<p class="b3d-pk__lead">' + (ar ? 'اخلط أي علامات وألوان. ستختار البكرات في الخطوة التالية.' : 'Mix any brands and colours. You pick the spools in the next step.') + '</p>'
        + '<div class="b3d-pk__choices">' + card('starter') + card('maker') + card('pro') + '</div>'
        + '<p class="b3d-pk__fine">' + (ar ? 'فلمنت TPU غير مشمول في الباقات.' : 'TPU is not included in packs.') + '</p>';
    }
    function statusHtml() {
      var P = PACKS[state.pack], n = count(), left = P.n - n, html = '';
      if (left > 0) {
        html = ar ? '<strong>' + n + '</strong> مضافة · بقي <strong>' + left + '</strong>'
          : '<strong>' + n + '</strong> added · <strong>' + left + '</strong> left';
      } else {
        html = ar ? '<strong>' + n + '</strong> مضافة · اكتملت ' + PACKS[packFor(n)].name + ' ✓'
          : '<strong>' + n + '</strong> added · ' + PACKS[packFor(n)].name + ' complete ✓';
      }
      return '<p class="b3d-pk__count" role="status">' + html + '</p><div class="b3d-pk__track" aria-hidden="true"><span style="width:' + Math.min(100, Math.round(n / P.n * 100)) + '%"></span></div>';
    }
    function upgradeHtml() {
      var n = count();
      // Pack full and a bigger pack exists: offer the next one (Starter -> Maker -> Pro).
      var cur = PACKS[state.pack], nx = cur.next && PACKS[cur.next];
      if (!nx || n < cur.n || n >= nx.n) return '';
      var need = nx.n - n;
      return '<div class="b3d-pk__up"><p>' + (ar
        ? '<strong>اكتملت ' + cur.name + '!</strong> أضف ' + need + ' بكرات أخرى للترقية إلى ' + nx.name + ' ووفّر ' + sarNum(nx.n * nx.off) + ' ريالًا بدلًا من ' + sarNum(cur.n * cur.off) + '.'
        : '<strong>' + cur.name + ' complete!</strong> Add ' + need + ' more spool' + (need === 1 ? '' : 's') + ' to upgrade to the ' + nx.name + ' and save ' + sarNum(nx.n * nx.off) + ' SAR instead of ' + sarNum(cur.n * cur.off) + '.')
        + '</p><button type="button" class="b3d-pk__upbtn" data-pk="upgrade">' + (ar ? 'ترقية إلى ' + nx.name : 'Upgrade to ' + nx.name) + '</button></div>';
    }
    function totals() {
      var n = count(), k = packFor(n), off = k ? PACKS[k].off : 0, full = 0;
      items.forEach(function (it) { var q = state.qty[it.id] || 0; full += q * it.price; });
      var save = 0;
      items.forEach(function (it) { var q = state.qty[it.id] || 0; save += q * Math.min(off, it.price); });
      return { n: n, full: full, save: save, pay: full - save };
    }
    function footHtml() {
      var t = totals(), P = PACKS[state.pack], left = P.n - t.n;
      var sum = t.n ? '<p class="b3d-pk__sum"><span>' + (ar ? 'المجموع' : 'Total') + '</span> '
        + (t.save ? '<s>' + sarNum(t.full) + '</s> ' : '') + '<strong>' + sarNum(t.pay) + ' ' + S + '</strong>'
        + (t.save ? '<em>' + (ar ? 'وفّرت ' + sarNum(t.save) + ' ريال' : 'You save ' + sarNum(t.save) + ' SAR') + '</em>' : '') + '</p>' : '<p class="b3d-pk__sum"></p>';
      var btn = left > 0
        ? '<button type="button" class="btn btn-primary b3d-pk__add" disabled>' + (ar ? 'أضف ' + left + ' بكرات أخرى' : 'Add ' + left + ' more spool' + (left === 1 ? '' : 's')) + '</button>'
        : '<button type="button" class="btn btn-primary b3d-pk__add" data-pk="add">' + (ar ? 'أضف الباقة إلى السلة' : 'Add pack to cart') + '</button>';
      return sum + btn;
    }
    function gridHtml() {
      var P = PACKS[state.pack], n = count(), k = packFor(Math.max(n, P.n)), off = PACKS[k].off;
      var list = items.filter(function (it) { return state.brand === 'all' || it.brand === state.brand; });
      return list.map(function (it) {
        var q = state.qty[it.id] || 0, r = room(it);
        var pic = it.img ? '<img src="' + it.img + '" alt="" width="160" height="160" loading="lazy">' : '<span class="b3d-pk__dot" style="background:' + (it.swatch || '#ccc') + '"></span>';
        var ctl = q
          ? '<div class="b3d-pk__step"><button type="button" data-pk="minus" data-id="' + it.id + '" aria-label="' + (ar ? 'أنقص' : 'Remove one') + '">−</button><span>' + q + '</span><button type="button" data-pk="plus" data-id="' + it.id + '" aria-label="' + (ar ? 'زد' : 'Add one') + '"' + (q >= r ? ' disabled' : '') + '>+</button></div>'
          : '<button type="button" class="b3d-pk__addone" data-pk="plus" data-id="' + it.id + '"' + (r < 1 ? ' disabled' : '') + '>' + (r < 1 ? (ar ? 'نفد' : 'Sold out') : (ar ? '+ أضف' : '+ Add')) + '</button>';
        return '<div class="b3d-pk__item' + (q ? ' is-on' : '') + '">' + pic
          + (it.swatch ? '<span class="b3d-pk__sw" style="background:' + it.swatch + '"></span>' : '')
          + '<p class="b3d-pk__iname">' + pdEsc(it.colour || it.name) + '</p><p class="b3d-pk__ibrand">' + pdEsc(it.name) + '</p>'
          + '<p class="b3d-pk__iprice"><s>' + sarNum(it.price) + '</s> <strong>' + sarNum(it.price - Math.min(off, it.price)) + ' ' + S + '</strong></p>'
          + (r !== Infinity && r <= 5 && r > 0 ? '<p class="b3d-pk__few">' + (ar ? 'متبقي ' + r : 'Only ' + r + ' left') + '</p>' : '')
          + ctl + '</div>';
      }).join('') || '<p>' + (ar ? 'لا توجد ألوان متوفرة.' : 'No colours in stock.') + '</p>';
    }
    function chipsHtml() {
      var brands = [];
      items.forEach(function (it) { if (brands.indexOf(it.brand) < 0) brands.push(it.brand); });
      return '<div class="b3d-pk__chips">' + ['all'].concat(brands).map(function (b) {
        var label = b === 'all' ? (ar ? 'كل العلامات' : 'All brands') : (b === 'Generic' && ar ? 'عام' : b);
        return '<button type="button" data-pk="brand" data-brand="' + pdEsc(b) + '" aria-pressed="' + (state.brand === b) + '">' + pdEsc(label) + '</button>';
      }).join('') + '</div>';
    }
    function render() {
      if (!dlg) return;
      var inner;
      if (!state.pack) inner = choiceHtml();
      else if (!items) inner = head(PACKS[state.pack].name) + '<p class="b3d-pk__lead">' + (ar ? 'جارٍ تحميل الألوان…' : 'Loading colours…') + '</p>';
      else {
        inner = '<div class="b3d-pk__sticky">' + head(PACKS[state.pack].name + ' <span class="b3d-pk__change" data-pk="back">' + (ar ? 'تغيير' : 'Change') + '</span>', true)
          + '<div data-pk-status>' + statusHtml() + '</div><div data-pk-up>' + upgradeHtml() + '</div>' + chipsHtml() + '</div>'
          + '<div class="b3d-pk__grid" data-pk-grid>' + gridHtml() + '</div>'
          + '<div class="b3d-pk__foot" data-pk-foot>' + footHtml() + '</div>';
      }
      var scroll = dlg.querySelector('.b3d-pk__box');
      var st = scroll ? scroll.scrollTop : 0;
      dlg.innerHTML = '<div class="b3d-pk__back-drop" data-pk="close"></div><div class="b3d-pk__box' + (state.pack && items ? ' b3d-pk__box--wide' : '') + '">' + inner + '</div>';
      var box = dlg.querySelector('.b3d-pk__box');
      box.scrollTop = st;
      var f = box.querySelector('[data-pk="pick"], [data-pk="plus"], [data-pk="close"]');
      if (f && !box.contains(document.activeElement)) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    function refresh(focusId, which) {
      // Light update: keep the scroll position and focus on the button the customer just used.
      dlg.querySelector('[data-pk-status]').innerHTML = statusHtml();
      dlg.querySelector('[data-pk-up]').innerHTML = upgradeHtml();
      dlg.querySelector('[data-pk-grid]').innerHTML = gridHtml();
      dlg.querySelector('[data-pk-foot]').innerHTML = footHtml();
      if (focusId) {
        var b = dlg.querySelector('[data-pk="' + which + '"][data-id="' + focusId + '"]') || dlg.querySelector('[data-pk="plus"][data-id="' + focusId + '"]');
        if (b && !b.disabled) try { b.focus({ preventScroll: true }); } catch (e) {}
      }
    }
    function onClick(ev) {
      var t = ev.target.closest('[data-pk]');
      if (!t || !dlg.contains(t)) return;
      var a = t.getAttribute('data-pk'), id = t.getAttribute('data-id');
      if (a === 'close') return close();
      if (a === 'pick') { state.pack = t.getAttribute('data-pack'); return render(); }
      if (a === 'back') { state.pack = null; return render(); }
      if (a === 'upgrade') { state.pack = PACKS[state.pack].next || state.pack; return refresh(); }
      if (a === 'brand') { state.brand = t.getAttribute('data-brand'); return render(); }
      if (a === 'plus' || a === 'minus') {
        var it = items.filter(function (x) { return x.id === id; })[0];
        if (!it) return;
        var q = state.qty[id] || 0;
        if (a === 'plus' && q < room(it)) q++;
        if (a === 'minus') q--;
        if (q > 0) state.qty[id] = q; else delete state.qty[id];
        return refresh(id, a);
      }
      if (a === 'add') {
        var added = 0;
        Object.keys(state.qty).forEach(function (k) { added += addToCart(k, state.qty[k]); });
        if (!added) return;
        state.qty = {};
        location.href = '/3d/cart/';
      }
    }
    openers.forEach(function (b) { b.addEventListener('click', open); });
    if (location.hash === '#build-pack') open();
  }

  function autoInit() {
    initPhoneLayout();
    updateCartBadges();
    initMotionToggle();
    initAnnouncementBar();
    populateHeroSlider().then(initPromoSlider);
    initBrandNavMenu();
    initMobileNav();
    markLangPill();
    markJoinPill();

    var livePrices = document.querySelectorAll('[data-b3d-price]');
    if (livePrices.length) fetchProducts().then(function () { paintLivePrices(livePrices); });
    var liveBnpl = document.querySelectorAll('[data-b3d-bnpl]');
    if (liveBnpl.length) fetchProducts().then(function () { paintLiveBnpl(liveBnpl); });
    var liveStock = document.querySelectorAll('[data-b3d-stock]');
    if (liveStock.length) fetchProducts().then(function () { paintLiveStock(liveStock); });

    var pickerGrid = document.querySelector('[data-b3d-picker-grid]');
    if (pickerGrid) whenNear(pickerGrid, function () { renderPrinterPicker(pickerGrid); });

    var featuredGrid = document.querySelector('[data-b3d-featured-grid]');
    if (featuredGrid) {
      whenNear(featuredGrid, function () {
        fetchProducts().then(function (products) {
          var featured = homeFeatured(products);
          renderGrid(featured, featuredGrid);
          injectItemListSeo(featured, 'home-jsonld-featured', 'Featured Products');
        });
      });
    }

    // Printers and gifts skip anything already in Featured, so the home page never shows
    // the same card twice.
    var printersGrid = document.querySelector('[data-b3d-printers-grid]');
    if (printersGrid) {
      whenNear(printersGrid, function () {
        fetchProducts().then(function (products) {
          var shown = homeFeaturedIds(products);
          var printers = products.filter(function (p) { return p.category === '3D Printers' && (p.available !== false || p.comingSoon) && !shown[p.id]; }).slice(0, 8);
          renderGrid(printers, printersGrid);
        });
      });
    }

    var giftsGrid = document.querySelector('[data-b3d-gifts-grid]');
    if (giftsGrid) {
      whenNear(giftsGrid, function () {
        fetchProducts().then(function (products) {
          var shown = homeFeaturedIds(products);
          var gifts = products.filter(function (p) {
            return p.category === '3D Artwork' && p.available !== false && currentPrice(p) <= 50 && !shown[p.id];
          }).slice(0, 8);
          renderGrid(gifts, giftsGrid);
        });
      });
    }

    // Category and brand landing pages (/3d/shop/<category>/, /3d/brands/<brand>/): swap the
    // plain crawlable links for the real interactive card, so Add to Cart works without
    // opening the product page — the links above stay in the initial HTML for SEO and no-JS.
    document.querySelectorAll('[data-b3d-cat-grid]').forEach(function (grid) {
      var cat = grid.getAttribute('data-b3d-cat-grid'), wa = { cat: cat };
      if (/\/shop\//.test(location.pathname)) waShopState = wa;
      whenNear(grid, function () {
        fetchProducts().then(function (products) {
          renderGridWithChips(products.filter(function (p) { return p.category === cat; }), grid, wa);
        });
      });
    });
    document.querySelectorAll('[data-b3d-ids]').forEach(function (grid) {
      var ids = grid.getAttribute('data-b3d-ids').split(',');
      whenNear(grid, function () {
        fetchProducts().then(function (products) {
          renderGrid(ids.map(function (id) {
            return products.filter(function (p) { return p.id === id; })[0];
          }).filter(Boolean), grid);
          if (grid.closest('.b3d-art-sec')) limitGrid(grid, true, 4);
        });
      });
    });
    document.querySelectorAll('[data-b3d-brand-grid]').forEach(function (grid) {
      var brand = grid.getAttribute('data-b3d-brand-grid'), wa = { brand: brand, fixedBrand: true };
      if (/\/brands\//.test(location.pathname)) waShopState = wa;
      whenNear(grid, function () {
        fetchProducts().then(function (products) {
          renderGridWithChips(products.filter(function (p) { return p.brand === brand; }), grid, wa);
        });
      });
    });

    var searchForm = document.querySelector('[data-b3d-search-form]');
    if (searchForm) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var val = searchForm.querySelector('input').value.trim();
        location.href = '/3d/shop/' + (val ? '?q=' + encodeURIComponent(val) : '');
      });
    }

    var grid = document.querySelector('[data-b3d-grid]');
    if (grid) {
      fetchProducts().then(function (products) {
        injectItemListSeo(products, 'shop-jsonld-itemlist', 'Black Arrow 3D — Shop');
        initShopPage(products, {
          grid: grid,
          count: document.querySelector('[data-b3d-count]'),
          categoryTabs: document.querySelector('[data-b3d-cat-tabs]'),
          brandSelect: document.querySelector('[data-b3d-brand-select]'),
          searchInput: document.querySelector('[data-b3d-shop-search]'),
          sortSelect: document.querySelector('[data-b3d-sort]'),
          filterForm: document.querySelector('[data-b3d-filter-form]'),
          filterToggle: document.querySelector('[data-b3d-filter-toggle]'),
          filterPanel: document.querySelector('[data-b3d-filter-panel]'),
          filterApply: document.querySelector('[data-b3d-filter-apply]'),
          filterClear: document.querySelector('[data-b3d-filter-clear]'),
          pagination: document.querySelector('[data-b3d-pagination]'),
          printerTypeSelect: document.querySelector('[data-b3d-printer-type]'),
          buildVolumeSelect: document.querySelector('[data-b3d-build-volume]'),
          filamentMaterialSelect: document.querySelector('[data-b3d-filament-material]'),
          accessoryCompatSelect: document.querySelector('[data-b3d-accessory-compat]')
        });
      });
    }

    var packOpeners = document.querySelectorAll('[data-b3d-pack-open]');
    if (packOpeners.length) initPackBuilder(Array.prototype.slice.call(packOpeners));

    var productContainer = document.querySelector('[data-b3d-product]');
    if (productContainer) renderProductDetail(productContainer);

    var compareContainer = document.querySelector('[data-b3d-compare]');
    if (compareContainer) renderComparePage(compareContainer);

    var cartList = document.querySelector('[data-b3d-cart-list]');
    if (cartList) {
      var summary = document.querySelector('[data-b3d-cart-summary]');
      var empty = document.querySelector('[data-b3d-cart-empty]');
      initCoupon(summary);
      renderCartPage(cartList, summary, empty);
      initPaymentMethods(document.querySelector('[data-b3d-payment]'));
      initShippingMethods(document.querySelector('[data-b3d-checkout]'));
      initCheckoutAuth(document.querySelector('[data-b3d-checkout]'));
      initCheckoutSubmit(document.querySelector('#b3d-checkout-form'));
      showCardReturn();
      showTabbyReturn();
      resumePendingOrder();
    }
  }

  document.addEventListener('DOMContentLoaded', autoInit);
})();

/* Time-limited banners: an element with data-b3d-until="ISO date" is removed after that moment;
   one with data-b3d-from is removed until that moment (its stand-in while an offer runs). */
(function () {
  function start() {
    [].forEach.call(document.querySelectorAll('[data-b3d-until]'), function (el) {
      if (Date.now() >= Date.parse(el.getAttribute('data-b3d-until'))) el.remove();
    });
    [].forEach.call(document.querySelectorAll('[data-b3d-from]'), function (el) {
      if (Date.now() < Date.parse(el.getAttribute('data-b3d-from'))) el.remove();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* Announcement popup (3d-announce.js): loaded after the page, kept out of the critical path. */
(function () {
  var s = document.createElement('script');
  s.src = '/3d/assets/js/3d-announce.min.js?v=20261213'; s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();

/* Laptops/desktops (>700px): the store search lives in the header as a search button that opens
   the search box under the menu, instead of a full extra row on every page (saves ~75 px). */
(function () {
  function start() {
    var bar = document.querySelector('.b3d-searchbar');
    var right = document.querySelector('header .navbar__right');
    var header = document.querySelector('header');
    if (!bar || !right || !header || right.querySelector('[data-b3d-search-btn]') || window.innerWidth <= 700) return;
    var ar = document.documentElement.lang === 'ar';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'navbar__pill navbar__pill--search';
    btn.setAttribute('data-b3d-search-btn', '');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', ar ? 'بحث في المتجر' : 'Search the store');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="navbar__pill-label" data-i18n="header_search_btn">' + (ar ? 'بحث' : 'Search') + '</span>';
    right.insertBefore(btn, right.firstChild);
    header.appendChild(bar);                       // part of the sticky header, opens under the menu
    var input = bar.querySelector('input');
    function set(open) {
      document.body.classList.toggle('b3d-search-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open && input) setTimeout(function () { input.focus(); }, 30);
    }
    btn.addEventListener('click', function () { set(!document.body.classList.contains('b3d-search-open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('b3d-search-open')) { set(false); btn.focus(); }
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '') && window.innerWidth > 700) { e.preventDefault(); set(true); }
    });
    // a search already typed (results page) keeps the box open
    if (input && new URLSearchParams(location.search).get('q')) set(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
