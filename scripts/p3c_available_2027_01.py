"""P3C is now available (2 Jan 2027): pre-order, "pay half to reserve" and "delivery by 7 January"
wording removed everywhere on the 3D shop (EN + AR), catalog flags switched to in stock.
Re-runnable: every change is a plain (old, new) swap or an idempotent catalog edit.
Home slide CTA for the P3C changed by hand in 3d/index.html + 3d/ar/index.html (slide_cta_preorder -> slide_cta).

Run, then: generate_3d_static.py, build_merchant_feed.py, add_blog_faq_schema.py,
seo_meta_overrides.py, minify_assets.js, update_sitemap_3d.py.
"""
import io
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DELIVERY_EN = ('It is available now and ships from Dammam. Orders placed before 4 pm (Saudi time), Sunday to '
               'Thursday, ship the same day. Delivery takes 2 to 6 business days across Saudi Arabia, or the same '
               'day in Khobar, Dammam and Dhahran, and delivery is free on every 3D printer.')
DELIVERY_AR = ('متوفرة الآن وتُشحن من الدمام. الطلبات قبل الساعة 4 عصرًا (بتوقيت السعودية) من الأحد إلى الخميس '
               'تُشحن في اليوم نفسه، ويصل التوصيل خلال 2 إلى 6 أيام عمل لجميع مناطق السعودية، أو في اليوم نفسه '
               'داخل الخبر والدمام والظهران، والتوصيل مجاني لكل طابعة ثلاثية الأبعاد.')

REPL = [
    # Announcement bar + hero slide
    ('New, pre-order now: Bambu Lab P3C Combo, the H3C tool changer at half the price, 8,299 SAR, pay half to reserve, delivery by 7 January',
     'Now available: Bambu Lab P3C Combo, the H3C tool changer at half the price, 8,299 SAR'),
    ('جديد، اطلبها الآن مسبقًا: بامبو لاب P3C كومبو، تقنية تغيير الأدوات من H3C بنصف السعر، 8,299 ريال، ادفع النصف للحجز، والتسليم بحلول 7 يناير',
     'متوفرة الآن: بامبو لاب P3C كومبو، تقنية تغيير الأدوات من H3C بنصف السعر، 8,299 ريال'),
    ('Pre-order Bambu Lab P3C, 8,299 SAR', 'Now available: Bambu Lab P3C, 8,299 SAR'),
    ('اطلب مسبقًا Bambu Lab P3C بـ8,299 ريالًا', 'متوفرة الآن: Bambu Lab P3C بـ8,299 ريالًا'),
    ('Pay half to reserve · delivery by 7 January', 'Now available · free delivery'),
    ('ادفع النصف للحجز · التسليم بحلول 7 يناير', 'متوفرة الآن · توصيل مجاني'),
    # Product page (catalog copy)
    ('When will my pre-order arrive?', 'When will it arrive?'),
    ('متى يصل طلبي المسبق؟', 'متى تصل؟'),
    ('Delivery is expected by 7 January 2027. Pay half by bank transfer to reserve and the rest before delivery, and we confirm the exact date with you on WhatsApp. Bambu Lab ships the printer and the AMS 3P in separate boxes, so they can arrive on different days.',
     DELIVERY_EN),
    ('التسليم المتوقع بحلول 7 يناير 2027. ادفع النصف بالتحويل البنكي للحجز والباقي قبل التسليم، ونؤكد معك الموعد الدقيق عبر واتساب. تشحن بامبو لاب الطابعة ووحدة AMS 3P في صندوقين منفصلين، لذا قد يصلان في يومين مختلفين.',
     DELIVERY_AR),
    ('the built-in AMS 3P. Pre-order now.', 'the built-in AMS 3P. Available now.'),
    ('ووحدة AMS 3P مدمجة. متاحة للطلب المسبق.', 'ووحدة AMS 3P مدمجة. متوفرة الآن.'),
    ('Pre-order now from Black Arrow 3D with delivery across Saudi Arabia.',
     'Available now from Black Arrow 3D with delivery across Saudi Arabia.'),
    ('اطلبها الآن مسبقًا من Black Arrow 3D مع التوصيل لجميع مناطق السعودية.',
     'متوفرة الآن لدى Black Arrow 3D مع التوصيل لجميع مناطق السعودية.'),
    ('Bambu Lab P3C Combo in Saudi Arabia (Pre-Order)', 'Bambu Lab P3C Combo in Saudi Arabia (Available Now)'),
    ('Pre-order the Bambu Lab P3C Combo with AMS 3P in Saudi Arabia:', 'Buy the Bambu Lab P3C Combo with AMS 3P in Saudi Arabia:'),
    # P3C blog post
    ('Bambu Lab P3C in Saudi Arabia: Price, Specs and Pre-Order', 'Bambu Lab P3C in Saudi Arabia: Price, Specs and Availability'),
    ('بامبو لاب P3C في السعودية: السعر والمواصفات والطلب المسبق', 'بامبو لاب P3C في السعودية: السعر والمواصفات والتوفر'),
    ('Bambu Lab P3C Combo in Saudi Arabia: 8,299 SAR pre-order,', 'Bambu Lab P3C Combo in Saudi Arabia: 8,299 SAR, available now,'),
    ('بامبو لاب P3C كومبو في السعودية: 8,299 ريال بالطلب المسبق،', 'بامبو لاب P3C كومبو في السعودية: 8,299 ريال ومتوفرة الآن،'),
    ('and is open for pre-order with delivery across Saudi Arabia.', 'and is available now with delivery across Saudi Arabia.'),
    ('شامل الضريبة، ومتاحة للطلب المسبق مع التوصيل لجميع مناطق السعودية.', 'شامل الضريبة، ومتوفرة الآن مع التوصيل لجميع مناطق السعودية.'),
    ('It is on pre-order, with delivery expected by 7 January 2027. Pay half by bank transfer to reserve and the rest before delivery. We confirm the exact date with you on WhatsApp. Bambu Lab ships the printer and the AMS 3P in separate boxes, so they can arrive on different days.',
     DELIVERY_EN),
    ('متاحة بالطلب المسبق، والتسليم المتوقع بحلول 7 يناير 2027. ادفع النصف بالتحويل البنكي للحجز والباقي قبل التسليم، ونؤكد معك الموعد الدقيق عبر واتساب. تشحن بامبو لاب الطابعة ووحدة AMS 3P في صندوقين منفصلين، لذا قد يصلان في يومين مختلفين.',
     DELIVERY_AR),
    ('SAR, pre-order now.</p>', 'SAR, available now.</p>'),
    ('ريال، اطلبها الآن مسبقًا.</p>', 'ريال، متوفرة الآن.</p>'),
    ('>Pre-order the P3C</a>', '>Buy the P3C</a>'),
    ('>اطلب P3C مسبقًا</a>', '>اطلب P3C الآن</a>'),
    # H3C vs P3C post
    ('The H3C is in stock now. P3C delivery is expected by 7 January 2027.', 'The H3C and the P3C are both available now.'),
    ('The H3C is in stock now and the P3C is on pre-order.', 'The H3C and the P3C are both available now.'),
    ('طابعة H3C متوفرة الآن. أما P3C فالتسليم المتوقع بحلول 7 يناير 2027.', 'طابعتا H3C وP3C متوفرتان الآن.'),
    ('طابعة H3C متوفرة الآن، وطابعة P3C متاحة للطلب المسبق.', 'طابعتا H3C وP3C متوفرتان الآن.'),
    ('The H3C is in stock and the P3C is on pre-order at Black Arrow 3D', 'The H3C and the P3C are both available now at Black Arrow 3D'),
    ('H3C متوفرة الآن وP3C متاحة للطلب المسبق في Black Arrow 3D', 'H3C وP3C متوفرتان الآن في Black Arrow 3D'),
    # Blog refresh sections (tool changers) + where-to-buy
    ('and the built-in AMS 3P. On pre-order.</li>', 'and the built-in AMS 3P. Available now.</li>'),
    ('ووحدة AMS 3P مدمجة. متاحة للطلب المسبق.</li>', 'ووحدة AMS 3P مدمجة. متوفرة الآن.</li>'),
    ('Pre-order items, such as the Bambu Lab P3C right now, ship when stock arrives.',
     'Pre-order items, such as the Flashforge AD5X right now, ship when stock arrives.'),
    # llms.txt
    ('plus H3C, and P3C on pre-order)', 'plus H3C and P3C)'),
]

# Old text kept on purpose inside this file and the earlier refresh script (their own REPL lists).
SKIP = {os.path.join('scripts', 'p3c_available_2027_01.py')}


def read(p):
    with io.open(p, encoding='utf-8', newline='') as f:
        return f.read()


def write(p, s):
    with io.open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)


def targets():
    for base in ('3d', 'scripts'):
        for dp, dn, fn in os.walk(os.path.join(ROOT, base)):
            dn[:] = [d for d in dn if d not in ('node_modules', '.git')]
            for n in fn:
                if n.endswith(('.html', '.py', '.json', '.js', '.txt', '.xml')) and '.min.' not in n:
                    yield os.path.join(dp, n)
    yield os.path.join(ROOT, 'llms.txt')


def swap_text():
    changed = []
    for p in targets():
        rel = os.path.relpath(p, ROOT)
        if rel in SKIP:
            continue
        s = read(p)
        t = s
        for old, new in REPL:
            if rel == os.path.join('scripts', 'blog_refresh_2027_01.py') and old.startswith('Pre-order items'):
                # that script's REPL pair produces this sentence: change its output, not its input
                t = t.replace("'" + old + "'", "'" + new + "'")
                continue
            t = t.replace(old, new)
        if t != s:
            write(p, t)
            changed.append(rel)
    return changed


def catalog():
    """3d-products.json: P3C in stock, no pre-order ETA, pay-later allowed (same as the H3C, 22 Dec)."""
    p = os.path.join(ROOT, '3d', 'assets', 'data', '3d-products.json')
    s = read(p)
    start = s.index('"id": "bambu-lab-p3c",')
    end = s.index('\n    }', start)
    block = s[start:end]
    b = block.replace('"preorder": true,', '"preorder": false,')
    b = re.sub(r'\n\s*"noPayLater": true,', '', b)
    b = re.sub(r'\n\s*"preorderEta(_ar)?": "[^"]*",', '', b)
    if b != block:
        s = s[:start] + b + s[end:]
        json.loads(s)
        write(p, s)
        return True
    return False


def stock():
    """3d-stock.json mirrors the CRM; set here so the site is right before the nightly sync.
    The CRM must also have pre-order switched off, or the nightly sync sets it back."""
    p = os.path.join(ROOT, '3d', 'assets', 'data', '3d-stock.json')
    d = json.loads(read(p))
    hit = False
    for r in d['rows']:
        if r['id'] == 'bambu-lab-p3c' and r.get('preorder'):
            r['preorder'] = False
            r['available'] = True
            hit = True
    if hit:
        write(p, json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    return hit


def deposit_off():
    """Pay half to reserve was only for the P3C pre-order: empty list, code kept for a future pre-order."""
    out = []
    for rel, old, new in (
        (os.path.join('3d', 'assets', 'js', '3d-store.js'), "var DEPOSIT_PRODUCTS = ['bambu-lab-p3c'];", 'var DEPOSIT_PRODUCTS = [];'),
        (os.path.join('api', '_lib', 'pricing.js'), "const DEPOSIT_PRODUCTS = ['bambu-lab-p3c'];", 'const DEPOSIT_PRODUCTS = [];'),
    ):
        p = os.path.join(ROOT, rel)
        s = read(p)
        if old in s:
            write(p, s.replace(old, new))
            out.append(rel)
    return out


if __name__ == '__main__':
    print('catalog:', catalog())
    print('stock:', stock())
    print('deposit off:', deposit_off())
    ch = swap_text()
    print('text changed in', len(ch), 'files')
    for c in ch:
        if not c.endswith('index.html'):
            print('  ', c)
