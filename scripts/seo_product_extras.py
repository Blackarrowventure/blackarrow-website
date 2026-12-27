"""SEO extras for the 3D store (Dec 2026 competitor push), built from the catalog every night.

1. Product pages: a static "buying in Saudi Arabia" block under the product (price per option with live
   stock, delivery, warranty, payment), a comparison table with the closest products, the blog guides that
   cover the product, and buyer questions. All of it is also in the JSON-LD (FAQPage + Product
   additionalProperty). The block sits OUTSIDE [data-b3d-product], which 3d-store.js re-renders on load.
2. Blog posts: a "Shop this guide" box under the lead paragraph, linking the products the post is about.
3. 3D printer category + brand pages: a full comparison table of every printer, and (brand) buyer FAQ.

Every sentence is filled from catalog data or from the store's existing delivery/warranty wording, so
nothing here makes a new business claim. Called by generate_3d_static.py, which passes its helpers in.
"""
import glob
import html as html_lib
import json
import os
import re

G = {}          # generator helpers: T, L, L_specs, L_variant, esc, product_url, ... (set by init)
BLOG_INDEX = {}  # lang -> product id -> [(slug, title, link count)]
BLOG_POSTS = {}  # lang -> [(path, slug, title, html)]


import bambu_editorial  # noqa: E402


def init(ns):
    G.update(ns)
    _index_blog('en')
    _index_blog('ar')


def _g(name):
    return G[name]


# ---------------------------------------------------------------- small helpers

def esc(s):
    return _g('esc')(s)


def num(n):
    if isinstance(n, float) and n % 1:
        return '{:,.2f}'.format(n)
    return '{:,}'.format(int(n))


def sar(n, lang):
    return num(n) + (' ريال' if lang == 'ar' else ' SAR')


def name_of(p, lang):
    return _g('L')(p, 'name', lang)


def spec(p, rx, lang='en'):
    """Value of the first spec row whose English label matches rx, in lang (specs_ar is index-aligned)."""
    en = p.get('specs') or []
    loc = p.get('specs_ar') if lang == 'ar' and len(p.get('specs_ar') or []) == len(en) else en
    for i, row in enumerate(en):
        if re.search(rx, str(row[0]), re.I):
            return str(loc[i][1])
    return ''


def stock_state(p, v=None):
    """Same rule as stockState() in 3d-store.js."""
    if p.get('comingSoon'):
        return 'soon'
    if p.get('preorder') or (v and v.get('preorder') and v.get('available') is not False):
        return 'pre'
    if p.get('available') is False or (v and v.get('available') is False):
        return 'out'
    return 'in'


STOCK_KEY = {'pre': 'js_pre_order', 'out': 'js_out_of_stock', 'in': 'js_in_stock', 'soon': 'cat_coming_soon'}


def stock_span(p, v, lang):
    """Live stock text (3d-store.js repaints it from the catalog); the baked text is tonight's stock."""
    st = stock_state(p, v)
    if v is None and st == 'out' and not p.get('comingSoon') and any(x.get('available') is not False for x in p.get('variants') or []):
        st = 'in'
    key = p['id'] + ('|' + v['label'] if v is not None and v.get('label') else '')
    return ('<span class="b3d-pg__st" data-stock="' + st + '" data-b3d-stock="' + esc(key) + '">'
            + esc(_g('T')(STOCK_KEY[st], lang)) + '</span>')


def any_in_stock(p):
    """Orderable now (not pre-order): the product, or at least one of its options."""
    st = stock_state(p)
    if st == 'in':
        return not p.get('variants') or any(v.get('available') is not False for v in p['variants'])
    return False


def is_printer(p):
    return p.get('category') == '3D Printers'


def is_filament(p):
    return p.get('category') == 'Filament'


def price_of(p):
    return _g('current_price')(p)


def price_range(p):
    allv = [v for v in p.get('variants') or [] if isinstance(v.get('price'), (int, float))]
    vs = [v['price'] for v in allv if v.get('available') is not False] or [v['price'] for v in allv]  # what a buyer can pay today
    if not vs:
        pr = price_of(p)
        return pr, pr
    return min(vs), max(vs)


def combo_addon(label):
    """'Combo (printer + AMS lite)' -> 'AMS lite'."""
    m = re.search(r'\+\s*([^)]+)\)', label or '')
    return m.group(1).strip() if m else ''


def combo_pair(p):
    """(standalone variant, combo variant) when the product is sold both ways."""
    vs = p.get('variants') or []
    solo = next((v for v in vs if 'combo' not in (v.get('label') or '').lower()), None)
    combo = next((v for v in vs if 'combo' in (v.get('label') or '').lower()), None)
    return (solo, combo) if solo and combo else (None, None)


def combo_note(p, lang):
    """'With AMS lite (Combo)' for a printer whose specs have no multi-colour row but which is sold as a Combo."""
    solo, combo = combo_pair(p)
    addon = combo_addon(combo.get('label')) if combo else ''
    return tx(lang, 'With ' + addon + ' (Combo)', 'مع ' + addon + ' (الباقة)') if addon else ''


MATERIAL_RX = re.compile(r'(?<![A-Za-z0-9])(PLA\+|PLA Matte|PLA Basic|PLA|PETG HS|PETG|TPU 95A HF|TPU|ABS|ASA)(?![A-Za-z0-9])')


def fallback_cell(p, column, lang):
    """A table cell the specs don't fill: the Combo's add-on for printers, the material named in a filament's name."""
    if column in ('Multi-colour', 'تعدد الألوان'):
        return combo_note(p, lang)
    if column in ('Material', 'الخامة'):
        m = MATERIAL_RX.search(p['name'])
        return m.group(1) if m else ''
    return ''


def model_token(p):
    """'Bambu Lab H2D AMS Combo' -> 'H2D': the words a blog headline uses for this printer."""
    n = p['name']
    if p.get('brand') and n.startswith(p['brand'] + ' '):
        n = n[len(p['brand']) + 1:]
    n = re.sub(r'\s+(AMS\s+)?Combo\b.*$|\s+with\s+AMS.*$', '', n).strip()
    return n


# ---------------------------------------------------------------- blog index

H1_RX = re.compile(r'<h1[^>]*>(.*?)</h1>', re.S)
TAG_RX = re.compile(r'<[^>]+>')


def _blog_dir(lang):
    return os.path.join(_g('ROOT'), '3d', 'ar' if lang == 'ar' else '', 'blog')


def _index_blog(lang):
    BLOG_INDEX[lang], BLOG_POSTS[lang] = {}, []
    prefix = '/3d/ar/product/' if lang == 'ar' else '/3d/product/'
    link_rx = re.compile(r'href="' + re.escape(prefix) + r'([a-z0-9-]+)/"')
    for path in sorted(glob.glob(os.path.join(_blog_dir(lang), '*', 'index.html'))):
        slug = os.path.basename(os.path.dirname(path))
        with open(path, encoding='utf-8') as f:
            html = f.read()
        m = H1_RX.search(html)
        if not m:
            continue
        title = html_lib.unescape(TAG_RX.sub('', m.group(1))).strip()
        BLOG_POSTS[lang].append((path, slug, title, html))
        # Links inside the shop box this script adds don't count: the box follows the index, not the reverse.
        body = re.sub(r'<!--b3d-buybox-->.*?<!--/b3d-buybox-->', '', html, flags=re.S)
        counts = {}
        for pid in link_rx.findall(body):
            counts[pid] = counts.get(pid, 0) + 1
        for pid in headline_products(title):
            counts[pid] = counts.get(pid, 0) + 5     # the post is about it
        for pid, c in counts.items():
            BLOG_INDEX[lang].setdefault(pid, []).append((slug, title, c))


def headline_products(title):
    """Printers named in a headline, longest model name first so 'A1 mini' never also counts as 'A1'."""
    found, text = [], ' ' + title + ' '
    printers = sorted((p for p in _g('PRODUCTS') if is_printer(p)), key=lambda p: -len(model_token(p)))
    for p in printers:
        tok = model_token(p)
        rx = re.compile(r'(?<![A-Za-z0-9])' + re.escape(tok) + r'(?![A-Za-z0-9])', re.I)
        if tok and rx.search(text):
            found.append((rx.search(text).start(), p['id']))
            text = rx.sub(' ', text)
    return [pid for _, pid in sorted(found)]


def guides_for(p, lang, limit=6):
    """Posts about the product first; a post that links it only once fills in only when there are few."""
    rows = sorted(BLOG_INDEX.get(lang, {}).get(p['id'], []), key=lambda r: (-r[2], r[1]))
    strong = [r for r in rows if r[2] >= 2]
    return (strong if len(strong) >= 3 else rows)[:limit]


def blog_url(slug, lang):
    return ('/3d/ar' if lang == 'ar' else '/3d') + '/blog/' + slug + '/'


# ---------------------------------------------------------------- copy (EN / AR)

def tx(lang, en, ar):
    return ar if lang == 'ar' else en


def is_art(p):
    return p.get('category') == '3D Artwork'


def delivery_text(p, lang):
    if is_art(p):
        return _g('T')('js_shipping_desc', lang)
    return _g('T')('pfaq_delivery_a_printer' if is_printer(p) else 'pfaq_delivery_a_other', lang)


def short_desc(p, lang):
    return (_g('L')(p, 'shortDesc', lang) or '').strip().rstrip('.')


def short_desc_options(p, lang):
    """The one-liner whole, then shorter versions cut at a clause break (never mid-phrase)."""
    sd = short_desc(p, lang)
    out = [sd] if sd else []
    for sep in (' — ', ' – ', '; ', '، ', ', ', ' with ', ' مع ', ' that ', ' which '):
        head = sd.split(sep)[0].strip()
        if head and head != sd and len(head) >= 20 and head not in out:
            out.append(head)
    return out


def warranty_text(p, lang):
    cat = p.get('category')
    key = ('pfaq_warranty_a_printer' if cat == '3D Printers' else 'pfaq_warranty_a_filament' if cat == 'Filament'
           else 'pfaq_warranty_a_accessory' if cat == 'Accessories' else 'pfaq_warranty_a_other')
    return _g('T')(key, lang)


def payment_text(p, lang):
    if not is_printer(p):
        return ''
    return _g('T')('pfaq_bnpl_a_nopaylater' if p.get('noPayLater') else 'pfaq_bnpl_a_printer', lang)


def price_sentence(p, lang):
    """'2,670 SAR (Combo (printer + AMS lite))' style list of what each option costs."""
    vs = p.get('variants') or []
    if vs and not is_filament(p) and len({v['price'] for v in vs}) > 1:
        parts = [sar(v['price'], lang) + ' ' + tx(lang, 'for the ', 'لخيار ') + _g('L_variant')(v, lang) for v in vs]
        if len(parts) == 2:
            return parts[0] + tx(lang, ' and ', ' و') + parts[1]
        return tx(lang, ', ', '، ').join(parts)
    lo, hi = price_range(p)
    if lo != hi:
        return tx(lang, 'from ' + sar(lo, lang) + ' to ' + sar(hi, lang), 'من ' + sar(lo, lang) + ' إلى ' + sar(hi, lang))
    return sar(lo, lang)


def lead_text(p, lang):
    name = name_of(p, lang)
    pr = price_sentence(p, lang)
    if is_printer(p):
        bv = spec(p, r'^build volume$', lang)
        s = tx(lang,
               'Black Arrow 3D sells the ' + name + ' online in Saudi Arabia: ' + pr + ', VAT included, with delivery to every city in the Kingdom.',
               'تبيع Black Arrow 3D طابعة ' + name + ' أونلاين في السعودية: ' + pr + ' شامل ضريبة القيمة المضافة، مع التوصيل لكل مدن المملكة.')
        if bv:
            s += tx(lang, ' It prints parts up to ' + bv + '.', ' وتطبع قطعًا حتى ' + bv + '.')
        solo, combo = combo_pair(p)
        addon = combo_addon(combo.get('label')) if combo else ''
        if addon:
            s += tx(lang, ' The Combo adds the ' + addon + ' for multi-colour printing.',
                    ' وتضيف الباقة (Combo) وحدة ' + addon + ' للطباعة بعدة ألوان.')
        return s
    if is_filament(p):
        n = len(p.get('variants') or [])
        w = spec(p, r'^weight$', lang)
        s = tx(lang, 'The ' + name + ' costs ' + pr + ' per spool at Black Arrow 3D, VAT included',
               'سعر ' + name + ' لدى Black Arrow 3D هو ' + pr + ' للبكرة شامل ضريبة القيمة المضافة')
        if w:
            s += tx(lang, ' (' + w + ' of filament)', ' (' + w + ' من الفلمنت)')
        s += '.'
        if n > 1:
            s += tx(lang, ' Choose from ' + str(n) + ' options below; the stock shown is live.',
                    ' اختر من ' + str(n) + ' خيارات أدناه، وحالة التوفر محدّثة مباشرة.')
        return s
    if is_art(p):
        sd = short_desc(p, lang)
        s = (sd + '. ' if sd else '') + tx(lang, 'It costs ' + pr + ' at Black Arrow 3D, VAT included',
                                               'سعره لدى Black Arrow 3D ' + pr + ' شامل ضريبة القيمة المضافة')
        if 'in-house' in (p.get('description') or ''):
            s += tx(lang, ', and is designed and 3D printed in-house in Saudi Arabia', '، ونصممه ونطبعه بأنفسنا في السعودية')
        return s + '.'
    fits = spec(p, r'^compatib|^compatible printers$', lang)
    s = tx(lang, 'The ' + name + ' costs ' + pr + ' at Black Arrow 3D, VAT included, with delivery across Saudi Arabia.',
           'سعر ' + name + ' لدى Black Arrow 3D هو ' + pr + ' شامل ضريبة القيمة المضافة، مع التوصيل لكل مدن المملكة.')
    if fits:
        s += tx(lang, ' Fits: ' + fits + '.', ' متوافق مع: ' + fits + '.')
    return s


def buyer_faq(p, lang):
    """Questions Saudi buyers search for, answered from catalog data only."""
    name = name_of(p, lang)
    out = []
    out.append((tx(lang, 'How much is the ' + name + ' in Saudi Arabia?', 'كم سعر ' + name + ' في السعودية؟'),
                tx(lang, 'At Black Arrow 3D the ' + name + ' costs ' + price_sentence(p, lang) + ', VAT included. Prices on this page are updated every day.',
                   'سعر ' + name + ' لدى Black Arrow 3D هو ' + price_sentence(p, lang) + ' شامل ضريبة القيمة المضافة. ونحدّث الأسعار في هذه الصفحة يوميًا.')))
    out.append((tx(lang, 'Where can I buy the ' + name + ' in Saudi Arabia?', 'من أين أشتري ' + name + ' في السعودية؟'),
                tx(lang, 'Order it online from Black Arrow 3D (blackarrowksa.com/3d). We deliver to every city in Saudi Arabia, with free same-day delivery in Khobar, Dammam and Dhahran, and free self pickup.',
                   'اطلبه أونلاين من Black Arrow 3D (blackarrowksa.com/3d). نوصّل لكل مدن المملكة، مع توصيل مجاني في اليوم نفسه داخل الخبر والدمام والظهران، واستلام ذاتي مجاني.')))
    if is_printer(p):
        solo, combo = combo_pair(p)
        if solo and combo and combo['price'] != solo['price']:
            addon = combo_addon(combo.get('label'))
            items = _g('L')(p, 'inTheBoxCombo', lang) or []
            a = tx(lang, 'The Combo comes with ' + (('the ' + addon) if addon else 'an automatic material system') + ' for multi-colour printing',
                   'تأتي الباقة (Combo) مع ' + (('وحدة ' + addon) if addon else 'نظام تغذية متعدد الخيوط') + ' للطباعة بعدة ألوان')
            if items:
                a += tx(lang, ' (box adds: ' + ', '.join(items) + ')', ' (تضيف للعلبة: ' + '، '.join(items) + ')')
            diff = combo['price'] - solo['price']
            a += tx(lang, '. It costs ' + sar(diff, lang) + ' more: ' + sar(combo['price'], lang) + ' vs ' + sar(solo['price'], lang) + ' for the printer only.',
                    '. وتكلف ' + sar(diff, lang) + ' أكثر: ' + sar(combo['price'], lang) + ' مقابل ' + sar(solo['price'], lang) + ' للطابعة وحدها.')
            out.append((tx(lang, 'What is the difference between the ' + name + ' and the ' + name + ' Combo?',
                           'ما الفرق بين ' + name + ' وباقة ' + name + ' Combo؟'), a))
        mats = spec(p, r'^supported filament$', lang)
        if mats:
            pla = [x for x in _g('PRODUCTS') if is_filament(x) and 'PLA' in x['name'] and x.get('available') is not False]
            cheapest = min((price_of(x) for x in pla), default=None)
            a = tx(lang, 'The ' + name + ' supports ' + mats + '.', 'تدعم ' + name + ' خيوط: ' + mats + '.')
            if cheapest:
                a += tx(lang, ' Most people start with PLA; our 1 kg PLA spools start at ' + sar(cheapest, lang) + '.',
                        ' ويبدأ أغلب المستخدمين بخيوط PLA، وتبدأ بكرات PLA بوزن 1 كجم لدينا من ' + sar(cheapest, lang) + '.')
            out.append((tx(lang, 'Which filament can I use with the ' + name + '?', 'ما الخيوط (الفلمنت) المناسبة لطابعة ' + name + '؟'), a))
        pw = spec(p, r'^input power$|^power$', 'en')
        if pw and re.search(r'(100|110|200)\s*[-–]\s*240', pw) and '60' in pw:
            out.append((tx(lang, 'Does the ' + name + ' work on Saudi 220 V power?', 'هل تعمل ' + name + ' على كهرباء السعودية 220 فولت؟'),
                        tx(lang, 'Yes. Its power input is ' + pw + ', which covers the 220-230 V, 60 Hz mains used in Saudi Arabia.',
                           'نعم. مدخل الطاقة فيها ' + spec(p, r'^input power$|^power$', lang) + '، وهذا يغطي كهرباء السعودية 220-230 فولت و60 هرتز.')))
    elif is_filament(p):
        dia = spec(p, r'diameter', 'en')
        if '1.75' in dia:
            out.append((tx(lang, 'Which 3D printers can use the ' + name + '?', 'ما الطابعات التي تستخدم ' + name + '؟'),
                        tx(lang, 'It is 1.75 mm filament, the size used by most desktop FDM printers, including the Bambu Lab, Creality, Elegoo, Anycubic, Snapmaker and Flashforge printers in our shop.',
                           'قطره 1.75 مم، وهو القطر الذي تستخدمه أغلب طابعات FDM المكتبية، ومنها طابعات بامبو لاب وكرياليتي وإليجو وأنيكيوبك وسنابميكر وفلاش فورج المتوفرة في متجرنا.')))
        noz, bed = spec(p, r'^nozzle temp', lang), spec(p, r'^bed temp', lang)
        if noz:
            out.append((tx(lang, 'What temperature should I print the ' + name + ' at?', 'ما درجة حرارة طباعة ' + name + '؟'),
                        tx(lang, 'Nozzle: ' + noz + (('. Bed: ' + bed) if bed else '') + '. Start in the middle of the range and adjust after a test print.',
                           'الفوهة: ' + noz + (('. السرير: ' + bed) if bed else '') + '. ابدأ من منتصف المدى، ثم عدّل بعد طباعة تجريبية.')))
    elif is_art(p):
        mat, fin = spec(p, r'^material$', lang), spec(p, r'^finish$', lang)
        if mat:
            out.append((tx(lang, 'What is the ' + name + ' made of?', 'من أي مادة ' + name + '؟'),
                        tx(lang, 'It is 3D printed in ' + mat + (' (' + fin + ')' if fin else '') + '.',
                           'مطبوع بتقنية ثلاثية الأبعاد من ' + mat + (' (' + fin + ')' if fin else '') + '.')))
        fits = spec(p, r'^compatib', lang)
        if fits:
            out.append((tx(lang, 'What does the ' + name + ' fit?', 'ما الذي يناسبه ' + name + '؟'),
                        tx(lang, 'It is made for: ' + fits + '.', 'مصمم لـ: ' + fits + '.')))
        out.append((tx(lang, 'Can I order a custom design, colour or size?', 'هل يمكنني طلب تصميم أو لون أو مقاس مخصص؟'),
                    tx(lang, 'Yes. We design and 3D print custom pieces: send your idea or a reference photo through our quote page or on WhatsApp and we will price it.',
                       'نعم. نصمم ونطبع قطعًا مخصصة: أرسل فكرتك أو صورة مرجعية عبر صفحة عرض السعر أو واتساب وسنرسل لك السعر.')))
    else:
        fits = spec(p, r'^compatib|^compatible printers$', lang)
        if fits:
            out.append((tx(lang, 'Which printers does the ' + name + ' fit?', 'ما الطابعات المتوافقة مع ' + name + '؟'),
                        tx(lang, 'It fits: ' + fits + '. Not sure? Send us your printer model on WhatsApp and we will check.',
                           'متوافق مع: ' + fits + '. غير متأكد؟ أرسل لنا موديل طابعتك على واتساب وسنتحقق لك.')))
    return out


# ---------------------------------------------------------------- comparison

def compare_columns(kind, lang):
    if kind == 'printer':
        return [(tx(lang, 'Build volume', 'حجم الطباعة'), r'^build volume$'),
                (tx(lang, 'Max speed', 'أقصى سرعة'), r'^max speed|^print speed$'),
                (tx(lang, 'Multi-colour', 'تعدد الألوان'), r'^multi-colou?r printing$|^tool system$|^toolheads$'),
                (tx(lang, 'Materials', 'الخامات'), r'^supported filament$')]
    return [(tx(lang, 'Material', 'الخامة'), r'^material$'),
            (tx(lang, 'Weight', 'الوزن'), r'^weight$'),
            (tx(lang, 'Nozzle temp.', 'حرارة الفوهة'), r'^nozzle temp')]


def compare_table(rows, lang, kind, current=None):
    cols = compare_columns(kind, lang)
    head = ('<tr><th scope="col">' + tx(lang, 'Product', 'المنتج') + '</th><th scope="col">' + tx(lang, 'Price', 'السعر') + '</th>'
            + ''.join('<th scope="col">' + esc(c[0]) + '</th>' for c in cols)
            + '<th scope="col">' + tx(lang, 'Stock', 'التوفر') + '</th></tr>')
    body = ''
    for q in rows:
        lo, hi = price_range(q)
        price = (tx(lang, 'from ', 'من ') if lo != hi else '') + sar(lo, lang)
        cur = current is not None and q['id'] == current['id']
        cell_name = (esc(name_of(q, lang)) if cur
                     else '<a href="' + _g('product_url')(q, lang) + '">' + esc(name_of(q, lang)) + '</a>')
        body += ('<tr' + (' class="is-current"' if cur else '') + '><th scope="row">' + cell_name + '</th><td>' + price + '</td>'
                 + ''.join('<td>' + (esc(spec(q, c[1], lang) or fallback_cell(q, c[0], lang)) or '—') + '</td>' for c in cols)
                 + '<td>' + stock_span(q, None, lang) + '</td></tr>')
    return '<div class="b3d-pg__scroll"><table class="b3d-pg__table b3d-pg__table--wide"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>'


def neighbours(p, n=3):
    pool = [q for q in _g('PRODUCTS') if q['id'] != p['id'] and q.get('category') == p.get('category')]
    if is_filament(p):
        mat = spec(p, r'^material$') or ('PLA' if 'PLA' in p['name'] else 'PETG' if 'PETG' in p['name'] else '')
        same = [q for q in pool if mat and mat.split()[0] in q['name']]
        pool = same + [q for q in pool if q not in same]
    me = price_of(p) or 0
    pool.sort(key=lambda q: (stock_state(q) == 'out', abs((price_of(q) or 0) - me) if not is_filament(p) else 0))
    pick = pool[:n]
    return sorted([p] + pick, key=lambda q: price_of(q) or 0)


# ---------------------------------------------------------------- product page block

PG_CSS = (
    '<style>.b3d-pg{margin:48px 0 8px;display:grid;gap:14px;max-width:980px}'
    '.b3d-pg h2{margin:26px 0 4px;font-size:1.35rem;line-height:1.3;text-wrap:balance}'
    '.b3d-pg h2:first-of-type{margin-top:0}'
    '.b3d-pg p{margin:0;line-height:1.75;max-width:72ch}'
    '.b3d-pg__scroll{overflow-x:auto;border:1px solid #eadfc8;border-radius:14px;background:#fff}'
    '.b3d-pg__table{width:100%;border-collapse:collapse;font-size:.92rem;font-variant-numeric:tabular-nums}'
    '.b3d-pg__table th,.b3d-pg__table td{padding:11px 14px;text-align:start;border-bottom:1px solid #f0e8d8;vertical-align:top}'
    '.b3d-pg__table thead th{background:#fbf6ec;font-size:.78rem;letter-spacing:.04em;text-transform:uppercase;color:#6b5d45}'
    '.b3d-pg__table--wide{min-width:760px}'
    '.b3d-pg__table tbody tr:last-child>*{border-bottom:0}'
    '.b3d-pg__table tbody th{font-weight:700}'
    '.b3d-pg__table tr.is-current>*{background:#fff7e6}'
    '.b3d-pg__table a{text-decoration:underline;text-underline-offset:3px}'
    '.b3d-pg__st{display:inline-block;font-weight:700;font-size:.82rem;padding:2px 9px;border-radius:999px;background:#ecf7f1;color:#0b7a55!important;white-space:nowrap}'
    '.b3d-pg__st[data-stock=out]{background:#f6eeee;color:#9b2c2c!important}'
    '.b3d-pg__st[data-stock=pre],.b3d-pg__st[data-stock=soon]{background:#fff4dc;color:#8a5a00!important}'
    '.b3d-pg__facts{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}'
    '.b3d-pg__facts li{background:#fff;border:1px solid #eadfc8;border-radius:12px;padding:12px 14px;line-height:1.6;font-size:.92rem}'
    '.b3d-pg__facts strong{display:block;margin-bottom:2px}.b3d-pg__facts a{color:#b45309!important;font-weight:700;text-decoration:underline;text-underline-offset:3px}.b3d-pg__more{display:block;margin-top:6px}'
    '.b3d-pg__guides{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}'
    '.b3d-pg__guides a{display:block;height:100%;box-sizing:border-box;padding:12px 16px;border:1px solid #eadfc8;border-radius:12px;background:#fff;font-weight:700;text-decoration:none!important}'
    '.b3d-pg__guides a:hover,.b3d-pg__guides a:focus-visible{border-color:#f0a500;color:#b45309!important}'
    '.b3d-pg details{border:1px solid #eadfc8;border-radius:12px;background:#fff;padding:0 16px}'
    '.b3d-pg summary{cursor:pointer;padding:14px 0;font-weight:700}'
    '.b3d-pg details p{margin:0 0 14px}</style>'
)


def product_block(p, lang):
    name = name_of(p, lang)
    T = _g('T')
    out = ['<section class="b3d-pg" aria-label="' + esc(tx(lang, 'Buying guide', 'دليل الشراء')) + '">', PG_CSS]
    out.append('<h2>' + esc(tx(lang, ('Order the ' if is_art(p) else 'Buy the ') + name + ' in Saudi Arabia',
                               ('اطلب ' if is_art(p) else 'شراء ') + name + ' في السعودية')) + '</h2>')
    out.append('<p>' + esc(lead_text(p, lang)) + '</p>')
    vs = p.get('variants') or []
    rows = ([(_g('L_variant')(v, lang) or name, v.get('price'), v) for v in vs] if vs else [(name, price_of(p), None)])
    out.append('<div class="b3d-pg__scroll"><table class="b3d-pg__table"><thead><tr><th scope="col">'
               + tx(lang, 'Option', 'الخيار') + '</th><th scope="col">' + tx(lang, 'Price (VAT included)', 'السعر (شامل الضريبة)')
               + '</th><th scope="col">' + tx(lang, 'Stock', 'التوفر') + '</th></tr></thead><tbody>'
               + ''.join('<tr><th scope="row">' + esc(lbl) + '</th><td>' + (sar(pr, lang) if isinstance(pr, (int, float)) else '—')
                         + '</td><td>' + stock_span(p, v, lang) + '</td></tr>' for lbl, pr, v in rows)
               + '</tbody></table></div>')
    base = '/3d/ar' if lang == 'ar' else '/3d'
    facts = [(tx(lang, 'Delivery', 'التوصيل'), delivery_text(p, lang), ' <a href="' + base + '/shipping/">' + tx(lang, 'Shipping Policy', 'سياسة الشحن') + '</a>')]
    if not is_art(p):
        facts.append((tx(lang, 'Warranty', 'الضمان'), warranty_text(p, lang),
                      ' <a href="' + base + '/warranty/">' + tx(lang, 'How warranty claims work', 'كيف تعمل مطالبات الضمان') + '</a>'))
    if is_printer(p):
        facts.append((tx(lang, 'Returns', 'الإرجاع'),
                      tx(lang, 'Unused, with the seal unopened: return or exchange within 7 days. Defective, wrong or damaged on arrival: tell us within 3 days.',
                         'غير المستخدمة والختم غير مفتوح: إرجاع أو استبدال خلال 7 أيام. وإذا وصلت معيبة أو خاطئة أو تالفة: أبلغنا خلال 3 أيام.'),
                      ' <a href="/3d/returns/">' + tx(lang, 'Return & Exchange Policy', 'سياسة الاسترجاع والاستبدال') + '</a>'))
    pay = payment_text(p, lang)
    if pay:
        facts.append((tx(lang, 'Instalments', 'التقسيط'), pay, ''))
    if not is_art(p):
        facts.append((tx(lang, 'Sold by', 'البائع'),
                      tx(lang, 'Black Arrow 3D, run by Black Arrow Venture (CR 7054542985) and shipped from Dammam. Help in Arabic and English before and after you buy.',
                         'Black Arrow 3D، تديرها شركة Black Arrow Venture (سجل تجاري 7054542985) ويُشحن الطلب من الدمام. مساعدة بالعربية والإنجليزية قبل الشراء وبعده.'),
                      ' <a href="' + base + '/about/">' + tx(lang, 'About us', 'من نحن') + '</a> · <a href="' + base + '/reviews/">' + tx(lang, 'Customer reviews', 'آراء العملاء') + '</a>'))
    out.append('<ul class="b3d-pg__facts">' + ''.join('<li><strong>' + esc(a) + '</strong>' + esc(b) + ('<span class="b3d-pg__more">' + extra.strip() + '</span>' if extra else '') + '</li>' for a, b, extra in facts) + '</ul>')

    # Hand-written buyer advice (Bambu Lab products, scripts/bambu_editorial.py).
    byid = {q['id']: q for q in _g('PRODUCTS')}
    out.append(bambu_editorial.block(
        p['id'], lang, name, tx, esc,
        lambda pid, lg: _g('product_url')(byid[pid], lg),
        lambda pid, lg: (name_of(byid[pid], lg) if pid in byid and byid[pid].get('available') is not False else None)))

    if is_printer(p) or is_filament(p):
        rows = neighbours(p)
        if len(rows) > 1:
            out.append('<h2>' + esc(tx(lang, 'How the ' + name + ' compares', 'مقارنة ' + name + ' بالبدائل')) + '</h2>')
            out.append('<p>' + esc(tx(lang, 'The ' + name + ' next to the closest ' + ('printers' if is_printer(p) else 'filaments') + ' in our shop. Prices include VAT; stock is live.',
                                      name + ' مقارنةً بأقرب ' + ('الطابعات' if is_printer(p) else 'الخيوط') + ' في متجرنا. الأسعار شاملة الضريبة، وحالة التوفر مباشرة.')) + '</p>')
            out.append(compare_table(rows, lang, 'printer' if is_printer(p) else 'filament', current=p))

    guides = guides_for(p, lang)
    if guides:
        out.append('<h2>' + esc(tx(lang, ('Gift ideas and guides with the ' if is_art(p) else 'Guides and reviews for the ') + name,
                                   ('أفكار هدايا وأدلة تضم ' if is_art(p) else 'أدلة ومراجعات ') + name)) + '</h2>')
        out.append('<ul class="b3d-pg__guides">' + ''.join('<li><a href="' + blog_url(s, lang) + '">' + esc(t) + '</a></li>' for s, t, _ in guides) + '</ul>')

    faq = buyer_faq(p, lang)
    if faq:
        out.append('<h2>' + esc(tx(lang, name + ': questions from buyers in Saudi Arabia', name + ': أسئلة المشترين في السعودية')) + '</h2>')
        out.append(''.join('<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>' for q, a in faq))
    out.append('</section>')
    return ''.join(out)


def visible_faq(p, lang):
    """Every Q&A a product page shows: its own, the store's (same rules as product_faq_html), and buyer_faq."""
    T = _g('T')
    own = [tuple(x) for x in (_g('L')(p, 'faq', lang) or [])]
    printer = is_printer(p)
    cat = p.get('category')
    store = [(T('pfaq_warranty_q', lang), warranty_text(p, lang))]
    if cat != '3D Artwork':
        store.append((T('pfaq_delivery_q', lang), delivery_text(p, lang)))
    if printer:
        store.append((T('pfaq_bnpl_q', lang), payment_text(p, lang)))
    return own + store + buyer_faq(p, lang)


def product_jsonld(p, lang, product_ld):
    """Adds spec rows to the Product JSON-LD and returns the FAQPage script for the page."""
    props = [{'@type': 'PropertyValue', 'name': str(r[0]), 'value': str(r[1])} for r in _g('L_specs')(p, lang) if r and len(r) > 1]
    if props:
        product_ld['additionalProperty'] = props
    product_ld['category'] = p.get('category')
    # Who sells it, and the facts AI answers and Google read (14 Dec 2026, trusted-supplier plan).
    offer = product_ld.get('offers')
    if isinstance(offer, dict):
        offer['seller'] = {'@type': 'OnlineStore', '@id': 'https://www.blackarrowksa.com/3d/#store', 'name': 'Black Arrow 3D',
                           'url': 'https://www.blackarrowksa.com/3d/'}
        if is_printer(p):
            offer['warranty'] = {'@type': 'WarrantyPromise',
                                 'durationOfWarranty': {'@type': 'QuantitativeValue', 'value': 1, 'unitCode': 'ANN'},
                                 'description': tx(lang, '1-year manufacturer warranty against manufacturing defects. Claims handled by Black Arrow 3D: https://www.blackarrowksa.com/3d/warranty/',
                                                   'ضمان الشركة المصنّعة لمدة سنة على عيوب التصنيع، وتتولى Black Arrow 3D المطالبة: https://www.blackarrowksa.com/3d/ar/warranty/')}
    if is_filament(p):
        mat = spec(p, r'^material$')
        if not mat:
            m = MATERIAL_RX.search(p.get('name') or '')
            mat = m.group(1) if m else ''
        if mat:
            product_ld['material'] = mat
        if re.search(r'1\s?kg', (p.get('name') or '') + ' ' + (p.get('id') or '') + ' ' + json.dumps(p.get('specs') or ''), re.I):
            product_ld['weight'] = {'@type': 'QuantitativeValue', 'value': 1, 'unitCode': 'KGM'}
        colours = [_g('L_variant')(v, lang) for v in (p.get('variants') or []) if v.get('label')]
        if colours:
            product_ld['color'] = ', '.join(colours)
    compat = p.get('compatibility_ar' if lang == 'ar' else 'compatibility') or p.get('compatibility') or []
    if p.get('category') == 'Accessories' and compat:
        names = {(q.get('name') or '').lower(): q for q in _g('PRODUCTS')}
        fits = []
        for c in compat:
            q = names.get(str(c).lower()) or next((x for n, x in names.items() if n.startswith(str(c).lower() + ' ')), None)
            item = {'@type': 'Product', 'name': str(c)}
            if q and q.get('category') == '3D Printers':
                item['url'] = 'https://www.blackarrowksa.com' + _g('product_url')(q, lang)
            fits.append(item)
        product_ld['isAccessoryOrSparePartFor'] = fits
    faq = visible_faq(p, lang)
    if not faq:
        return ''
    return ('  <script type="application/ld+json">' + json.dumps({
        '@context': 'https://schema.org', '@type': 'FAQPage',
        'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq],
    }, ensure_ascii=False) + '</script>\n')


def ar_colours(n):
    return 'لونان' if n == 2 else (str(n) + ' ألوان' if n <= 10 else str(n) + ' لونًا')


def meta_hook(p, lang):
    """The detail after price in a meta description: printer size + speed, filament colours + temperature,
    or the product's own one-line summary."""
    if is_filament(p):
        cols = {re.sub(r'\s*[—-]\s*Refill$', '', v.get('label') or '') for v in p.get('variants') or []} - {''}
        noz = spec(p, r'^nozzle temp', lang)
        bits = [tx(lang, '1.75 mm', 'قطر 1.75 مم')]
        if len(cols) > 1:
            bits.append(tx(lang, str(len(cols)) + ' colours', ar_colours(len(cols))))
        if noz:
            bits.append(tx(lang, 'prints at ' + noz, 'حرارة ' + noz))
        fits = tx(lang, (str(len(cols)) + ' colours, ' if len(cols) > 1 else '') + 'fits any 1.75 mm 3D printer',
                  (ar_colours(len(cols)) + '، ' if len(cols) > 1 else '') + 'يناسب أي طابعة بقطر 1.75 مم')
        return '\n'.join([tx(lang, ', ', '، ').join(bits), fits] + short_desc_options(p, lang))  # colours/temps first, then the product's own line
    if not is_printer(p):
        return '\n'.join(short_desc_options(p, lang))  # the generator takes the longest that fits
    bv = spec(p, r'^build volume$', lang)
    bv = re.sub(r'\s*\(.*?\)', '', bv)
    sp = spec(p, r'^max speed$', lang)
    if not bv:
        return ''
    return tx(lang, bv + ' build volume' + (', up to ' + sp if sp else ''),
              'حجم طباعة ' + bv + ('، وسرعة حتى ' + sp if sp else ''))


# ---------------------------------------------------------------- blog shop box

BUYBOX_RX = re.compile(r'\n?[ \t]*<!--b3d-buybox-->.*?<!--/b3d-buybox-->', re.S)
LEAD_RX = re.compile(r'(<p class="b3d-article__lead">.*?</p>)', re.S)
BUYBOX_CSS = (
    '<style>.b3d-buybox{margin:22px 0 26px;border:1px solid #eadfc8;border-radius:16px;background:#fffaf0;padding:14px 16px}'
    '.b3d-buybox__t{margin:0 0 10px!important;font-size:.78rem!important;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#8a5a00!important}'
    '.b3d-buybox ul{list-style:none;margin:0!important;padding:0!important;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}'
    '.b3d-buybox li{margin:0!important;padding:0!important}'
    '.b3d-buybox li::before{content:none!important}'
    '.b3d-buybox a{display:flex;gap:12px;align-items:center;height:100%;box-sizing:border-box;padding:10px;border:1px solid #eadfc8;border-radius:12px;background:#fff;text-decoration:none!important}'
    '.b3d-buybox a:hover,.b3d-buybox a:focus-visible{border-color:#f0a500}'
    '.b3d-buybox img{width:56px;height:56px;object-fit:contain;flex:none;border-radius:8px;background:#f5f4f0}'
    '.b3d-buybox b{display:block;font-size:.92rem;line-height:1.3}'
    '.b3d-buybox small{display:block;margin-top:3px;font-size:.85rem;font-variant-numeric:tabular-nums}'
    '.b3d-pg__st{display:inline-block;font-weight:700;font-size:.78rem;padding:1px 8px;border-radius:999px;background:#ecf7f1;color:#0b7a55!important;margin-inline-start:6px}'
    '.b3d-pg__st[data-stock=out]{background:#f6eeee;color:#9b2c2c!important}'
    '.b3d-pg__st[data-stock=pre],.b3d-pg__st[data-stock=soon]{background:#fff4dc;color:#8a5a00!important}</style>'
)


def _buybox_products(title, html, lang):
    by_id = {q['id']: q for q in _g('PRODUCTS')}
    prefix = '/3d/ar/product/' if lang == 'ar' else '/3d/product/'
    body = BUYBOX_RX.sub('', html)
    counts, order = {}, []
    for pid in re.findall(r'href="' + re.escape(prefix) + r'([a-z0-9-]+)/"', body):
        if pid not in counts:
            order.append(pid)
        counts[pid] = counts.get(pid, 0) + 1
    picks = [pid for pid in headline_products(title) if pid in by_id]
    picks += [pid for pid in sorted(order, key=lambda x: (-counts[x], order.index(x))) if pid not in picks]
    return [by_id[x] for x in picks if x in by_id and by_id[x].get('category') != '3D Artwork'][:4]


def buybox_html(prods, lang):
    small = _g('small_img')
    sizes = _g('IMG_SIZES')
    items = ''
    for q in prods:
        img = _g('primary_image')(q)
        thumb = small(img, 160) if img in sizes else img
        lo, hi = price_range(q)
        price = (tx(lang, 'from ', 'من ') if lo != hi else '') + sar(lo, lang)
        items += ('<li><a href="' + _g('product_url')(q, lang) + '">'
                  + ('<img src="' + thumb + '" alt="" width="56" height="56" loading="lazy" decoding="async">' if img else '')
                  + '<span><b>' + esc(name_of(q, lang)) + '</b><small>' + price + stock_span(q, None, lang) + '</small></span></a></li>')
    return ('<!--b3d-buybox-->' + BUYBOX_CSS + '<aside class="b3d-buybox" aria-label="' + esc(tx(lang, 'Shop this guide', 'منتجات هذا الدليل')) + '">'
            + '<p class="b3d-buybox__t">' + esc(tx(lang, 'Shop this guide · prices incl. VAT', 'منتجات هذا الدليل · الأسعار شاملة الضريبة')) + '</p>'
            + '<ul>' + items + '</ul></aside><!--/b3d-buybox-->')


def refresh_blog_buyboxes():
    n = 0
    for lang in ('en', 'ar'):
        for path, slug, title, html in BLOG_POSTS.get(lang, []):
            if slug == 'index.html':
                continue
            clean = BUYBOX_RX.sub('', html)
            prods = _buybox_products(title, clean, lang)
            if prods and LEAD_RX.search(clean):
                new = LEAD_RX.sub(lambda m: m.group(1) + '\n          ' + buybox_html(prods, lang), clean, count=1)
            else:
                new = clean
            if new != html:
                _g('write')(path, new)
            n += 1 if prods else 0
    return n


# ---------------------------------------------------------------- category / brand pages

def printers_compare_html(printers, lang, brand=None):
    printers = sorted(printers, key=lambda q: price_of(q) or 0)
    if len(printers) < 2:
        return ''
    title = (tx(lang, 'Every ' + brand + ' printer compared', 'مقارنة كل طابعات ' + ('بامبو لاب' if brand == 'Bambu Lab' else brand)) if brand
             else tx(lang, 'Every 3D printer we sell, compared', 'مقارنة كل الطابعات ثلاثية الأبعاد لدينا'))
    lo, hi = price_of(printers[0]), price_of(printers[-1])
    note = tx(lang, str(len(printers)) + ' printers from ' + sar(lo, lang) + ' (' + name_of(printers[0], lang) + ') to ' + sar(hi, lang)
              + ' (' + name_of(printers[-1], lang) + '), sorted by price. Prices include VAT; stock is live.',
              str(len(printers)) + ' طابعة من ' + sar(lo, lang) + ' (' + name_of(printers[0], lang) + ') إلى ' + sar(hi, lang)
              + ' (' + name_of(printers[-1], lang) + ')، مرتبة حسب السعر. الأسعار شاملة الضريبة، وحالة التوفر مباشرة.')
    return (PG_CSS + '<section class="b3d-pg" style="margin-top:36px">'
            + '<h2>' + esc(title) + '</h2><p>' + esc(note) + '</p>' + compare_table(printers, lang, 'printer') + '</section>')


BRAND_AR = {'Bambu Lab': 'بامبو لاب', 'Flashforge': 'فلاش فورج Flashforge', 'KINGROON': 'كينغرون KINGROON'}


def filament_brand_faq(brand, prods, lang):
    """Buyer FAQ for a filament-only brand page (eSUN, KINGROON): prices, stock, compatibility, delivery."""
    fil = sorted([q for q in prods if q.get('category') == 'Filament' and price_of(q)], key=lambda q: price_of(q) or 0)
    if not fil:
        return []
    bname = tx(lang, brand, BRAND_AR.get(brand, brand))
    T = _g('T')
    sep = tx(lang, ', ', '، ')
    instock = [name_of(q, lang) for q in fil if any_in_stock(q)]
    lo, hi = fil[0], fil[-1]
    faq = [
        (tx(lang, 'How much is ' + bname + ' filament in Saudi Arabia?', 'كم سعر فلمنت ' + bname + ' في السعودية؟'),
         tx(lang, 'At Black Arrow 3D, ' + bname + ' 1 kg spools cost from ' + sar(price_of(lo), lang) + ' to ' + sar(price_of(hi), lang)
            + ', VAT included. Each product page shows the price of every colour.',
            'لدى Black Arrow 3D تبدأ أسعار بكرات ' + bname + ' بوزن 1 كجم من ' + sar(price_of(lo), lang) + ' إلى ' + sar(price_of(hi), lang)
            + ' شامل الضريبة، وتعرض صفحة كل منتج سعر كل لون.')),
    ]
    if instock:
        faq.append((tx(lang, 'Which ' + bname + ' filaments are in stock?', 'ما أنواع فلمنت ' + bname + ' المتوفرة حاليًا؟'),
                    tx(lang, 'In stock now: ' + sep.join(instock) + '. Stock is updated every day.',
                       'المتوفر الآن: ' + sep.join(instock) + '. ونحدّث المخزون يوميًا.')))
    faq += [
        (tx(lang, 'Does ' + bname + ' filament work with Bambu Lab printers?', 'هل يعمل فلمنت ' + bname + ' مع طابعات بامبو لاب؟'),
         tx(lang, 'Yes. ' + bname + ' filament is 1.75 mm, the size Bambu Lab, Creality, Elegoo, Anycubic and Flashforge printers use. Load it in an AMS unit or on the spool holder and pick the matching generic material profile in the slicer. The spools have no Bambu RFID tag, so set the colour and material by hand.',
            'نعم. قطر فلمنت ' + bname + ' هو 1.75 مم، وهو المقاس الذي تستخدمه طابعات بامبو لاب وCreality وElegoo وAnycubic وFlashforge. ركّب البكرة في وحدة AMS أو على حامل البكرة واختر ملف الخامة العام المناسب في برنامج التقطيع. لا تحمل البكرات شريحة RFID الخاصة ببامبو لاب، لذا حدّد اللون والخامة يدويًا.')),
        (tx(lang, 'Do you deliver ' + bname + ' filament across Saudi Arabia?', 'هل توصلون فلمنت ' + bname + ' لكل مدن السعودية؟'),
         T('pfaq_delivery_a_other', lang)),
    ]
    return faq


def brand_faq(brand, prods, lang):
    printers = sorted([q for q in prods if is_printer(q)], key=lambda q: price_of(q) or 0)
    if not printers:
        return filament_brand_faq(brand, prods, lang)
    bname = tx(lang, brand, BRAND_AR.get(brand, brand))
    T = _g('T')
    instock = [name_of(q, lang) for q in printers if any_in_stock(q)]
    pre = [name_of(q, lang) for q in printers if stock_state(q) == 'pre']
    sep = tx(lang, ', ', '، ')
    lo, hi = printers[0], printers[-1]
    faq = [
        (tx(lang, 'How much do ' + bname + ' 3D printers cost in Saudi Arabia?', 'كم أسعار طابعات ' + bname + ' في السعودية؟'),
         tx(lang, 'At Black Arrow 3D, ' + bname + ' printers range from ' + sar(price_of(lo), lang) + ' for the ' + name_of(lo, lang) + ' to '
            + sar(price_of(hi), lang) + ' for the ' + name_of(hi, lang) + ', VAT included. The table above lists every model with its price.',
            'لدى Black Arrow 3D تتراوح أسعار طابعات ' + bname + ' من ' + sar(price_of(lo), lang) + ' لطابعة ' + name_of(lo, lang) + ' إلى '
            + sar(price_of(hi), lang) + ' لطابعة ' + name_of(hi, lang) + ' شامل الضريبة. ويعرض الجدول أعلاه كل موديل وسعره.')),
    ]
    if instock:
        faq.append((tx(lang, 'Which ' + bname + ' printers are in stock in Saudi Arabia?', 'ما طابعات ' + bname + ' المتوفرة حاليًا في السعودية؟'),
                    tx(lang, 'In stock now: ' + sep.join(instock) + '.' + ((' Available to pre-order: ' + sep.join(pre) + '.') if pre else '') + ' Stock is updated every day.',
                       'المتوفر الآن: ' + sep.join(instock) + '.' + ((' ومتاح للطلب المسبق: ' + sep.join(pre) + '.') if pre else '') + ' ونحدّث المخزون يوميًا.')))
    faq += [
        (tx(lang, 'Do ' + bname + ' printers from Black Arrow 3D have a warranty?', 'هل تشمل طابعات ' + bname + ' من Black Arrow 3D ضمانًا؟'),
         T('pfaq_warranty_a_printer', lang)),
        (tx(lang, 'Do you deliver ' + bname + ' printers across Saudi Arabia?', 'هل توصلون طابعات ' + bname + ' لكل مدن السعودية؟'),
         T('pfaq_delivery_a_printer', lang)),
        (tx(lang, 'Can I buy a ' + bname + ' printer in instalments?', 'هل يمكنني شراء طابعة ' + bname + ' بالتقسيط؟'),
         T('pfaq_bnpl_a_printer', lang) + (tx(lang, ' Not available for: ', ' غير متاح لـ: ') + sep.join(name_of(q, lang) for q in printers if q.get('noPayLater')) + '.'
                                         if any(q.get('noPayLater') for q in printers) else '')),
    ]
    return faq


def brand_faq_html(brand, faq, lang):
    if not faq:
        return ''
    bname = tx(lang, brand, BRAND_AR.get(brand, brand))
    return ('<section class="b3d-pg"><h2>' + esc(tx(lang, 'Questions about buying ' + bname + ' in Saudi Arabia', 'أسئلة عن شراء ' + bname + ' في السعودية')) + '</h2>'
            + ''.join('<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>' for q, a in faq) + '</section>')
