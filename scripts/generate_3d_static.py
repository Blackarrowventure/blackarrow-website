#!/usr/bin/env python3
"""Generates pre-rendered, crawlable static pages for the Black Arrow 3D
store: one page per product at /3d/product/<id>/ (+ /3d/ar/product/<id>/),
one landing page per category at /3d/shop/<slug>/ (+ AR), and the AR
mirrors of the homepage and shop index.

Run this after ANY change to 3d/assets/data/3d-products.json (new product,
price change, new category) — it is the only thing that keeps the
pre-rendered pages in sync with the catalog. The interactive site (cart,
compare, live shop filtering) is untouched; 3d-store.js still hydrates
every one of these pages on load exactly as before, this script only
bakes in the same content server-side so search engines see it without
running JavaScript.

Usage: python scripts/generate_3d_static.py
"""
import json
import urllib.parse
import sys
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRODUCTS_JSON = os.path.join(ROOT, '3d', 'assets', 'data', '3d-products.json')
I18N_JSON = os.path.join(ROOT, 'scripts', '_3d-i18n-dump.json')
PRODUCT_TEMPLATE = os.path.join(ROOT, '3d', 'product', 'index.html')
SHOP_TEMPLATE = os.path.join(ROOT, '3d', 'shop', 'index.html')
HOME_TEMPLATE = os.path.join(ROOT, '3d', 'index.html')

SITE = 'https://www.blackarrowksa.com'

CATEGORY_SLUGS = {
    '3D Printers': '3d-printers',
    'Filament': 'filament',
    'Accessories': 'accessories',
    '3D Artwork': '3d-artwork',
}
CATEGORY_NAV_KEY = {
    '3D Printers': 'nav_3d_printers',
    'Filament': 'nav_filaments',
    'Accessories': 'nav_accessories',
    '3D Artwork': 'nav_gaming_accessories',
}

with open(I18N_JSON, encoding='utf-8') as f:
    I18N = json.load(f)

# Catalog with tonight's CRM stock applied, so Google's in-stock data matches the live store.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crm_stock import load_products  # noqa: E402
import seo_product_extras as extras  # noqa: E402
PRODUCTS = load_products()
# Photo sizes + small copies (scripts/build_3d_image_sizes.py).
_SIZES_JSON = os.path.join(ROOT, '3d', 'assets', 'data', '3d-image-sizes.json')
IMG_SIZES = json.load(open(_SIZES_JSON, encoding='utf-8')) if os.path.isfile(_SIZES_JSON) else {}


def small_img(src, w):
    return re.sub(r'\.(webp|jpe?g|png)$', '-%dw.webp' % w, src, flags=re.I)


def img_srcset(src):
    d = IMG_SIZES.get(src)
    return (small_img(src, 500) + ' 500w, ' + src + ' ' + str(d[0]) + 'w') if d else ''


# A kit is only in stock while every part of it is (same rule as 3d-store.js).
_BY_ID = {p['id']: p for p in PRODUCTS}
for _k in PRODUCTS:
    for _it in _k.get('kit') or []:
        _c = _BY_ID.get(_it['id'])
        _v = (_c or {}).get('variants') or []
        if (not _c or _c.get('available') is False
                or (_it.get('variant') is not None and (_it['variant'] >= len(_v) or _v[_it['variant']].get('available') is False))):
            _k['available'] = False


def wa_product_text(p, lang):
    """The WhatsApp message for a product: same words as waProductText() in 3d-store.js."""
    ar = lang == 'ar'
    kind = {'3D Printers': ('this 3D printer', 'هذه الطابعة'), 'Filament': ('this filament', 'هذا الفلمنت'),
            '3D Artwork': ('this 3D printed item', 'هذه القطعة المطبوعة')}.get(p.get('category'), ('this accessory', 'هذا الملحق'))
    name = (p.get('name_ar') if ar else None) or p['name']
    lines = [T('js_wa_msg', lang) + ' ' + kind[1 if ar else 0] + ':', name]
    if name != p['name']:
        lines.append(p['name'])
    if p.get('brand') and p.get('category') != '3D Artwork':
        lines.append(('الماركة: ' if ar else 'Brand: ') + p['brand'])
    lines.append('https://www.blackarrowksa.com/3d/' + ('ar/' if ar else '') + 'product/' + p['id'] + '/')
    return '\n'.join(lines)


def T(key, lang):
    entry = I18N.get(key)
    if not entry:
        return key
    text = entry.get(lang) or entry.get('en') or key
    # Ticker messages carry their link as "Message => /path" (3d-store.js turns it into
    # an <a>); baked static text shows the message only.
    return re.sub(r' => /\S*', '', text)


# The homepage's FAQPage JSON-LD (3d/index.html) has its question/answer text
# written out plain, not as data-i18n - translate_static_chrome only bakes
# <details> text, so the AR build needs its own EN->AR swap for the schema,
# built from the same faq_qN/faq_aN keys the visible FAQ already uses.
FAQ_SCHEMA_AR = {v['en']: v['ar'] for k, v in I18N.items() if k.startswith('faq_q') or k.startswith('faq_a')}


def translate_faq_schema(html, lang):
    if lang != 'ar':
        return html
    for en, ar in FAQ_SCHEMA_AR.items():
        html = html.replace('"text": "' + en + '"', '"text": "' + ar.replace('"', '\\"') + '"') \
                   .replace('"name": "' + en + '"', '"name": "' + ar.replace('"', '\\"') + '"')
    return html


def L(p, field, lang):
    if lang == 'ar' and p.get(field + '_ar'):
        return p[field + '_ar']
    return p.get(field)


def L_specs(p, lang):
    if lang == 'ar' and p.get('specs_ar'):
        return p['specs_ar']
    return p.get('specs') or []


def L_compat(p, lang):
    if lang == 'ar' and p.get('compatibility_ar'):
        return p['compatibility_ar']
    return p.get('compatibility') or []


def L_variant(v, lang):
    if lang == 'ar' and v.get('label_ar'):
        return v['label_ar']
    return v.get('label')


def category_label(cat, lang):
    key = CATEGORY_NAV_KEY.get(cat)
    return T(key, lang) if key else cat


_js = open(os.path.join(ROOT, '3d', 'assets', 'js', '3d-store.js'), encoding='utf-8').read()
RIYAL_SVG = re.search(r"var RIYAL_SVG = '(.*?)';", _js).group(1)


def money(n, currency):
    # same official riyal symbol the live store script draws, so prerendered prices match
    if (currency or 'SAR') == 'SAR':
        return '{:,}'.format(n) + ' <small class="b3d-riyal" aria-hidden="true">' + RIYAL_SVG + '</small><span class="sr-only"> SAR</span>'
    return '{:,}'.format(n) + ' ' + currency


def first_ok_index(p):
    """Index of the first option the buyer can pick (same rule as firstOk in 3d-store.js)."""
    variants = p.get('variants') or []
    base_opt = next((v['option'] for v in variants if v.get('option')), None)
    for i, v in enumerate(variants):
        if v.get('available') is not False and (not base_opt or v.get('option') == base_opt):
            return i
    return 0


def first_available_variant_image(p):
    for v in p.get('variants') or []:
        if v.get('available') is not False and v.get('image'):
            return v['image']
    return None


def primary_image(p):
    if p.get('cardImage'):
        return p['cardImage']
    vimg = first_available_variant_image(p)
    if vimg:
        return vimg
    if p.get('images'):
        return p['images'][0]
    if p.get('image'):
        return p['image']
    return None


def product_url(p, lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/product/' + p['id'] + '/'


def category_url(cat, lang):
    slug = CATEGORY_SLUGS.get(cat, cat.lower().replace(' ', '-'))
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/shop/' + slug + '/'


def shop_url(lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/shop/'


def home_url(lang):
    return '/3d/ar/' if lang == 'ar' else '/3d/'


def abs_url(path):
    if not path:
        return ''
    return SITE + path if path.startswith('/') else SITE + '/' + path


def esc(s):
    return (s or '').replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def best_seller_label(rank, lang):
    if rank == 1:
        return T('js_best_seller_badge', lang)
    if rank == 2:
        return T('js_best_seller_badge_2', lang)
    return T('js_best_seller_badge_n', lang)


SPOOL_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>'


def spool_badge(p, lang, v=None):
    """Same tag as spoolBadgeHtml() in 3d-store.js: filament photos say 'With spool' (Refill option: 'Refill - no spool')."""
    if p.get('category') != 'Filament':
        return ''
    refill = bool(v and 'refill' in str(v.get('option') or '').lower())
    return ('<span class="b3d-spool-badge' + (' is-refill' if refill else '') + '" data-spool-badge>'
            + ('' if refill else SPOOL_SVG) + T('js_refill_no_spool' if refill else 'js_with_spool', lang) + '</span>')


def corner_badges(p, lang):
    out = ''
    if p.get('bestSeller'):
        out += '<span class="b3d-corner-badge b3d-corner-badge--bestseller">' + best_seller_label(p['bestSeller'], lang) + '</span>'
    if p.get('featured'):
        out += '<span class="b3d-corner-badge b3d-corner-badge--featured">' + T('shop_featured', lang) + '</span>'
    if p.get('onSale'):
        out += '<span class="b3d-corner-badge b3d-corner-badge--sale">' + T('js_sale_badge', lang) + '</span>'
    if p.get('id') == 'bambu-lab-a1':  # printer gift, same badge as cornerBadges() in 3d-store.js
        out += '<span class="b3d-corner-badge b3d-corner-badge--gift">' + ('هدية: 1 كجم eSUN مجانًا' if lang == 'ar' else 'Gift: 1 kg eSUN free') + '</span>'
    return out


def vat_note_html(p, lang):
    return '<span class="b3d-vat-note">' + T('js_vat_included', lang) + '</span>' if p.get('vatIncluded') else ''


def status_badge(p, lang):
    if p.get('comingSoon'):
        return '<span class="b3d-stock-badge b3d-stock-badge--soon">' + T('cat_coming_soon', lang) + '</span>'
    if p.get('preorder'):
        return '<span class="b3d-stock-badge b3d-stock-badge--pre">' + T('js_pre_order', lang) + '</span>'
    if p.get('available') is False:
        return '<span class="b3d-stock-badge b3d-stock-badge--out">' + T('js_out_of_stock', lang) + '</span>'
    return '<span class="b3d-stock-badge b3d-stock-badge--in">' + T('js_in_stock', lang) + '</span>'


def variant_price_html(v, p):
    """A variant with `oldPrice` renders as an offer (old price struck through)."""
    if v.get('oldPrice') and v['oldPrice'] > v['price']:
        return ('<span class="b3d-price b3d-price--sale">' + money(v['price'], p.get('currency')) + '</span>'
                + '<span class="b3d-price-was">' + money(v['oldPrice'], p.get('currency')) + '</span>')
    return '<span class="b3d-price">' + money(v['price'], p.get('currency')) + '</span>'


def current_price(p):
    """The price a customer actually pays for the base listing."""
    if p.get('variants'):
        ok = [v for v in p['variants'] if v.get('available') is not False] or p['variants']
        return min(v['price'] for v in ok)
    if p.get('onSale') and p.get('salePrice') is not None:
        return p['salePrice']
    return p.get('price')


def price_block(p, lang):
    variants = p.get('variants')
    if variants:
        pool = [v for v in variants if v.get('available') is not False] or variants
        prices = [v['price'] for v in pool]
        lo = min(prices)
        if all(pr == lo for pr in prices):
            return variant_price_html(pool[0], p)
        return ('<span class="b3d-price-was" style="text-decoration:none;display:block;cursor:help;" title="'
                + T('js_from_tooltip', lang) + '">' + T('js_from', lang) + '</span><span class="b3d-price">'
                + money(lo, p.get('currency')) + '</span>')
    if p.get('onSale') and p.get('salePrice') is not None:
        return ('<span class="b3d-price b3d-price--sale">' + money(p['salePrice'], p.get('currency')) + '</span>'
                + '<span class="b3d-price-was">' + money(p['price'], p.get('currency')) + '</span>')
    return '<span class="b3d-price">' + money(p['price'], p.get('currency')) + '</span>'


# Official Bambu Lab wiki page per printer model - installation, usage and
# maintenance guides, straight from the manufacturer (wiki.bambulab.com),
# plus their official YouTube channel for video tutorials. Mirrors
# BAMBU_WIKI_URL / guidesHtml() in 3d-store.js.
BAMBU_WIKI_URL = {
    'bambu-lab-a1-mini': 'https://wiki.bambulab.com/en/a1-mini',
    'bambu-lab-a1': 'https://wiki.bambulab.com/en/a1',
    'bambu-lab-a2l': 'https://wiki.bambulab.com/en/a2l',
    'bambu-lab-h2c-combo': 'https://wiki.bambulab.com/en/h2c',
    'bambu-lab-p2s': 'https://wiki.bambulab.com/en/p2s',
}
BAMBU_YOUTUBE_URL = 'https://www.youtube.com/@bambulab'


def in_the_box_html(p, lang):
    box = L(p, 'inTheBox', lang)
    if not box:
        return ''
    combo = L(p, 'inTheBoxCombo', lang)
    return ('<div class="b3d-pd__box"><h2>' + T('js_box_heading', lang) + '</h2><ul>'
            + ''.join('<li>' + esc(x) + '</li>' for x in box) + '</ul>'
            + (('<h3>' + T('js_box_combo', lang) + '</h3><ul>' + ''.join('<li>' + esc(x) + '</li>' for x in combo) + '</ul>') if combo else '')
            + '<p class="b3d-pd__src">' + T('js_box_source', lang).replace('{brand}', esc(p.get('brand'))) + '</p></div>')


def product_faq_html(p, lang):
    own = L(p, 'faq', lang) or []
    printer = p.get('category') == '3D Printers'
    store = [(T('pfaq_warranty_q', lang), T('pfaq_warranty_a_printer' if printer else ('pfaq_warranty_a_filament' if p.get('category') == 'Filament' else ('pfaq_warranty_a_accessory' if p.get('category') == 'Accessories' else 'pfaq_warranty_a_other')), lang))]
    if p.get('category') != '3D Artwork':
        store.append((T('pfaq_delivery_q', lang), T('pfaq_delivery_a_printer' if printer else 'pfaq_delivery_a_other', lang)))
    if printer:
        store.append((T('pfaq_bnpl_q', lang), T('pfaq_bnpl_a_nopaylater' if p.get('noPayLater') else 'pfaq_bnpl_a_printer', lang)))
    item = lambda qa: '<details class="b3d-pd__faq-item"><summary>' + esc(qa[0]) + '</summary><p>' + esc(qa[1]) + '</p></details>'
    return ('<div class="b3d-pd__faq"><h2>' + T('js_faq_heading', lang) + '</h2>' + ''.join(item(x) for x in own) + ''.join(item(x) for x in store)
            + (('<p class="b3d-pd__src">' + T('js_faq_source', lang).replace('{brand}', esc(p.get('brand'))) + '</p>') if own else '') + '</div>')


def guides_html(p, lang):
    wiki_url = BAMBU_WIKI_URL.get(p.get('id'))
    if not wiki_url:
        return ''
    return (
        '<div class="b3d-pd__guides"><h2>' + T('js_guides_heading', lang) + '</h2><ul>'
        + '<li><a href="' + wiki_url + '" target="_blank" rel="noopener noreferrer">' + T('js_guides_official_wiki', lang) + '</a></li>'
        + '<li><a href="' + BAMBU_YOUTUBE_URL + '" target="_blank" rel="noopener noreferrer">' + T('js_guides_official_youtube', lang) + '</a></li>'
        + '</ul></div>'
    )


def features_html(p, lang):
    items = L(p, 'features', lang) or []
    if not items:
        return ''
    return ('<div class="b3d-pd__features"><h2>' + T('js_key_features', lang) + '</h2><ul>'
            + ''.join('<li>' + esc(f) + '</li>' for f in items) + '</ul></div>')


def videos_html(p, lang):
    vids = p.get('videos') or []
    if not vids:
        return ''
    out = '<div class="b3d-pd__videos"><h2>' + T('js_see_in_action', lang) + '</h2>'
    for v in vids:
        cap = (v.get('caption_ar') if lang == 'ar' and v.get('caption_ar') else v.get('caption')) or ''
        out += ('<figure class="b3d-pd__video"><video src="' + esc(v['src']) + '"'
                + (' poster="' + esc(v['poster']) + '"' if v.get('poster') else '')
                + (' width="' + str(v['width']) + '" height="' + str(v['height']) + '"' if v.get('width') else '')
                + ' controls muted loop playsinline preload="none"' + (' aria-label="' + esc(cap) + '"' if cap else '') + '></video>'
                + ('<figcaption>' + esc(cap) + '</figcaption>' if cap else '') + '</figure>')
    return out + '</div>'


def product_detail_html(p, lang):
    name = L(p, 'name', lang)
    desc = L(p, 'description', lang) or ''
    images = p.get('images') or ([p['image']] if p.get('image') else [])
    hero_img = primary_image(p) or (images[0] if images else None)
    _set, _dim = img_srcset(hero_img) if hero_img else '', IMG_SIZES.get(hero_img)
    main_visual = ('<img src="' + hero_img + '"' + (' srcset="' + _set + '" sizes="(max-width: 860px) 92vw, 560px"' if _set else '')
                   + (' width="%d" height="%d"' % tuple(_dim) if _dim else '')
                   + ' fetchpriority="high" decoding="async" alt="' + esc(name) + '" data-pd-main-img>') if hero_img else \
        '<div class="b3d-card__visual-placeholder">' + T('js_product_image', lang) + '</div>'

    thumbs_html = ''
    if len(images) > 1:
        thumbs = []
        for i, src in enumerate(images):
            label = T('js_view_image', lang) + ' ' + str(i + 1) + ' — ' + name
            active = ' is-active' if src == hero_img else ''
            thumbs.append('<button class="b3d-pd__thumb' + active + '" data-thumb-src="' + src
                           + '" aria-label="' + esc(label) + '"><img src="' + (small_img(src, 160) if src in IMG_SIZES else src)
                           + '" alt="' + esc(label) + '" loading="lazy" decoding="async" width="80" height="80"></button>')
        thumbs_html = '<div class="b3d-pd__thumbs">' + ''.join(thumbs) + '</div>'

    specs_html = ''.join(
        '<tr><td>' + esc(row[0]) + '</td><td>' + esc(row[1]) + '</td></tr>' for row in L_specs(p, lang)
    )
    compat_list = L_compat(p, lang)
    compat_html = ''
    if compat_list:
        compat_html = ('<div class="b3d-pd__compat"><h2>' + T('js_compatibility_heading', lang) + '</h2><ul>'
                        + ''.join('<li>' + esc(c) + '</li>' for c in compat_list) + '</ul></div>')

    variants = p.get('variants')
    variant_selector_html = ''
    if variants:
        has_swatches = any(v.get('swatch') for v in variants)
        ok_idx = first_ok_index(p)
        pills = []
        # Variants with an "option" (filament With spool / Refill): one swatch per colour plus option pills.
        base_opt = next((v['option'] for v in variants if v.get('option')), None)
        for i, v in enumerate(variants):
            pressed = 'true' if i == ok_idx else 'false'
            if base_opt and v.get('option') != base_opt:
                continue
            if v.get('swatch'):
                pills.append('<button type="button" class="b3d-swatch' + (' is-unavailable' if v.get('available') is False else '')
                              + '" data-variant-idx="' + str(i)
                              + '" aria-pressed="' + pressed + '" title="'
                              + esc(L_variant(v, lang)) + '" style="background:' + v['swatch'] + ';"></button>')
            else:
                out = v.get('available') is False
                pills.append('<button type="button" class="b3d-quick-pill' + (' is-out' if out else '') + '" data-variant-idx="' + str(i)
                              + '" aria-pressed="' + pressed + '">'
                              + esc(L_variant(v, lang)) + (' (' + T('js_out_of_stock', lang) + ')' if out else '') + '</button>')
        variant_selector_html = ('<div class="b3d-pd__variants' + (' b3d-pd__swatches' if has_swatches else '')
                                  + '" data-pd-variants style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;align-items:center;">'
                                  + ''.join(pills) + '</div>')
        if base_opt:
            cur = variants[ok_idx]
            opts = []
            for v in variants:
                if v.get('option') and v['option'] not in opts:
                    opts.append(v['option'])
            opt_pills = []
            for o in opts:
                k = next((j for j, v in enumerate(variants) if v.get('option') == o and v.get('color') == cur.get('color')), -1)
                v = variants[k] if k >= 0 else {}
                out = k < 0 or v.get('available') is False
                text = (v.get('option_ar') if lang == 'ar' and v.get('option_ar') else v.get('option', o))
                opt_pills.append('<button type="button" class="b3d-quick-pill' + (' is-out' if out else '') + '" data-pd-option="' + esc(o)
                                 + '" data-variant-idx="' + str(k) + '" aria-pressed="' + ('true' if o == cur.get('option') else 'false') + '">'
                                 + esc(text) + (' (' + T('cat_coming_soon' if p.get('comingSoon') else 'js_out_of_stock', lang) + ')' if out else '') + '</button>')
            variant_selector_html += ('<div class="b3d-pd__variants" data-pd-options style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;align-items:center;">'
                                      + ''.join(opt_pills) + '</div>')
        initial_price_html = variant_price_html(variants[ok_idx], p)
        if p.get('bundlePick'):
            variant_selector_html = ''
    else:
        initial_price_html = price_block(p, lang)

    pd_available = p.get('available') is not False
    if variants and variants[first_ok_index(p)].get('available') is False:
        pd_available = False
    is_art = p.get('category') == '3D Artwork'
    compare_btn = '' if is_art else ('<button class="btn btn-outline" data-pd-compare="' + p['id'] + '">'
                                      + T('js_compare_btn', lang) + '</button>')
    add_label = T('js_pre_order', lang) if p.get('preorder') else (T('js_add_to_cart', lang) if pd_available else T('cat_coming_soon' if p.get('comingSoon') else 'js_out_of_stock', lang))
    add_disabled = '' if (pd_available or p.get('preorder')) else 'disabled'
    status = status_badge(p, lang)
    wa_msg = wa_product_text(p, lang)

    bundle_pick_html = ''
    if p.get('bundlePick'):
        by_id = {q['id']: q for q in PRODUCTS}
        bundle_items = [by_id[i] for i in p['bundlePick']['fromIds'] if i in by_id]
        bundle_pick_html = (
            '<div class="b3d-bundle-pick"><h2>' + T('js_bundle_pick_title', lang) + '</h2>'
            + '<ul>' + ''.join('<li>' + esc(L(b, 'name', lang)) + '</li>' for b in bundle_items) + '</ul></div>'
        )

    html = (
        '<div>'
        + '<div class="b3d-pd__visual' + (' b3d-pd__visual--art' if is_art else '') + '">'
        + corner_badges(p, lang) + main_visual + spool_badge(p, lang) + '</div>'
        + thumbs_html + '</div>'
        + '<div>'
        + '<div class="b3d-pd__cat">' + (('<a href="' + brand_url(p['brand'], lang) + '" style="color:inherit">' + esc(p['brand']) + '</a>' if p['brand'] in BRAND_SLUGS else esc(p['brand'])) + ' &middot; ' if p.get('brand') else '') + category_label(p.get('category'), lang) + '</div>'
        + '<h1 class="b3d-pd__title">' + esc(name) + '</h1>'
        + '<div class="b3d-pd__price" data-pd-price>' + initial_price_html + '</div>'
        + vat_note_html(p, lang)
        + variant_selector_html
        + ('<div class="b3d-pd__stock" style="margin-bottom:16px;">' + status + '</div>' if status else '')
        + '<p class="b3d-pd__desc">' + esc(desc) + '</p>'
        + features_html(p, lang)
        + bundle_pick_html
        + '<div class="b3d-pd__actions">'
        + '<div class="b3d-qty">'
        + '<button type="button" data-pd-qty="minus" aria-label="' + T('js_qty_decrease', lang) + '">−</button>'
        + '<input type="text" readonly value="1" data-pd-qty-val aria-label="' + T('js_qty_label', lang) + '">'
        + '<button type="button" data-pd-qty="plus" aria-label="' + T('js_qty_increase', lang) + '">+</button>'
        + '</div>'
        + '<button class="btn btn-primary" data-pd-add ' + add_disabled + '>' + add_label + '</button>'
        + compare_btn
        + '<a href="/3d/cart/" class="btn btn-outline">' + T('js_view_cart', lang) + '</a>'
        + '</div>'
        + '<div class="b3d-pd__contact-actions">'
        + '<a href="https://wa.me/966560224715?text=' + urllib.parse.quote(wa_msg, safe='') + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline">' + T('js_ask_whatsapp', lang) + '</a>'
        + '</div>'
        + videos_html(p, lang)
        + ('<div class="b3d-pd__specs"><h2>' + T('js_specs_heading', lang) + '</h2><table class="b3d-spec-table"><tbody>' + specs_html + '</tbody></table></div>' if specs_html else '')
        + in_the_box_html(p, lang)
        + compat_html
        + ('<div class="b3d-pd__warranty"><h2>' + T('js_warranty_heading', lang) + '</h2><p>' + esc(L(p, 'warranty', lang)) + '</p></div>' if L(p, 'warranty', lang) else '')
        + guides_html(p, lang)
        + product_faq_html(p, lang)
        + '<div class="b3d-pd__shipreturn">'
        + '<div><strong>' + T('js_shipping_heading', lang) + '</strong><p>' + T('js_shipping_desc', lang) + '</p></div>'
        + '<div><strong>' + T('js_returns_heading', lang) + '</strong><p>' + T('js_returns_desc_prefix', lang)
        + ' <a href="/3d/returns/">' + T('footer_returns', lang) + '</a> ' + T('js_returns_desc_suffix', lang) + '</p></div>'
        + '</div>'
        + '</div>'
    )
    return html


I18N_ATTR_RE = re.compile(r'(<([a-zA-Z0-9]+)([^>]*?)\bdata-i18n="([a-zA-Z0-9_]+)"([^>]*)>)(.*?)(</\2>)', re.DOTALL)
I18N_PLACEHOLDER_RE = re.compile(r'data-i18n-placeholder="([a-zA-Z0-9_]+)"')


def translate_static_chrome(html, lang):
    """Bakes data-i18n text (and data-i18n-placeholder attrs) into the given
    language, exactly like 3d-i18n.js's translateStaticPage() does at
    runtime (both just set textContent from the same dictionary) — so the
    pre-rendered HTML matches what JS would produce, with nothing invented."""

    def repl(m):
        open_tag, tag, pre_attrs, key, post_attrs, _inner, close_tag = m.groups()
        val = T(key, lang)
        return open_tag + esc(val) + close_tag

    html = I18N_ATTR_RE.sub(repl, html)
    html = I18N_PLACEHOLDER_RE.sub(lambda m: 'data-i18n-placeholder="' + m.group(1) + '" placeholder="' + esc(T(m.group(1), lang)) + '"', html)
    return html


def localize_ar_hrefs(html, lang):
    """The shared nav/footer chrome (copied as-is from the EN templates)
    only has its text translated by translate_static_chrome(); its hrefs
    still point at the English home/shop/blog URLs. On AR pages, redirect
    the handful of links that DO have a real Arabic twin (home, shop
    index, shop's own ?cat= filters, blog index) to their /3d/ar/...
    equivalent. Everything without an Arabic twin yet (cart, account,
    compare, terms, returns, individual blog posts linked from outside
    their own page) is deliberately left pointing at the English-only
    page."""
    if lang != 'ar':
        return html
    html = html.replace('href="/3d/shop/?cat=', 'href="/3d/ar/shop/?cat=')
    html = html.replace('href="/3d/shop/?brand=', 'href="/3d/ar/shop/?brand=')
    for slug in CATEGORY_SLUGS.values():
        html = html.replace('href="/3d/shop/' + slug + '/"', 'href="/3d/ar/shop/' + slug + '/"')
    html = html.replace('href="/3d/brands/', 'href="/3d/ar/brands/')
    # Blog posts that have an Arabic twin (city guides, buying guides on the home page).
    html = re.sub(r'href="/3d/blog/([a-z0-9-]+)/"',
                  lambda m: 'href="/3d/ar/blog/' + m.group(1) + '/"'
                  if os.path.isfile(os.path.join(ROOT, '3d', 'ar', 'blog', m.group(1), 'index.html')) else m.group(0), html)
    for _slug in ('3d-printing-service-saudi-arabia', 'shipping', 'quote', 'offers', 'business', 'reviews', 'warranty', 'about'):
        html = html.replace('href="/3d/' + _slug + '/"', 'href="/3d/ar/' + _slug + '/"')
    html = re.sub(r'href="/3d/product/([a-z0-9-]+)/"', r'href="/3d/ar/product/\1/"', html)
    html = html.replace('href="/3d/shop/"', 'href="/3d/ar/shop/"')
    html = html.replace('href="/3d/rewards/"', 'href="/3d/ar/rewards/"')
    html = html.replace('href="/3d/blog/"', 'href="/3d/ar/blog/"')
    html = html.replace('href="/3d/"', 'href="/3d/ar/"')
    return html


def set_lang_attrs(html, lang):
    html = html.replace('<html lang="en" dir="ltr">', '<html lang="ar" dir="rtl">' if lang == 'ar' else '<html lang="en" dir="ltr">')
    return html


def lang_toggle_link(html, lang, counterpart_url):
    """Replaces the JS localStorage-toggle button with a real link to the
    counterpart page — these pages have a genuine separate URL per
    language now, so the toggle should navigate there directly instead of
    reloading in place."""
    label = 'EN' if lang == 'ar' else 'AR'
    old = '<button class="navbar__pill" data-lang-toggle type="button">AR</button>'
    new = '<a class="navbar__pill" href="' + counterpart_url + '">' + label + '</a>'
    return html.replace(old, new)


def write(path, content):
    d = os.path.dirname(path)
    if not os.path.isdir(d):
        os.makedirs(d)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(content)


def _ship(label, price, lo, hi):
    return {
        '@type': 'OfferShippingDetails',
        'shippingLabel': label,
        'shippingRate': {'@type': 'MonetaryAmount', 'value': price, 'currency': 'SAR'},
        'shippingDestination': {'@type': 'DefinedRegion', 'addressCountry': 'SA'},
        # Orders are dispatched the next day at the latest (Afzal, 9 Dec 2026); delivery is 7 working days max.
        'deliveryTime': {'@type': 'ShippingDeliveryTime',
                         'handlingTime': {'@type': 'QuantitativeValue', 'minValue': 0, 'maxValue': 1, 'unitCode': 'DAY'},
                         'transitTime': {'@type': 'QuantitativeValue', 'minValue': lo, 'maxValue': hi, 'unitCode': 'DAY'}},
    }


SHIPPING_DETAILS = [_ship('Standard shipping', 30, 4, 6), _ship('Fast shipping', 50, 2, 3)]


# Unused printers and filament can be returned within 7 days (see /3d/returns/);
# everything else: defects, wrong product or shipping damage within 3 days.
RETURN_7_DAY_CATEGORIES = ('3D Printers', 'Filament')


def merchant_return_policy(p):
    seven = p.get('category') in RETURN_7_DAY_CATEGORIES
    return {
        '@type': 'MerchantReturnPolicy',
        'applicableCountry': 'SA',
        'returnPolicyCategory': 'https://schema.org/MerchantReturnFiniteReturnWindow',
        'merchantReturnDays': 7 if seven else 3,
        'merchantReturnLink': SITE + '/3d/returns/',
        'returnMethod': 'https://schema.org/ReturnByMail',
        # Change-of-mind returns: the customer arranges and pays the return shipping (returns policy, section 7).
        'returnFees': 'https://schema.org/ReturnFeesCustomerResponsibility' if seven else 'https://schema.org/FreeReturn',
    }


def build_product_page(p, lang):
    with open(PRODUCT_TEMPLATE, encoding='utf-8') as f:
        html = f.read()

    name = L(p, 'name', lang)
    desc = L(p, 'shortDesc', lang) or L(p, 'description', lang) or ''
    url = SITE + product_url(p, lang)
    img = abs_url(primary_image(p))
    price_now = current_price(p)
    price_txt = ('{:g}'.format(price_now) if isinstance(price_now, (int, float)) else str(price_now))
    def _fit(*cands):
        for c in cands:
            if len(c) <= 60:
                return c
        return cands[-1]

    def _iso_dt(d):
        """Google wants a date-time with a timezone for VideoObject.uploadDate."""
        return d if 'T' in d else d + 'T12:00:00+03:00'

    def _clip(text, room):
        """The first sentence of text, or its first clause, if it fits whole; never a cut-off phrase."""
        text = (text or '').split('. ')[0].strip().rstrip('.')
        if len(text) <= room:
            return text
        for sep in (' — ', ': '):
            part = text.split(sep)[0].strip()
            if 25 < len(part) <= room:
                return part
        return ''  # never a phrase cut off with '…' (it read as broken in search results)

    # "from" when the options cost different amounts; stock as the store shows it tonight.
    prices = sorted({v['price'] for v in (p.get('variants') or []) if v.get('available') is not False})
    if isinstance(price_now, (int, float)):
        price_txt = '{:,.2f}'.format(price_now).replace('.00', '') if price_now % 1 else '{:,}'.format(int(price_now))
    from_price = len(prices) > 1
    available = p.get('available') is not False
    preorder = bool(p.get('preorder'))
    art = p.get('category') == '3D Artwork'
    printer = p.get('category') == '3D Printers'
    # Search results show about 155 characters of a description.
    LIMIT = 155
    combo_named = printer and 'combo' not in name.lower() and extras.combo_pair(p)[1] is not None
    if lang == 'ar':
        price_ar = ('ابتداءً من ' if from_price else '') + price_txt + ' ريال'
        lead = ('طابعة ' + name if printer and not name.startswith('طابعة') else name)
        if art:
            seo_title = _fit(name + ' | هدية مطبوعة ثلاثية الأبعاد | Black Arrow', name + ' | هدايا ثلاثية الأبعاد | Black Arrow', name + ' | Black Arrow 3D', name)
            head = name + ' بسعر ' + price_ar + '. '
            tail = ' نطبعها في السعودية، والتوصيل مجاني للطلبات فوق 100 ريال.'
        else:
            short = re.sub(r'\s*بقطر 1\.75 مم \(1 كجم\)', '', lead)  # filament: keep "في السعودية" inside 60 characters
            if combo_named:  # Saudi buyers search "... combo" (GSC, Dec 2026): name it in the title
                lead = short = lead + ' كومبو'
            seo_title = _fit('سعر ' + lead + ' في السعودية | Black Arrow 3D', lead + ' في السعودية | Black Arrow 3D',
                             'سعر ' + short + ' في السعودية | Black Arrow 3D', 'سعر ' + short + ' في السعودية', lead + ' | Black Arrow 3D', name)
            fem = 'ة' if printer else ''
            stock = '، متوفر' + fem + ' الآن' if available and not preorder else ('، متاح' + fem + ' للطلب المسبق' if preorder else '')
            head = name + ' بسعر ' + price_ar + ' شامل الضريبة' + stock + '. '
            tail = (' توصيل مجاني لكل مناطق السعودية.' if printer and p.get('noPayLater')
                    else ' توصيل مجاني لكل مناطق السعودية وتقسيط مع تابي وتمارا.' if printer
                    else ' توصيل سريع لكل مناطق السعودية.')
    else:
        price_en = ('from ' if from_price else '') + price_txt + ' SAR'
        lead = (name + ' 3D Printer' if printer and '3D Printer' not in name else name)
        if art:
            seo_title = _fit(name + ' | 3D Printed Gift | Black Arrow 3D', name + ' | 3D Printed | Black Arrow 3D', name + ' | Black Arrow 3D', name)
            head = name + ', ' + price_en + '. '
            tail = ' Made in Saudi Arabia. Free delivery on gift orders over 100 SAR.'
        else:
            short = name.replace(' 1.75 mm (1 kg)', ' 1kg')  # filament: keep "Saudi Arabia" inside 60 characters
            tname = name + ' Combo' if combo_named else name  # Saudi buyers search "... combo" (GSC, Dec 2026)
            seo_title = _fit(tname + ' Price in Saudi Arabia | Black Arrow 3D', tname + ' Price in Saudi Arabia',
                             lead + ' in Saudi Arabia | Black Arrow 3D', short + ' Price in Saudi Arabia',
                             short + ' in Saudi Arabia', short + ' in KSA', name + ' | Black Arrow 3D', name)
            stock = ', in stock' if available and not preorder else (', available to pre-order' if preorder else '')
            head = name + ': ' + price_en + ' incl. VAT' + stock + '. '
            tail = (' Free delivery across Saudi Arabia.' if printer and p.get('noPayLater')
                    else ' Free delivery across Saudi Arabia, or split it with Tabby or Tamara.' if printer
                    else ' Fast delivery across Saudi Arabia.')
    if p.get('category') == 'Filament':  # "... 1.75 mm (1 kg)" in the name leaves no room for colours and temperature
        dname = re.sub(r'\s*بقطر 1\.75 مم \(1 كجم\)', ' 1 كجم', name) if lang == 'ar' else name.replace(' 1.75 mm (1 kg)', ' 1 kg')
        head = head.replace(name, dname, 1)
    room = LIMIT - len(head) - len(tail) - 1
    hooks = [h for h in extras.meta_hook(p, lang).split('\n') if h]
    if hooks and len(hooks[0]) > room:
        hooks.insert(1, re.split(r', up to |، وسرعة حتى ', hooks[0])[0])
    hook = next((h for h in hooks if 25 < len(h) <= room), '')
    if not hook and lang != 'ar' and tail == ' Fast delivery across Saudi Arabia.':  # a shorter tail makes room for the product's own line
        tail = ' Delivery across Saudi Arabia.'
        hook = next((h for h in hooks if 25 < len(h) <= room + 5), '')
    hook = hook or _clip(desc, room)
    seo_desc = head + (hook + '.' if len(hook) > 25 else '') + tail
    if art:  # gift pages: name, the piece's own one-liner, price, then delivery
        cands = []
        for sd in extras.short_desc_options(p, lang):
            if lang == 'ar':
                cands += [name + ': ' + sd + '. السعر ' + price_ar + '، نطبعها في السعودية والتوصيل مجاني من 100 ريال.',
                          name + ': ' + sd + '. السعر ' + price_ar + '.']
            else:
                pe = price_en[0].upper() + price_en[1:]
                cands += [name + ': ' + sd + '. ' + pe + ', printed in Saudi Arabia. Free delivery from 100 SAR.',
                          name + ': ' + sd + '. ' + pe + ', printed in Saudi Arabia.']
        seo_desc = next((c for c in cands if len(c) <= 160), seo_desc)
    seo_desc = seo_desc.replace('..', '.').replace('  ', ' ').strip()
    # Hand-written overrides from the catalog win (seoTitle / seoDescription, + _ar).
    sfx = '_ar' if lang == 'ar' else ''
    seo_title = p.get('seoTitle' + sfx) or seo_title
    seo_desc = p.get('seoDescription' + sfx) or seo_desc

    html = set_lang_attrs(html, lang)
    html = html.replace(
        '<meta name="description" content="Full specs, SAR pricing and warranty details for 3D printers, filament and accessories at Black Arrow 3D — order online with delivery across Saudi Arabia.">',
        '<meta name="description" content="' + esc(seo_desc) + '">'
    )
    html = html.replace('<meta property="og:title" content="Product — Black Arrow 3D">',
                         '<meta property="og:title" content="' + esc(seo_title) + '">')
    html = html.replace('<meta property="og:description" content="Full specs, SAR pricing and warranty details — order online with delivery across Saudi Arabia.">',
                         '<meta property="og:description" content="' + esc(seo_desc) + '">')
    html = html.replace('<meta property="og:url" content="https://www.blackarrowksa.com/3d/product/">',
                         '<meta property="og:url" content="' + url + '">')
    if img:
        html = html.replace('<meta property="og:image" content="https://www.blackarrowksa.com/assets/images/black-arrow-og.png">',
                             '<meta property="og:image" content="' + img + '">')
    html = html.replace('<link rel="canonical" href="https://www.blackarrowksa.com/3d/product/" data-pd-canonical>',
                         '<link rel="canonical" href="' + url + '">'
                         + '\n  <link rel="alternate" hreflang="en" href="' + SITE + product_url(p, "en") + '">'
                         + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + product_url(p, "ar") + '">'
                         + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + product_url(p, "en") + '">')
    html = html.replace('<title>Product — Black Arrow 3D</title>', '<title>' + esc(seo_title) + '</title>')

    price_value = current_price(p)
    offer = {
        '@type': 'Offer',
        'price': price_value,
        'priceCurrency': p.get('currency', 'SAR'),
        'availability': ('https://schema.org/OutOfStock' if p.get('available') is False or p.get('comingSoon')
                         else 'https://schema.org/PreOrder' if p.get('preorder')
                         else 'https://schema.org/InStock'),
        'itemCondition': 'https://schema.org/NewCondition',
        'url': url,
        'hasMerchantReturnPolicy': merchant_return_policy(p),
        'shippingDetails': SHIPPING_DETAILS,
    }
    json_ld = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        'name': name,
        'description': desc,
        'url': url,
        'sku': p.get('sku', p['id']),
        'brand': {'@type': 'Brand', 'name': p.get('brand', 'Black Arrow 3D')},
        'image': [abs_url(i) for i in (p.get('images') or [])],
        'offers': offer,
    }
    json_ld.update(product_review_ld(p, lang))
    faq_ld = extras.product_jsonld(p, lang, json_ld)
    breadcrumb_ld = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Black Arrow Venture', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Black Arrow 3D', 'item': SITE + home_url(lang)},
            {'@type': 'ListItem', 'position': 3, 'name': T('nav_shop', lang), 'item': SITE + shop_url(lang)},
            {'@type': 'ListItem', 'position': 4, 'name': name, 'item': url},
        ],
    }
    _hero = primary_image(p)
    _pre = ''
    if _hero:
        _set = img_srcset(_hero)
        _pre = ('  <link rel="preload" as="image" href="' + _hero + '"'
                + (' imagesrcset="' + _set + '" imagesizes="(max-width: 860px) 92vw, 560px"' if _set else '')
                + ' fetchpriority="high">\n')
    video_ld = ''
    for v in (p.get('videos') or []):
        cap = (v.get('caption_ar') if lang == 'ar' and v.get('caption_ar') else v.get('caption')) or name
        video_ld += '  <script type="application/ld+json">' + json.dumps({
            '@context': 'https://schema.org', '@type': 'VideoObject',
            'name': name + ': ' + cap, 'description': cap,
            'thumbnailUrl': abs_url(v['poster']) if v.get('poster') else None,
            'contentUrl': abs_url(v['src']),
            'uploadDate': _iso_dt(v.get('uploadDate') or p.get('videoDate') or '2026-11-04'),
        }, ensure_ascii=False) + '</script>\n'
    html = html.replace('</head>',
                         _pre
                         + video_ld
                         + '  <script type="application/ld+json" data-b3d-static-ld>' + json.dumps(json_ld, ensure_ascii=False) + '</script>\n'
                         + '  <script type="application/ld+json">' + json.dumps(breadcrumb_ld, ensure_ascii=False) + '</script>\n'
                         + faq_ld
                         + '</head>')

    html = translate_static_chrome(html, lang)
    html = localize_ar_hrefs(html, lang)
    html = lang_toggle_link(html, lang, product_url(p, 'ar' if lang == 'en' else 'en'))

    html = html.replace('<span data-b3d-crumb data-i18n="pd_crumb_default">' + T('pd_crumb_default', 'en') + '</span>',
                         '<span data-b3d-crumb>' + esc(name) + '</span>')
    html = html.replace('<span data-b3d-crumb>' + esc(T('pd_crumb_default', lang)) + '</span>',
                         '<span data-b3d-crumb>' + esc(name) + '</span>')

    detail_html = product_detail_html(p, lang)
    html = html.replace(
        '<div class="b3d-pd" data-b3d-product">',
        '<div class="b3d-pd" data-b3d-product>'
    )
    html = re.sub(
        r'<div class="b3d-pd" data-b3d-product>.*?</div>\s*\n\s*(<div data-b3d-related></div>)',
        lambda m: ('<div class="b3d-pd" data-b3d-product>' + detail_html + '</div>\n\n        '
                   + extras.product_block(p, lang) + '\n\n        ' + product_reviews_html(p, lang) + '\n\n        ' + related_products_html(p, lang)),
        html, count=1, flags=re.DOTALL
    )

    out_path = os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', 'product', p['id'], 'index.html')
    write(out_path, html)


CATEGORY_SEO = {
    '3D Printers': {
        'en': ('3D Printers in KSA & Saudi Arabia | Bambu Lab, Creality & More',
               'Buy 3D printers online in KSA: Bambu Lab, Creality, Elegoo, Anycubic, Snapmaker and Flashforge. Prices in SAR with delivery across Saudi Arabia.',
               'Browse 3D printers for beginners, hobbyists, students and professionals. Every price is in Saudi riyals and orders are delivered across Saudi Arabia. Compare models by price and build volume in the shop, or read our buying guides before you choose.'),
        'ar': ('طابعات 3D ثلاثية الأبعاد في السعودية | Black Arrow 3D',
               'اشترِ طابعات 3D ثلاثية الأبعاد أونلاين في السعودية: بامبو لاب Bambu Lab وCreality وElegoo وAnycubic وSnapmaker وFlashforge. الأسعار بالريال مع التوصيل لكل مناطق المملكة.',
               'تصفّح الطابعات ثلاثية الأبعاد للمبتدئين والهواة والطلاب والمحترفين. جميع الأسعار بالريال السعودي والتوصيل لكل مناطق المملكة. قارن الطرازات حسب السعر وحجم الطباعة في المتجر، أو اقرأ أدلة الشراء قبل الاختيار.'),
    },
    'Filament': {
        'en': ('3D Printer Filament in KSA | PLA & PETG | Black Arrow 3D',
               'Buy 3D printer filament in Saudi Arabia: Bambu Lab, SUNLU and KINGROON PLA, PLA Matte, PETG and PETG HS in 1 kg spools. Prices in SAR, delivered KSA-wide.',
               'Filament for your 3D printer, priced in Saudi riyals and delivered across Saudi Arabia. Not sure which material to pick? Read our PLA vs PETG vs ABS filament guide.'),
        'ar': ('فلمنت وخيوط الطباعة 3D في السعودية | Black Arrow 3D',
               'اشترِ فلمنت الطباعة ثلاثية الأبعاد في السعودية: PLA وPLA Matte وPETG وPETG HS من Bambu Lab وSUNLU وKINGROON، بكرات 1 كجم. الأسعار بالريال مع التوصيل لكل المملكة.',
               'خيوط لطابعتك ثلاثية الأبعاد بالريال السعودي مع التوصيل لكل مناطق المملكة. لست متأكدًا من الخامة؟ اقرأ دليلنا للمقارنة بين PLA وPETG وABS.'),
    },
    'Accessories': {
        'en': ('3D Printer Accessories in Saudi Arabia | Black Arrow 3D',
               '3D printer accessories in Saudi Arabia: Bambu Lab AMS lite, AMS 2 Pro and AMS HT, plus A1 series hot ends and spare parts. Prices in SAR, delivered KSA-wide.',
               'Spare parts and upgrades for your 3D printer, priced in Saudi riyals and delivered across Saudi Arabia. See our maintenance guide for when to replace a hotend or extruder.'),
        'ar': ('إكسسوارات الطابعات ثلاثية الأبعاد في السعودية | Black Arrow',
               'اشترِ إكسسوارات وقطع غيار الطابعات ثلاثية الأبعاد في السعودية: هوت إند ووحدات بثق وغيرها لطابعات Bambu Lab سلسلة A1. الأسعار بالريال.',
               'قطع غيار وترقيات لطابعتك ثلاثية الأبعاد بالريال السعودي مع التوصيل لكل مناطق المملكة. اطّلع على دليل الصيانة لمعرفة متى تستبدل الهوت إند أو وحدة البثق.'),
    },
    '3D Artwork': {
        'en': ('3D Printed Gifts & Keychains in Saudi Arabia | Black Arrow',
               'Shop 3D printed artwork, keychains and gifts made by Black Arrow in Saudi Arabia, including Saudi National Day designs. Prices in SAR.',
               'Unique 3D printed artwork, keychains, decor and gifts, printed by Black Arrow, including Saudi National Day designs. Priced in Saudi riyals and delivered across Saudi Arabia.'),
        'ar': ('هدايا ومفاتيح ثلاثية الأبعاد في السعودية | Black Arrow',
               'تسوّق أعمالًا فنية وميدالِيات مفاتيح وهدايا مطبوعة بالطباعة ثلاثية الأبعاد من Black Arrow في السعودية، بما فيها تصاميم اليوم الوطني السعودي. الأسعار بالريال.',
               'أعمال فنية وميدالِيات مفاتيح وديكور وهدايا مطبوعة بالطباعة ثلاثية الأبعاد من Black Arrow، بما فيها تصاميم اليوم الوطني السعودي. الأسعار بالريال السعودي والتوصيل لكل مناطق المملكة.'),
    },
}


BRAND_SLUGS = {'Bambu Lab': 'bambu-lab', 'Flashforge': 'flashforge', 'eSUN': 'esun', 'KINGROON': 'kingroon'}
# A brand only gets an indexable page when it has enough stock and its own
# copy here (thin one-product brand pages are just duplicate filter pages).
BRAND_MIN_PRODUCTS = 3
BRAND_SEO = {
    'Bambu Lab': {
        'en': ('Bambu Lab Saudi Arabia (KSA): 3D Printers, AMS & Filament',
               'Buy Bambu Lab in Saudi Arabia: A1, A1 mini, P2S, P3C, H2 and H3C printers, AMS units, PLA Basic filament and spare parts. SAR prices, delivery across KSA.',
               'Bambu Lab 3D printers and spare parts, priced in Saudi riyals and delivered across Saudi Arabia. Compare models by price and build volume in the shop.'),
        'ar': ('بامبو لاب Bambu Lab في السعودية: طابعات 3D وفلمنت | Black Arrow 3D',
               'اشترِ طابعات بامبو لاب Bambu Lab ثلاثية الأبعاد ووحدات AMS والفلمنت وقطع الغيار في السعودية من Black Arrow 3D. الأسعار بالريال مع التوصيل لكل مناطق المملكة.',
               'طابعات Bambu Lab ثلاثية الأبعاد وقطع الغيار بالريال السعودي مع التوصيل لكل مناطق المملكة. قارن الموديلات بالسعر وحجم الطباعة في المتجر.'),
    },
    'Flashforge': {
        'en': ('Flashforge 3D Printers in KSA: AD5X, Adventurer 5M | Black Arrow 3D',
               'Buy Flashforge 3D printers in Saudi Arabia: the AD5X multicolour printer, Adventurer 5M and Creator 5 Pro. Prices in SAR incl. VAT, delivery across KSA.',
               'Flashforge 3D printers priced in Saudi riyals including VAT and delivered across Saudi Arabia.'),
        'ar': ('طابعات فلاش فورج Flashforge في السعودية: AD5X وAdventurer 5M | Black Arrow 3D',
               'اشترِ طابعات فلاش فورج Flashforge ثلاثية الأبعاد في السعودية: AD5X متعددة الألوان وAdventurer 5M وCreator 5 Pro. الأسعار بالريال شامل الضريبة مع التوصيل لكل المملكة.',
               'طابعات Flashforge ثلاثية الأبعاد بالريال السعودي شامل الضريبة مع التوصيل لكل مناطق المملكة.'),
    },
    'eSUN': {
        'en': ('eSUN Filament in KSA: PLA, PETG, ABS+, ASA+, TPU | Black Arrow 3D',
               'Buy eSUN 3D printer filament in Saudi Arabia: PLA Basic, PLA-Matte, PETG-Basic, ABS+, ASA+ and eTPU-95A, 1.75 mm 1 kg spools. Prices in SAR, delivery across KSA.',
               'eSUN 1.75 mm filament in 1 kg spools, priced in Saudi riyals and delivered across Saudi Arabia.'),
        'ar': ('فلمنت eSUN في السعودية: PLA وPETG وABS+ وASA+ وTPU | Black Arrow 3D',
               'اشترِ فلمنت eSUN للطابعات ثلاثية الأبعاد في السعودية: PLA Basic وPLA-Matte وPETG-Basic وABS+ وASA+ وeTPU-95A، بكرات 1 كجم بقطر 1.75 مم. الأسعار بالريال مع التوصيل لكل المملكة.',
               'فلمنت eSUN بقطر 1.75 مم في بكرات 1 كجم بالريال السعودي مع التوصيل لكل مناطق المملكة.'),
    },
    'KINGROON': {
        'en': ('KINGROON Filament in KSA: PLA, Matte PLA, PETG | Black Arrow 3D',
               'Buy KINGROON 3D printer filament in Saudi Arabia: PLA Basic, Matte PLA, PETG Basic and PETG HS high-speed, 1.75 mm 1 kg spools from 65 SAR. Delivery across KSA.',
               'KINGROON 1.75 mm filament in 1 kg spools, priced in Saudi riyals and delivered across Saudi Arabia.'),
        'ar': ('فلمنت كينغرون KINGROON في السعودية: PLA وPETG | Black Arrow 3D',
               'اشترِ فلمنت KINGROON للطابعات ثلاثية الأبعاد في السعودية: PLA Basic وMatte PLA وPETG Basic وPETG HS عالي السرعة، بكرات 1 كجم بقطر 1.75 مم من 65 ريالًا مع التوصيل لكل المملكة.',
               'فلمنت KINGROON بقطر 1.75 مم في بكرات 1 كجم بالريال السعودي مع التوصيل لكل مناطق المملكة.'),
    },
}


# ---- Product reviews (22 Dec 2026): approved reviews of each product, shown on its page and in
# its Product JSON-LD (aggregateRating + review) so Google can show stars. Read from Supabase at
# build time (public read-only RPC); if that fails the last good copy in
# scripts/product-reviews-cache.json is used, so a network hiccup never drops the stars.
_PRODUCT_REVIEWS = None
REVIEWS_CACHE = os.path.join(ROOT, 'scripts', 'product-reviews-cache.json')


def product_reviews(pid):
    global _PRODUCT_REVIEWS
    if _PRODUCT_REVIEWS is None:
        rows = None
        try:
            import urllib.request
            cfg = open(os.path.join(ROOT, '3d', 'assets', 'js', '3d-supabase-config.js'), encoding='utf-8').read()
            url = re.search(r"url:\s*'([^']+)'", cfg).group(1)
            key = re.search(r"anonKey:\s*'([^']+)'", cfg).group(1)
            req = urllib.request.Request(url + '/rest/v1/rpc/get_all_product_reviews', data=b'{}', method='POST',
                                         headers={'Content-Type': 'application/json', 'apikey': key, 'Authorization': 'Bearer ' + key})
            with urllib.request.urlopen(req, timeout=20) as r:
                rows = json.loads(r.read().decode('utf-8'))
            if not isinstance(rows, list):
                rows = None
            else:
                with open(REVIEWS_CACHE, 'w', encoding='utf-8', newline='\n') as f:
                    json.dump(rows, f, ensure_ascii=False, indent=1)
        except Exception as e:  # function not created yet, offline, ...
            print('product reviews: live read failed (' + type(e).__name__ + '), using cache')
        if rows is None:
            try:
                rows = json.load(open(REVIEWS_CACHE, encoding='utf-8'))
            except Exception:
                rows = []
        _PRODUCT_REVIEWS = {}
        for r in rows:
            if r.get('product_id') and isinstance(r.get('rating'), int) and 1 <= r['rating'] <= 5:
                _PRODUCT_REVIEWS.setdefault(r['product_id'], []).append(r)
    return _PRODUCT_REVIEWS.get(pid, [])


def _review_text(r, lang):
    return (r.get('comment_ar') if lang == 'ar' else r.get('comment_en')) or r.get('comment') or ''


def product_review_ld(p, lang):
    revs = product_reviews(p['id'])
    if not revs:
        return {}
    avg = sum(r['rating'] for r in revs) / len(revs)
    return {
        'aggregateRating': {'@type': 'AggregateRating', 'ratingValue': round(avg, 1), 'reviewCount': len(revs),
                            'bestRating': 5, 'worstRating': 1},
        'review': [{'@type': 'Review', 'author': {'@type': 'Person', 'name': r['name']},
                    'reviewRating': {'@type': 'Rating', 'ratingValue': r['rating'], 'bestRating': 5, 'worstRating': 1},
                    'reviewBody': _review_text(r, lang), 'datePublished': str(r.get('created_at', ''))[:10]}
                   for r in revs[:5]],
    }


def product_reviews_html(p, lang):
    """Static reviews section; 3d-reviews.js swaps in the live list and the review form."""
    revs = product_reviews(p['id'])
    ar = lang == 'ar'
    title = 'تقييمات العملاء لهذا المنتج' if ar else 'Customer reviews of this product'
    write_lbl = 'اكتب تقييمًا' if ar else 'Write a review'
    head = ('<div class="b3d-reviews__top"><h2 id="b3d-reviews-title">' + esc(title) + '</h2>'
            + '<a class="btn btn-outline" href="?review=1#b3d-pd-product-reviews">' + esc(write_lbl) + '</a></div>')
    if revs:
        avg = sum(r['rating'] for r in revs) / len(revs)
        n = len(revs)
        based = (('بناءً على تقييم واحد' if n == 1 else 'بناءً على ' + str(n) + ' تقييمات') if ar
                 else ('Based on 1 review' if n == 1 else 'Based on ' + str(n) + ' reviews'))
        body = ('<div class="b3d-reviews__summary"><span class="b3d-reviews__avg">' + ('%.1f' % avg) + '</span>'
                + '<span class="b3d-stars" aria-label="' + ('%.1f' % avg) + (' من 5' if ar else ' out of 5') + '">'
                + '★' * int(round(avg)) + '☆' * (5 - int(round(avg))) + '</span>'
                + '<span class="b3d-reviews__count">' + esc(based) + '</span></div><div class="b3d-reviews__list">'
                + ''.join('<article class="b3d-review"><div class="b3d-review__head"><strong>' + esc(r['name']) + '</strong>'
                          + '<span class="b3d-stars" aria-label="' + str(r['rating']) + (' من 5' if ar else ' out of 5') + '">'
                          + '★' * r['rating'] + '☆' * (5 - r['rating']) + '</span></div>'
                          + '<p dir="auto">' + esc(_review_text(r, lang)) + '</p></article>' for r in revs[:10])
                + '</div>')
    else:
        body = '<p class="b3d-reviews__none">' + esc('لا توجد تقييمات لهذا المنتج بعد. اشتريته منا؟ كن أول من يقيّمه.' if ar
                                                    else 'No reviews of this product yet. Bought it from us? Be the first to review it.') + '</p>'
    return ('<section class="container b3d-hub-section b3d-reviews" id="b3d-pd-product-reviews" data-b3d-reviews="product" data-product="'
            + esc(p['id']) + '" aria-labelledby="b3d-reviews-title">' + head + body + '</section>')


def brand_url(brand, lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/brands/' + BRAND_SLUGS[brand] + '/'




HREFLANG_RX = re.compile(r'\n?[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*">')


def strip_hreflang(html):
    """Templates (home, shop) now carry their own English hreflang set; every page
    built from them writes its own, so drop the inherited lines first."""
    return HREFLANG_RX.sub('', html)


TEMPLATE_BREADCRUMB_RX = re.compile(r'\n?[ \t]*<script type="application/ld\+json">\s*\{\s*"@context": "https://schema.org",\s*"@type": "BreadcrumbList".*?</script>', re.S)


def strip_template_breadcrumb(html):
    """The shop template carries its own Shop-level BreadcrumbList; category,
    brand and content pages built from it write their own, so drop the
    inherited one to avoid two conflicting trails on one page."""
    return TEMPLATE_BREADCRUMB_RX.sub('', html, count=1)


def ensure_english_hreflang(html, en_path, ar_path):
    html = strip_hreflang(html)
    block = ('\n  <link rel="alternate" hreflang="en" href="' + SITE + en_path + '">'
             '\n  <link rel="alternate" hreflang="ar" href="' + SITE + ar_path + '">'
             '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + en_path + '">')
    return re.sub(r'(<link rel="canonical" href="[^"]*">)', lambda m: m.group(1) + block, html, count=1)


def landing_card(p, lang):
    """Plain crawlable product card: an ordinary <a href> with image, name and price."""
    name = L(p, 'name', lang)
    img = primary_image(p)
    return ('<a class="b3d-cat-landing__card" href="' + product_url(p, lang) + '">'
            + (('<span class="b3d-corner-badge b3d-corner-badge--sale">' + T('js_sale_badge', lang) + '</span>') if p.get('onSale') else '')
            + ('<img src="' + img + '"' + (' srcset="' + img_srcset(img) + '" sizes="(max-width: 480px) 45vw, 300px"' if img_srcset(img) else '')
               + ' alt="' + esc(name) + '" loading="lazy" decoding="async" width="300" height="300">' if img else '')
            + (spool_badge(p, lang) if img else '')
            + '<span class="b3d-cat-landing__name">' + esc(name) + '</span>'
            + '<span class="b3d-cat-landing__price">' + price_block(p, lang) + '</span>'
            + vat_note_html(p, lang)
            + '</a>')



def filament_material_pills_html(lang, filament_products):
    """Material filter pills (PLA+, PETG, PLA, ...) on the Filament category
    landing page — link straight into the main shop grid's existing
    filamentMaterial facet via ?cat=Filament&material=..., so no separate
    filtering logic is needed here. Auto-adjusts if filament materials change."""
    materials = []
    for p in filament_products:
        for label, value in p.get('specs', []):
            if label.strip().lower() == 'material' and value and value not in materials:
                materials.append(value)
    if not materials:
        return ''
    base = ('/3d/ar/shop/' if lang == 'ar' else '/3d/shop/') + '?cat=Filament'
    pills = ['<a href="' + base + '">' + esc(T('shop_all', lang)) + '</a>']
    for m in materials:
        pills.append('<a href="' + base + '&material=' + urllib.parse.quote(m) + '">' + esc(m) + '</a>')
    return '<nav class="b3d-cat-tabs" aria-label="' + esc(T('filter_filamentmaterial_legend', lang)) + '">' + ''.join(pills) + '</nav>'


def related_products_html(current, lang):
    """Same picks as the product-page script (same category or brand, first four),
    as plain links; the script replaces this on load."""
    related = [x for x in PRODUCTS if x['id'] != current['id']
               and (x['category'] == current['category'] or x.get('brand') == current.get('brand'))][:4]
    if not related:
        return '<div data-b3d-related></div>'
    return ('<div data-b3d-related><h2 class="b3d-related__title">' + esc(T('js_related_products', lang)) + '</h2>'
            '<div class="b3d-grid">' + ''.join(landing_card(x, lang) for x in related) + '</div></div>')


# Keep in sync with PRINTER_PICKER in 3d/assets/js/3d-store.js
PRINTER_PICKER = [
    ('bambu-lab-a1-mini', 'picker_tag_1', 'picker_why_1'),
    ('creality-sparkx-i7', 'picker_tag_2', 'picker_why_2'),
    ('bambu-lab-a2l', 'picker_tag_4', 'picker_why_4'),
    ('bambu-lab-h2c-combo', 'picker_tag_7', 'picker_why_7'),
]
PICKER_RX = re.compile(r'(<div class="b3d-picker-grid" data-b3d-picker-grid>)(?:<!--b3d-prerender-->.*?<!--/b3d-prerender-->)?(</div>)', re.S)


def picker_cards_html(lang):
    by_id = {x['id']: x for x in PRODUCTS}
    out = []
    for pid, tag_key, why_key in PRINTER_PICKER:
        x = by_id.get(pid)
        if not x:
            continue
        img = primary_image(x)
        out.append('<div class="b3d-picker-card">'
                   + ('<div class="b3d-picker-card__visual"><img src="' + img + '" alt="' + esc(L(x, 'name', lang)) + '" loading="lazy" width="300" height="300"></div>' if img else '')
                   + '<div class="b3d-picker-card__body">'
                   + '<span class="b3d-picker-card__tag">' + esc(T(tag_key, lang)) + '</span>'
                   + '<h3>' + esc(L(x, 'name', lang)) + '</h3>'
                   + '<p>' + esc(T(why_key, lang)) + '</p>'
                   + '<div class="b3d-picker-card__meta">' + price_block(x, lang) + '</div>'
                   + '<a href="' + product_url(x, lang) + '" class="btn btn-outline">' + esc(T('js_view_product', lang)) + '</a>'
                   + '</div></div>')
    return ''.join(out)


PRERENDER_RX = re.compile(r'(<div class="b3d-grid" data-b3d-(?:grid|featured-grid)>)(?:<!--b3d-prerender-->.*?<!--/b3d-prerender-->)?(</div>)', re.S)


def featured_products():
    """Same pick as the homepage script: pinned, then new arrivals, then the rest (max 8)."""
    avail = [p for p in PRODUCTS if p.get('available') is not False or p.get('comingSoon')]
    pinned = [p for p in avail if p.get('featured')]
    fresh = [p for p in avail if not p.get('featured') and p.get('newArrival')][::-1]
    rest = [p for p in avail if not p.get('featured') and not p.get('newArrival')]
    return (pinned + fresh + rest)[:8]


BLOG_EN_INDEX = os.path.join(ROOT, '3d', 'blog', 'index.html')
HOME_BLOG_RX = re.compile(r'(<div class="b3d-blog-grid">\n)(.*?)(\n      </div>\n      <div style="text-align:center;margin-top:24px;">)', re.S)


# Home guide-card thumbnails (6 Nov 2026): an official product photo already on the site, matched
# to each guide's topic. Guides not listed here simply show no picture.
HOME_BLOG_THUMBS = {
    'buy-3d-printer-saudi-arabia-price-guide': ('bambu-a1-01', 'Bambu Lab A1 3D printer', '\u0637\u0627\u0628\u0639\u0629 \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628 A1'),
    'best-3d-printer-for-beginners-saudi-arabia': ('bambu-a1-mini-main', 'Bambu Lab A1 mini 3D printer', '\u0637\u0627\u0628\u0639\u0629 \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628 A1 \u0645\u064a\u0646\u064a'),
    'pla-vs-petg-vs-abs-filament-guide': ('bambu-filament-with-spool-and-refill', 'Bambu Lab filament spool and refill', '\u0628\u0643\u0631\u0629 \u0641\u064a\u0644\u0627\u0645\u0646\u062a \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628'),
    'bambu-lab-a1-vs-a1-mini-vs-a2l': ('bambu-a2l-01', 'Bambu Lab A2L 3D printer', '\u0637\u0627\u0628\u0639\u0629 \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628 A2L'),
    'multi-color-3d-printing-explained': ('bambu-ams-2-pro-01', 'Bambu Lab AMS 2 Pro multi-colour unit', '\u0648\u062d\u062f\u0629 \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628 AMS 2 Pro \u0644\u0644\u0623\u0644\u0648\u0627\u0646 \u0627\u0644\u0645\u062a\u0639\u062f\u062f\u0629'),
    '3d-printer-maintenance-guide': ('bambu-hotend-a1-01', 'Bambu Lab A1 series hotend', '\u0647\u0648\u062a \u0625\u0646\u062f \u0628\u0627\u0645\u0628\u0648 \u0644\u0627\u0628 \u0644\u0633\u0644\u0633\u0644\u0629 A1'),
}


def home_blog_thumb(slug, lang):
    t = HOME_BLOG_THUMBS.get(slug)
    if not t:
        return ''
    img, alt_en, alt_ar = t
    base = '/3d/assets/images/products/' + img
    return ('          <img class="b3d-blog-card__thumb" src="' + base + '-500w.webp" srcset="' + base + '-160w.webp 160w, '
            + base + '-500w.webp 500w" sizes="(max-width: 600px) 90vw, 360px" alt="' + (alt_ar if lang == 'ar' else alt_en)
            + '" width="500" height="281" loading="lazy" decoding="async">\n')


def refresh_home_blog(html, lang):
    """All guides on the homepage (was three), with excerpts; Arabic cards use the Arabic copy."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from generate_3d_blog_ar import BLOG_INDEX_CARDS
    with open(BLOG_EN_INDEX, encoding='utf-8') as f:
        idx = f.read()
    en = {}
    for m in re.finditer(r'<article class="b3d-blog-card">(.*?)</article>', idx, re.S):
        blk = m.group(1)
        slug = re.search(r'href="/3d/blog/([^/"]+)/"', blk).group(1)
        meta = re.search(r'b3d-blog-card__meta">(.*?)</span>', blk, re.S).group(1).strip()
        title = re.search(r'b3d-blog-card__title">(.*?)</h2>', blk, re.S).group(1).strip()
        exc = re.search(r'b3d-blog-card__excerpt">(.*?)</span>', blk, re.S).group(1).strip()
        en[slug] = (meta, title, exc)
    cards = []
    for slug, meta_ar, read_ar, title_ar, exc_ar in BLOG_INDEX_CARDS:
        if lang == 'ar':
            meta, title, exc, read, base = meta_ar + ' &middot; ' + read_ar, title_ar, exc_ar, '\u0627\u0642\u0631\u0623 \u0627\u0644\u0645\u0642\u0627\u0644 &rarr;', '/3d/ar/blog/'
        else:
            meta, title, exc = en[slug]
            read, base = 'Read article &rarr;', '/3d/blog/'
        cards.append('        <article class="b3d-blog-card">\n'
                     '          <a href="' + base + slug + '/" class="b3d-card__stretched-link" aria-label="' + title + '"></a>\n'
                     + home_blog_thumb(slug, lang) +
                     '          <span class="b3d-blog-card__meta">' + meta + '</span>\n'
                     '          <h3 class="b3d-blog-card__title">' + title + '</h3>\n'
                     '          <span class="b3d-blog-card__excerpt">' + exc + '</span>\n'
                     '          <span class="b3d-blog-card__read">' + read + '</span>\n'
                     '        </article>')
    return HOME_BLOG_RX.sub(lambda m: m.group(1) + '\n'.join(cards) + m.group(3), html, count=1)


def prerender_grids(html, lang, kind):
    """Put real product links into the JS-filled grid so the first HTML already has them.
    kind: 'shop' (all products) or 'home' (featured picks). The script replaces these on load."""
    items = PRODUCTS if kind == 'shop' else featured_products()
    cards = ''.join(landing_card(p, lang) for p in items)
    html = PRERENDER_RX.sub(lambda m: m.group(1) + '<!--b3d-prerender-->' + cards + '<!--/b3d-prerender-->' + m.group(2), html, count=1)
    if kind == 'home':
        shown = {p['id'] for p in items}  # Featured cards; printers and gifts skip them (no duplicates)
        printers = ''.join(landing_card(p, lang) for p in [q for q in PRODUCTS if q.get('category') == '3D Printers' and (q.get('available') is not False or q.get('comingSoon')) and q['id'] not in shown][:8])
        html = re.sub(r'(<div class="b3d-grid" data-b3d-printers-grid>)(?:<!--b3d-prerender-->.*?<!--/b3d-prerender-->)?(</div>)',
                      lambda m: m.group(1) + '<!--b3d-prerender-->' + printers + '<!--/b3d-prerender-->' + m.group(2), html, count=1, flags=re.S)
        gifts = ''.join(landing_card(p, lang) for p in [q for q in PRODUCTS if q.get('category') == '3D Artwork' and q.get('available') is not False and current_price(q) <= 50 and q['id'] not in shown][:8])
        html = re.sub(r'(<div class="b3d-grid" data-b3d-gifts-grid>)(?:<!--b3d-prerender-->.*?<!--/b3d-prerender-->)?(</div>)',
                      lambda m: m.group(1) + '<!--b3d-prerender-->' + gifts + '<!--/b3d-prerender-->' + m.group(2), html, count=1, flags=re.S)
    if kind == 'home':
        html = refresh_home_blog(html, lang)
        html = PICKER_RX.sub(lambda m: m.group(1) + '<!--b3d-prerender-->' + picker_cards_html(lang) + '<!--/b3d-prerender-->' + m.group(2), html, count=1)
    if kind == 'shop':
        html = re.sub(r'(data-b3d-count>)[^<]*(<)', lambda m: m.group(1) + str(len(PRODUCTS)) + m.group(2), html, count=1)
    return html


def prerender_english_pages():
    """3d/shop/index.html and 3d/index.html are hand-authored templates that are
    also the live English pages; refresh their pre-rendered grids in place."""
    for path, kind in ((SHOP_TEMPLATE, 'shop'), (HOME_TEMPLATE, 'home')):
        with open(path, encoding='utf-8', newline='') as f:
            html = f.read()
        nl = '\r\n' if '\r\n' in html else '\n'
        new = prerender_grids(html.replace('\r\n', '\n'), 'en', kind)
        en_path, ar_path = ('/3d/shop/', '/3d/ar/shop/') if kind == 'shop' else ('/3d/', '/3d/ar/')
        new = ensure_english_hreflang(new, en_path, ar_path).replace('\n', nl)
        if new != html:
            with open(path, 'w', encoding='utf-8', newline='') as f:
                f.write(new)


# Longer, genuinely useful copy for the 3D Printers landing page. Every claim
# below is taken from the product data (build volume, multicolor system,
# enclosure, listed materials) - nothing here is a new business claim.
# Arabic is DRAFT machine-assisted copy, flagged for review like the rest.
CATEGORY_H1 = {
    '3D Printers': {'en': '3D Printers in Saudi Arabia (KSA)', 'ar': 'طابعات 3D ثلاثية الأبعاد في السعودية'},
    'Filament': {'en': '3D Printer Filament in Saudi Arabia', 'ar': 'فلمنت الطباعة 3D في السعودية'},
    'brand:Bambu Lab': {'en': 'Bambu Lab 3D Printers in Saudi Arabia', 'ar': 'طابعات بامبو لاب Bambu Lab في السعودية'},
    'brand:Flashforge': {'en': 'Flashforge 3D Printers in Saudi Arabia', 'ar': 'طابعات فلاش فورج Flashforge في السعودية'},
    'brand:eSUN': {'en': 'eSUN Filament in Saudi Arabia', 'ar': 'فلمنت eSUN في السعودية'},
    'brand:KINGROON': {'en': 'KINGROON Filament in Saudi Arabia', 'ar': 'فلمنت كينغرون KINGROON في السعودية'},
}

ART_ICON_PATHS = {
    'keychain': '<circle cx="12" cy="5" r="2.2"/><path d="M12 7.2v3"/><path d="M7 10.5h10v8H7z"/>',
    'controller': '<path d="M7 8h10a4 4 0 0 1 3.8 5.2l-.9 3.2a2 2 0 0 1-3.6.6L14 15h-4l-2.3 2a2 2 0 0 1-3.6-.6l-.9-3.2A4 4 0 0 1 7 8z"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="17.5" cy="13.5" r=".8"/>',
    'figure': '<rect x="7" y="4" width="10" height="9" rx="2"/><circle cx="10" cy="8" r=".6"/><circle cx="14" cy="8" r=".6"/><path d="M9 20v-5h6v5"/>',
    'model': '<path d="M3 15l2-5h11l3 3h2v4H3z"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/>',
    'desk': '<path d="M5 20h10"/><path d="M9 20v-6"/><path d="M9 14l7-7"/><path d="M14 7l4 3-3 3"/>',
    'wall': '<rect x="4" y="5" width="16" height="12" rx="1"/><path d="M12 2v3"/><path d="M8 13l3-3 2 2 2-2 2 3"/>',
    'fidget': '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="5" r="3"/><circle cx="6" cy="16" r="3"/><circle cx="18" cy="16" r="3"/>',
    'custom': '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    'gift': '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M4 9h16v4H4z"/><path d="M12 9v11"/><path d="M12 9c-1.5-3.5-5.5-4-5.5-1.2C6.5 9.5 9 9 12 9z"/><path d="M12 9c1.5-3.5 5.5-4 5.5-1.2C17.5 9.5 15 9 12 9z"/>',
}

ART_SUBCATEGORIES = [
    ('keychains', {'en': 'Keychains', 'ar': 'ميداليات المفاتيح'}, '#fbe7ef', 'keychain', [
        'gta-phrase-keychains', 'rockstar-logo-keycap-clicker-keychain', 'gta-vi-logo-keychain', 'demon-slayer-logo-keychain', 'one-piece-jolly-roger-keychain', 'sports-duffel-bag-keychain', 'anime-straw-hat-keychain', 'saudi-map-keychain', 'saudi-palm-swords-keychain',
        'saudi-riyal-keychain', 'one-piece-sword-keychain', 'naruto-leaf-keychain', 'uchiha-clan-keychain']),
    ('ps5-stands', {'en': 'PS5 Controller Stands', 'ar': 'حوامل يد PS5'}, '#eef0f7', 'controller', [
        'oni-mask-ps5-controller-stand', 'oni-mask-v2-ps5-controller-stand', 'straw-hat-ps5-controller-stand',
        'question-block-ps5-controller-stand', 'ps5-dual-football-stand', 'man-push-ps5-controller-stand', 'button-symbols-controller-stand',
        'pillow-controller-stand', 'gta-vi-ps5-controller-stand', 'gta-vi-relief-controller-stand']),
    ('models-figures', {'en': 'Display Models & Figures', 'ar': 'نماذج عرض ومجسمات'}, '#e9f3ea', 'figure', [
        'f1-2027-calendar-plaque', 'leonidas-kick-edge-display', 'f1-car-3d-model', 'green-knit-cap', 'knitted-mario-cap-figure', 'overthing', 'gta-vi-duo-statue', 'toji-edge-sitter-figure']),
    ('desk-lighting', {'en': 'Desk & Lighting', 'ar': 'مكتب وإضاءة'}, '#fbf3e0', 'desk', [
        'gta-vi-phone-stand', 'air-filter-style-lamp', 'synapse-usb-lamp', 'spiderman-mask-pen-holder',
        'one-piece-luffy-silhouette-lamp', 'one-piece-zoro-silhouette-lamp', 'one-piece-sanji-silhouette-lamp']),
    ('wall-decor', {'en': 'Wall Decor & Key Holders', 'ar': 'ديكور الحائط وعلاقات المفاتيح'}, '#efe7f5', 'wall', [
        'saudi-map-hanging-decor', 'naruto-portrait-plaque', 'national-day-key-holder']),
    ('fidget-toys', {'en': 'Fidget Toys', 'ar': 'ألعاب التخفيف'}, '#e6f0f7', 'fidget', [
        'spiderman-mask-clicker', 'gear-fidget-spinner', 'infinity-cube-fidget-toy']),
    ('custom-orders', {'en': 'Custom Orders', 'ar': 'تصميم حسب الطلب'}, '#f5efe6', 'custom', [
        'custom-3d-artwork']),
    ('gift-sets', {'en': 'Gift Sets & Bundles', 'ar': 'أطقم وباقات الهدايا'}, '#fdf0e0', 'gift', [
        'keychain-pick-3-bundle', 'saudi-pride-gift-set']),
]

# ---- Gift collections (/3d/gifts/<slug>/): occasion / audience pages built from
# products that already exist. 'ids' lists members; a product can also join a
# collection with "collections": ["<slug>"] in the catalog. 'max_price' picks
# every available 3D printed item at or under that price.
COLLECTIONS = [
    ('under-50', {'max_price': 50}, {
        'en': ('3D Printed Gifts Under 50 SAR', 'Gifts Under 50 SAR',
               'Affordable 3D printed gifts under 50 SAR in Saudi Arabia: keychains, desk pieces, fidget toys and small decor, made in-house by Black Arrow 3D.',
               ["Small gifts that still feel personal. Every item here costs 50 SAR or less and is designed and 3D printed in-house in Saudi Arabia.",
                "Good for classmates, colleagues, party favors and add-ons to a bigger gift. Add a few to one order: 3D printed items over 100 SAR ship free."]),
        'ar': ('هدايا مطبوعة ثلاثية الأبعاد بأقل من 50 ريال', 'هدايا بأقل من 50 ريال',
               'هدايا مطبوعة ثلاثية الأبعاد بأقل من 50 ريال في السعودية: ميداليات وقطع مكتبية وألعاب تحريك وديكور صغير، من صنع Black Arrow 3D.',
               ["هدايا صغيرة لكنها شخصية. كل المنتجات هنا بسعر 50 ريال أو أقل، ومصممة ومطبوعة داخليًا في السعودية.",
                "مناسبة للزملاء والأصدقاء وتوزيعات الحفلات وكإضافة لهدية أكبر. اجمع أكثر من قطعة في طلب واحد: المنتجات المطبوعة فوق 100 ريال توصيلها مجاني."]),
    }),
    ('gamers', {'ids': [
        'oni-mask-ps5-controller-stand', 'oni-mask-v2-ps5-controller-stand', 'straw-hat-ps5-controller-stand',
        'question-block-ps5-controller-stand', 'ps5-dual-football-stand', 'man-push-ps5-controller-stand',
        'button-symbols-controller-stand', 'pillow-controller-stand', 'gta-vi-ps5-controller-stand', 'gta-vi-relief-controller-stand', 'gta-vi-duo-statue', 'gta-vi-logo-keychain', 'gta-phrase-keychains', 'rockstar-logo-keycap-clicker-keychain', 'gta-vi-phone-stand',
        'knitted-mario-cap-figure', 'green-knit-cap', 'synapse-usb-lamp']}, {
        'en': ('3D Printed Gifts for Gamers', 'Gifts for Gamers',
               'Gifts for gamers in Saudi Arabia: PS5 controller stands, Mario and Luigi cap figures, GTA VI pieces and desk lamps, 3D printed by Black Arrow 3D.',
               ["Upgrade any gaming setup with a piece nobody else has: PS5 controller stands, retro game figures and desk lighting, all designed and 3D printed in-house.",
                "Most stands hold a PS5 DualSense controller. Not sure which one fits? Ask us on WhatsApp."]),
        'ar': ('هدايا مطبوعة ثلاثية الأبعاد لمحبي الألعاب', 'هدايا لمحبي الألعاب',
               'هدايا لمحبي الألعاب في السعودية: حوامل يد PS5 ومجسمات قبعات ماريو ولويجي وقطع GTA VI وإضاءات مكتب، من طباعة Black Arrow 3D.',
               ["طوّر ركن الألعاب بقطعة لا يملكها غيرك: حوامل يد تحكم PS5 ومجسمات الألعاب الكلاسيكية وإضاءات المكتب، وكلها مصممة ومطبوعة داخليًا.",
                "معظم الحوامل تناسب يد تحكم PS5 DualSense. لست متأكدًا أيها يناسبك؟ اسألنا عبر واتساب."]),
    }),
    ('anime-fans', {'ids': [
        'anime-straw-hat-keychain', 'one-piece-jolly-roger-keychain', 'demon-slayer-logo-keychain', 'straw-hat-ps5-controller-stand', 'one-piece-sword-keychain',
        'one-piece-luffy-silhouette-lamp', 'one-piece-zoro-silhouette-lamp', 'one-piece-sanji-silhouette-lamp',
        'naruto-portrait-plaque', 'naruto-leaf-keychain', 'uchiha-clan-keychain', 'toji-edge-sitter-figure']}, {
        'en': ('3D Printed Anime Gifts', 'Anime Fans',
               'Anime gifts in Saudi Arabia: One Piece lamps and keychains, Naruto plaques, Uchiha keychains and figures, 3D printed by Black Arrow 3D.',
               ["One Piece, Naruto, Jujutsu Kaisen and more: keychains, lamps, wall plaques and figures for anime fans, designed and 3D printed in-house in Saudi Arabia.",
                "Want a character that isn't here? Send us a picture and we can make it as a custom piece."]),
        'ar': ('هدايا أنمي مطبوعة ثلاثية الأبعاد', 'لمحبي الأنمي',
               'هدايا أنمي في السعودية: إضاءات وميداليات ون بيس ولوحات ناروتو وميداليات أوتشيها ومجسمات، من طباعة Black Arrow 3D.',
               ["ون بيس وناروتو وجوجوتسو كايسن وغيرها: ميداليات وإضاءات ولوحات جدارية ومجسمات لمحبي الأنمي، مصممة ومطبوعة داخليًا في السعودية.",
                "تريد شخصية غير موجودة هنا؟ أرسل لنا صورتها ونصنعها لك كقطعة مخصصة."]),
    }),
    ('national-day', {'ids': [
        'saudi-pride-gift-set', 'saudi-map-hanging-decor', 'saudi-map-keychain', 'saudi-palm-swords-keychain',
        'saudi-riyal-keychain', 'national-day-key-holder']}, {
        'en': ('Saudi National Day & Founding Day Gifts', 'National Day Gifts',
               'Saudi National Day and Founding Day gifts: Saudi map decor and keychains, palm and swords, riyal symbol keychains and gift sets, 3D printed in Saudi Arabia.',
               ["Celebrate with gifts made in Saudi Arabia: the map of the Kingdom, the palm and crossed swords, the riyal symbol and National Day keepsakes, 3D printed in-house in green, white and more.",
                "Ordering for a school, office or event? See our business and bulk orders page for quantity prices and your logo on every piece."]),
        'ar': ('هدايا اليوم الوطني ويوم التأسيس', 'هدايا اليوم الوطني',
               'هدايا اليوم الوطني ويوم التأسيس السعودي: ديكور وميداليات خريطة المملكة والنخلة والسيفين ورمز الريال وأطقم هدايا، مطبوعة في السعودية.',
               ["احتفل بهدايا صُنعت في السعودية: خريطة المملكة والنخلة والسيفين ورمز الريال وتذكارات اليوم الوطني، مطبوعة داخليًا بالأخضر والأبيض وألوان أخرى.",
                "تطلب لمدرسة أو جهة عمل أو فعالية؟ زر صفحة طلبات الشركات والجملة لأسعار الكميات ووضع شعارك على كل قطعة."]),
    }),
]


COLLECTION_PATHS = {'deals': 'deals/'}   # slugs that live outside /3d/gifts/


def collection_url(slug, lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/' + COLLECTION_PATHS.get(slug, 'gifts/' + slug + '/')


def collection_products(slug, rule):
    out = []
    for p in PRODUCTS:
        if p.get('available') is False:
            continue
        if slug in (p.get('collections') or []):
            out.append(p)
        elif 'ids' in rule and p['id'] in rule['ids']:
            out.append(p)
        elif rule.get('deals') and (p.get('kit') or (p.get('onSale') and p.get('salePrice') is not None)):
            out.append(p)
        elif 'max_price' in rule and p.get('category') == '3D Artwork' and isinstance(current_price(p), (int, float)) and current_price(p) <= rule['max_price']:
            out.append(p)
    if rule.get('deals'):
        out.sort(key=lambda p: (0 if p.get('kit') else 1, -(p['price'] - (p.get('salePrice') or p['price']))))
    elif 'ids' in rule:
        order = {pid: i for i, pid in enumerate(rule['ids'])}
        out.sort(key=lambda p: order.get(p['id'], 999))
    else:
        out.sort(key=lambda p: current_price(p))
    return out


def collections_strip_html(lang, current=None):
    links = []
    for slug, _rule, copy in COLLECTIONS:
        if slug in COLLECTION_PATHS:
            continue
        name = copy[lang][1]
        if slug == current:
            links.append('<span class="b3d-gift-links__item is-current">' + esc(name) + '</span>')
        else:
            links.append('<a class="b3d-gift-links__item" href="' + collection_url(slug, lang) + '">' + esc(name) + '</a>')
    label = 'تسوّق الهدايا حسب المناسبة' if lang == 'ar' else 'Shop gifts by occasion'
    return '<nav class="b3d-gift-links" aria-label="' + esc(label) + '"><span class="b3d-gift-links__label">' + esc(label) + '</span>' + ''.join(links) + '</nav>'


def build_collection_page(slug, rule, copy, lang):
    title, name, desc, intro = copy[lang]
    items = collection_products(slug, rule)
    url = SITE + collection_url(slug, lang)
    with open(SHOP_TEMPLATE, encoding='utf-8') as f:
        html = strip_template_breadcrumb(strip_hreflang(f.read()))
    html = set_lang_attrs(html, lang)
    full_title = title + ' | Black Arrow 3D'
    html = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + esc(desc) + '">', html, count=1)
    html = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="' + esc(full_title) + '">', html, count=1)
    html = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="' + esc(desc) + '">', html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="' + url + '">', html, count=1)
    html = re.sub(r'<link rel="canonical" href="[^"]*">',
                  '<link rel="canonical" href="' + url + '">'
                  + '\n  <link rel="alternate" hreflang="en" href="' + SITE + collection_url(slug, 'en') + '">'
                  + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + collection_url(slug, 'ar') + '">'
                  + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + collection_url(slug, 'en') + '">',
                  html, count=1)
    html = re.sub(r'<title>[^<]*</title>', '<title>' + esc(full_title if len(full_title) <= 62 else title) + '</title>', html, count=1)
    deals = slug in COLLECTION_PATHS
    art_label = T('nav_shop', lang) if deals else category_label('3D Artwork', lang)
    parent_url = shop_url(lang) if deals else category_url('3D Artwork', lang)
    ld = [{
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Black Arrow Venture', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Black Arrow 3D', 'item': SITE + home_url(lang)},
            {'@type': 'ListItem', 'position': 3, 'name': art_label, 'item': SITE + parent_url},
            {'@type': 'ListItem', 'position': 4, 'name': name, 'item': url},
        ],
    }, {
        '@context': 'https://schema.org', '@type': 'ItemList',
        'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': L(p, 'name', lang), 'url': SITE + product_url(p, lang)} for i, p in enumerate(items)],
    }]
    html = html.replace('</head>', ''.join('  <script type="application/ld+json">' + json.dumps(x, ensure_ascii=False) + '</script>\n' for x in ld) + '</head>')
    html = translate_static_chrome(html, lang)
    html = localize_ar_hrefs(html, lang)
    _a, _b, _c = html.partition('<footer')
    html = _a + _b + _c.replace('<h3', '<h2').replace('</h3>', '</h2>')
    html = lang_toggle_link(html, lang, collection_url(slug, 'ar' if lang == 'en' else 'en'))
    block = (
        '<section class="section" style="padding-top:20px;"><div class="container">'
        + '<nav class="breadcrumb" aria-label="Breadcrumb">'
        + '<a href="' + home_url(lang) + '">' + esc(T('nav_black_arrow_3d_full', lang)) + '</a><span>›</span>'
        + '<a href="' + parent_url + '">' + esc(art_label) + '</a><span>›</span>'
        + '<span>' + esc(name) + '</span></nav>'
        + '<h1>' + esc(title) + '</h1>'
        + ''.join('<p class="b3d-shop-head__intro">' + esc(x) + '</p>' for x in intro)
        + ('' if deals else collections_strip_html(lang, slug))
        + '<div class="b3d-grid" data-b3d-ids="' + ','.join(p['id'] for p in items) + '">' + ''.join(landing_card(p, lang) for p in items) + '</div>'
        + '</div></section>'
    )
    html = re.sub(r'<main id="main"[^>]*>.*?</main>', lambda m: '<main id="main" class="b3d-light">' + block + '</main>', html, count=1, flags=re.DOTALL)
    rel = COLLECTION_PATHS.get(slug, 'gifts/' + slug + '/')
    write(os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', *[x for x in rel.split('/') if x], 'index.html'), html)
    return len(items)



def art_subcategories_html(lang, by_id):
    tiles, sections = [], []
    for slug, names, bg, icon, ids in ART_SUBCATEGORIES:
        label = names[lang]
        items = [by_id[i] for i in ids if i in by_id]
        if not items:
            continue
        tiles.append(
            '<a class="b3d-art-cat" href="#' + slug + '" style="--tile-bg:' + bg + '">'
            + '<span class="b3d-art-cat__art"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ART_ICON_PATHS[icon] + '</svg></span>'
            + '<span class="b3d-art-cat__row"><span>' + esc(label) + '</span>'
            + '<svg class="b3d-art-cat__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8l4 4-4 4"/></svg></span>'
            + '</a>')
        sections.append(
            '<section class="b3d-art-sec" id="' + slug + '"><h2>' + esc(label) + '</h2>'
            + '<div class="b3d-grid" data-b3d-ids="' + ','.join(p['id'] for p in items) + '">'
            + ''.join(landing_card(p, lang) for p in items) + '</div></section>')
    return '<div class="b3d-art-cats">' + ''.join(tiles) + '</div>' + ''.join(sections)

CATEGORY_GUIDE = {
    '3D Printers': {
        'en': {
            'intro': [
                "Shop desktop 3D printers online in Saudi Arabia (KSA) from Black Arrow 3D. We offer printers from Bambu Lab, Creality, Elegoo, Anycubic, Snapmaker and Flashforge, from compact, beginner-friendly models to enclosed printers for professional use and large-format machines with far more build room.",
                "Many models can print in several colors: Bambu Lab's AMS lite, Creality's CFS Lite and Elegoo's CANVAS system each handle up to four filaments, and the Snapmaker U1 uses four independent toolheads. Every price is in Saudi riyals (SAR) and orders are delivered across Saudi Arabia.",
                "Not sure which one to pick? Use the guides below, compare build volume and price in the shop, or ask us on WhatsApp and we will help you choose.",
            ],
            'sections': [
                ('3D Printers for Beginners',
                 "Printers suited to first-time users, with automatic bed leveling and simple setup on the models that include them.",
                 ['bambu-lab-a1-mini', 'bambu-lab-a1', 'creality-sparkx-i7']),
                ('Professional & Engineering Printers',
                 "Enclosed printers built for everyday production. The H2C Combo and Centauri Carbon 2 also list engineering materials such as ABS and ASA.",
                 ['bambu-lab-h2c-combo', 'bambu-lab-p2s', 'elegoo-centauri-carbon-2']),
                ('Large-Format Printers',
                 "More build room for bigger models, prototypes, decor and oversized parts.",
                 ['bambu-lab-a2l', 'anycubic-kobra-3-max']),
                ('Multicolor 3D Printers',
                 "Print in several colors in one job: filament systems that handle up to four colors, or independent toolheads.",
                 ['bambu-lab-a1', 'creality-sparkx-i7', 'elegoo-centauri-carbon-2', 'snapmaker-u1', 'anycubic-kobra-3-max']),
            ],
            'vol': 'build volume',
            'shop_link': 'Compare all printers in the shop',
        },
        'ar': {
            'intro': [
                "تسوّق طابعات 3D ثلاثية الأبعاد المكتبية أونلاين في السعودية من Black Arrow 3D. نوفّر طابعات بامبو لاب Bambu Lab وCreality وElegoo وAnycubic وSnapmaker وFlashforge، من الموديلات الصغيرة المناسبة للمبتدئين إلى الطابعات المغلقة للاستخدام المهني والطابعات كبيرة الحجم ذات مساحة الطباعة الأوسع.",
                "كثير من الموديلات تطبع بعدة ألوان: نظام AMS Lite من Bambu Lab ونظام CFS Lite من Creality ونظام CANVAS من Elegoo يتعامل كلٌّ منها مع ما يصل إلى أربعة خيوط، وتستخدم Snapmaker U1 أربعة رؤوس طباعة مستقلة. جميع الأسعار بالريال السعودي والتوصيل لكل مناطق المملكة.",
                "لست متأكدًا من الطابعة المناسبة؟ استعن بالأدلة أدناه، وقارن حجم الطباعة والسعر في المتجر، أو راسلنا عبر واتساب لنساعدك في الاختيار.",
            ],
            'sections': [
                ('طابعات ثلاثية الأبعاد للمبتدئين',
                 "طابعات مناسبة لمن يبدأ لأول مرة، مع معايرة تلقائية للسرير وإعداد بسيط في الموديلات التي توفّر ذلك.",
                 None),
                ('طابعات احترافية وهندسية',
                 "طابعات مغلقة مصمّمة للإنتاج اليومي. كما تذكر H2C Combo وCentauri Carbon 2 خامات هندسية مثل ABS وASA.",
                 None),
                ('طابعات كبيرة الحجم',
                 "مساحة طباعة أكبر للنماذج الكبيرة والنماذج الأولية والديكور والقطع كبيرة الحجم.",
                 None),
                ('طابعات ثلاثية الأبعاد متعددة الألوان',
                 "اطبع بعدة ألوان في مهمة واحدة: أنظمة خيوط تدعم حتى أربعة ألوان، أو رؤوس طباعة مستقلة.",
                 None),
            ],
            'vol': 'حجم الطباعة',
            'shop_link': 'قارن كل الطابعات في المتجر',
        },
    },
    # Filament and Accessories (audit 4 Nov 2026: these pages had under 300 words).
    # Only facts from the catalog: brands, materials, spool size, AMS drying temperatures, nozzle sizes.
    'Filament': {
        'en': {
            'intro': [
                "Shop 3D printer filament online in Saudi Arabia (KSA) from Black Arrow 3D: Bambu Lab PLA Basic, PLA Matte and TPU 95A HF, SUNLU PLA Classic, KINGROON PLA Basic, PETG Basic and PETG HS, eSUN PLA Basic and PETG-Basic, and Saudi-made YARN PLA. The spools are 1.75 mm and 1 kg, the size most desktop 3D printers use.",
                "SUNLU PLA Classic is a matte PLA rated for printing at up to 300 mm/s, in seven colours: White, Black, Grey, Mint Green, Cherry Red, Sakura Pink and Sky Blue.",
                "PLA is the easiest material to print and the usual choice for gifts, figures, toys and display pieces. PETG is tougher and copes with more heat, so it suits car parts, outdoor items and parts that have to flex a little. PETG HS is a PETG made for faster printing.",
                "Bambu Lab spools carry an RFID tag that Bambu Lab AMS units read automatically, so the colour and material appear in the slicer without typing anything. Keep any opened spool in a sealed bag with desiccant: damp filament strings and prints weak parts.",
                "Prices are in Saudi riyals and include VAT, and orders are delivered across Saudi Arabia. Not sure which one to choose? Read our PLA vs PETG guides on the blog or ask us on WhatsApp.",
            ],
            'sections': [
                ('PLA Filament',
                 "Easy to print with little warping and a wide choice of colours. Matte PLA hides layer lines for a smoother look.",
                 ['bambu-lab-pla-basic-filament', 'bambu-lab-pla-matte-filament', 'sunlu-pla-classic-filament', 'kingroon-pla-basic-filament']),
                ('PETG Filament',
                 "Stronger and more heat-resistant than PLA, for functional parts. PETG HS is the high-speed version.",
                 ['kingroon-petg-basic-filament', 'kingroon-petg-hs-filament']),
            ],
            'vol': 'build volume',
            'shop_link': 'See all filament in the shop',
        },
        'ar': {
            'intro': [
                "تسوّق فلمنت الطابعات 3D ثلاثية الأبعاد أونلاين في السعودية من Black Arrow 3D: Bambu Lab PLA Basic وPLA Matte وTPU 95A HF، وSUNLU PLA Classic، وKINGROON PLA Basic وPETG Basic وPETG HS، وeSUN PLA Basic وPETG-Basic، وYARN PLA بصناعة سعودية. البكرات بقطر 1.75 مم ووزن 1 كجم، وهو المقاس الذي تستخدمه معظم الطابعات المكتبية.",
                "فلمنت SUNLU PLA Classic خامة PLA مطفية تتحمل الطباعة بسرعة تصل إلى 300 مم/ث، وتتوفر بسبعة ألوان: أبيض وأسود ورمادي وأخضر نعناعي وأحمر كرزي ووردي ساكورا وأزرق سماوي.",
                "خامة PLA هي الأسهل في الطباعة والاختيار المعتاد للهدايا والمجسمات والألعاب وقطع العرض. أما PETG فهي أقوى وتتحمل حرارة أعلى، لذلك تناسب قطع السيارات والاستخدام الخارجي والقطع التي تحتاج إلى قليل من المرونة. وPETG HS نسخة من PETG مصممة للطباعة الأسرع.",
                "تحمل بكرات Bambu Lab شريحة RFID تقرؤها وحدات AMS من Bambu Lab تلقائياً، فيظهر اللون والخامة في برنامج التقطيع دون إدخال يدوي. احفظ أي بكرة مفتوحة في كيس محكم مع مادة مجففة، لأن الفلمنت الرطب يسبب الخيوط ويضعف القطع.",
                "الأسعار بالريال السعودي شاملة ضريبة القيمة المضافة، والتوصيل لكل مناطق المملكة. لست متأكداً من الاختيار؟ اقرأ أدلة المقارنة بين PLA وPETG في المدونة أو راسلنا عبر واتساب.",
            ],
            'sections': [
                ('فلمنت PLA',
                 "سهل الطباعة وقليل الالتواء ومتوفر بألوان كثيرة. ويخفي PLA المطفي خطوط الطبقات لمظهر أنعم.",
                 None),
                ('فلمنت PETG',
                 "أقوى من PLA وأكثر تحملاً للحرارة، للقطع العملية. وPETG HS هو النسخة عالية السرعة.",
                 None),
            ],
            'vol': 'حجم الطباعة',
            'shop_link': 'شاهد كل أنواع الفلمنت في المتجر',
        },
    },
    'Accessories': {
        'en': {
            'intro': [
                "Spare parts and add-ons for Bambu Lab 3D printers, sold in Saudi Arabia with prices in Saudi riyals including VAT and delivery across the Kingdom.",
                "For multicolour printing, the AMS lite holds four spools and works with the Bambu Lab A1, A1 mini and A2L. The AMS 2 Pro holds four spools and also dries filament at up to 65 °C, and the AMS HT holds one spool and dries at up to 85 °C for materials that pick up moisture quickly.",
                "For maintenance, the A1 series hot end comes in 0.2, 0.4, 0.6 and 0.8 mm nozzle sizes. 0.4 mm is the standard all-round size, 0.2 mm is for fine detail, and 0.6 or 0.8 mm lay thicker lines for faster, stronger prints. Our hot end guide on the blog explains when to replace one.",
                "Not sure which part fits your printer? Send us your printer model on WhatsApp and we will confirm before you order.",
            ],
            'sections': [
                ('AMS Multicolour and Filament Systems',
                 "Automatic material systems that switch spools during a print, and on the AMS 2 Pro and AMS HT, dry filament too.",
                 ['bambu-ams-lite', 'bambu-ams-2-pro', 'bambu-ams-ht']),
                ('Hot Ends and Spare Parts for the A1 Series',
                 "Replacement hot ends and parts for the Bambu Lab A1 and A1 mini.",
                 ['bambu-hotend-a1-series', 'hotend-heating-assembly-a1-series', 'a1-series-extruder-unit', 'filament-cutter-lever']),
            ],
            'vol': 'build volume',
            'shop_link': 'See all accessories in the shop',
        },
        'ar': {
            'intro': [
                "قطع غيار وإضافات لطابعات Bambu Lab ثلاثية الأبعاد، تُباع في السعودية بالريال السعودي شاملة ضريبة القيمة المضافة مع التوصيل لكل مناطق المملكة.",
                "للطباعة متعددة الألوان، يحمل AMS lite أربع بكرات ويعمل مع Bambu Lab A1 وA1 mini وA2L. ويحمل AMS 2 Pro أربع بكرات ويجفف الفلمنت حتى 65 درجة مئوية، بينما يحمل AMS HT بكرة واحدة ويجفف حتى 85 درجة مئوية للخامات التي تمتص الرطوبة بسرعة.",
                "للصيانة، يتوفر هوت إند سلسلة A1 بفوهات 0.2 و0.4 و0.6 و0.8 مم. الفوهة 0.4 مم هي المقاس القياسي لمعظم الطبعات، و0.2 مم للتفاصيل الدقيقة، و0.6 أو 0.8 مم لخطوط أسمك وطباعة أسرع وأقوى. ويشرح دليل الهوت إند في المدونة متى تستبدله.",
                "لست متأكداً من القطعة المناسبة لطابعتك؟ أرسل لنا موديل الطابعة عبر واتساب وسنؤكد لك قبل الطلب.",
            ],
            'sections': [
                ('أنظمة AMS للألوان المتعددة والفلمنت',
                 "أنظمة مواد تلقائية تبدّل البكرات أثناء الطباعة، ويجفف AMS 2 Pro وAMS HT الفلمنت أيضاً.",
                 None),
                ('هوت إند وقطع غيار لسلسلة A1',
                 "هوت إند بديل وقطع غيار لطابعات Bambu Lab A1 وA1 mini.",
                 None),
            ],
            'vol': 'حجم الطباعة',
            'shop_link': 'شاهد كل الإكسسوارات في المتجر',
        },
    },
}


# Brand landing guides (key 'brand:<name>'), same shape as CATEGORY_GUIDE. Facts only from the
# catalog and the existing category copy; sold-out products drop out of the cards automatically.
CATEGORY_GUIDE['brand:Bambu Lab'] = {
    'en': {
        'intro': [
            "Buy Bambu Lab 3D printers in KSA from Black Arrow 3D, from the compact A1 mini to the enclosed P series and the large H2 series, together with AMS multicolour units, Bambu Lab filament and spare parts. Every price is in Saudi riyals including VAT, and orders are delivered across Saudi Arabia.",
            "For multicolour printing, the AMS lite holds four spools and works with the A1, A1 mini and A2L. The AMS 2 Pro holds four spools and also dries filament at up to 65 °C, and the AMS HT holds one spool and dries at up to 85 °C.",
            "Bambu Lab spools carry an RFID tag that AMS units read automatically, so the colour and material appear in Bambu Studio without typing anything. Not sure which model fits your work? Compare them below, read our Bambu Lab guides on the blog, or ask us on WhatsApp.",
        ],
        'sections': [
            ('Bambu Lab Printers for Beginners',
             "Compact printers with automatic calibration and a simple setup, a good first printer at home or school.",
             ['bambu-lab-a1-mini', 'bambu-lab-a1', 'bambu-lab-p1s']),
            ('Step-Up Bambu Lab Printers',
             "For heavier everyday use. Compare build volume, price and the materials each one lists on its product page.",
             ['bambu-lab-p2s', 'bambu-lab-x2d-combo', 'bambu-lab-x1e-combo']),
            ('Large-Format and Multi-Nozzle Printers',
             "More build room and more than one nozzle or toolhead for big parts and multi-material jobs.",
             ['bambu-lab-a2l', 'bambu-lab-h2s-combo', 'bambu-lab-h2d-combo', 'bambu-lab-h2c-combo', 'bambu-lab-h3c']),
            ('AMS Multicolour Units',
             "Switch spools during a print; the AMS 2 Pro and AMS HT dry filament as well.",
             ['bambu-ams-lite', 'bambu-ams-2-pro', 'bambu-ams-ht']),
            ('Bambu Lab Filament and Spare Parts',
             "Original Bambu Lab spools with RFID tags, plus hot ends for the A1 series.",
             ['bambu-lab-pla-basic-filament', 'bambu-lab-pla-matte-filament', 'bambu-lab-tpu-95a-hf-filament', 'bambu-hotend-a1-series', 'hotend-heating-assembly-a1-series']),
        ],
        'vol': 'build volume',
        'shop_link': 'Compare all products in the shop',
    },
    'ar': {
        'intro': [
            "اشترِ طابعات بامبو لاب Bambu Lab ثلاثية الأبعاد في السعودية من Black Arrow 3D، من A1 mini الصغيرة إلى سلسلة P المغلقة وسلسلة H2 الكبيرة، مع وحدات AMS للألوان المتعددة وفلمنت Bambu Lab وقطع الغيار. جميع الأسعار بالريال السعودي شاملة ضريبة القيمة المضافة، والتوصيل لكل مناطق المملكة.",
            "للطباعة متعددة الألوان، يحمل AMS lite أربع بكرات ويعمل مع A1 وA1 mini وA2L. ويحمل AMS 2 Pro أربع بكرات ويجفف الفلمنت حتى 65 درجة مئوية، بينما يحمل AMS HT بكرة واحدة ويجفف حتى 85 درجة مئوية.",
            "تحمل بكرات Bambu Lab شريحة RFID تقرؤها وحدات AMS تلقائياً، فيظهر اللون والخامة في Bambu Studio دون إدخال يدوي. لست متأكداً من الموديل المناسب؟ قارن الموديلات أدناه، أو اقرأ أدلة Bambu Lab في المدونة، أو راسلنا عبر واتساب.",
        ],
        'sections': [
            ('طابعات بامبو لاب للمبتدئين', "طابعات صغيرة بمعايرة تلقائية وإعداد بسيط، خيار جيد كأول طابعة في البيت أو المدرسة.", None),
            ('طابعات بامبو لاب للاستخدام الأكثر', "للاستخدام اليومي الأكثف. قارن حجم الطباعة والسعر والخامات المذكورة في صفحة كل منتج.", None),
            ('طابعات كبيرة ومتعددة الفوهات', "مساحة طباعة أكبر وأكثر من فوهة أو رأس طباعة للقطع الكبيرة والطباعة بعدة خامات.", None),
            ('وحدات AMS للألوان المتعددة', "تبديل البكرات أثناء الطباعة، ويجفف AMS 2 Pro وAMS HT الفلمنت أيضاً.", None),
            ('فلمنت بامبو لاب وقطع الغيار', "بكرات Bambu Lab الأصلية بشريحة RFID، مع هوت إند لسلسلة A1.", None),
        ],
        'vol': 'حجم الطباعة',
        'shop_link': 'قارن كل المنتجات في المتجر',
    },
}


CATEGORY_GUIDE['brand:Flashforge'] = {
    'en': {
        'intro': [
            "Buy Flashforge 3D printers in Saudi Arabia from Black Arrow 3D. The Flashforge AD5X prints in up to 4 colours with its built-in IFS system on a fast CoreXY frame, the Adventurer 5M is a compact 220 x 220 x 220 mm printer for everyday PLA and PETG, and the Creator 5 Pro has 4 independent toolheads and a heated chamber for multi-material work.",
            "Every price is in Saudi riyals including VAT, with delivery across Saudi Arabia, a 1-year warranty on printers, and payment by card, Apple Pay, bank transfer or instalments with Tabby or Tamara.",
        ],
        'sections': [
            ('Flashforge Multicolour Printers', "Print in several colours without changing spools by hand.", ['flashforge-ad5x', 'flashforge-creator-5-pro']),
            ('Flashforge Printers for Beginners', "A compact, easy first printer for PLA and PETG.", ['flashforge-adventurer-5m']),
        ],
        'vol': 'build volume',
        'shop_link': 'Compare all 3D printers in the shop',
    },
    'ar': {
        'intro': [
            "اشترِ طابعات فلاش فورج Flashforge ثلاثية الأبعاد في السعودية من Black Arrow 3D. تطبع Flashforge AD5X حتى 4 ألوان بنظام IFS المدمج على هيكل CoreXY سريع، وAdventurer 5M طابعة صغيرة بحجم طباعة 220 × 220 × 220 مم لخامات PLA وPETG اليومية، وCreator 5 Pro بأربعة رؤوس طباعة مستقلة وحجرة مدفأة للطباعة بعدة خامات.",
            "كل الأسعار بالريال السعودي شامل الضريبة، مع التوصيل لكل مناطق المملكة وضمان سنة على الطابعات، والدفع بالبطاقة أو Apple Pay أو التحويل البنكي أو بالتقسيط عبر تابي أو تمارا.",
        ],
        'sections': [
            ('طابعات فلاش فورج متعددة الألوان', "اطبع بعدة ألوان دون تبديل البكرات يدويًا.", None),
            ('طابعات فلاش فورج للمبتدئين', "طابعة صغيرة وسهلة كأول طابعة لخامات PLA وPETG.", None),
        ],
        'vol': 'حجم الطباعة',
        'shop_link': 'قارن كل الطابعات في المتجر',
    },
}

CATEGORY_GUIDE['brand:eSUN'] = {
    'en': {
        'intro': [
            "Buy eSUN filament in Saudi Arabia from Black Arrow 3D. eSUN makes 1.75 mm filament in 1 kg spools for most FDM printers, including Bambu Lab, Creality, Elegoo, Anycubic and Flashforge machines.",
            "Choose PLA Basic or PLA-Matte for easy everyday prints, PETG-Basic for tougher parts, ABS+ and ASA+ for heat- and sun-resistant parts (best in an enclosed printer), and eTPU-95A for flexible parts. The print temperatures for each spool are on its product page.",
        ],
        'sections': [
            ('eSUN PLA Filament', "Easy to print, the best start for beginners and display pieces.", ['esun-pla-basic-filament', 'esun-pla-matte-filament']),
            ('eSUN PETG, ABS+ and ASA+', "Stronger, more heat-resistant materials for functional parts and outdoor use.", ['esun-petg-basic-filament', 'esun-abs-plus-filament', 'esun-asa-plus-filament']),
            ('eSUN Flexible Filament', "Shore 95A TPU for phone cases, grips and seals.", ['esun-tpu-95a-filament']),
        ],
        'vol': 'build volume',
        'shop_link': 'Compare all filament in the shop',
    },
    'ar': {
        'intro': [
            "اشترِ فلمنت eSUN في السعودية من Black Arrow 3D. تصنع eSUN فلمنت بقطر 1.75 مم في بكرات 1 كجم يناسب معظم طابعات FDM، ومنها طابعات Bambu Lab وCreality وElegoo وAnycubic وFlashforge.",
            "اختر PLA Basic أو PLA-Matte للطباعة اليومية السهلة، وPETG-Basic للقطع الأقوى، وABS+ وASA+ للقطع التي تتحمل الحرارة والشمس (الأفضل في طابعة مغلقة)، وeTPU-95A للقطع المرنة. درجات حرارة الطباعة لكل بكرة في صفحة المنتج.",
        ],
        'sections': [
            ('فلمنت eSUN PLA', "سهل الطباعة، أفضل بداية للمبتدئين وقطع العرض.", None),
            ('فلمنت eSUN PETG وABS+ وASA+', "خامات أقوى وتتحمل الحرارة للقطع العملية والاستخدام الخارجي.", None),
            ('فلمنت eSUN المرن', "TPU بصلابة 95A لأغطية الجوال والمقابض والحشوات.", None),
        ],
        'vol': 'حجم الطباعة',
        'shop_link': 'قارن كل الفلمنت في المتجر',
    },
}

CATEGORY_GUIDE['brand:KINGROON'] = {
    'en': {
        'intro': [
            "Buy KINGROON filament in Saudi Arabia from Black Arrow 3D: 1.75 mm filament in 1 kg spools from 65 SAR including VAT, for most FDM printers including Bambu Lab, Creality, Elegoo, Anycubic and Flashforge machines.",
            "PLA Basic and Matte PLA are easy everyday materials, PETG Basic is tougher and more heat-resistant, and PETG HS is made for high-speed printers. The print temperatures for each spool are on its product page.",
        ],
        'sections': [
            ('KINGROON PLA Filament', "Easy to print, for everyday models, gifts and display pieces.", ['kingroon-pla-basic-filament', 'kingroon-pla-matte-filament']),
            ('KINGROON PETG Filament', "Tougher parts; the HS version is made for fast printers.", ['kingroon-petg-basic-filament', 'kingroon-petg-hs-filament']),
        ],
        'vol': 'build volume',
        'shop_link': 'Compare all filament in the shop',
    },
    'ar': {
        'intro': [
            "اشترِ فلمنت كينغرون KINGROON في السعودية من Black Arrow 3D: فلمنت بقطر 1.75 مم في بكرات 1 كجم من 65 ريالًا شامل الضريبة، يناسب معظم طابعات FDM ومنها طابعات Bambu Lab وCreality وElegoo وAnycubic وFlashforge.",
            "PLA Basic وMatte PLA خامات سهلة للاستخدام اليومي، وPETG Basic أقوى ويتحمل الحرارة أكثر، وPETG HS مصمم للطابعات السريعة. درجات حرارة الطباعة لكل بكرة في صفحة المنتج.",
        ],
        'sections': [
            ('فلمنت كينغرون PLA', "سهل الطباعة للمجسمات اليومية والهدايا وقطع العرض.", None),
            ('فلمنت كينغرون PETG', "قطع أقوى، ونسخة HS مصممة للطابعات السريعة.", None),
        ],
        'vol': 'حجم الطباعة',
        'shop_link': 'قارن كل الفلمنت في المتجر',
    },
}


def category_guide_html(cat, lang, by_id):
    """H2 sections with linked products under the category grid."""
    g = CATEGORY_GUIDE.get(cat, {}).get(lang)
    if not g:
        return ''
    en_sections = CATEGORY_GUIDE[cat]['en']['sections']
    out = ['<div class="b3d-cat-guide">']
    for i, (heading, para, ids) in enumerate(g['sections']):
        ids = ids or en_sections[i][2]
        items = []
        for pid in ids:
            p = by_id.get(pid)
            if not p or p.get('available') is False:
                continue
            vol = ''
            for row in p.get('specs') or []:
                if row[0] == 'Build Volume':
                    vol = row[1].replace(' x ', ' \u00d7 ')
                    break
            price = money(current_price(p), p.get('currency'))
            img = primary_image(p)
            name = L(p, 'name', lang)
            items.append('<li><a class="b3d-guide-card" href="' + product_url(p, lang) + '">'
                         + '<span class="b3d-guide-card__img">' + ('<img src="' + img + '" alt="' + esc(name) + '" loading="lazy" width="240" height="240">' if img else '') + '</span>'
                         + '<span class="b3d-guide-card__name">' + esc(name) + '</span>'
                         + ('<span class="b3d-guide-card__spec">' + g['vol'] + ' <bdi dir="ltr">' + esc(vol.replace(' mm', '')) + '</bdi> ' + ('مم' if lang == 'ar' else 'mm') + '</span>' if vol else '')
                         + '<span class="b3d-guide-card__price"><bdi dir="ltr">' + price + '</bdi></span></a></li>')
        out.append('<section class="b3d-guide-sec"><h2>' + esc(heading) + '</h2><p>' + esc(para) + '</p><ul class="b3d-guide-grid">' + ''.join(items) + '</ul></section>')
    out.append('<p><a class="btn btn-outline" href="' + shop_url(lang) + '">' + esc(g['shop_link']) + '</a></p>')
    guides = CATEGORY_LINKS.get(cat)
    if guides:
        base = '/3d/ar/blog/' if lang == 'ar' else '/3d/blog/'
        out.append('<section class="b3d-guide-sec"><h2>' + esc(guides['title'][lang]) + '</h2><ul class="b3d-cat-links">'
                   + ''.join('<li><a href="' + base + slug + '/">' + esc(names[lang]) + '</a></li>' for slug, names in guides['posts'])
                   + '</ul></section>')
    faq = category_faq(cat, lang, by_id)
    if faq:
        out.append('<section class="b3d-guide-sec b3d-cat-faq"><h2>' + ('الأسئلة الشائعة' if lang == 'ar' else 'Frequently asked questions') + '</h2>'
                   + ''.join('<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>' for q, a in faq) + '</section>')
    out.append('</div>')
    return ''.join(out)


# Keyword-to-page map (SEO, 26 Nov 2026): each category page is the one page for its buying keyword
# ("3D printers Saudi Arabia / KSA", "3D printer filament Saudi Arabia"). It links down to the guides,
# and the guides link back up to it, so Google stops ranking a blog post in its place.
CATEGORY_LINKS = {
    '3D Printers': {
        'title': {'en': '3D printer buying guides', 'ar': 'أدلة شراء الطابعات ثلاثية الأبعاد'},
        'posts': [
            ('where-to-buy-3d-printer-saudi-arabia', {'en': 'Where to buy a 3D printer in Saudi Arabia: delivery to every city', 'ar': 'أين تشتري طابعة ثلاثية الأبعاد في السعودية: التوصيل لكل مدينة'}),
            ('best-3d-printer-for-beginners-saudi-arabia', {'en': 'Best 3D printer for beginners in Saudi Arabia', 'ar': 'أفضل طابعة ثلاثية الأبعاد للمبتدئين في السعودية'}),
            ('3d-printer-buying-checklist-saudi-arabia', {'en': '3D printer buying checklist', 'ar': 'قائمة التحقق قبل شراء طابعة ثلاثية الأبعاد'}),
            ('buy-3d-printer-saudi-arabia-price-guide', {'en': '3D printer prices in Saudi Arabia', 'ar': 'أسعار الطابعات ثلاثية الأبعاد في السعودية'}),
            ('3d-printer-installments-tabby-tamara-saudi', {'en': 'Buying a 3D printer in instalments with Tabby or Tamara', 'ar': 'شراء طابعة ثلاثية الأبعاد بالتقسيط مع تابي وتمارا'}),
        ],
    },
    'Filament': {
        'title': {'en': 'Filament guides', 'ar': 'أدلة الفلمنت'},
        'posts': [
            ('which-filament-for-which-print', {'en': 'Which filament for which print', 'ar': 'أي فلمنت لأي طباعة'}),
            ('esun-pla-basic-vs-petg-basic-filament-guide', {'en': 'eSUN PLA Basic vs PETG-Basic', 'ar': 'فلمنت eSUN PLA Basic مقابل PETG-Basic'}),
            ('pla-vs-petg-vs-abs-filament-guide', {'en': 'PLA vs PETG vs ABS', 'ar': 'مقارنة PLA وPETG وABS'}),
            ('3d-printer-filament-price-saudi-arabia', {'en': '3D printer filament prices in Saudi Arabia', 'ar': 'أسعار فلمنت الطباعة ثلاثية الأبعاد في السعودية'}),
            ('3d-printing-filament-saudi-heat-humidity', {'en': 'Storing filament in Saudi heat and humidity', 'ar': 'حفظ الفلمنت في حرارة السعودية ورطوبتها'}),
            ('best-filament-for-bambu-lab-a1-ams-lite', {'en': 'Best filament for the Bambu Lab A1 and AMS lite', 'ar': 'أفضل فلمنت لطابعة Bambu Lab A1 ووحدة AMS lite'}),
        ],
    },
}


def _price_range(cat, by_id):
    prices = [current_price(p) for p in by_id.values()
              if p.get('category') == cat and p.get('available') is not False and current_price(p)]
    return (min(prices), max(prices)) if prices else (None, None)


def category_faq(cat, lang, by_id):
    """FAQ for a category page. Prices come from the catalog at build time; the rest repeats the
    shipping, returns, warranty and payment rules already published on the site."""
    ar = lang == 'ar'
    lo, hi = _price_range(cat, by_id)
    def sar(v):
        return '{:,.0f}'.format(v) + (' ريال' if ar else ' SAR')
    if cat == '3D Printers':
        rows = [
            (("How much does a 3D printer cost in Saudi Arabia?",
              "Our 3D printers currently range from " + sar(lo) + " to " + sar(hi) + ", VAT included. Beginner printers sit at the low end; enclosed, multicolour and large-format printers cost more."),
             ("كم سعر الطابعة ثلاثية الأبعاد في السعودية؟",
              "تتراوح أسعار طابعاتنا حالياً بين " + sar(lo) + " و" + sar(hi) + " شاملة ضريبة القيمة المضافة. طابعات المبتدئين في أدنى السلم، والطابعات المغلقة ومتعددة الألوان وكبيرة الحجم أعلى سعراً.")) if lo else None,
            (("Do you deliver 3D printers across Saudi Arabia?",
              "Yes, to every city in the Kingdom from our base in Dammam. Regular delivery is free on any order with a 3D printer. In-stock printers ordered before 4 pm (Saudi time), Sunday to Thursday, are dispatched the same day, with a tracking number."),
             ("هل توصلون الطابعات ثلاثية الأبعاد لكل مناطق السعودية؟",
              "نعم، إلى كل مدن المملكة من مقرنا في الدمام. التوصيل العادي مجاني لأي طلب يحتوي على طابعة ثلاثية الأبعاد. وتُشحن الطابعات المتوفرة في اليوم نفسه إذا طُلبت قبل الساعة 4 مساءً بتوقيت السعودية من الأحد إلى الخميس، مع رقم تتبع.")),
            (("Is there a warranty on 3D printers?",
              "Yes. Every 3D printer comes with a 1-year warranty."),
             ("هل على الطابعات ثلاثية الأبعاد ضمان؟",
              "نعم. كل طابعة ثلاثية الأبعاد عليها ضمان لمدة سنة.")),
            (("Can I pay for a 3D printer in instalments?",
              "Yes. Choose Tabby or Tamara at checkout to split the price into instalments. A 5% fee applies to pay-later orders. You can also pay by card (mada, Visa, Mastercard, Apple Pay) or bank transfer."),
             ("هل يمكنني شراء الطابعة بالتقسيط؟",
              "نعم. اختر تابي أو تمارا عند إتمام الطلب لتقسيط المبلغ. تُضاف رسوم 5% على طلبات الدفع اللاحق. ويمكنك أيضاً الدفع بالبطاقة (مدى، فيزا، ماستركارد، Apple Pay) أو بالتحويل البنكي.")),
            (("Which 3D printer is best for a beginner?",
              "For most first-time buyers we suggest the Bambu Lab A1 mini or A1: automatic calibration, simple setup and optional multicolour printing with the AMS lite. Our beginner's guide compares them."),
             ("ما أفضل طابعة ثلاثية الأبعاد للمبتدئين؟",
              "لمعظم المشترين لأول مرة ننصح بطابعة Bambu Lab A1 mini أو A1: معايرة تلقائية وإعداد بسيط وطباعة متعددة الألوان اختيارية مع AMS lite. ويقارن بينهما دليل المبتدئين.")),
        ]
    elif cat == 'Filament':
        rows = [
            (("How much is 3D printer filament in Saudi Arabia?",
              "Our 1 kg spools currently cost from " + sar(lo) + " to " + sar(hi) + ", VAT included, depending on the brand and material."),
             ("كم سعر فلمنت الطباعة ثلاثية الأبعاد في السعودية؟",
              "تبدأ أسعار بكرات 1 كجم لدينا حالياً من " + sar(lo) + " وتصل إلى " + sar(hi) + " شاملة ضريبة القيمة المضافة، حسب العلامة والخامة.")) if lo else None,
            (("Which filament diameter do I need?",
              "The Bambu Lab, SUNLU and KINGROON spools we sell are 1.75 mm, the size most desktop 3D printers use. Check your printer's manual if you are not sure."),
             ("ما قطر الفلمنت الذي أحتاجه؟",
              "بكرات Bambu Lab وSUNLU وKINGROON التي نبيعها بقطر 1.75 مم، وهو المقاس الذي تستخدمه معظم الطابعات المكتبية. راجع دليل طابعتك إذا لم تكن متأكداً.")),
            (("Should I buy PLA or PETG?",
              "PLA for gifts, figures, toys and display pieces: it is the easiest to print. PETG for parts that need to be tougher or cope with more heat, such as car parts and outdoor items."),
             ("هل أشتري PLA أم PETG؟",
              "اختر PLA للهدايا والمجسمات والألعاب وقطع العرض لأنها الأسهل في الطباعة، واختر PETG للقطع التي تحتاج إلى قوة أكبر أو تحمّل حرارة أعلى مثل قطع السيارات والاستخدام الخارجي.")),
            (("How should I store filament in Saudi Arabia?",
              "Keep opened spools in a sealed bag with desiccant, away from direct sun and out of hot cars. Damp filament strings and prints weak parts."),
             ("كيف أحفظ الفلمنت في السعودية؟",
              "احفظ البكرات المفتوحة في كيس محكم مع مادة مجففة، بعيداً عن الشمس المباشرة وعن السيارات الحارة. الفلمنت الرطب يسبب الخيوط ويضعف القطع.")),
            (("Can I return filament?",
              "An unused spool with its seal unopened can be returned within 7 days. Opened filament can only be returned if it arrived damaged or faulty."),
             ("هل يمكنني إرجاع الفلمنت؟",
              "يمكن إرجاع البكرة غير المستخدمة وغلافها مغلق خلال 7 أيام. أما الفلمنت المفتوح فيُرجع فقط إذا وصل تالفاً أو معيباً.")),
        ]
    else:
        return []
    return [pair[1] if ar else pair[0] for pair in rows if pair]



# Landing-page layout (22 Nov 2026, Afzal): products start at the top, the intro copy sits in a
# column on the right; on phones the copy follows the products.
CAT_SIDE_CSS = (
    '<style>.b3d-cat-top{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:40px;align-items:start}'
    '.b3d-cat-titlerow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 20px;margin:0 0 16px}'
    '.b3d-cat-titlerow h1{margin:0}.b3d-cat-titlerow p{margin:0}'
    '.b3d-cat-titlerow .btn{box-shadow:0 8px 20px rgba(11,122,85,.25)}'
    'main.b3d-light .b3d-cat-side{position:sticky;top:96px;max-height:calc(100vh - 120px);overflow:auto;scrollbar-width:thin;background:#fff;border:1px solid #eadfc8;border-radius:20px;box-shadow:0 18px 40px rgba(120,80,0,.10)}'
    'main.b3d-light .b3d-cat-side__head{background:linear-gradient(135deg,#111 0%,#26211a 100%);padding:18px 22px 16px;border-bottom:3px solid #f0a500}'
    'main.b3d-light .b3d-cat-side__head .b3d-cat-side__eyebrow{display:block;color:#fbbf24;font-size:.74rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin:0 0 4px}'
    'main.b3d-light .b3d-cat-side__head .b3d-cat-side__name{display:block;color:#fff;font-size:1.35rem;font-weight:800;line-height:1.2}'
    'main.b3d-light .b3d-cat-side__body{padding:18px 22px 20px}'
    'main.b3d-light .b3d-cat-side .b3d-shop-head__intro{max-width:none;text-align:start;font-size:.95rem;line-height:1.75;font-weight:500;color:#2b2722;margin:0 0 14px}'
    'main.b3d-light .b3d-cat-side .b3d-shop-head__intro:first-child{font-size:1rem;font-weight:600;color:#1a1a1a;background:#fff7e6;border-inline-start:4px solid #f0a500;border-radius:12px;padding:12px 14px}'
    'main.b3d-light .b3d-cat-side .b3d-hl{color:#b45309;font-weight:800}'
    'main.b3d-light .b3d-cat-side .b3d-hl-m{color:#0b7a55;font-weight:800}'
    'main.b3d-light .b3d-cat-side .btn{display:flex;justify-content:center;width:100%}'
    'main.b3d-light .b3d-cat-side__trust{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:8px}'
    'main.b3d-light .b3d-cat-side__trust li{display:flex;align-items:center;gap:10px;background:#ecf7f1;border-radius:12px;padding:9px 12px;font-size:.9rem;font-weight:700;color:#0f3d2c}'
    'main.b3d-light .b3d-cat-side__trust li::before{content:"✓";flex:none;width:22px;height:22px;border-radius:50%;background:#0b7a55;color:#fff;font-size:.8rem;display:flex;align-items:center;justify-content:center}'
    '.b3d-cat-links{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}'
    '.b3d-cat-links a{text-decoration:none!important;display:block;height:100%;box-sizing:border-box;padding:12px 16px;border:1px solid #eadfc8;border-radius:12px;background:#fff;color:#1a1a1a;font-weight:700;text-decoration:none}'
    '.b3d-cat-links a:hover,.b3d-cat-links a:focus-visible{border-color:#f0a500;color:#b45309}'
    '.b3d-cat-faq details{border:1px solid #eadfc8;border-radius:12px;background:#fff;margin:0 0 10px;padding:0 16px}'
    '.b3d-cat-faq summary{cursor:pointer;padding:14px 0;font-weight:700;color:#1a1a1a}'
    '.b3d-cat-faq details p{margin:0 0 14px;line-height:1.7;color:#2b2722}'
    '@media (max-width:960px){.b3d-cat-top{grid-template-columns:minmax(0,1fr)}main.b3d-light .b3d-cat-side{position:static;max-height:none}}</style>'
)

_HL_RX = re.compile(r'(Bambu Lab|بامبو لاب|SUNLU|KINGROON|Creality|Elegoo|Anycubic|Snapmaker|Flashforge|Black Arrow 3D)'
                    r'|(?<![A-Za-z0-9])(PETG HS|PLA\+|PLA Matte|PLA Basic|PLA Classic|PLA|PETG|TPU 95A HF|TPU|ABS|ASA)(?![A-Za-z0-9+])')


def highlight_terms(text):
    """Escaped text with brand names (amber) and materials (green) wrapped for the side card."""
    return _HL_RX.sub(lambda m: '<strong class="' + ('b3d-hl' if m.group(1) else 'b3d-hl-m') + '">' + m.group(0) + '</strong>', esc(text))


def build_category_page(cat, lang, products_in_cat, brand=None):
    """Static landing page for a category, or (brand=...) for a brand."""
    def _url(l):
        return brand_url(brand, l) if brand else category_url(cat, l)

    with open(SHOP_TEMPLATE, encoding='utf-8') as f:
        html = strip_template_breadcrumb(strip_hreflang(f.read()))

    label = brand if brand else category_label(cat, lang)
    url = SITE + _url(lang)
    seo = (BRAND_SEO[brand] if brand else CATEGORY_SEO.get(cat, {})).get(lang)
    if seo:
        title, desc, intro = seo
    else:
        intro = T('b3d_shop_p', lang)
        title = label + ' — Black Arrow 3D'
        desc = label + ': ' + intro

    html = set_lang_attrs(html, lang)
    html = re.sub(r'<meta name="description" content="[^"]*">',
                  '<meta name="description" content="' + esc(desc) + '">', html, count=1)
    html = re.sub(r'<meta property="og:title" content="[^"]*">',
                  '<meta property="og:title" content="' + esc(title) + '">', html, count=1)
    html = re.sub(r'<meta property="og:description" content="[^"]*">',
                  '<meta property="og:description" content="' + esc(desc) + '">', html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">',
                  '<meta property="og:url" content="' + url + '">', html, count=1)
    html = re.sub(r'<link rel="canonical" href="[^"]*">',
                  '<link rel="canonical" href="' + url + '">'
                  + '\n  <link rel="alternate" hreflang="en" href="' + SITE + _url("en") + '">'
                  + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + _url("ar") + '">'
                  + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + _url("en") + '">',
                  html, count=1)
    html = re.sub(r'<title>[^<]*</title>', '<title>' + esc(title) + '</title>', html, count=1)

    cards = [landing_card(p, lang) for p in products_in_cat]

    breadcrumb_ld = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Black Arrow Venture', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Black Arrow 3D', 'item': SITE + home_url(lang)},
            {'@type': 'ListItem', 'position': 3, 'name': T('nav_shop', lang), 'item': SITE + shop_url(lang)},
            {'@type': 'ListItem', 'position': 4, 'name': label, 'item': url},
        ],
    }
    item_list_ld = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': L(p, 'name', lang), 'url': SITE + product_url(p, lang)}
            for i, p in enumerate(products_in_cat)
        ],
    }
    faq_rows = extras.brand_faq(brand, products_in_cat, lang) if brand else category_faq(cat, lang, {x['id']: x for x in PRODUCTS})
    faq_ld = ('  <script type="application/ld+json">' + json.dumps({
        '@context': 'https://schema.org', '@type': 'FAQPage',
        'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq_rows],
    }, ensure_ascii=False) + '</script>\n') if faq_rows else ''
    html = html.replace('</head>',
                         '  <script type="application/ld+json">' + json.dumps(breadcrumb_ld, ensure_ascii=False) + '</script>\n'
                         + '  <script type="application/ld+json">' + json.dumps(item_list_ld, ensure_ascii=False) + '</script>\n'
                         + faq_ld
                         + '</head>')

    html = translate_static_chrome(html, lang)
    html = localize_ar_hrefs(html, lang)
    # category pages have no H2 before the footer columns: footer headings are H2 so the outline does not jump H1 -> H3
    _a, _b, _c = html.partition('<footer')
    html = _a + _b + _c.replace('<h3', '<h2').replace('</h3>', '</h2>')
    html = lang_toggle_link(html, lang, _url('ar' if lang == 'en' else 'en'))

    guide_key = ('brand:' + brand) if brand else cat
    guide_copy = CATEGORY_GUIDE.get(guide_key, {}).get(lang)
    live_shop_href = ('/3d/ar' if lang == 'ar' else '/3d') + ('/shop/?brand=' + brand.replace(' ', '+') if brand else '/shop/?cat=' + cat.replace(' ', '+'))
    ar = lang == 'ar'
    by_id = {x['id']: x for x in PRODUCTS}
    h1 = '<h1>' + esc(CATEGORY_H1.get(guide_key, {}).get(lang, label)) + '</h1>'
    intro_html = (''.join('<p class="b3d-shop-head__intro">' + esc(x) + '</p>' for x in guide_copy['intro']) if guide_copy
                  else '<p class="b3d-shop-head__intro">' + esc(intro) + '</p>')
    side_intro = (''.join('<p class="b3d-shop-head__intro">' + highlight_terms(x) + '</p>' for x in guide_copy['intro']) if guide_copy
                  else '<p class="b3d-shop-head__intro">' + highlight_terms(intro) + '</p>')
    filters_btn = '<p><a class="btn btn-primary" href="' + live_shop_href + '">' + esc(T('shop_filters_btn', lang)) + ' →</a></p>'
    crumbs = ('<nav class="breadcrumb" aria-label="Breadcrumb">'
              + '<a href="' + home_url(lang) + '">' + esc(T('nav_black_arrow_3d_full', lang)) + '</a><span>›</span>'
              + '<a href="' + shop_url(lang) + '">' + esc(T('nav_shop', lang)) + '</a><span>›</span>'
              + '<span>' + esc(label) + '</span></nav>')
    if cat == '3D Artwork' and not brand:
        grid = collections_strip_html(lang) + art_subcategories_html(lang, by_id)
    else:
        grid = ('<div class="b3d-grid" ' + ('data-b3d-brand-grid="' + esc(brand) + '"' if brand else 'data-b3d-cat-grid="' + esc(cat) + '"')
                + '><!--b3d-prerender-->' + ''.join(cards) + '<!--/b3d-prerender--></div>')
    trust = (['توصيل لجميع مدن المملكة', 'توصيل مجاني في اليوم نفسه للخبر والدمام والظهران', 'ادفع بالتقسيط مع تابي وتمارا'] if ar
             else ['Delivery across Saudi Arabia', 'Free same-day delivery in Khobar, Dammam & Dhahran', 'Pay in instalments with Tabby or Tamara'])
    side = ('<aside class="b3d-cat-side" aria-label="' + ('عن هذه الفئة' if ar else 'About this range') + '">'
            + '<div class="b3d-cat-side__head"><span class="b3d-cat-side__eyebrow">' + ('عن هذه الفئة' if ar else 'About this range') + '</span>'
            + '<span class="b3d-cat-side__name">' + esc(label) + '</span></div>'
            + '<div class="b3d-cat-side__body">' + side_intro
            + '<ul class="b3d-cat-side__trust">' + ''.join('<li>' + esc(t) + '</li>' for t in trust) + '</ul></div></aside>')
    top = CAT_SIDE_CSS + '<div class="b3d-cat-top"><div class="b3d-cat-main"><div class="b3d-cat-titlerow">' + h1 + filters_btn + '</div>' + grid + '</div>' + side + '</div>'
    landing_block = (
        '<section class="section" style="padding-top:20px;">'
        + '<div class="container">'
        + crumbs + top
        + (extras.printers_compare_html([x for x in products_in_cat if x.get('category') == '3D Printers'], lang, brand)
           if (brand or cat == '3D Printers') else '')
        + category_guide_html(guide_key, lang, by_id)
        + (extras.brand_faq_html(brand, faq_rows, lang) if brand else '')
        + '</div></section>'
    )
    html = re.sub(r'<main id="main"[^>]*>.*?</main>', '<main id="main" class="b3d-light">' + landing_block + '</main>', html, count=1, flags=re.DOTALL)

    if brand:
        out_path = os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', 'brands', BRAND_SLUGS[brand], 'index.html')
    else:
        out_path = os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', 'shop', CATEGORY_SLUGS[cat], 'index.html')
    write(out_path, html)


"""DRAFT machine-assisted Arabic SEO copy — literal, not creative,
translations of the existing English marketing metadata. Flagged for
Afzal's review/approval like every other AR copy block in this project;
nothing here is a new business claim, just an Arabic rendering of
strings that already exist in English on the same pages."""
AR_HOME_META = {
    'description': 'بلاك أرو 3D: طابعات ثلاثية الأبعاد وفلمنت وقطع غيار وهدايا مطبوعة مع التوصيل لكل مدن السعودية، منها الرياض وجدة ومكة والمدينة والدمام.',
    'og_title': 'بلاك أرو Black Arrow 3D | متجر طابعات 3D في السعودية',
    'og_description': 'Bambu Lab وCreality وElegoo وSnapmaker وAnycubic وFlashforge — طابعات ثلاثية الأبعاد وخيوط وإكسسوارات لصناع المحتوى والطلاب والاستخدام المنزلي. مع التوصيل لكل مدن السعودية والمساعدة في مطالبات ضمان الشركة المصنّعة.',
    'title': 'بلاك أرو Black Arrow 3D | متجر طابعات 3D في السعودية',
}
AR_SHOP_META = {
    'description': 'تصفّح كل منتجات بلاك أرو 3D: طابعات ثلاثية الأبعاد وفلمنت وإكسسوارات وهدايا مطبوعة. فلترة حسب العلامة التجارية والفئة والسعر، والأسعار بالريال.',
    'og_title': 'كل المنتجات | Black Arrow 3D',
    'og_description': 'Bambu Lab وCreality وElegoo وSnapmaker وAnycubic وFlashforge — قارن الطابعات ثلاثية الأبعاد والخيوط والإكسسوارات بالسعر والعلامة التجارية وحجم الطباعة. مع التوصيل لكل مدن السعودية.',
    'title': 'كل المنتجات: طابعات وفلمنت وقطع غيار | Black Arrow 3D',
}


def apply_ar_meta(html, meta):
    html = re.sub(r'<meta name="description" content="[^"]*">',
                  '<meta name="description" content="' + esc(meta['description']) + '">', html, count=1)
    html = re.sub(r'<meta property="og:title" content="[^"]*">',
                  '<meta property="og:title" content="' + esc(meta['og_title']) + '">', html, count=1)
    html = re.sub(r'<meta property="og:description" content="[^"]*">',
                  '<meta property="og:description" content="' + esc(meta['og_description']) + '">', html, count=1)
    html = re.sub(r'<title>[^<]*</title>', '<title>' + esc(meta['title']) + '</title>', html, count=1)
    return html



# ---------------------------------------------------------------------------
# Standalone content pages built from the shop template (own URL per language):
# the 3D printing service landing page and the shipping policy. Only facts the
# site already states are used (see /3d/returns/, FAQ, product pages).
# Arabic is DRAFT copy, flagged for review like every other AR block.
# ---------------------------------------------------------------------------
WA_QUOTE = 'https://wa.me/966560224715?text=Hello%21%20I%27d%20like%20to%20get%20something%203D%20printed.'

STATIC_PAGES = {
    # Offers & bundles page (29 Nov 2026, Afzal). The offer rules live in api/_lib/pricing.js (OFFERS) and
    # 3d-store.js (cartOffer); this page only explains them. Its price table is built from the catalogue.
    'offers': {
        'en': {
            'title': 'Filament Offers and Bundles in Saudi Arabia | Black Arrow 3D',
            'desc': 'Save on 3D printer filament in Saudi Arabia: 10 SAR off 5 spools, 40 SAR off 10, 75 SAR off 15 spools of any brands, or 5 SAR off every spool with a 3D printer.',
            'h1': 'Offers and bundles',
            'crumb': 'Offers',
            'custom': 'offers',
            'body': [],
            'faq': [
                ('How does the free eSUN spool with the A1 Combo work?', 'Every Bambu Lab A1 Combo comes with one 1 kg eSUN spool free, PLA or PETG, in any colour in stock. Add the A1 Combo to your cart and pick your colour there, or add any eSUN PLA or PETG spool and the cart makes one free for each A1 Combo. The A1 printer on its own (Standalone) does not include the gift.'),
                ('Can I use two offers together?', 'No. If your order has a 3D printer, the Printer Starter Deal (5 SAR off every spool) applies. If it is filament only, the Starter, Maker or Pro Pack applies once you reach 5, 10 or 15 spools.'),
                ('Do different brands count towards one pack?', 'Yes. Every filament spool in your cart counts, whatever the brand or colour. TPU is the only filament that does not count towards a pack.'),
                ('Do I still get the bank transfer or cash saving?', 'Yes. On Starter, Maker and Pro Packs it applies to the whole order. On orders with a 3D printer it applies to the printer (and any other items), not to the filament, which already has the Printer Starter Deal.'),
                ('Can I pay with Tabby or Tamara?', 'Yes. The saving is taken off the spool prices before you pay, whichever way you pay.'),
                ('What if a colour is out of stock?', 'Packs are built from the colours in stock. Pick another colour, or message us on WhatsApp and we will tell you when it is back.'),
            ],
        },
        'ar': {
            'title': 'عروض وباقات الفلمنت في السعودية | Black Arrow 3D',
            'desc': 'وفّر على فلمنت الطباعة ثلاثية الأبعاد في السعودية: 10 ريالات على 5 بكرات، و40 ريالًا على 10، و75 ريالًا على 15 بكرة من أي علامة، أو 5 ريالات على كل بكرة مع طابعة.',
            'h1': 'العروض والباقات',
            'crumb': 'العروض',
            'custom': 'offers',
            'body': [],
            'faq': [
                ('كيف تعمل بكرة eSUN المجانية مع A1 كومبو؟', 'كل طابعة بامبو لاب A1 كومبو تأتي معها بكرة eSUN وزن 1 كجم مجانًا، PLA أو PETG وبأي لون متوفر. أضف A1 كومبو إلى السلة واختر اللون هناك، أو أضف أي بكرة eSUN من PLA أو PETG وستجعل السلة بكرة واحدة مجانية لكل طابعة A1 كومبو. طابعة A1 وحدها (منفردة) لا تشمل الهدية.'),
                ('هل يمكنني استخدام عرضين معًا؟', 'لا. إذا كان طلبك يحتوي على طابعة ثلاثية الأبعاد فيُطبَّق عرض بداية الطابعة (5 ريالات على كل بكرة). وإذا كان فلمنت فقط فتُطبَّق باقة البداية أو الصانع أو المحترفين عند وصولك إلى 5 أو 10 أو 15 بكرة.'),
                ('هل تُحسب العلامات المختلفة في باقة واحدة؟', 'نعم. كل بكرة فلمنت في سلتك تُحسب مهما كانت العلامة أو اللون. فلمنت TPU وحده لا يُحسب في الباقات.'),
                ('هل أحصل على خصم التحويل البنكي أو الدفع النقدي؟', 'نعم. مع باقات البداية والصانع والمحترفين يشمل الطلب كله. ومع الطلبات التي تحتوي على طابعة يشمل الطابعة (وأي منتجات أخرى)، ولا يشمل الفلمنت لأن عليه عرض بداية الطابعة.'),
                ('هل يمكنني الدفع بتابي أو تمارا؟', 'نعم. يُخصم التوفير من أسعار البكرات قبل الدفع، أيًّا كانت طريقة الدفع.'),
                ('ماذا لو كان اللون غير متوفر؟', 'تُكوَّن الباقات من الألوان المتوفرة. اختر لونًا آخر، أو راسلنا عبر واتساب وسنخبرك عند توفره.'),
            ],
        },
    },
    '3d-printing-service-saudi-arabia': {
        'en': {
            'title': '3D Printing Service in Saudi Arabia | Black Arrow 3D',
            'desc': 'Custom 3D printing in Saudi Arabia: send your design file or a MakerWorld link, or tell us your idea. Get a quote on WhatsApp, with delivery across the Kingdom.',
            'h1': '3D Printing Service in Saudi Arabia',
            'crumb': '3D Printing Service',
            'body': [
                ('p', "Have a design you want printed? Send it to Black Arrow 3D and we will print it for you. We handle custom gifts, prototypes, decor and artwork, personalized products, customized parts and small batches, and we deliver across Saudi Arabia."),
                ('cta', 'Get Your Design Printed'),
                ('quote_cta', 'Have an STL file? Get an instant price'),
                ('h2', 'What you can send us'),
                ('ul', ["Your own design file", "A MakerWorld link", "A sketch or an idea, and we will discuss it with you", "A photo or reference of what you want"]),
                ('h2', 'What we print'),
                ('ul', ["Custom gifts and personalized products", "Prototypes and rapid prototyping", "Decor and artwork", "Customized parts", "Small-batch production"]),
                # Expanded 26 Nov 2026 (SEO: the page had 459 words). Prices, materials, size and file types are the
                # ones the instant quote tool uses (3d-quote.js PRICING) and the quote / business pages state.
                ('h2', 'Materials and prices'),
                ('table', (['Material', 'Best for', 'Instant estimate'], [
                    ['PLA+', 'Detailed decor, figures and gifts', '0.5 SAR per gram'],
                    ['PETG', 'Tougher, heat-resistant parts', '0.6 SAR per gram'],
                    ['TPU', 'Flexible parts', '0.9 SAR per gram'],
                ])),
                ('html', '<p>The price depends on how much filament your model needs (its volume, walls and infill). Instant estimates start at 15 SAR per piece, plus a 15 SAR setup fee per order for slicing, preparation and plate removal. Upload an STL to the <a href="/3d/quote/">instant 3D printing quote</a> to see the estimate for your file. We check every file before printing and confirm the final price on WhatsApp, usually within the hour during working hours.</p>'),
                ('h2', 'Size, files and design help'),
                ('ul', [
                    "Size: our build plate is about 32 cm. Larger models can be scaled down or printed in parts.",
                    "Files: the instant quote reads STL files. Send OBJ, 3MF or STEP files on WhatsApp and we will quote them by hand.",
                    "No file? Send us a photo, drawing or idea and we will design it for you.",
                    "Your file is read on your own device by the instant quote tool and is not uploaded. Nothing reaches us until you send it on WhatsApp.",
                ]),
                ('h2', 'Who we print for'),
                ('ul', [
                    "Students and universities: graduation and engineering projects, prototypes and architecture models.",
                    "Businesses and government entities: logo keychains, corporate gifts, trophies, event items and National Day giveaways.",
                    "Makers and home users: replacement and custom parts, organisers, decor and personalised gifts.",
                ]),
                ('html', '<p>Ordering in quantity for a company or event? See <a href="/3d/business/">business and bulk orders</a>: the price per piece drops as the quantity goes up, we show you a digital mock-up first, and we issue a VAT invoice in your company\'s name.</p>'),
                ('h2', 'How it works'),
                ('ol', [
                    "Send us your design, MakerWorld link or idea on WhatsApp and ask for a quote.",
                    "We confirm all the details with you before production begins, including the file, material, colour, size and timing for your order.",
                    "We print your order. 3D printed items are typically prepared within 3 to 5 business days, as most are made to order.",
                    "We deliver across Saudi Arabia: standard shipping 30 SAR (4-6 business days) or fast shipping 50 SAR (2-3 business days). You receive a tracking number once your order has shipped.",
                ]),
                ('h2', '3D printing in Riyadh, Jeddah, Dammam and across Saudi Arabia'),
                ('p', "We print in-house and ship from Dammam to every city in the Kingdom, so you get the same service whether you are in Riyadh, Jeddah, Makkah, Madinah, Dammam, Khobar or anywhere else in Saudi Arabia. Standard delivery takes 4-6 business days and fast delivery 2-3, with a tracking number for every order."),
                ('h2', 'Good to know'),
                ('ul', [
                    "Cancellation is possible only before production begins.",
                    "Custom and personalized orders are not returnable for change of mind. Defects, a wrong product or shipping damage are covered by our Return & Exchange Policy.",
                    "Payment: Bank Transfer, Card payment (mada, Visa, Mastercard, Apple Pay), Tabby and Tamara.",
                ]),
                ('h2', 'Ready-made 3D printed items'),
                ('p', "Prefer something ready to order? Browse our in-house designs in 3D Artwork: keychains, decor and gifts."),
                ('links', [('/3d/shop/3d-artwork/', 'Browse 3D Artwork'), ('/3d/product/custom-3d-artwork/', 'Custom 3D Artwork'), ('/3d/business/', 'Business & Bulk Orders'), ('/3d/returns/', 'Return & Exchange Policy'), ('/3d/shipping/', 'Shipping Policy')]),
            ],
            'faq': [
                ("How do I get a price for a custom print?", "Send your design, MakerWorld link or idea on WhatsApp and ask for a 3D printing quote. We confirm the details with you before production."),
                ("How long does a custom order take?", "3D printed items are typically prepared within 3 to 5 business days, then shipped: standard shipping takes 4-6 business days and fast shipping 2-3 business days."),
                ("Do you deliver outside Saudi Arabia?", "No. We deliver across Saudi Arabia only."),
                ("Can I cancel a custom order?", "Only before production begins. Once production has started, cancellation is not available."),
                ("How much does 3D printing cost in Saudi Arabia?", "With us it depends on the filament your model uses: about 0.5 SAR per gram for PLA+, 0.6 for PETG and 0.9 for TPU, with a minimum of 15 SAR per piece and a 15 SAR setup fee per order. Upload an STL to the instant quote for an estimate; we confirm the final price on WhatsApp."),
                ("What is the largest size you can print?", "Our build plate is about 32 cm. Larger models can be scaled down or printed in parts."),
                ("Which file types do you accept?", "STL for the instant quote. OBJ, 3MF and STEP files are quoted by hand on WhatsApp, and you can also send a photo, drawing or idea."),
                ("Do you print in Riyadh and Jeddah?", "We print in-house in Dammam and deliver to Riyadh, Jeddah and every other city in Saudi Arabia: standard delivery 4-6 business days, fast delivery 2-3."),
                ("Do you provide a VAT invoice?", "Yes. Business and bulk orders get a VAT invoice in your company's name."),
            ],
            'service_name': '3D Printing Service',
        },
        'ar': {
            'title': 'خدمة الطباعة ثلاثية الأبعاد في السعودية | Black Arrow 3D',
            'desc': 'طباعة ثلاثية الأبعاد حسب الطلب في السعودية: أرسل ملف تصميمك أو رابط MakerWorld أو أخبرنا بفكرتك. احصل على عرض سعر عبر واتساب مع توصيل لكل مناطق المملكة.',
            'h1': 'خدمة الطباعة ثلاثية الأبعاد في السعودية',
            'crumb': 'خدمة الطباعة ثلاثية الأبعاد',
            'body': [
                ('p', "لديك تصميم تريد طباعته؟ أرسله إلى Black Arrow 3D ونطبعه لك. نتولى الهدايا المخصصة والنماذج الأولية والديكور والأعمال الفنية والمنتجات الشخصية والقطع المخصصة والدفعات الصغيرة، ونوصّل لجميع مناطق المملكة."),
                ('cta', 'اطبع تصميمك'),
                ('quote_cta', 'لديك ملف STL؟ احصل على سعر فوري'),
                ('h2', 'ما الذي يمكنك إرساله'),
                ('ul', ["ملف تصميمك الخاص", "رابط من MakerWorld", "رسمة أو فكرة، ونناقشها معك", "صورة أو مرجع لما تريده"]),
                ('h2', 'ما الذي نطبعه'),
                ('ul', ["الهدايا المخصصة والمنتجات الشخصية", "النماذج الأولية والنماذج الأولية السريعة", "الديكور والأعمال الفنية", "القطع المخصصة", "الإنتاج بدفعات صغيرة"]),
                ('h2', 'الخامات والأسعار'),
                ('table', (['الخامة', 'الأنسب لـ', 'السعر التقديري الفوري'], [
                    ['PLA+‎', 'الديكور الدقيق والمجسمات والهدايا', '0.5 ريال لكل جرام'],
                    ['PETG', 'القطع الأقوى والمقاومة للحرارة', '0.6 ريال لكل جرام'],
                    ['TPU', 'القطع المرنة', '0.9 ريال لكل جرام'],
                ])),
                ('html', '<p>يعتمد السعر على كمية الفلمنت التي يحتاجها نموذجك (حجمه وجدرانه ونسبة الحشو). يبدأ السعر التقديري الفوري من 15 ريال للقطعة، مع رسوم تجهيز 15 ريال لكل طلب تشمل التقطيع والتحضير وفك القطع من السرير. ارفع ملف STL في <a href="/3d/quote/">عرض السعر الفوري للطباعة ثلاثية الأبعاد</a> لترى تقدير ملفك. نراجع كل ملف قبل الطباعة ونؤكد السعر النهائي عبر واتساب، غالباً خلال ساعة في أوقات العمل.</p>'),
                ('h2', 'المقاس والملفات والمساعدة في التصميم'),
                ('ul', [
                    "المقاس: سرير الطباعة لدينا حوالي 32 سم. ويمكن تصغير النماذج الأكبر أو طباعتها على أجزاء.",
                    "الملفات: عرض السعر الفوري يقرأ ملفات STL. أرسل ملفات OBJ أو 3MF أو STEP عبر واتساب ونسعّرها يدوياً.",
                    "ليس لديك ملف؟ أرسل لنا صورة أو رسمة أو فكرة ونصممها لك.",
                    "تقرأ أداة عرض السعر الفوري ملفك على جهازك ولا ترفعه. لا يصلنا شيء حتى ترسله عبر واتساب.",
                ]),
                ('h2', 'لمن نطبع'),
                ('ul', [
                    "الطلاب والجامعات: مشاريع التخرج والمشاريع الهندسية والنماذج الأولية والمجسمات المعمارية.",
                    "الشركات والجهات الحكومية: ميداليات مفاتيح بالشعار وهدايا الشركات والدروع وقطع الفعاليات وهدايا اليوم الوطني.",
                    "الهواة والمنازل: قطع بديلة ومخصصة ومنظمات وديكور وهدايا شخصية.",
                ]),
                ('html', '<p>تطلب كميات لشركة أو فعالية؟ اطّلع على <a href="/3d/business/">طلبات الشركات والجملة</a>: ينخفض سعر القطعة كلما زادت الكمية، ونرسل لك تصميماً تجريبياً رقمياً أولاً، ونصدر فاتورة ضريبية باسم شركتك.</p>'),
                ('h2', 'كيف تتم الخدمة'),
                ('ol', [
                    "أرسل لنا تصميمك أو رابط MakerWorld أو فكرتك عبر واتساب واطلب عرض سعر.",
                    "نؤكد معك جميع التفاصيل قبل بدء الإنتاج، بما فيها الملف والخامة واللون والحجم والمدة لطلبك.",
                    "نطبع طلبك. تُجهَّز المنتجات المطبوعة ثلاثية الأبعاد عادةً خلال 3 إلى 5 أيام عمل، لأن معظمها يُصنع حسب الطلب.",
                    "نوصّل لجميع مناطق المملكة: شحن عادي 30 ريال (4-6 أيام عمل) أو شحن سريع 50 ريال (2-3 أيام عمل). ويصلك رقم تتبع بعد شحن الطلب.",
                ]),
                ('h2', 'الطباعة ثلاثية الأبعاد في الرياض وجدة والدمام وكل مدن السعودية'),
                ('p', "نطبع داخلياً ونشحن من الدمام إلى كل مدن المملكة، فتحصل على الخدمة نفسها سواء كنت في الرياض أو جدة أو مكة أو المدينة أو الدمام أو الخبر أو أي مدينة أخرى في السعودية. التوصيل العادي يستغرق 4-6 أيام عمل والسريع 2-3 أيام، مع رقم تتبع لكل طلب."),
                ('h2', 'من المفيد أن تعرف'),
                ('ul', [
                    "يمكن الإلغاء فقط قبل بدء الإنتاج.",
                    "لا يُقبل إرجاع الطلبات المخصصة والشخصية لمجرد تغيير الرأي. أما العيوب أو المنتج الخاطئ أو التلف أثناء الشحن فتشملها سياسة الاسترجاع والاستبدال.",
                    "الدفع: التحويل البنكي، الدفع بالبطاقة (مدى، فيزا، ماستركارد، Apple Pay)، تابي، وتمارا.",
                ]),
                ('h2', 'منتجات مطبوعة جاهزة'),
                ('p', "تفضّل شيئًا جاهزًا للطلب؟ تصفح تصاميمنا الخاصة في قسم الأعمال الفنية: ميدالِيات المفاتيح والديكور والهدايا."),
                ('links', [('/3d/shop/3d-artwork/', 'تصفح الأعمال الفنية'), ('/3d/product/custom-3d-artwork/', 'أعمال فنية مخصصة'), ('/3d/business/', 'طلبات الشركات والجملة'), ('/3d/returns/', 'سياسة الاسترجاع والاستبدال'), ('/3d/shipping/', 'سياسة الشحن')]),
            ],
            'faq': [
                ("كيف أحصل على سعر للطباعة المخصصة؟", "أرسل تصميمك أو رابط MakerWorld أو فكرتك عبر واتساب واطلب عرض سعر للطباعة ثلاثية الأبعاد. نؤكد معك التفاصيل قبل بدء الإنتاج."),
                ("كم يستغرق الطلب المخصص؟", "تُجهَّز المنتجات المطبوعة ثلاثية الأبعاد عادةً خلال 3 إلى 5 أيام عمل ثم تُشحن: الشحن العادي 4-6 أيام عمل والسريع 2-3 أيام عمل."),
                ("هل تشحنون خارج السعودية؟", "لا. نوصّل داخل المملكة العربية السعودية فقط."),
                ("هل يمكنني إلغاء طلب مخصص؟", "فقط قبل بدء الإنتاج. وبعد بدئه لا يتوفر الإلغاء."),
                ("كم تكلفة الطباعة ثلاثية الأبعاد في السعودية؟", "لدينا تعتمد على الفلمنت الذي يستهلكه نموذجك: حوالي 0.5 ريال لكل جرام لخامة PLA+ و0.6 لـ PETG و0.9 لـ TPU، بحد أدنى 15 ريال للقطعة ورسوم تجهيز 15 ريال لكل طلب. ارفع ملف STL في عرض السعر الفوري للحصول على تقدير، ونؤكد السعر النهائي عبر واتساب."),
                ("ما أكبر مقاس يمكنكم طباعته؟", "سرير الطباعة لدينا حوالي 32 سم. ويمكن تصغير النماذج الأكبر أو طباعتها على أجزاء."),
                ("ما أنواع الملفات التي تقبلونها؟", "ملفات STL لعرض السعر الفوري. أما ملفات OBJ و3MF وSTEP فنسعّرها يدوياً عبر واتساب، ويمكنك أيضاً إرسال صورة أو رسمة أو فكرة."),
                ("هل تطبعون في الرياض وجدة؟", "نطبع داخلياً في الدمام ونوصّل إلى الرياض وجدة وكل مدن السعودية: التوصيل العادي 4-6 أيام عمل والسريع 2-3 أيام."),
                ("هل تصدرون فاتورة ضريبية؟", "نعم. تحصل طلبات الشركات والجملة على فاتورة ضريبية باسم شركتك."),
            ],
            'service_name': 'خدمة الطباعة ثلاثية الأبعاد',
        },
    },
    'shipping': {
        'en': {
            'title': 'Shipping Policy | Black Arrow 3D',
            'desc': 'Black Arrow 3D shipping policy: free same-day delivery in Khobar, Dammam and Dhahran, 4-6 business days across Saudi Arabia, free shipping with any 3D printer or from 500 SAR.',
            'h1': 'Shipping Policy',
            'crumb': 'Shipping Policy',
            'body': [
                ('meta', 'Effective date: 24 September 2026 · Updated 14 December 2026'),
                ('h2', '1. Where we deliver'),
                ('p', "We deliver to every city in Saudi Arabia from Dammam. Delivery to Bahrain is also available at checkout (200 SAR; our team confirms the delivery time). For any other country, contact us before you order."),
                ('h2', '2. Shipping options and costs'),
                ('ul', ["Khobar, Dammam and Dhahran: free delivery, the same day.", "Standard shipping: 30 SAR, delivered in 4-6 business days.", "Fast shipping: 50 SAR, delivered in 2-3 business days.", "Free standard shipping on any order with a 3D printer, on 3D printed items from 100 SAR, and on any order of 500 SAR or more.", "Self pickup: free. We message you the pickup location when your order is ready."]),
                ('p', "You choose the shipping option at checkout. Delivery times count from the day your order ships."),
                ('h2', '3. Order preparation'),
                ('p', "3D printed items (artwork, keychains, gifts and custom prints) are typically prepared within 3 to 5 business days, as most are made to order. In-stock printers, filament and accessories ordered before 4 pm (Saudi time) on a business day (Sunday to Thursday) are dispatched the same day; later orders are dispatched the next business day. Availability, including pre-order status, is shown on each product page."),
                ('h2', '4. Tracking'),
                ('p', "A tracking number is provided once your order has shipped, so you can follow its status."),
                ('h2', '5. Damage during shipping'),
                ('p', "If your order arrives damaged, contact us within 3 days of receiving it with clear photos. See the Return & Exchange Policy for details."),
                ('h2', '6. Payment'),
                ('p', "Bank Transfer, Card payment (mada, Visa, Mastercard, Apple Pay), Tabby and Tamara are all available at checkout."),
                ('h2', '7. Contact'),
                ('contact', ''),
                ('links', [('/3d/returns/', 'Return & Exchange Policy'), ('/3d/warranty/', 'Warranty & Claims'), ('/3d/terms/', 'Terms and Conditions')]),
            ],
            'faq': [],
            'service_name': None,
        },
        'ar': {
            'title': 'سياسة الشحن | Black Arrow 3D',
            'desc': 'سياسة الشحن في Black Arrow 3D: التوصيل لكل مناطق السعودية، وخيارات الشحن العادي والسريع بتكلفتها ومدد التوصيل، ومدة تجهيز الطلب والتتبع.',
            'h1': 'سياسة الشحن',
            'crumb': 'سياسة الشحن',
            'body': [
                ('meta', 'تاريخ السريان: 24 سبتمبر 2026 · آخر تحديث: 14 ديسمبر 2026'),
                ('h2', '1. أين نوصّل'),
                ('p', "نوصّل من الدمام إلى جميع مدن المملكة العربية السعودية. ويتوفر التوصيل إلى البحرين أيضًا عند إتمام الطلب (200 ريال، ويؤكد فريقنا مدة التوصيل). ولأي دولة أخرى، تواصل معنا قبل الطلب."),
                ('h2', '2. خيارات الشحن وتكلفتها'),
                ('ul', ["الخبر والدمام والظهران: توصيل مجاني في اليوم نفسه.", "الشحن العادي: 30 ريال، يصل خلال 4-6 أيام عمل.", "الشحن السريع: 50 ريال، يصل خلال 2-3 أيام عمل.", "الشحن العادي مجاني لأي طلب يحتوي على طابعة ثلاثية الأبعاد، وللمنتجات المطبوعة من 100 ريال، ولأي طلب بقيمة 500 ريال أو أكثر.", "الاستلام الذاتي: مجاني، ونرسل لك موقع الاستلام عندما يكون طلبك جاهزًا."]),
                ('p', "تختار خيار الشحن عند إتمام الطلب. وتُحتسب مدة التوصيل من يوم شحن طلبك."),
                ('h2', '3. تجهيز الطلب'),
                ('p', "تُجهَّز المنتجات المطبوعة ثلاثية الأبعاد (الأعمال الفنية وميدالِيات المفاتيح والهدايا والطباعة المخصصة) عادةً خلال 3 إلى 5 أيام عمل، لأن معظمها يُصنع حسب الطلب. أما الطابعات وخيوط الطباعة والإكسسوارات المتوفرة فتُشحن في اليوم نفسه إذا طُلبت قبل الساعة 4 مساءً بتوقيت السعودية في يوم عمل (من الأحد إلى الخميس)، وتُشحن الطلبات بعد ذلك في يوم العمل التالي. وتظهر حالة التوفر، بما فيها الحجز المسبق، في صفحة كل منتج."),
                ('h2', '4. التتبع'),
                ('p', "يصلك رقم تتبع بعد شحن طلبك لتتمكن من متابعة حالته."),
                ('h2', '5. التلف أثناء الشحن'),
                ('p', "إذا وصل طلبك تالفًا، تواصل معنا خلال 3 أيام من استلامه مع صور واضحة. راجع سياسة الاسترجاع والاستبدال لمزيد من التفاصيل."),
                ('h2', '6. الدفع'),
                ('p', "التحويل البنكي، الدفع بالبطاقة (مدى، فيزا، ماستركارد، Apple Pay)، تابي، وتمارا، جميعها متاحة عند إتمام الطلب."),
                ('h2', '7. التواصل'),
                ('contact', ''),
                ('links', [('/3d/returns/', 'سياسة الاسترجاع والاستبدال'), ('/3d/warranty/', 'الضمان والمطالبات'), ('/3d/terms/', 'الشروط والأحكام')]),
            ],
            'faq': [],
            'service_name': None,
        },
    },
    'business': {
        'en': {
            'title': 'Corporate Gifts & Bulk 3D Printing in Saudi Arabia | Black Arrow',
            'desc': 'Bulk 3D printing for companies, events and schools in Saudi Arabia: logo keychains, corporate gifts, National Day giveaways, trophies and custom parts. Quote on WhatsApp.',
            'h1': 'Corporate Gifts & Bulk Orders',
            'crumb': 'Business & Bulk Orders',
            'body': [
                ('p', "Black Arrow 3D prints in quantity for companies, government entities, event organizers, schools and universities across Saudi Arabia. Every piece is designed and printed in-house in Dammam, so we can put your logo, name or message on it and deliver it anywhere in the Kingdom."),
                ('wa_cta', ('Get a bulk quote on WhatsApp', "Hello! I'd like a quote for a bulk / corporate order:\n• Item:\n• Quantity:\n• Logo or text:\n• Needed by:")),
                ('h2', 'What we make for businesses'),
                ('ul', [
                    "Logo keychains and tags for staff, customers and events",
                    "Corporate and VIP gifts: desk pieces, lamps, display models and gift sets",
                    "Saudi National Day and Founding Day giveaways (Saudi map, palm and swords, riyal symbol and more)",
                    "Trophies, awards and plaques with your name or logo",
                    "Event and exhibition items: name stands, table signs, props and branded decor",
                    "School and university projects, prototypes and models",
                    "Custom and replacement parts in small batches",
                ]),
                ('h2', 'How it works'),
                ('ol', [
                    "Send us the item, quantity, your logo or text, and the date you need it by.",
                    "We send a quote and a digital mock-up. Larger orders get a lower price per piece.",
                    "For bigger runs we print one sample first for your approval.",
                    "We print, pack and deliver across Saudi Arabia, with a tax invoice for your company.",
                ]),
                ('h2', 'Why order from us'),
                ('ul', [
                    "Designed and printed in-house in Saudi Arabia, with no import wait",
                    "Your logo, colors and text on every piece",
                    "Arabic and English support on WhatsApp",
                    "Bank transfer and company invoices available",
                ]),
                ('wa_cta', ('Talk to us about your order', "Hello! I'd like to discuss a business order with Black Arrow 3D.")),
                ('links', [('/3d/shop/3d-artwork/', 'Browse 3D Artwork'), ('/3d/quote/', 'Instant 3D printing quote'), ('/3d/3d-printing-service-saudi-arabia/', '3D Printing Service')]),
            ],
            'faq': [
                ("Is there a minimum order?", "No fixed minimum. The price per piece drops as the quantity goes up, so tell us the quantity and we will quote it."),
                ("Can you put our logo on the items?", "Yes. Send your logo (a PDF, SVG or high-resolution PNG works best) and we will show you a mock-up before printing."),
                ("How long does a bulk order take?", "It depends on the item and quantity. We confirm the production time with your quote, and we can plan around event dates."),
                ("Do you provide a tax invoice?", "Yes, we provide a VAT invoice in your company's name."),
            ],
            'service_name': 'Corporate gifts and bulk 3D printing',
        },
        'ar': {
            'title': 'هدايا الشركات والطباعة ثلاثية الأبعاد بالجملة | Black Arrow 3D',
            'desc': 'طباعة ثلاثية الأبعاد بالجملة للشركات والفعاليات والمدارس في السعودية: ميداليات بالشعار، هدايا الشركات، توزيعات اليوم الوطني، دروع وقطع مخصصة. عرض سعر عبر واتساب.',
            'h1': 'هدايا الشركات والطلبات بالجملة',
            'crumb': 'طلبات الشركات والجملة',
            'body': [
                ('p', "تطبع Black Arrow 3D بالكميات للشركات والجهات الحكومية ومنظمي الفعاليات والمدارس والجامعات في جميع أنحاء المملكة. كل قطعة نصممها ونطبعها داخليًا في الدمام، لذلك نضع عليها شعارك أو اسمك أو رسالتك ونوصلها لأي مكان في المملكة."),
                ('wa_cta', ('اطلب عرض سعر للجملة عبر واتساب', "مرحبًا! أريد عرض سعر لطلب شركة / جملة:\n• المنتج:\n• الكمية:\n• الشعار أو النص:\n• موعد الاستلام:")),
                ('h2', 'ما نصنعه للشركات'),
                ('ul', [
                    "ميداليات وبطاقات بشعار شركتك للموظفين والعملاء والفعاليات",
                    "هدايا الشركات وكبار الضيوف: قطع مكتبية وإضاءات ومجسمات عرض وأطقم هدايا",
                    "توزيعات اليوم الوطني ويوم التأسيس (خريطة المملكة، النخلة والسيفين، رمز الريال وغيرها)",
                    "دروع وجوائز ولوحات تكريم باسمك أو شعارك",
                    "منتجات الفعاليات والمعارض: حوامل أسماء ولوحات طاولات وديكور يحمل هويتك",
                    "مشاريع المدارس والجامعات والنماذج الأولية والمجسمات",
                    "قطع مخصصة وقطع غيار بدفعات صغيرة",
                ]),
                ('h2', 'كيف نعمل'),
                ('ol', [
                    "أرسل لنا المنتج والكمية والشعار أو النص والموعد المطلوب.",
                    "نرسل لك عرض السعر وتصميمًا رقميًا مبدئيًا. كلما زادت الكمية قلّ سعر القطعة.",
                    "في الطلبات الكبيرة نطبع عينة أولًا لموافقتك.",
                    "نطبع ونغلّف ونوصّل لجميع مناطق المملكة مع فاتورة ضريبية باسم شركتك.",
                ]),
                ('h2', 'لماذا تطلب منا'),
                ('ul', [
                    "تصميم وطباعة داخلية في السعودية دون انتظار الاستيراد",
                    "شعارك وألوانك ونصك على كل قطعة",
                    "دعم بالعربية والإنجليزية عبر واتساب",
                    "التحويل البنكي وفواتير الشركات متاحة",
                ]),
                ('wa_cta', ('تحدث معنا عن طلبك', "مرحبًا! أريد مناقشة طلب لشركتنا مع Black Arrow 3D.")),
                ('links', [('/3d/shop/3d-artwork/', 'تصفح الأعمال الفنية'), ('/3d/quote/', 'عرض سعر فوري للطباعة'), ('/3d/3d-printing-service-saudi-arabia/', 'خدمة الطباعة ثلاثية الأبعاد')]),
            ],
            'faq': [
                ("هل يوجد حد أدنى للطلب؟", "لا يوجد حد أدنى ثابت. ينخفض سعر القطعة كلما زادت الكمية، فأخبرنا بالكمية ونرسل لك عرض السعر."),
                ("هل يمكنكم وضع شعارنا على المنتجات؟", "نعم. أرسل شعارك (يفضل PDF أو SVG أو PNG بدقة عالية) وسنعرض عليك تصميمًا مبدئيًا قبل الطباعة."),
                ("كم يستغرق طلب الجملة؟", "يعتمد على المنتج والكمية. نؤكد مدة الإنتاج مع عرض السعر، ويمكننا التخطيط حسب موعد فعاليتك."),
                ("هل تقدمون فاتورة ضريبية؟", "نعم، نقدم فاتورة ضريبية باسم شركتك."),
            ],
            'service_name': 'هدايا الشركات والطباعة ثلاثية الأبعاد بالجملة',
        },
    },
    'quote': {
        'en': {
            'title': 'Instant 3D Printing Quote in Saudi Arabia | Black Arrow 3D',
            'desc': 'Upload your STL file and get an instant 3D printing price estimate in SAR. Choose PLA+, PETG or TPU, color and quantity, then confirm on WhatsApp.',
            'h1': 'Instant 3D Printing Quote',
            'crumb': 'Instant Quote',
            'body': [
                ('p', "Upload your STL file to see its size, an estimate of the filament it needs and an instant price in SAR. Your file is read on your own device and is not uploaded. When you are happy, send the details to us on WhatsApp, attach the file, and we will confirm the final price and delivery time."),
                ('quote', ''),
                ('h2', 'How the estimate works'),
                ('ul', [
                    "The price is based on the filament your model needs (its volume, walls and infill) plus a small setup fee per order.",
                    "PLA+ is best for detailed decor, figures and gifts; PETG for tougher, heat-resistant parts; TPU for flexible parts.",
                    "Models larger than our build plate (about 32 cm) can be scaled down or printed in parts.",
                    "No STL file? Send us a photo, drawing or idea on WhatsApp and we will design it for you.",
                ]),
                ('links', [('/3d/3d-printing-service-saudi-arabia/', '3D Printing Service'), ('/3d/product/custom-3d-artwork/', 'Custom 3D Artwork'), ('/3d/shipping/', 'Shipping Policy')]),
            ],
            'faq': [
                ("Is my file uploaded when I get a quote?", "No. The file is read in your browser to measure it and draw the preview. Nothing is sent until you choose to send it to us on WhatsApp."),
                ("Is the estimate the final price?", "It is an estimate. We check every file before printing and confirm the final price on WhatsApp, usually within the hour during working hours."),
                ("Which file types do you accept?", "The instant quote reads STL files. For other formats (OBJ, 3MF, STEP) or no file at all, send it to us on WhatsApp and we will quote it by hand."),
            ],
            'service_name': None,
        },
        'ar': {
            'title': 'عرض سعر فوري للطباعة ثلاثية الأبعاد | Black Arrow 3D',
            'desc': 'ارفع ملف STL واحصل على سعر تقديري فوري للطباعة ثلاثية الأبعاد بالريال. اختر PLA+ أو PETG أو TPU واللون والكمية، ثم أكّد عبر واتساب.',
            'h1': 'عرض سعر فوري للطباعة ثلاثية الأبعاد',
            'crumb': 'عرض سعر فوري',
            'body': [
                ('p', "ارفع ملف STL لترى مقاسه وكمية الفلمنت التقديرية وسعرًا فوريًا بالريال. يُقرأ الملف على جهازك ولا يتم رفعه. عندما تكون جاهزًا أرسل التفاصيل لنا عبر واتساب وأرفق الملف، وسنؤكد السعر النهائي وموعد التسليم."),
                ('quote', ''),
                ('h2', 'كيف نحسب السعر التقديري'),
                ('ul', [
                    "يعتمد السعر على كمية الفلمنت التي يحتاجها المجسم (الحجم والجدران ونسبة الحشو) مع رسوم تجهيز بسيطة لكل طلب.",
                    "‏PLA+ الأفضل للديكور والمجسمات والهدايا الدقيقة، وPETG للقطع الأقوى المقاومة للحرارة، وTPU للقطع المرنة.",
                    "المجسمات الأكبر من سطح الطباعة (حوالي 32 سم) يمكن تصغيرها أو طباعتها على أجزاء.",
                    "ليس لديك ملف STL؟ أرسل لنا صورة أو رسمة أو فكرة عبر واتساب وسنصممها لك.",
                ]),
                ('links', [('/3d/3d-printing-service-saudi-arabia/', 'خدمة الطباعة ثلاثية الأبعاد'), ('/3d/product/custom-3d-artwork/', 'أعمال فنية مخصصة'), ('/3d/shipping/', 'سياسة الشحن')]),
            ],
            'faq': [
                ("هل يتم رفع ملفي عند طلب السعر؟", "لا. يُقرأ الملف داخل متصفحك لقياسه ورسم المعاينة، ولا يُرسل أي شيء حتى تختار إرساله لنا عبر واتساب."),
                ("هل السعر التقديري هو السعر النهائي؟", "هو سعر تقديري. نراجع كل ملف قبل الطباعة ونؤكد السعر النهائي عبر واتساب، غالبًا خلال ساعة في أوقات العمل."),
                ("ما أنواع الملفات المقبولة؟", "عرض السعر الفوري يقرأ ملفات STL. للصيغ الأخرى (OBJ و3MF وSTEP) أو إن لم يكن لديك ملف، أرسله لنا عبر واتساب وسنسعّره يدويًا."),
            ],
            'service_name': None,
        },
    },
    # Warranty & claims page (14 Dec 2026, Afzal): what the warranty covers and how to claim, in plain words.
    # Rules: 1-year manufacturer warranty on 3D printers only; filament / accessories / printed items: no
    # warranty, 7-day unopened return (not printed items), defect / wrong / damaged within 3 days (/3d/returns/).
    'warranty': {
        'en': {
            'title': '3D Printer Warranty & Claims in Saudi Arabia | Black Arrow 3D',
            'desc': 'Every 3D printer from Black Arrow 3D has a 1-year manufacturer warranty. See what is covered, what is not, and how to make a warranty claim in Saudi Arabia.',
            'h1': 'Warranty & Claims',
            'crumb': 'Warranty & Claims',
            'body': [
                ('meta', 'Effective date: 14 December 2026'),
                ('p', "This page explains, in plain words, what is covered when you buy from Black Arrow 3D and exactly what to do if something goes wrong. It works together with our Return & Exchange Policy."),
                ('html', '<p><strong>Important: the warranty follows the manufacturer\'s terms and covers manufacturing defects only. Misuse, or any damage caused by the user, is not covered by the warranty.</strong></p>'),
                ('h2', 'Warranty at a glance'),
                ('table', (['Product', 'Warranty', 'Returns and problems on arrival'], [
                    ['3D printers (every brand we sell)', '1-year manufacturer warranty against manufacturing defects', 'Unused with the seal unopened: return or exchange within 7 days. Defect, wrong item or shipping damage: tell us within 3 days.'],
                    ['Filament', 'No warranty', 'Unused with the seal unopened: return or exchange within 7 days. Defect, wrong item or shipping damage: tell us within 3 days.'],
                    ['Accessories and spare parts', 'No warranty', 'Unused with the seal unopened: return or exchange within 7 days. Defect, wrong item or shipping damage: tell us within 3 days.'],
                    ['3D printed items and custom orders', 'No warranty', 'No change-of-mind returns. Defect, wrong item or shipping damage: tell us within 3 days.'],
                ])),
                ('h2', 'What the printer warranty covers'),
                ('p', "Every 3D printer we sell comes with a 1-year manufacturer warranty, counted from the day you receive it. It covers manufacturing defects that appear with normal use. Typical examples:"),
                ('ul', [
                    "The printer does not power on, or the screen or touch panel stops working",
                    "The hotend or the heated bed does not heat",
                    "A motor, fan, sensor or the mainboard fails",
                    "The printer shows a hardware error that the manufacturer's troubleshooting steps do not clear",
                ]),
                ('p', "The warranty is given by the manufacturer (for example Bambu Lab, Flashforge, Creality, Elegoo, Snapmaker or Anycubic) and follows its terms. The manufacturer makes the final decision on a claim. You do not deal with them alone: we handle the contact with you."),
                ('h2', 'What is not covered'),
                ('ul', [
                    "Misuse, or any damage caused by the user: drops, impacts, liquids, the wrong power supply, or not following the manufacturer's instructions",
                    "Damage caused by modifications, third-party firmware or repairs not approved by the manufacturer",
                    "Parts that wear with normal use, which manufacturers usually treat as consumables: nozzles, build plates, PTFE tubes, wipers and cutter blades",
                    "Print quality that depends on settings, slicing or filament (for example stringing or a weak first layer)",
                    "Cosmetic marks that do not affect how the printer works",
                    "Filament, accessories and 3D printed items (no warranty; see the table above)",
                ]),
                ('h2', 'Before you claim: quick checks'),
                ('p', "Many problems are fixed in minutes without sending anything back. Update the printer firmware, run the printer's own calibration, dry your filament if it has been open in humid air, and check the nozzle for a clog. Our guides help:"),
                ('html', '<p class="b3d-page__links"><a href="/3d/blog/clogged-3d-printer-nozzle-fix/">Fix a clogged nozzle</a> &middot; <a href="/3d/blog/3d-print-bed-adhesion-first-layer/">First layer and bed adhesion</a> &middot; <a href="/3d/blog/3d-print-stringing-fix/">Stop stringing</a> &middot; <a href="/3d/blog/3d-printer-maintenance-guide/">Printer maintenance</a></p>'),
                ('p', "Still stuck? Message us. We help with set-up and troubleshooting in Arabic and English, for free, for printers bought from us."),
                ('h2', 'How to make a warranty claim'),
                ('ol', [
                    "Message us on WhatsApp or email with your order number, the printer model, its serial number (on the label on the printer or in its settings), a short description of the problem, and a photo or short video that shows it.",
                    "We reply and troubleshoot with you first. Many faults are fixed this way without sending anything.",
                    "If it is a hardware defect, we raise the claim with the manufacturer for you, or guide you step by step through the manufacturer's own process, and keep you updated.",
                    "The manufacturer decides the fix: usually a replacement part (we help you fit it), a repair or a replacement printer.",
                    "Please do not send a printer back before we give you instructions.",
                ]),
                ('wa_cta', ('Start a warranty claim on WhatsApp', "Hello! I'd like to make a warranty claim.\n• Order number:\n• Printer model:\n• Serial number:\n• Problem:\n(I will attach photos or a short video)")),
                ('h2', 'A problem in the first 3 days'),
                ('p', "If any product arrives defective, damaged in shipping, or is not what you ordered, tell us within 3 days of receiving it, with clear photos. This is handled as a return or exchange under our Return & Exchange Policy, and when the problem is caused by us, we cover the shipping."),
                ('h2', 'What to keep'),
                ('ul', [
                    "Your order number and the tax invoice we email you. This is your proof of purchase and of the warranty start date.",
                    "The printer's serial number. Do not remove its label.",
                    "The original box and packing, if you can. It is the safest way to send a printer if it ever needs to travel.",
                ]),
                ('h2', 'Contact'),
                ('contact', ''),
                ('links', [('/3d/returns/', 'Return & Exchange Policy'), ('/3d/shipping/', 'Shipping Policy'), ('/3d/terms/', 'Terms and Conditions'), ('/3d/about/', 'About Black Arrow 3D')]),
            ],
            'faq': [
                ("How long is the warranty on a 3D printer?", "1 year from the day you receive the printer. It is the manufacturer's warranty and covers manufacturing defects. Black Arrow 3D handles the contact with you."),
                ("Is filament or a spare part covered by a warranty?", "No. Only 3D printers carry the 1-year warranty. Unused filament and accessories with the seal unopened can be returned or exchanged within 7 days, and any item that arrives defective, damaged or wrong can be reported within 3 days."),
                ("Is damage I caused covered by the warranty?", "No. The warranty follows the manufacturer's terms and covers manufacturing defects only. Misuse, or damage caused by the user (for example a drop, liquid, the wrong power supply or not following the manufacturer's instructions), is not covered."),
                ("Are nozzles and build plates covered?", "Usually not. Manufacturers treat parts that wear with normal use, such as nozzles, build plates, PTFE tubes, wipers and cutter blades, as consumables. If a new part fails on arrival, tell us within 3 days."),
                ("Who handles my claim, you or the manufacturer?", "You contact us. We troubleshoot with you first, then raise the claim with the manufacturer for you or guide you through their process. The manufacturer makes the final decision under its warranty terms."),
                ("What do I need to make a claim?", "Your order number, the printer's serial number, a short description of the problem and a photo or short video that shows it."),
                ("I bought my printer from another store. Can you help?", "This warranty page covers products bought from Black Arrow 3D. For a printer bought elsewhere, contact the seller or the manufacturer. We can still sell you spare parts and filament."),
            ],
            'service_name': None,
        },
        'ar': {
            'title': 'ضمان الطابعات ثلاثية الأبعاد والمطالبات في السعودية | Black Arrow 3D',
            'desc': 'كل طابعة ثلاثية الأبعاد من Black Arrow 3D تشمل ضمان الشركة المصنّعة لمدة سنة. اعرف ما يشمله الضمان وما لا يشمله وكيف تقدّم مطالبة ضمان في السعودية.',
            'h1': 'الضمان والمطالبات',
            'crumb': 'الضمان والمطالبات',
            'body': [
                ('meta', 'تاريخ السريان: 14 ديسمبر 2026'),
                ('p', "توضح هذه الصفحة بكلمات بسيطة ما يشمله الضمان عند الشراء من Black Arrow 3D، وما الذي تفعله بالضبط إذا واجهت مشكلة. وهي مكمّلة لسياسة الاسترجاع والاستبدال."),
                ('html', '<p><strong>مهم: يخضع الضمان لشروط الشركة المصنّعة ويغطي عيوب التصنيع فقط، ولا يشمل الضمان سوء الاستخدام أو أي ضرر يسببه المستخدم.</strong></p>'),
                ('h2', 'الضمان باختصار'),
                ('table', (['المنتج', 'الضمان', 'الإرجاع والمشكلات عند الاستلام'], [
                    ['الطابعات ثلاثية الأبعاد (كل الماركات التي نبيعها)', 'ضمان الشركة المصنّعة لمدة سنة على عيوب التصنيع', 'غير المستخدمة والختم غير مفتوح: إرجاع أو استبدال خلال 7 أيام. العيب أو المنتج الخاطئ أو التلف أثناء الشحن: أبلغنا خلال 3 أيام.'],
                    ['خيوط الطباعة (الفلمنت)', 'لا يوجد ضمان', 'غير المستخدمة والختم غير مفتوح: إرجاع أو استبدال خلال 7 أيام. العيب أو المنتج الخاطئ أو التلف أثناء الشحن: أبلغنا خلال 3 أيام.'],
                    ['الإكسسوارات وقطع الغيار', 'لا يوجد ضمان', 'غير المستخدمة والختم غير مفتوح: إرجاع أو استبدال خلال 7 أيام. العيب أو المنتج الخاطئ أو التلف أثناء الشحن: أبلغنا خلال 3 أيام.'],
                    ['المنتجات المطبوعة والطلبات المخصصة', 'لا يوجد ضمان', 'لا يُقبل الإرجاع لتغيير الرأي. العيب أو المنتج الخاطئ أو التلف أثناء الشحن: أبلغنا خلال 3 أيام.'],
                ])),
                ('h2', 'ما يشمله ضمان الطابعة'),
                ('p', "كل طابعة ثلاثية الأبعاد نبيعها تشمل ضمان الشركة المصنّعة لمدة سنة تبدأ من يوم استلامك لها، ويغطي عيوب التصنيع التي تظهر مع الاستخدام العادي. أمثلة شائعة:"),
                ('ul', [
                    "الطابعة لا تعمل، أو توقفت الشاشة أو لوحة اللمس عن العمل",
                    "رأس الطباعة (الهوت إند) أو السرير الحراري لا يسخن",
                    "تعطل محرك أو مروحة أو حساس أو اللوحة الأم",
                    "تظهر رسالة خطأ في العتاد لا تزول بخطوات الإصلاح الرسمية من الشركة المصنّعة",
                ]),
                ('p', "الضمان مقدّم من الشركة المصنّعة (مثل بامبو لاب وفلاش فورج وكرياليتي وإليجو وسنابميكر وأنيكيوبك) ويخضع لشروطها، والقرار النهائي في المطالبة لها. ولن تتعامل معها وحدك: نحن نتولى التواصل معك."),
                ('h2', 'ما لا يشمله الضمان'),
                ('ul', [
                    "سوء الاستخدام أو أي ضرر يسببه المستخدم: السقوط أو الصدمات أو السوائل أو مصدر كهرباء غير مناسب أو عدم اتباع تعليمات الشركة المصنّعة",
                    "الضرر الناتج عن التعديلات أو برامج تشغيل غير رسمية أو إصلاحات لم توافق عليها الشركة المصنّعة",
                    "القطع التي تُستهلك مع الاستخدام العادي، وتعدّها الشركات المصنّعة عادةً مستهلكات: الفوهات وأسطح الطباعة وأنابيب PTFE والمساحات وشفرات القص",
                    "جودة الطباعة التي تعتمد على الإعدادات أو التقطيع أو الفلمنت (مثل الخيوط الرفيعة أو ضعف الطبقة الأولى)",
                    "العلامات الشكلية التي لا تؤثر على عمل الطابعة",
                    "خيوط الطباعة والإكسسوارات والمنتجات المطبوعة (بلا ضمان؛ راجع الجدول أعلاه)",
                ]),
                ('h2', 'قبل المطالبة: فحوصات سريعة'),
                ('p', "كثير من المشكلات تُحل في دقائق دون إرسال أي شيء. حدّث برنامج تشغيل الطابعة، وشغّل المعايرة الخاصة بها، وجفّف الفلمنت إن كان مفتوحًا في جو رطب، وتأكد من عدم انسداد الفوهة. هذه الأدلة تساعدك:"),
                ('html', '<p class="b3d-page__links"><a href="/3d/blog/clogged-3d-printer-nozzle-fix/">إصلاح انسداد الفوهة</a> &middot; <a href="/3d/blog/3d-print-bed-adhesion-first-layer/">الطبقة الأولى والتصاق السرير</a> &middot; <a href="/3d/blog/3d-print-stringing-fix/">إيقاف الخيوط الرفيعة</a> &middot; <a href="/3d/blog/3d-printer-maintenance-guide/">صيانة الطابعة</a></p>'),
                ('p', "ما زالت المشكلة قائمة؟ راسلنا. نساعدك في التركيب وحل المشكلات بالعربية والإنجليزية مجانًا للطابعات المشتراة منا."),
                ('h2', 'كيف تقدّم مطالبة ضمان'),
                ('ol', [
                    "راسلنا عبر واتساب أو البريد الإلكتروني مع رقم الطلب وموديل الطابعة ورقمها التسلسلي (على الملصق في الطابعة أو في إعداداتها) ووصف قصير للمشكلة وصورة أو فيديو قصير يوضحها.",
                    "نرد عليك ونحاول حل المشكلة معك أولًا، وكثير من الأعطال تُحل بهذه الطريقة دون إرسال أي شيء.",
                    "إذا كان العطل عيبًا في العتاد، نرفع المطالبة إلى الشركة المصنّعة نيابةً عنك، أو نرشدك خطوة بخطوة في إجراءاتها الرسمية، ونطلعك على كل جديد.",
                    "تحدد الشركة المصنّعة طريقة الإصلاح: غالبًا قطعة بديلة (ونساعدك في تركيبها)، أو إصلاح، أو طابعة بديلة.",
                    "يرجى عدم إرسال الطابعة قبل أن نعطيك التعليمات.",
                ]),
                ('wa_cta', ('ابدأ مطالبة الضمان عبر واتساب', "مرحبًا! أريد تقديم مطالبة ضمان.\n• رقم الطلب:\n• موديل الطابعة:\n• الرقم التسلسلي:\n• المشكلة:\n(سأرفق صورًا أو فيديو قصيرًا)")),
                ('h2', 'مشكلة خلال أول 3 أيام'),
                ('p', "إذا وصل أي منتج معيبًا أو تالفًا أثناء الشحن أو مختلفًا عما طلبته، أبلغنا خلال 3 أيام من استلامه مع صور واضحة. ويُعالج ذلك كاسترجاع أو استبدال وفق سياسة الاسترجاع والاستبدال، وإذا كانت المشكلة من جهتنا نتحمل تكاليف الشحن."),
                ('h2', 'ما الذي تحتفظ به'),
                ('ul', [
                    "رقم الطلب والفاتورة الضريبية التي نرسلها لك بالبريد، فهي إثبات الشراء وتاريخ بدء الضمان.",
                    "الرقم التسلسلي للطابعة، ولا تُزل الملصق الخاص به.",
                    "الكرتون والتغليف الأصلي إن أمكن، فهو الطريقة الأكثر أمانًا لشحن الطابعة إن احتاجت ذلك.",
                ]),
                ('h2', 'التواصل'),
                ('contact', ''),
                ('links', [('/3d/returns/', 'سياسة الاسترجاع والاستبدال'), ('/3d/shipping/', 'سياسة الشحن'), ('/3d/terms/', 'الشروط والأحكام'), ('/3d/about/', 'من نحن')]),
            ],
            'faq': [
                ("كم مدة ضمان الطابعة ثلاثية الأبعاد؟", "سنة واحدة من يوم استلام الطابعة. وهو ضمان الشركة المصنّعة ويغطي عيوب التصنيع، وتتولى Black Arrow 3D التواصل معك."),
                ("هل يشمل الضمان الفلمنت أو قطع الغيار؟", "لا. الضمان لمدة سنة للطابعات ثلاثية الأبعاد فقط. ويمكن إرجاع الفلمنت والإكسسوارات غير المستخدمة والختم غير مفتوح أو استبدالها خلال 7 أيام، وأي منتج يصل معيبًا أو تالفًا أو خاطئًا يمكن الإبلاغ عنه خلال 3 أيام."),
                ("هل يشمل الضمان الأضرار التي سببتها أنا؟", "لا. يخضع الضمان لشروط الشركة المصنّعة ويغطي عيوب التصنيع فقط، ولا يشمل سوء الاستخدام أو الأضرار التي يسببها المستخدم (مثل السقوط أو السوائل أو مصدر كهرباء غير مناسب أو عدم اتباع تعليمات الشركة المصنّعة)."),
                ("هل تشمل الفوهات وأسطح الطباعة؟", "غالبًا لا. تعدّ الشركات المصنّعة القطع التي تُستهلك مع الاستخدام، مثل الفوهات وأسطح الطباعة وأنابيب PTFE والمساحات وشفرات القص، مستهلكات. وإذا تعطلت قطعة جديدة عند الاستلام، أبلغنا خلال 3 أيام."),
                ("من يتولى مطالبتي، أنتم أم الشركة المصنّعة؟", "تتواصل معنا نحن. نحاول حل المشكلة معك أولًا، ثم نرفع المطالبة إلى الشركة المصنّعة نيابةً عنك أو نرشدك في إجراءاتها، والقرار النهائي للشركة المصنّعة وفق شروط ضمانها."),
                ("ماذا أحتاج لتقديم مطالبة؟", "رقم الطلب والرقم التسلسلي للطابعة ووصف قصير للمشكلة وصورة أو فيديو قصير يوضحها."),
                ("اشتريت طابعتي من متجر آخر، هل تساعدونني؟", "تغطي صفحة الضمان هذه المنتجات المشتراة من Black Arrow 3D. للطابعة المشتراة من مكان آخر، تواصل مع البائع أو الشركة المصنّعة، ويسعدنا أن نوفر لك قطع الغيار والفلمنت."),
            ],
            'service_name': None,
        },
    },
    # About page (14 Dec 2026): who runs the store, company registration, how we work. Online store only for
    # now (Afzal: a physical location is being prepared; do not mention it until he says so).
    'about': {
        'en': {
            'title': 'About Black Arrow 3D | Online 3D Printer Store in Saudi Arabia',
            'desc': 'Black Arrow 3D is an online 3D printer, filament and spare parts store in Saudi Arabia, run from Dammam by Black Arrow Venture (CR 7054542985).',
            'h1': 'About Black Arrow 3D',
            'crumb': 'About us',
            'ld_about': True,
            'body': [
                ('p', "Black Arrow 3D is an online store for 3D printers, filament and spare parts in Saudi Arabia. It is run by Black Arrow Venture, a Saudi company founded in 2022 and registered in Dammam (Commercial Registration 7054542985, VAT number 314841084500003). We sell online and deliver to every city in the Kingdom."),
                ('h2', 'What we sell'),
                ('html', '<ul><li><a href="/3d/shop/3d-printers/">3D printers</a> from Bambu Lab, Flashforge, Creality, Elegoo, Snapmaker and Anycubic</li><li><a href="/3d/shop/filament/">Filament</a> from Bambu Lab, KINGROON, eSUN and SUNLU</li><li><a href="/3d/shop/accessories/">Accessories and spare parts</a>, including AMS units, hotends and extruder parts for Bambu Lab printers</li><li><a href="/3d/shop/3d-artwork/">3D printed gifts</a> and a <a href="/3d/3d-printing-service-saudi-arabia/">custom 3D printing service</a>, made in-house</li></ul>'),
                ('h2', 'How we work'),
                ('ul', [
                    "Prices in Saudi riyals with 15% VAT included, and a tax invoice with every order.",
                    "Live stock on every product page, taken from our own inventory system. Pre-orders are clearly marked, with the expected delivery time.",
                    "In-stock printers, filament and parts ordered before 4 pm, Sunday to Thursday, leave Dammam the same day.",
                    "Pay by bank transfer, mada, Visa, Mastercard or Apple Pay, or in instalments with Tabby or Tamara.",
                    "Support in Arabic and English on WhatsApp and email, before and after you buy.",
                ]),
                ('h2', 'We print with what we sell'),
                ('p', "Our own 3D printed products and custom orders are printed in-house on Bambu Lab printers. The advice we give on printers, filament and settings comes from that daily printing, and our guides are written from it."),
                ('h2', 'After you buy'),
                ('html', '<ul><li>Every 3D printer has a 1-year manufacturer warranty, and we handle the claim with you: <a href="/3d/warranty/">Warranty &amp; Claims</a>.</li><li>Unused products with the seal unopened can be returned within 7 days: <a href="/3d/returns/">Return &amp; Exchange Policy</a>.</li><li>Delivery costs and times: <a href="/3d/shipping/">Shipping Policy</a>.</li><li>What customers say: <a href="/3d/reviews/">Customer Reviews</a>.</li></ul>'),
                ('h2', 'Company details'),
                ('table', (['', ''], [
                    ['Store', 'Black Arrow 3D'],
                    ['Operated by', 'Black Arrow Venture company'],
                    ['Commercial Registration', '7054542985'],
                    ['VAT number', '314841084500003'],
                    ['Founded', '2022'],
                    ['Based in', 'Dammam, Eastern Province, Saudi Arabia (online store)'],
                    ['Email', '3dsales@blackarrowksa.com'],
                    ['Instagram and TikTok', '@blackarrow3d'],
                ])),
                ('contact', ''),
            ],
            'faq': [
                ("Is Black Arrow 3D a registered Saudi company?", "Yes. Black Arrow 3D is run by Black Arrow Venture, registered in Dammam with Commercial Registration 7054542985 and VAT number 314841084500003. Every order comes with a tax invoice."),
                ("Do you have a shop I can visit?", "Not yet. We sell online only for now, with free same-day delivery in Khobar, Dammam and Dhahran and delivery to every city in Saudi Arabia."),
                ("Are your printers and filament original?", "Yes. Printers, filament and spare parts are the manufacturers' own products, new and sealed, as shown on each product page."),
                ("How can I contact you?", "On WhatsApp or by email at 3dsales@blackarrowksa.com, in Arabic or English."),
            ],
            'service_name': None,
        },
        'ar': {
            'title': 'من نحن | Black Arrow 3D متجر طابعات ثلاثية الأبعاد في السعودية',
            'desc': 'Black Arrow 3D متجر إلكتروني للطابعات ثلاثية الأبعاد والفلمنت وقطع الغيار في السعودية، تديره Black Arrow Venture من الدمام (سجل تجاري 7054542985).',
            'h1': 'من نحن',
            'crumb': 'من نحن',
            'ld_about': True,
            'body': [
                ('p', "Black Arrow 3D متجر إلكتروني للطابعات ثلاثية الأبعاد وخيوط الطباعة وقطع الغيار في المملكة العربية السعودية، تديره شركة Black Arrow Venture، وهي شركة سعودية تأسست عام 2022 ومسجلة في الدمام (السجل التجاري 7054542985، الرقم الضريبي 314841084500003). نبيع عبر الإنترنت ونوصّل لجميع مدن المملكة."),
                ('h2', 'ماذا نبيع'),
                ('html', '<ul><li><a href="/3d/shop/3d-printers/">طابعات ثلاثية الأبعاد</a> من بامبو لاب وفلاش فورج وكرياليتي وإليجو وسنابميكر وأنيكيوبك</li><li><a href="/3d/shop/filament/">خيوط الطباعة (فلمنت)</a> من بامبو لاب وKINGROON وeSUN وSUNLU</li><li><a href="/3d/shop/accessories/">الإكسسوارات وقطع الغيار</a>، ومنها وحدات AMS والهوت إند وقطع الإكسترودر لطابعات بامبو لاب</li><li><a href="/3d/shop/3d-artwork/">هدايا مطبوعة ثلاثية الأبعاد</a> و<a href="/3d/3d-printing-service-saudi-arabia/">خدمة طباعة حسب الطلب</a>، نصنعها بأنفسنا</li></ul>'),
                ('h2', 'كيف نعمل'),
                ('ul', [
                    "الأسعار بالريال السعودي شاملة ضريبة القيمة المضافة 15%، مع فاتورة ضريبية لكل طلب.",
                    "حالة التوفر مباشرة في صفحة كل منتج من نظام المخزون الخاص بنا، والطلبات المسبقة موضحة مع موعد التوصيل المتوقع.",
                    "الطابعات والفلمنت والقطع المتوفرة تُشحن من الدمام في اليوم نفسه إذا طُلبت قبل الساعة 4 مساءً من الأحد إلى الخميس.",
                    "ادفع بالتحويل البنكي أو مدى أو فيزا أو ماستركارد أو Apple Pay، أو بالتقسيط مع تابي أو تمارا.",
                    "دعم بالعربية والإنجليزية عبر واتساب والبريد الإلكتروني قبل الشراء وبعده.",
                ]),
                ('h2', 'نطبع بما نبيعه'),
                ('p', "منتجاتنا المطبوعة والطلبات المخصصة نطبعها بأنفسنا على طابعات بامبو لاب، لذلك تأتي نصائحنا حول الطابعات والفلمنت والإعدادات من الطباعة اليومية، ومنها نكتب أدلتنا."),
                ('h2', 'بعد الشراء'),
                ('html', '<ul><li>كل طابعة ثلاثية الأبعاد تشمل ضمان الشركة المصنّعة لمدة سنة، ونتولى المطالبة معك: <a href="/3d/warranty/">الضمان والمطالبات</a>.</li><li>المنتجات غير المستخدمة والختم غير مفتوح يمكن إرجاعها خلال 7 أيام: <a href="/3d/returns/">سياسة الاسترجاع والاستبدال</a>.</li><li>تكاليف ومدد التوصيل: <a href="/3d/shipping/">سياسة الشحن</a>.</li><li>آراء عملائنا: <a href="/3d/reviews/">آراء العملاء</a>.</li></ul>'),
                ('h2', 'بيانات الشركة'),
                ('table', (['', ''], [
                    ['المتجر', 'Black Arrow 3D'],
                    ['تديره', 'شركة Black Arrow Venture'],
                    ['السجل التجاري', '7054542985'],
                    ['الرقم الضريبي', '314841084500003'],
                    ['سنة التأسيس', '2022'],
                    ['المقر', 'الدمام، المنطقة الشرقية، السعودية (متجر إلكتروني)'],
                    ['البريد الإلكتروني', '3dsales@blackarrowksa.com'],
                    ['إنستغرام وتيك توك', '@blackarrow3d'],
                ])),
                ('contact', ''),
            ],
            'faq': [
                ("هل Black Arrow 3D شركة سعودية مسجلة؟", "نعم. تدير Black Arrow 3D شركة Black Arrow Venture المسجلة في الدمام بالسجل التجاري 7054542985 والرقم الضريبي 314841084500003، ومع كل طلب فاتورة ضريبية."),
                ("هل لديكم متجر يمكن زيارته؟", "ليس بعد. نبيع عبر الإنترنت فقط حاليًا، مع توصيل مجاني في اليوم نفسه داخل الخبر والدمام والظهران وتوصيل لجميع مدن المملكة."),
                ("هل الطابعات والفلمنت أصلية؟", "نعم. الطابعات والفلمنت وقطع الغيار منتجات الشركات المصنّعة نفسها، جديدة ومغلقة، كما هو موضح في صفحة كل منتج."),
                ("كيف أتواصل معكم؟", "عبر واتساب أو البريد الإلكتروني 3dsales@blackarrowksa.com بالعربية أو الإنجليزية."),
            ],
            'service_name': None,
        },
    },
    'reviews': {
        'en': {
            'title': 'Customer Reviews | Black Arrow 3D',
            'desc': 'Read what customers say about Black Arrow 3D, and share your own review and photos of your order.',
            'h1': 'Customer Reviews',
            'crumb': 'Customer Reviews',
            'body': [
                ('p', "Ordered from Black Arrow 3D? Tell us how it went and add photos of your order. Reviews appear on the site after we approve them."),
                ('reviews', ''),
                ('h2', 'How to leave a review'),
                ('p', "Use the form on this page: enter your name, pick a rating from 1 to 5 stars and write up to 600 characters about your order, in English or Arabic. You can attach up to 3 photos of what you received. Only your name, rating, comment and photos are shown with the review."),
                ('h2', 'How our reviews work'),
                ('ul', ["Reviews describe the whole experience of buying from Black Arrow 3D: ordering, delivery, packaging and after-sales help.",
                        "Every review is checked by our team before it is published, and you can add photos of what you received.",
                        "The star rating shown on product pages is this store rating, made up of the same approved reviews."]),
                ('h2', 'Shop and get help'),
                ('links', [('/3d/shop/', 'Browse the shop'), ('/3d/shipping/', 'Shipping Policy'), ('/3d/returns/', 'Return & Exchange Policy'), ('/3d/rewards/', 'Black Arrow Rewards')]),
            ],
        },
        'ar': {
            'title': 'آراء العملاء | Black Arrow 3D',
            'desc': 'اقرأ آراء عملاء Black Arrow 3D عن الطابعات والطباعة ثلاثية الأبعاد والمنتجات، وشاركنا تقييمك وصور طلبك.',
            'h1': 'آراء العملاء',
            'crumb': 'آراء العملاء',
            'body': [
                ('p', "طلبت من Black Arrow 3D؟ شاركنا تجربتك وأضف صور طلبك. تظهر التقييمات في الموقع بعد موافقتنا عليها."),
                ('reviews', ''),
                ('h2', 'كيف تكتب تقييمك'),
                ('p', "استخدم النموذج في هذه الصفحة: اكتب اسمك، واختر تقييماً من نجمة إلى 5 نجوم، واكتب حتى 600 حرف عن طلبك بالعربية أو الإنجليزية. ويمكنك إرفاق حتى 3 صور لما استلمته. لا يظهر مع التقييم إلا اسمك وتقييمك وتعليقك وصورك."),
                ('h2', 'كيف تعمل التقييمات'),
                ('ul', ["تصف التقييمات تجربة الشراء من Black Arrow 3D كاملة: الطلب والتوصيل والتغليف والمساعدة بعد البيع.",
                        "يراجع فريقنا كل تقييم قبل نشره، ويمكنك إضافة صور لما استلمته.",
                        "تقييم النجوم الظاهر في صفحات المنتجات هو تقييم المتجر نفسه، ويتكوّن من التقييمات المعتمدة ذاتها."]),
                ('h2', 'تسوّق واحصل على المساعدة'),
                ('links', [('/3d/shop/', 'تصفح المتجر'), ('/3d/shipping/', 'سياسة الشحن'), ('/3d/returns/', 'سياسة الاسترجاع والاستبدال'), ('/3d/rewards/', 'مكافآت Black Arrow')]),
            ],
        },
    },
}


def static_page_url(slug, lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/' + slug + '/'


# ---- Offers page body (29 Nov 2026) ----
OFFER_LOGOS = {'KINGROON': 'kingroon.png', 'eSUN': 'esun.png', 'SUNLU': 'sunlu.png', 'Bambu Lab': 'bambu-lab.svg', 'YARN': 'yarn.png'}
OFFER_BRAND_ORDER = ['KINGROON', 'eSUN', 'SUNLU', 'YARN', 'Bambu Lab']


def _offer_tpu(p):
    return bool(re.search(r'(^|-)tpu(-|$)', p.get('id', ''), re.I) or re.search(r'\bTPU\b', p.get('name', '')))


def _offer_num(x):
    x = round(x, 2)
    return ('%g' % x) if x != int(x) else str(int(x))


def _offer_range(prices, minus=0.0):
    lo, hi = min(prices) - minus, max(prices) - minus
    return _offer_num(lo) if lo == hi else _offer_num(lo) + '–' + _offer_num(hi)


def offer_rows():
    """One table row per brand (Bambu Lab split into spool / refill, TPU on its own): the filament
    names and every price they come at, from the catalogue."""
    groups = {}
    for p in PRODUCTS:
        if p.get('category') != 'Filament' or p.get('available') is False:
            continue
        tpu = _offer_tpu(p)
        short = re.sub(r'\s*Filament.*$', '', p['name'])
        if p.get('brand') and short.lower().startswith(p['brand'].lower() + ' '):
            short = short[len(p['brand']) + 1:]
        variants = [v for v in (p.get('variants') or []) if v.get('available') is not False] or [{'label': '', 'price': p.get('price')}]
        for v in variants:
            refill = 'refill' in (v.get('label') or '').lower()
            key = (p.get('brand') or 'Generic', 'tpu' if tpu else ('refill' if refill else 'spool'))
            g_ = groups.setdefault(key, {'brand': key[0], 'kind': key[1], 'names': [], 'prices': []})
            if short not in g_['names']:
                g_['names'].append(short)
            if v.get('price'):
                g_['prices'].append(float(v['price']))
    rows = [g_ for g_ in groups.values() if g_['prices']]
    has_refill = {g_['brand'] for g_ in rows if g_['kind'] == 'refill'}
    order = lambda g_: (g_['kind'] == 'tpu', OFFER_BRAND_ORDER.index(g_['brand']) if g_['brand'] in OFFER_BRAND_ORDER else 50, g_['kind'] == 'refill')
    rows.sort(key=order)
    for g_ in rows:
        g_['split'] = g_['brand'] in has_refill and g_['kind'] != 'tpu'
    return rows


def _offer_logo(brand, lang, cls='b3d-of__logo'):
    f = OFFER_LOGOS.get(brand)
    if f:
        return '<img class="' + cls + '" src="/3d/assets/images/brands/' + f + '" alt="' + esc(brand) + '" width="110" height="28" loading="lazy">'
    return '<span class="' + cls + ' b3d-of__logo--text">' + ('عام' if lang == 'ar' and brand == 'Generic' else esc(brand)) + '</span>'


def offers_main_html(lang):
    ar = lang == 'ar'
    S = 'ريال' if ar else 'SAR'
    rows = offer_rows()
    trs = []
    for g_ in rows:
        names = ', '.join(g_['names']) if not ar else '، '.join(g_['names'])
        if g_['split']:
            names += (' (مع بكرة)' if g_['kind'] == 'spool' else ' (عبوة إعادة تعبئة)') if ar else (' (with spool)' if g_['kind'] == 'spool' else ' (refill)')
        pr = g_['prices']
        na = '<span class="b3d-of__na">' + ('غير مشمول' if ar else 'not included') + '</span>'
        tpu = g_['kind'] == 'tpu'
        trs.append('<tr><td><div class="b3d-of__brand">' + _offer_logo(g_['brand'], lang) + '<span>' + esc(names) + '</span></div></td>'
                   + '<td>' + _offer_range(pr) + '</td>'
                   + '<td>' + (na if tpu else _offer_range(pr, 2)) + '</td>'
                   + '<td>' + (na if tpu else _offer_range(pr, 4)) + '</td>'
                   + '<td>' + (na if tpu else '<strong>' + _offer_range(pr, 5) + '</strong>') + '</td>'
                   + '<td class="b3d-of__printer"><strong>' + _offer_range(pr, 5) + '</strong></td></tr>')
    th = (['الفلمنت', 'السعر العادي', 'باقة البداية (5+)', 'باقة الصانع (10+)', 'باقة المحترفين (15+)', 'مع طابعة'] if ar
          else ['Filament', 'Normal', 'Starter Pack (5+)', 'Maker Pack (10+)', 'Pro Pack (15+)', 'With a printer'])
    table = ('<div class="b3d-table-wrap b3d-of__table"><table><thead><tr>' + ''.join('<th>' + esc(h) + '</th>' for h in th)
             + '</tr></thead><tbody>' + ''.join(trs) + '</tbody></table></div>')

    # "Build your pack" tiles, one per brand with filament in stock.
    tiles = []
    for brand in ['KINGROON', 'eSUN', 'SUNLU', 'YARN', 'Bambu Lab']:
        ps = [p for p in PRODUCTS if p.get('category') == 'Filament' and p.get('brand') == brand and p.get('available') is not False and not _offer_tpu(p)]
        if not ps:
            continue
        prices = [float(v['price']) for p in ps for v in (p.get('variants') or [{'price': p.get('price')}]) if v.get('available') is not False and v.get('price')]
        if not prices:
            continue
        img = (ps[0].get('images') or [''])[0]
        small = img.replace('.webp', '-500w.webp')
        if img and os.path.isfile(os.path.join(ROOT, small.lstrip('/'))):
            img = small
        href = ('/3d/shop/?brand=' + urllib.parse.quote(brand)) if brand != 'Bambu Lab' else '/3d/product/bambu-lab-pla-basic-filament/'
        if ar:
            href = href.replace('/3d/', '/3d/ar/', 1)
        tiles.append('<a class="b3d-of__tile" href="' + href + '"><img src="' + esc(img) + '" alt="" width="500" height="375" loading="lazy">'
                     + _offer_logo(brand, lang) + '<span class="b3d-of__from">' + ('من ' + _offer_num(min(prices) - 5) + ' ريال للبكرة' if ar else 'From ' + _offer_num(min(prices) - 5) + ' SAR a spool') + '</span>'
                     + '<span class="b3d-of__shop">' + ('تسوّق ' + esc(brand) + ' ←' if ar else 'Shop ' + esc(brand) + ' →') + '</span></a>')

    kr = next((float(p['price']) for p in PRODUCTS if p.get('id') == 'kingroon-pla-basic-filament'), 65.0)
    printers = '/3d/ar/shop/3d-printers/' if ar else '/3d/shop/3d-printers/'
    # A1 Combo gift (2 Dec 2026, Afzal): 1 kg eSUN spool free with every A1 Combo (api/_lib/pricing.js GIFT).
    a1 = next((p for p in PRODUCTS if p.get('id') == 'bambu-lab-a1'), None)
    combo = next((v for v in ((a1 or {}).get('variants') or []) if str(v.get('label', '')).lower().startswith('combo')), None)
    esun_max = max([float(v['price']) for p in PRODUCTS if p.get('category') == 'Filament' and re.match('esun-(pla|petg)-', p['id']) for v in (p.get('variants') or []) if v.get('available') is not False and v.get('price')] or [60.0])
    esun_n = sum(1 for p in PRODUCTS if p.get('category') == 'Filament' and re.match('esun-(pla|petg)-', p['id']) for v in (p.get('variants') or []) if v.get('available') is not False)
    gift_card = ''
    if a1 and combo:
        a1_url = ('/3d/ar' if ar else '/3d') + '/product/bambu-lab-a1/'
        img = '/3d/assets/images/products/bambu-a1-02-500w.webp'
        if ar:
            gift_card = ('<article class="b3d-of__card b3d-of__gift"><img src="' + img + '" alt="طابعة بامبو لاب A1 كومبو مع AMS لايت" width="500" height="500" loading="lazy">'
                         '<div><p class="b3d-of__label">هدية مع الطابعة</p>'
                         '<p class="b3d-of__big">بكرة مجانًا <span>eSUN 1 كجم بقيمة حتى ' + _offer_num(esun_max) + ' ريال</span></p>'
                         '<p>اشترِ <strong>بامبو لاب A1 كومبو</strong> (الطابعة مع AMS لايت) بسعر <strong>' + '{:,}'.format(int(float(combo['price']))) + ' ريال</strong> واحصل على بكرة فلمنت eSUN وزن 1 كجم مجانًا. أنت تختار PLA أو PETG، واللون من ' + str(esun_n) + ' لونًا متوفرًا.</p>'
                         '<p class="b3d-of__small">هدية واحدة لكل طابعة A1 كومبو. بعد إضافة الطابعة للسلة اختر لون الهدية، أو أضف أي بكرة eSUN من PLA أو PETG وتصبح مجانية تلقائيًا. البكرات الإضافية تحصل على عرض بداية الطابعة (5 ريالات على كل بكرة).</p>'
                         '<a class="btn btn-primary" href="' + a1_url + '">تسوّق A1 كومبو</a></div></article>')
        else:
            gift_card = ('<article class="b3d-of__card b3d-of__gift"><img src="' + img + '" alt="Bambu Lab A1 Combo with AMS lite" width="500" height="500" loading="lazy">'
                         '<div><p class="b3d-of__label">Printer gift</p>'
                         '<p class="b3d-of__big">1 kg free <span>eSUN filament worth up to ' + _offer_num(esun_max) + ' SAR</span></p>'
                         '<p>Buy the <strong>Bambu Lab A1 Combo</strong> (printer + AMS lite) for <strong>' + '{:,}'.format(int(float(combo['price']))) + ' SAR</strong> and get a 1 kg eSUN filament spool free. You choose PLA or PETG, and the colour from ' + str(esun_n) + ' colours in stock.</p>'
                         '<p class="b3d-of__small">One free spool with every A1 Combo. Add the printer to your cart and pick your gift colour there, or add any eSUN PLA or PETG spool and it turns free by itself. Extra spools get the Printer Starter Deal (5 SAR off each).</p>'
                         '<a class="btn btn-primary" href="' + a1_url + '">Shop the A1 Combo</a></div></article>')
    faq = STATIC_PAGES['offers'][lang]['faq']
    if ar:
        hero = ('<p class="b3d-of__eyebrow">العروض والباقات</p><h1>خزّن الفلمنت ووفّر 75 ريالًا على 15 بكرة</h1>'
                '<p class="b3d-of__lead">طريقتان للتوفير في Black Arrow 3D. سلتك تطبّق التوفير تلقائيًا دون كود، ويعمل مع البطاقة وApple Pay وتابي وتمارا والتحويل البنكي والدفع نقدًا عند الاستلام.</p>')
        printer_card = ('<article class="b3d-of__card"><p class="b3d-of__label">عرض بداية الطابعة</p>'
                        '<p class="b3d-of__big">5 ريالات <span>خصم على كل بكرة</span></p>'
                        '<p>اشترِ أي طابعة ثلاثية الأبعاد وتصبح كل بكرة فلمنت في الطلب نفسه أرخص بـ5 ريالات. أي علامة وأي لون وأي كمية، وفلمنت TPU مشمول.</p>'
                        '<p class="b3d-of__example">فلمنت KINGROON PLA <s>' + _offer_num(kr) + '</s> <strong>' + _offer_num(kr - 5) + ' ريال</strong> للبكرة مع طابعتك</p>'
                        '<p class="b3d-of__small">خصم التحويل البنكي أو الدفع النقدي (حوالي 1%) يشمل الطابعة فقط، ولا يشمل الفلمنت الذي عليه هذا العرض.</p>'
                        '<a class="btn btn-primary" href="' + printers + '">تسوّق الطابعات</a></article>')
        packs_card = ('<article class="b3d-of__card"><p class="b3d-of__label">باقات الفلمنت · اخلط أي علامات</p><div class="b3d-of__packs">'
                      '<div class="b3d-of__pack"><p class="b3d-of__pack-name">باقة البداية</p><p class="b3d-of__pack-n">5 بكرات</p><p class="b3d-of__pack-save">وفّر 10 ريالات</p><p class="b3d-of__pack-n">2 ريال على كل بكرة</p></div>'
                      '<div class="b3d-of__pack"><p class="b3d-of__pack-name">باقة الصانع</p><p class="b3d-of__pack-n">10 بكرات</p><p class="b3d-of__pack-save">وفّر 40 ريالًا</p><p class="b3d-of__pack-n">4 ريالات على كل بكرة</p></div>'
                      '<div class="b3d-of__pack b3d-of__pack--pro"><span class="b3d-of__badge">الأفضل قيمة</span><p class="b3d-of__pack-name">باقة المحترفين</p><p class="b3d-of__pack-n">15 بكرة</p><p class="b3d-of__pack-save">وفّر 75 ريالًا</p><p class="b3d-of__pack-n">5 ريالات على كل بكرة</p></div></div>'
                      '<p>اخلط أي علامات وألوان: كل بكرة فلمنت في سلتك تُحسب، وما زاد على 15 بكرة يبقى بخصم 5 ريالات للبكرة. مثال: 15 بكرة KINGROON PLA <s>' + _offer_num(kr * 15) + '</s> <strong>' + _offer_num((kr - 5) * 15) + ' ريال</strong>.</p>'
                      '<p class="b3d-of__small">فلمنت TPU لا يُحسب في الباقات. الألوان حسب التوفر.</p>'
                      '<a class="btn btn-primary" href="#build-pack" data-b3d-pack-open>كوّن باقتك</a></article>')
        how = ('<h2>كيف يعمل</h2><ol class="b3d-of__steps">'
               '<li><strong>أضف الفلمنت</strong><span>اختر أي علامات وألوان، وأضف طابعة أيضًا إن كنت ستشتري واحدة.</span></li>'
               '<li><strong>السلة توفّر لك</strong><span>تعدّ بكراتك وتعرض التوفير، وكم بكرة تحتاج للباقة التالية.</span></li>'
               '<li><strong>ادفع كما تحب</strong><span>البطاقة أو Apple Pay أو تابي أو تمارا أو التحويل البنكي أو نقدًا عند الاستلام، مع التوصيل لكل مناطق السعودية.</span></li></ol>')
        table_h = '<h2>سعر بكرة 1 كجم</h2><p class="b3d-of__note">بالريال شامل الضريبة. السلة تستخدم دائمًا أفضل سعر تستحقه.</p>'
        build_h = '<h2 id="build">كوّن باقتك</h2>'
        faq_h = 'الأسئلة والشروط'
    else:
        hero = ('<p class="b3d-of__eyebrow">Offers &amp; bundles</p><h1>Stock up on filament. Save 75 SAR on 15 spools.</h1>'
                '<p class="b3d-of__lead">Two ways to save at Black Arrow 3D. Your cart applies the saving by itself, with no code to type, and it works with card, Apple Pay, Tabby, Tamara, bank transfer and cash at pickup.</p>')
        printer_card = ('<article class="b3d-of__card"><p class="b3d-of__label">Printer Starter Deal</p>'
                        '<p class="b3d-of__big">−5 SAR <span>on every spool</span></p>'
                        '<p>Buy any 3D printer and every filament spool in the same order is 5 SAR cheaper. Any brand, any colour, any amount, TPU included.</p>'
                        '<p class="b3d-of__example">KINGROON PLA <s>' + _offer_num(kr) + '</s> <strong>' + _offer_num(kr - 5) + ' SAR</strong> per spool with your printer</p>'
                        '<p class="b3d-of__small">The bank transfer / cash saving (about 1%) still applies to the printer, just not to the filament on this deal.</p>'
                        '<a class="btn btn-primary" href="' + printers + '">Shop 3D printers</a></article>')
        packs_card = ('<article class="b3d-of__card"><p class="b3d-of__label">Filament packs · mix any brands</p><div class="b3d-of__packs">'
                      '<div class="b3d-of__pack"><p class="b3d-of__pack-name">Starter Pack</p><p class="b3d-of__pack-n">5 spools</p><p class="b3d-of__pack-save">Save 10 SAR</p><p class="b3d-of__pack-n">2 SAR off every spool</p></div>'
                      '<div class="b3d-of__pack"><p class="b3d-of__pack-name">Maker Pack</p><p class="b3d-of__pack-n">10 spools</p><p class="b3d-of__pack-save">Save 40 SAR</p><p class="b3d-of__pack-n">4 SAR off every spool</p></div>'
                      '<div class="b3d-of__pack b3d-of__pack--pro"><span class="b3d-of__badge">Best value</span><p class="b3d-of__pack-name">Pro Pack</p><p class="b3d-of__pack-n">15 spools</p><p class="b3d-of__pack-save">Save 75 SAR</p><p class="b3d-of__pack-n">5 SAR off every spool</p></div></div>'
                      '<p>Mix any brands and colours: every filament spool in your cart counts, and more than 15 keeps saving 5 SAR a spool. Example: 15 KINGROON PLA, <s>' + _offer_num(kr * 15) + '</s> <strong>' + _offer_num((kr - 5) * 15) + ' SAR</strong>.</p>'
                      '<p class="b3d-of__small">TPU is not counted in packs. Colours depend on stock.</p>'
                      '<a class="btn btn-primary" href="#build-pack" data-b3d-pack-open>Build your pack</a></article>')
        how = ('<h2>How it works</h2><ol class="b3d-of__steps">'
               '<li><strong>Add your filament</strong><span>Pick any brands and colours. Add a printer too if you are buying one.</span></li>'
               '<li><strong>The cart saves for you</strong><span>It counts your spools and shows the saving, and how many more spools unlock the next pack.</span></li>'
               '<li><strong>Pay the way you like</strong><span>Card, Apple Pay, Tabby, Tamara, bank transfer or cash at pickup, delivered across Saudi Arabia.</span></li></ol>')
        table_h = '<h2>Price per 1 kg spool</h2><p class="b3d-of__note">SAR, VAT included. The cart always uses the best price you qualify for.</p>'
        build_h = '<h2 id="build">Build your pack</h2>'
        faq_h = 'Questions and terms'
    faq_html = ('<h2>' + faq_h + '</h2><div class="b3d-faq">' + ''.join(
        '<details class="b3d-faq__item"><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>' for q, a in faq) + '</div>')
    crumb = ('<nav class="breadcrumb" aria-label="Breadcrumb"><a href="' + home_url(lang) + '">' + esc(T('nav_black_arrow_3d_full', lang))
             + '</a><span>›</span><span>' + esc(STATIC_PAGES['offers'][lang]['crumb']) + '</span></nav>')
    return ('<div class="b3d-of"><section class="b3d-of__hero"><div class="container">' + crumb + hero + '</div></section>'
            + '<div class="container b3d-of__body">'
            + (gift_card and '<section class="b3d-of__giftwrap" aria-label="' + ('هدية مع الطابعة' if ar else 'Printer gift') + '">' + gift_card + '</section>')
            + '<section class="b3d-of__cards" aria-label="' + ('العروض' if ar else 'Offers') + '">' + printer_card + packs_card + '</section>'
            + '<section>' + table_h + table + '</section>'
            + '<section>' + how + '</section>'
            + '<section>' + build_h + '<div class="b3d-of__tiles">' + ''.join(tiles) + '</div></section>'
            + '<section class="b3d-of__faq">' + faq_html + '</section>'
            + '</div></div>')


def build_static_page(slug, lang):
    cfg = STATIC_PAGES[slug][lang]
    with open(SHOP_TEMPLATE, encoding='utf-8') as f:
        html = strip_template_breadcrumb(strip_hreflang(f.read()))
    url = SITE + static_page_url(slug, lang)
    html = set_lang_attrs(html, lang)
    html = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + esc(cfg['desc']) + '">', html, count=1)
    html = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="' + esc(cfg['title']) + '">', html, count=1)
    html = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="' + esc(cfg['desc']) + '">', html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="' + url + '">', html, count=1)
    html = re.sub(r'<link rel="canonical" href="[^"]*">',
                  '<link rel="canonical" href="' + url + '">'
                  + '\n  <link rel="alternate" hreflang="en" href="' + SITE + static_page_url(slug, 'en') + '">'
                  + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + static_page_url(slug, 'ar') + '">'
                  + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + static_page_url(slug, 'en') + '">',
                  html, count=1)
    html = re.sub(r'<title>[^<]*</title>', '<title>' + esc(cfg['title']) + '</title>', html, count=1)

    ld = [{
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Black Arrow Venture', 'item': SITE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Black Arrow 3D', 'item': SITE + home_url(lang)},
            {'@type': 'ListItem', 'position': 3, 'name': cfg['crumb'], 'item': url},
        ],
    }]
    if cfg.get('service_name'):
        ld.append({
            '@context': 'https://schema.org', '@type': 'Service',
            'name': cfg['service_name'], 'serviceType': '3D printing', 'url': url,
            'areaServed': {'@type': 'Country', 'name': 'Saudi Arabia'},
            'provider': {'@type': 'Organization', 'name': 'Black Arrow 3D', 'url': SITE + '/3d/'},
        })
    if cfg.get('ld_about'):
        ld.append({
            '@context': 'https://schema.org', '@type': 'AboutPage', 'name': cfg['title'], 'url': url,
            'inLanguage': lang, 'mainEntity': {'@id': SITE + '/3d/#store'},
        })
    if cfg.get('faq'):
        ld.append({
            '@context': 'https://schema.org', '@type': 'FAQPage',
            'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in cfg['faq']],
        })
    html = html.replace('</head>', ''.join('  <script type="application/ld+json">' + json.dumps(x, ensure_ascii=False) + '</script>\n' for x in ld) + '</head>')

    html = translate_static_chrome(html, lang)
    html = localize_ar_hrefs(html, lang)
    _a, _b, _c = html.partition('<footer')
    html = _a + _b + _c.replace('<h3', '<h2').replace('</h3>', '</h2>')
    html = lang_toggle_link(html, lang, static_page_url(slug, 'ar' if lang == 'en' else 'en'))

    out = []
    for kind, val in cfg['body']:
        if kind == 'p':
            out.append('<p>' + esc(val) + '</p>')
        elif kind == 'meta':
            out.append('<p class="b3d-legal__updated">' + esc(val) + '</p>')
        elif kind == 'h2':
            out.append('<h2>' + esc(val) + '</h2>')
        elif kind == 'ul':
            out.append('<ul>' + ''.join('<li>' + esc(x) + '</li>' for x in val) + '</ul>')
        elif kind == 'ol':
            out.append('<ol>' + ''.join('<li>' + esc(x) + '</li>' for x in val) + '</ol>')
        elif kind == 'html':
            # Trusted copy written in this file (inline links). Internal /3d/ links get the /3d/ar prefix on AR pages.
            out.append(val.replace('href="/3d/', 'href="/3d/ar/').replace('href="/3d/ar/returns/', 'href="/3d/returns/').replace('href="/3d/ar/terms/', 'href="/3d/terms/') if lang == 'ar' else val)
        elif kind == 'table':
            head, rows = val
            if not any(head):
                out.append('<div class="b3d-table-wrap"><table><tbody>' + ''.join('<tr><th scope="row">' + esc(r[0]) + '</th>' + ''.join('<td>' + esc(c) + '</td>' for c in r[1:]) + '</tr>' for r in rows) + '</tbody></table></div>')
                continue
            out.append('<div class="b3d-table-wrap"><table><thead><tr>' + ''.join('<th>' + esc(h) + '</th>' for h in head)
                       + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join('<td>' + esc(c) + '</td>' for c in r) + '</tr>' for r in rows)
                       + '</tbody></table></div>')
        elif kind == 'cta':
            out.append('<p><a class="btn btn-primary" href="' + WA_QUOTE + '" target="_blank" rel="noopener noreferrer">' + esc(val) + '</a></p>')
        elif kind == 'contact':
            if lang == 'ar':
                out.append('<p>Black Arrow 3D &mdash; تُدار بواسطة Black Arrow Venture<br>الدمام، المنطقة الشرقية، المملكة العربية السعودية<br>البريد الإلكتروني: <a href="mailto:3dsales@blackarrowksa.com">3dsales@blackarrowksa.com</a><br>الهاتف/واتساب: <a href="tel:+966560224715">+966 56 022 4715</a></p>')
            else:
                out.append('<p>Black Arrow 3D &mdash; operated by Black Arrow Venture<br>Dammam, Eastern Province, Kingdom of Saudi Arabia<br>Email: <a href="mailto:3dsales@blackarrowksa.com">3dsales@blackarrowksa.com</a><br>Telephone/WhatsApp: <a href="tel:+966560224715">+966 56 022 4715</a></p>')
        elif kind == 'reviews':
            out.append('<div data-b3d-reviews="page"></div>')
        elif kind == 'wa_cta':
            label, msg = val
            out.append('<p><a class="btn btn-primary" href="https://wa.me/966560224715?text=' + urllib.parse.quote(msg) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a></p>')
        elif kind == 'quote_cta':
            out.append('<p><a class="btn btn-outline" href="' + static_page_url('quote', lang) + '">' + esc(val) + '</a></p>')
        elif kind == 'quote':
            out.append('<div class="b3d-quote" data-b3d-quote></div>')
        elif kind == 'links':
            base = '/3d/ar' if lang == 'ar' else '/3d'
            out.append('<p class="b3d-page__links">' + ' &middot; '.join(
                '<a href="' + (base + h[3:] if lang == 'ar' and not h.startswith(('/3d/returns', '/3d/terms')) else h) + '">' + esc(t) + '</a>' for h, t in val) + '</p>')
    if cfg.get('faq'):
        faq_title = 'الأسئلة الشائعة' if lang == 'ar' else 'Frequently asked questions'
        out.append('<h2>' + faq_title + '</h2><div class="b3d-faq">' + ''.join(
            '<details class="b3d-faq__item"><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>' for q, a in cfg['faq']) + '</div>')

    if cfg.get('custom') == 'offers':
        html = re.sub(r'<main id="main"[^>]*>.*?</main>', lambda m: '<main id="main">' + offers_main_html(lang) + '</main>', html, count=1, flags=re.DOTALL)
        write(os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', slug, 'index.html'), html)
        return
    main = (
        '<section class="section" style="padding-top:20px;"><div class="container">'
        '<nav class="breadcrumb" aria-label="Breadcrumb">'
        '<a href="' + home_url(lang) + '">' + esc(T('nav_black_arrow_3d_full', lang)) + '</a><span>›</span><span>' + esc(cfg['crumb']) + '</span></nav>'
        '<article class="b3d-article b3d-page"><h1>' + esc(cfg['h1']) + '</h1>' + ''.join(out) + '</article>'
        '</div></section>'
    )
    html = re.sub(r'<main id="main"[^>]*>.*?</main>', lambda m: '<main id="main">' + main + '</main>', html, count=1, flags=re.DOTALL)
    if any(k == 'reviews' for k, _v in cfg['body']):
        html = html.replace('</body>', '  <script src="/3d/assets/js/3d-supabase-config.js" defer></script>' + chr(10) + '  <script src="/3d/assets/js/3d-reviews.min.js?v=20261110" defer></script>' + chr(10) + '</body>', 1)
    if any(k == 'quote' for k, _v in cfg['body']):
        html = html.replace('</body>', '  <script src="/3d/assets/js/3d-quote.js?v=20261117" defer></script>' + chr(10) + '</body>', 1)
    write(os.path.join(ROOT, '3d', 'ar' if lang == 'ar' else '', slug, 'index.html'), html)


def _kw_col(h, links):
    return ('<div><h3 style="font-size:1.05rem;margin:0 0 10px">' + h + '</h3><ul style="margin:0;padding-inline-start:18px;display:grid;gap:6px">'
            + ''.join('<li><a href="' + u + '">' + t + '</a></li>' for u, t in links) + '</ul></div>')


# Arabic twin of the <!--b3d-kw--> link section in 3d/index.html (hrefs are localised to /3d/ar/ afterwards).
AR_HOME_KW_HTML = (
    '<!--b3d-kw--><section class="container b3d-hub-section b3d-kw">\n      <div class="section-header">\n'
    '        <h2>طابعات 3D وفلمنت وبامبو لاب Bambu Lab في السعودية</h2>\n      </div>\n'
    '      <p style="max-width:75ch;margin:0 auto 24px">بلاك أرو Black Arrow 3D متجر أونلاين للطابعات ثلاثية الأبعاد في السعودية. نبيع طابعات 3D من بامبو لاب Bambu Lab وكرياليتي Creality وإليجو Elegoo وأنيكيوبك Anycubic وسنابميكر Snapmaker وفلاش فورج Flashforge، وفلمنت الطباعة ثلاثية الأبعاد من Bambu Lab وSUNLU وKINGROON، ووحدات AMS وقطع الغيار، بالأسعار بالريال مع التوصيل لكل مناطق المملكة، منها الرياض وجدة والدمام والخبر. ونقدّم أيضاً خدمة الطباعة ثلاثية الأبعاد: أرسل لنا تصميمك ونطبعه لك.</p>\n'
    '      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px">'
    + _kw_col('بامبو لاب في السعودية', [('/3d/brands/bambu-lab/', 'كل طابعات بامبو لاب Bambu Lab'), ('/3d/product/bambu-lab-a1-mini/', 'Bambu Lab A1 mini'), ('/3d/product/bambu-lab-p1s/', 'Bambu Lab P1S'), ('/3d/product/bambu-lab-p2s/', 'Bambu Lab P2S'), ('/3d/product/bambu-lab-h2d-combo/', 'Bambu Lab H2D'), ('/3d/product/bambu-ams-2-pro/', 'Bambu Lab AMS 2 Pro')])
    + _kw_col('علامات تجارية أخرى للطابعات', [('/3d/shop/3d-printers/', 'كل طابعات 3D في السعودية'), ('/3d/product/creality-sparkx-i7/', 'كرياليتي Creality SparkX i7'), ('/3d/product/elegoo-centauri-carbon-2/', 'إليجو Elegoo Centauri Carbon 2'), ('/3d/product/anycubic-kobra-3-max/', 'أنيكيوبك Anycubic Kobra 3 Max'), ('/3d/product/snapmaker-u1/', 'سنابميكر Snapmaker U1'), ('/3d/product/flashforge-adventurer-5m/', 'فلاش فورج Flashforge Adventurer 5M')])
    + _kw_col('فلمنت الطباعة 3D', [('/3d/shop/filament/', 'كل أنواع الفلمنت'), ('/3d/product/sunlu-pla-classic-filament/', 'فلمنت SUNLU PLA Classic'), ('/3d/product/bambu-lab-pla-basic-filament/', 'فلمنت Bambu Lab PLA Basic'), ('/3d/product/kingroon-pla-basic-filament/', 'فلمنت KINGROON PLA'), ('/3d/product/kingroon-petg-hs-filament/', 'فلمنت KINGROON PETG HS'), ('/3d/blog/3d-printer-filament-price-saudi-arabia/', 'أسعار الفلمنت في السعودية')])
    + _kw_col('أدلة وخدمة الطباعة', [('/3d/blog/where-to-buy-3d-printer-saudi-arabia/', 'من أين تشتري طابعة 3D في السعودية'), ('/3d/blog/best-3d-printer-for-beginners-saudi-arabia/', 'أفضل طابعة 3D للمبتدئين'), ('/3d/blog/bambu-lab-printers-saudi-arabia-prices/', 'أسعار بامبو لاب في السعودية'), ('/3d/blog/where-to-buy-3d-printer-saudi-arabia/#city-riyadh', 'طابعات 3D في الرياض'), ('/3d/blog/where-to-buy-3d-printer-saudi-arabia/#city-jeddah', 'طابعات 3D في جدة'), ('/3d/3d-printing-service-saudi-arabia/', 'خدمة الطباعة ثلاثية الأبعاد في السعودية')])
    + '</div>\n    </section><!--/b3d-kw-->'
)


def build_ar_home():
    with open(HOME_TEMPLATE, encoding='utf-8') as f:
        html = strip_hreflang(f.read())
    html = set_lang_attrs(html, 'ar')
    html = re.sub(r'<link rel="canonical" href="[^"]*">',
                  '<link rel="canonical" href="' + SITE + '/3d/ar/">'
                  + '\n  <link rel="alternate" hreflang="en" href="' + SITE + '/3d/">'
                  + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + '/3d/ar/">'
                  + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + '/3d/">',
                  html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">',
                  '<meta property="og:url" content="' + SITE + '/3d/ar/">', html, count=1)
    html = apply_ar_meta(html, AR_HOME_META)
    html = re.sub(r'<!--b3d-kw-->.*?<!--/b3d-kw-->', lambda m: AR_HOME_KW_HTML, html, count=1, flags=re.DOTALL)
    html = prerender_grids(html, 'ar', 'home')
    html = translate_static_chrome(html, 'ar')
    html = translate_faq_schema(html, 'ar')
    html = localize_ar_hrefs(html, 'ar')
    html = lang_toggle_link(html, 'ar', '/3d/')
    write(os.path.join(ROOT, '3d', 'ar', 'index.html'), html)


def build_ar_shop_index():
    with open(SHOP_TEMPLATE, encoding='utf-8') as f:
        html = strip_hreflang(f.read())
    html = set_lang_attrs(html, 'ar')
    html = re.sub(r'<link rel="canonical" href="[^"]*">',
                  '<link rel="canonical" href="' + SITE + '/3d/ar/shop/">'
                  + '\n  <link rel="alternate" hreflang="en" href="' + SITE + '/3d/shop/">'
                  + '\n  <link rel="alternate" hreflang="ar" href="' + SITE + '/3d/ar/shop/">'
                  + '\n  <link rel="alternate" hreflang="x-default" href="' + SITE + '/3d/shop/">',
                  html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">',
                  '<meta property="og:url" content="' + SITE + '/3d/ar/shop/">', html, count=1)
    html = apply_ar_meta(html, AR_SHOP_META)
    html = prerender_grids(html, 'ar', 'shop')
    html = translate_static_chrome(html, 'ar')
    html = localize_ar_hrefs(html, 'ar')
    html = lang_toggle_link(html, 'ar', '/3d/shop/')
    write(os.path.join(ROOT, '3d', 'ar', 'shop', 'index.html'), html)


def main():
    extras.init(globals())
    prerender_english_pages()
    by_cat = {}
    for p in PRODUCTS:
        by_cat.setdefault(p['category'], []).append(p)

    for p in PRODUCTS:
        build_product_page(p, 'en')
        build_product_page(p, 'ar')
    print('generated', len(PRODUCTS) * 2, 'product pages')

    for cat, products_in_cat in by_cat.items():
        if cat not in CATEGORY_SLUGS:
            continue
        build_category_page(cat, 'en', products_in_cat)
        build_category_page(cat, 'ar', products_in_cat)
    print('generated', len(by_cat) * 2, 'category pages')

    by_brand = {}
    for p in PRODUCTS:
        by_brand.setdefault(p.get('brand'), []).append(p)
    n_brands = 0
    for brand in BRAND_SLUGS:
        prods = by_brand.get(brand, [])
        # Counts every product, not just in-stock ones: a brand page Google has indexed must not
        # stop being rebuilt because stock ran low for a night.
        if len(prods) >= BRAND_MIN_PRODUCTS and brand in BRAND_SEO:
            build_category_page(None, 'en', prods, brand=brand)
            build_category_page(None, 'ar', prods, brand=brand)
            n_brands += 2
    print('generated', n_brands, 'brand pages')

    for _slug, _rule, _copy in COLLECTIONS:
        n = [build_collection_page(_slug, _rule, _copy, _lang) for _lang in ('en', 'ar')][0]
        print('collection', _slug, n, 'products')

    for _slug in STATIC_PAGES:
        for _lang in ('en', 'ar'):
            build_static_page(_slug, _lang)
    print('generated', len(STATIC_PAGES) * 2, 'content pages')

    build_ar_home()
    build_ar_shop_index()
    print('generated AR home + shop index')

    print('blog shop boxes:', extras.refresh_blog_buyboxes(), 'posts')

    write_lite_catalog()


# Fields only the product page and the compare page show. Every other page (home, shop, categories,
# cart, blog) loads 3d-products-lite.json without them: about a third of the size (PageSpeed, 26 Nov 2026).
LITE_DROP = ('description', 'description_ar', 'faq', 'faq_ar', 'inTheBox', 'inTheBox_ar',
             'features', 'features_ar', 'videos', 'officialSource')
LITE_SPEC_RX = re.compile(r'^(build volume|material)$', re.I)


def write_lite_catalog():
    """3d-products-lite.json: the catalog minus long copy. Rebuilt on every run (the nightly price sync
    runs this script too), so its prices and stock flags always match 3d-products.json. Product cards show
    the first three spec rows; build volume and material are kept for the shop filters."""
    with open(PRODUCTS_JSON, encoding='utf-8') as f:
        data = json.load(f)
    lite = []
    for p in data.get('products', []):
        q = {k: v for k, v in p.items() if k not in LITE_DROP}
        for key in ('specs', 'specs_ar'):
            rows = p.get(key) or []
            if rows:
                q[key] = [r for i, r in enumerate(rows) if i < 3 or (key == 'specs' and LITE_SPEC_RX.match(str(r[0])))]
        lite.append(q)
    out = os.path.join(os.path.dirname(PRODUCTS_JSON), '3d-products-lite.json')
    text = json.dumps({'_note': 'Generated by scripts/generate_3d_static.py from 3d-products.json. Do not edit.', 'products': lite},
                      ensure_ascii=False, separators=(',', ':'))
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    print('lite catalog:', len(text.encode('utf-8')) // 1024, 'KB (full', os.path.getsize(PRODUCTS_JSON) // 1024, 'KB)')


if __name__ == '__main__':
    main()
    # The pages load the .min copies of the JS/CSS, so refresh them after every build.
    import subprocess
    subprocess.run(['node', os.path.join(ROOT, 'scripts', 'minify_assets.js')], check=True, cwd=ROOT)
