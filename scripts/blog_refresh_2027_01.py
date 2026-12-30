#!/usr/bin/env python3
"""3D blog refresh for the new year (31 Dec 2026), EN + AR.

1. Fixes facts that went stale: H3C/H2C/H2S/H2D now in stock, A1 Combo back in stock, eSUN PLA/PETG
   now 65 SAR (packs 63/61/60), free delivery from 500 SAR (not 3,000), AD5X text no longer
   hard-codes "1,999 instead of 2,399".
2. Turns hard-coded product prices into live <span data-b3d-price> tags, so the nightly CRM sync
   (scripts/sync_crm_prices.py) keeps them right from now on.
3. "2026" -> "2027" in post titles and headings.
4. Adds short sections about products added since the posts were written (YARN, SUNLU, KINGROON
   Matte/Silk, eSUN PLA-Matte/ABS+/ASA+/eTPU, Bambu TPU, H3C/P3C tool changers, AMS 3H/3P, AD5X).
5. Posts that changed get dateModified 2026-12-31 and an "Updated" date line.

Text fixes (1-3) are also applied to the blog source scripts (scripts/seo_posts_*.py etc.).
The added sections (4) live only in the HTML: if a post is rebuilt from its source script,
run this script again (it is idempotent: sections are marked <!--refresh-2027-01:key-->).
Afterwards: python scripts/add_blog_faq_schema.py && python scripts/update_sitemap_3d.py
"""
import glob
import io
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TODAY = '2026-12-31'
UPDATED_EN = 'Updated December 31, 2026'
UPDATED_AR = 'حُدّث في 31 ديسمبر 2026'


def sp(pid, shown):
    return '<span data-b3d-price="%s">%s</span>' % (pid, shown)


# ---------------------------------------------------------------- 1+2. text fixes (old, new)
REPL = [
    # H3C is in stock
    ('It is <strong>coming soon to Black Arrow 3D at 18,199&nbsp;SAR</strong>',
     'It is <strong>in stock at Black Arrow 3D at ' + sp('bambu-lab-h3c', '18,199') + '&nbsp;SAR</strong>'),
    ('وهي <strong>قريبًا في Black Arrow 3D بسعر 18,199 ريالًا</strong>',
     'وهي <strong>متوفرة الآن في Black Arrow 3D بسعر ' + sp('bambu-lab-h3c', '18,199') + ' ريالًا</strong>'),
    ('tool changer, coming soon at <span data-b3d-price="bambu-lab-h3c">',
     'tool changer, in stock now at <span data-b3d-price="bambu-lab-h3c">'),
    ('التي تتوفر قريباً بسعر <span data-b3d-price="bambu-lab-h3c">',
     'المتوفرة الآن بسعر <span data-b3d-price="bambu-lab-h3c">'),
    ('<p>Both tool changers are on pre-order now.</p>',
     '<p>The H3C is in stock now and the P3C is on pre-order.</p>'),
    ('<p>طابعتا تغيير الأدوات متاحتان للطلب المسبق الآن.</p>',
     '<p>طابعة H3C متوفرة الآن، وطابعة P3C متاحة للطلب المسبق.</p>'),
    # H3C comparison table
    ('<td>18,199&nbsp;SAR</td><td>15,990&nbsp;SAR</td><td>13,999&nbsp;SAR</td><td>5,699&nbsp;SAR</td>',
     '<td>' + sp('bambu-lab-h3c', '18,199') + '&nbsp;SAR</td><td>' + sp('bambu-lab-h2c-combo', '15,990')
     + '&nbsp;SAR</td><td>' + sp('bambu-lab-h2d-combo', '13,099') + '&nbsp;SAR</td><td>'
     + sp('snapmaker-u1', '5,499') + '&nbsp;SAR</td>'),
    ('<td>18,199 ريالًا</td><td>15,990 ريالًا</td><td>13,999 ريالًا</td><td>5,699 ريالًا</td>',
     '<td>' + sp('bambu-lab-h3c', '18,199') + ' ريالًا</td><td>' + sp('bambu-lab-h2c-combo', '15,990')
     + ' ريالًا</td><td>' + sp('bambu-lab-h2d-combo', '13,099') + ' ريالًا</td><td>'
     + sp('snapmaker-u1', '5,499') + ' ريالًا</td>'),
    # Bambu Lab lineup post
    ('We sell it as a printer only at 3,499&nbsp;SAR;',
     'We sell it as a printer only at ' + sp('bambu-lab-p1s', '3,750') + '&nbsp;SAR;'),
    ('نبيعها كطابعة فقط بسعر 3,499 ريالًا،',
     'نبيعها كطابعة فقط بسعر ' + sp('bambu-lab-p1s', '3,750') + ' ريالًا،'),
    ('The AMS Combo (7,899&nbsp;SAR) includes the AMS 2 Pro.',
     'The AMS Combo (' + sp('bambu-lab-x2d-combo', '7,800') + '&nbsp;SAR) includes the AMS 2 Pro.'),
    ('تشمل باقة AMS كومبو (7,899 ريالًا) وحدة AMS 2 Pro.',
     'تشمل باقة AMS كومبو (' + sp('bambu-lab-x2d-combo', '7,800') + ' ريالًا) وحدة AMS 2 Pro.'),
    ('The AMS Combo (9,999&nbsp;SAR) includes the AMS 2 Pro and is available to pre-order.',
     'The AMS Combo (' + sp('bambu-lab-h2s-combo', '9,260') + '&nbsp;SAR) includes the AMS 2 Pro and is in stock.'),
    ('تشمل باقة AMS كومبو (9,999 ريالًا) وحدة AMS 2 Pro، ومتاحة للطلب المسبق.',
     'تشمل باقة AMS كومبو (' + sp('bambu-lab-h2s-combo', '9,260') + ' ريالًا) وحدة AMS 2 Pro، وهي متوفرة الآن.'),
    ('The AMS Combo (13,999&nbsp;SAR) includes the AMS 2 Pro and is available to pre-order.',
     'The AMS Combo (' + sp('bambu-lab-h2d-combo', '13,099') + '&nbsp;SAR) includes the AMS 2 Pro and is in stock.'),
    ('تشمل باقة AMS كومبو (13,999 ريالًا) وحدة AMS 2 Pro، ومتاحة للطلب المسبق.',
     'تشمل باقة AMS كومبو (' + sp('bambu-lab-h2d-combo', '13,099') + ' ريالًا) وحدة AMS 2 Pro، وهي متوفرة الآن.'),
    ('The Combo (11,999&nbsp;SAR) includes the AMS.',
     'The Combo (' + sp('bambu-lab-x1e-combo', '11,999') + '&nbsp;SAR) includes the AMS.'),
    ('تشمل باقة الكومبو (11,999 ريالًا) وحدة AMS.',
     'تشمل باقة الكومبو (' + sp('bambu-lab-x1e-combo', '11,999') + ' ريالًا) وحدة AMS.'),
    ('It is listed at 15,990&nbsp;SAR; check the product page for availability.',
     'It is ' + sp('bambu-lab-h2c-combo', '15,990') + '&nbsp;SAR and in stock now.'),
    ('سعرها 15,990 ريالًا، وتحقق من التوفر في صفحة المنتج.',
     'سعرها ' + sp('bambu-lab-h2c-combo', '15,990') + ' ريالًا، وهي متوفرة الآن.'),
    ('(<a href="/3d/product/bambu-ams-2-pro/">2,299&nbsp;SAR</a>)',
     '(<a href="/3d/product/bambu-ams-2-pro/">' + sp('bambu-ams-2-pro', '2,299') + '&nbsp;SAR</a>)'),
    ('(<a href="/3d/ar/product/bambu-ams-2-pro/">2,299 ريالًا</a>)',
     '(<a href="/3d/ar/product/bambu-ams-2-pro/">' + sp('bambu-ams-2-pro', '2,299') + ' ريالًا</a>)'),
    # A1 Combo is back in stock
    ('It starts at 2,700 SAR standalone, or 3,449 SAR as a combo, and is currently out of stock (ask us on WhatsApp for the next arrival).',
     'It is ' + sp('bambu-lab-a1|Standalone (printer only)', '2,700') + ' SAR standalone, or '
     + sp('bambu-lab-a1|Combo (printer + AMS Lite)', '3,399') + ' SAR as a combo. The Combo is back in stock and comes with a free 1 kg eSUN spool.'),
    ('تبدأ من 2,700 ريال منفردة، أو 3,449 ريال كباقة، وهي غير متوفرة حالياً (تواصل معنا عبر واتساب لمعرفة موعد توفرها).',
     'سعرها ' + sp('bambu-lab-a1|Standalone (printer only)', '2,700') + ' ريال منفردة، أو '
     + sp('bambu-lab-a1|Combo (printer + AMS Lite)', '3,399') + ' ريال كباقة. وقد عادت باقة الكومبو إلى المخزون ومعها بكرة eSUN مجانية وزن 1 كجم.'),
    ('the Bambu Lab A1 is the straightforward choice once it is back in stock at ',
     'the Bambu Lab A1 is the straightforward choice, and the Combo is back in stock, at '),
    ('فإن بامبو لاب A1 هي الخيار المباشر عند عودتها للمخزون بسعر ',
     'فإن بامبو لاب A1 هي الخيار المباشر، وقد عادت باقة الكومبو إلى المخزون، بسعر '),
    ('The Bambu Lab A1 is also currently out of stock.',
     'The Bambu Lab A1 Combo is back in stock, with a free 1 kg eSUN spool.'),
    ('وطابعة Bambu Lab A1 غير متوفرة حاليًا أيضًا.',
     'وعادت Bambu Lab A1 كومبو إلى المخزون، ومعها بكرة eSUN مجانية وزن 1 كجم.'),
    # Where to buy: H2C is no longer a pre-order
    ('Pre-order items, such as the Bambu Lab H2C currently, ship when stock arrives.',
     'Pre-order items, such as the Bambu Lab P3C right now, ship when stock arrives.'),
    # Free delivery threshold
    ('and on any order from 3,000&nbsp;SAR.', 'and on any order from 500&nbsp;SAR.'),
    # Flashforge AD5X: live price, no hard-coded "instead of"
    ('comparison and its 1,999 SAR price in Saudi Arabia.', 'comparison and its price in Saudi Arabia.'),
    ('والمواصفات والمقارنة وسعرها 1,999 ريال في السعودية.', 'والمواصفات والمقارنة وسعرها في السعودية.'),
    ('the pre-order price is <strong>1,999&nbsp;SAR instead of 2,399&nbsp;SAR</strong>',
     'the pre-order price is <strong>' + sp('flashforge-ad5x', '1,999') + '&nbsp;SAR</strong>'),
    ('سعرها بالطلب المسبق في Black Arrow 3D <strong>1,999 ريال بدلًا من 2,399 ريال</strong>',
     'سعرها بالطلب المسبق في Black Arrow 3D <strong>' + sp('flashforge-ad5x', '1,999') + ' ريال</strong>'),
    ('<td>1,999&nbsp;SAR pre-order (was 2,399)</td>', '<td>' + sp('flashforge-ad5x', '1,999') + '&nbsp;SAR (pre-order)</td>'),
    ('<td>1,999 ريال طلب مسبق (بدلًا من 2,399)</td>', '<td>' + sp('flashforge-ad5x', '1,999') + ' ريال (طلب مسبق)</td>'),
    ('The Flashforge AD5X is <strong>2,399&nbsp;SAR</strong>, and on pre-order it is <strong>1,999&nbsp;SAR including VAT</strong> at Black Arrow 3D',
     'The Flashforge AD5X is <strong>' + sp('flashforge-ad5x', '1,999') + '&nbsp;SAR including VAT</strong> on pre-order at Black Arrow 3D'),
    ('سعر فلاش فورج AD5X <strong>2,399 ريال</strong>، وبالطلب المسبق <strong>1,999 ريال شامل الضريبة</strong> في Black Arrow 3D',
     'سعر فلاش فورج AD5X بالطلب المسبق <strong>' + sp('flashforge-ad5x', '1,999') + ' ريال شامل الضريبة</strong> في Black Arrow 3D'),
    ('<p>1,999&nbsp;SAR including VAT on pre-order at Black Arrow 3D (regular price 2,399&nbsp;SAR), with',
     '<p>' + sp('flashforge-ad5x', '1,999') + '&nbsp;SAR including VAT on pre-order at Black Arrow 3D, with'),
    ('<p>1,999 ريال شامل الضريبة بالطلب المسبق في Black Arrow 3D (السعر العادي 2,399 ريال)، مع',
     '<p>' + sp('flashforge-ad5x', '1,999') + ' ريال شامل الضريبة بالطلب المسبق في Black Arrow 3D، مع'),
    ('<p>Pre-order the Flashforge AD5X: 1,999 SAR instead of 2,399, delivery in about 2 weeks.</p>',
     '<p>Pre-order the Flashforge AD5X: ' + sp('flashforge-ad5x', '1,999') + ' SAR, delivery in about 2 weeks.</p>'),
    ('<p>اطلب فلاش فورج AD5X مسبقًا: 1,999 ريال بدلًا من 2,399، والتسليم خلال أسبوعين تقريبًا.</p>',
     '<p>اطلب فلاش فورج AD5X مسبقًا: ' + sp('flashforge-ad5x', '1,999') + ' ريال، والتسليم خلال أسبوعين تقريبًا.</p>'),
    ('PLA and PETG spools</a> start from 60&nbsp;SAR.', 'PLA and PETG spools</a> start from 65&nbsp;SAR.'),
    ('بكرات PLA وPETG</a> تبدأ من 60 ريالًا.', 'بكرات PLA وPETG</a> تبدأ من 65 ريالًا.'),
    # eSUN PLA/PETG Basic: 65 SAR, packs 63/61/60
    ('PLA Basic and PETG-Basic at 60 SAR per kilo, all colours in stock, print settings, and pack prices down to 55 SAR a spool.',
     'PLA Basic and PETG-Basic at 65 SAR per kilo, print settings, colours, and pack prices down to 60 SAR a spool.'),
    ('PLA Basic وPETG-Basic بسعر 60 ريال للكيلو، وكل الألوان المتوفرة، وإعدادات الطباعة، وأسعار الباقات حتى 55 ريال للبكرة.',
     'PLA Basic وPETG-Basic بسعر 65 ريالًا للكيلو، والألوان، وإعدادات الطباعة، وأسعار الباقات حتى 60 ريالًا للبكرة.'),
    ('are <strong>60&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D',
     'are <strong>' + sp('esun-pla-basic-filament', '65') + '&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D'),
    ('في Black Arrow 3D هو <strong>60 ريال لبكرة 1 كجم</strong>',
     'في Black Arrow 3D هو <strong>' + sp('esun-pla-basic-filament', '65') + ' ريالًا لبكرة 1 كجم</strong>'),
    ('the price drops to as little as <strong>55&nbsp;SAR a spool</strong>', 'the price drops to as little as <strong>60&nbsp;SAR a spool</strong>'),
    ('ينخفض السعر حتى <strong>55 ريال للبكرة</strong>', 'ينخفض السعر حتى <strong>60 ريالًا للبكرة</strong>'),
    ('<td>Normal price</td><td>60&nbsp;SAR</td>', '<td>Normal price</td><td>65&nbsp;SAR</td>'),
    ('<td>Starter Pack</td><td>58&nbsp;SAR</td>', '<td>Starter Pack</td><td>63&nbsp;SAR</td>'),
    ('<td>Maker Pack</td><td>56&nbsp;SAR</td>', '<td>Maker Pack</td><td>61&nbsp;SAR</td>'),
    ('<td>Pro Pack</td><td>55&nbsp;SAR</td>', '<td>Pro Pack</td><td>60&nbsp;SAR</td>'),
    ('<td>السعر العادي</td><td>60 ريال</td>', '<td>السعر العادي</td><td>65 ريالًا</td>'),
    ('<td>باقة البداية</td><td>58 ريال</td>', '<td>باقة البداية</td><td>63 ريالًا</td>'),
    ('<td>باقة الصانع</td><td>56 ريال</td>', '<td>باقة الصانع</td><td>61 ريالًا</td>'),
    ('<td>باقة المحترفين</td><td>55 ريال</td>', '<td>باقة المحترفين</td><td>60 ريالًا</td>'),
    ('<p>60&nbsp;SAR per 1&nbsp;kg spool for PLA Basic and PETG-Basic at Black Arrow 3D, VAT included, and less in packs: 58&nbsp;SAR from 5 spools, 56&nbsp;SAR from 10 and 55&nbsp;SAR from 15.</p>',
     '<p>' + sp('esun-pla-basic-filament', '65') + '&nbsp;SAR per 1&nbsp;kg spool for PLA Basic and PETG-Basic at Black Arrow 3D, VAT included, and less in packs: 63&nbsp;SAR from 5 spools, 61&nbsp;SAR from 10 and 60&nbsp;SAR from 15.</p>'),
    ('<p>60 ريال لبكرة 1 كجم من PLA Basic وPETG-Basic في Black Arrow 3D شامل الضريبة، وأقل في الباقات: 58 ريال من 5 بكرات، و56 ريال من 10، و55 ريال من 15.</p>',
     '<p>' + sp('esun-pla-basic-filament', '65') + ' ريالًا لبكرة 1 كجم من PLA Basic وPETG-Basic في Black Arrow 3D شامل الضريبة، وأقل في الباقات: 63 ريالًا من 5 بكرات، و61 ريالًا من 10، و60 ريالًا من 15.</p>'),
    ('<p>eSUN PLA Basic and PETG-Basic, 60 SAR, or 55 SAR in a Pro Pack.</p>', '<p>eSUN PLA Basic and PETG-Basic, 65 SAR, or 60 SAR in a Pro Pack.</p>'),
    ('<p>eSUN PLA Basic وPETG-Basic بسعر 60 ريال، أو 55 ريال في باقة المحترفين.</p>', '<p>eSUN PLA Basic وPETG-Basic بسعر 65 ريالًا، أو 60 ريالًا في باقة المحترفين.</p>'),
    ('Both are <strong>60&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D, VAT included, which works out at about <strong>0.06&nbsp;SAR per gram',
     'Both are <strong>' + sp('esun-pla-basic-filament', '65') + '&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D, VAT included, which works out at about <strong>0.065&nbsp;SAR per gram'),
    ('Both are <strong>60&nbsp;SAR per 1&nbsp;kg spool</strong>', 'Both are <strong>' + sp('esun-pla-basic-filament', '65') + '&nbsp;SAR per 1&nbsp;kg spool</strong>'),
    ('eSUN PLA Basic and eSUN PETG-Basic are 60&nbsp;SAR per 1&nbsp;kg spool', 'eSUN PLA Basic and eSUN PETG-Basic are ' + sp('esun-pla-basic-filament', '65') + '&nbsp;SAR per 1&nbsp;kg spool'),
    ('about <strong>0.06&nbsp;SAR per gram', 'about <strong>0.065&nbsp;SAR per gram'),
    ('<p>eSUN PLA Basic and PETG-Basic, 60 SAR per kilo.</p>', '<p>eSUN PLA Basic and PETG-Basic, 65 SAR per kilo.</p>'),
    ('سعر كل منهما <strong>60 ريالًا لبكرة 1 كجم</strong> في Black Arrow 3D شامل الضريبة، أي حوالي <strong>0.06 ريال',
     'سعر كل منهما <strong>' + sp('esun-pla-basic-filament', '65') + ' ريالًا لبكرة 1 كجم</strong> في Black Arrow 3D شامل الضريبة، أي حوالي <strong>0.065 ريال'),
    ('سعر كل منهما <strong>60 ريالًا لبكرة 1 كجم</strong>', 'سعر كل منهما <strong>' + sp('esun-pla-basic-filament', '65') + ' ريالًا لبكرة 1 كجم</strong>'),
    ('سعر eSUN PLA Basic وeSUN PETG-Basic هو 60 ريالًا لبكرة 1 كجم', 'سعر eSUN PLA Basic وeSUN PETG-Basic هو ' + sp('esun-pla-basic-filament', '65') + ' ريالًا لبكرة 1 كجم'),
    ('<p>فلمنت eSUN PLA Basic وPETG-Basic بسعر 60 ريالًا للكيلو.</p>', '<p>فلمنت eSUN PLA Basic وPETG-Basic بسعر 65 ريالًا للكيلو.</p>'),
]

# Prices still hard-coded in the H3C / P3C posts (article text only)
LIVEIFY = {
    'bambu-lab-h3c-tool-changer-saudi-arabia': [('bambu-lab-h3c', '18,199')],
    'bambu-lab-h3c-vs-p3c-which-tool-changer': [('bambu-lab-h3c', '18,199'), ('bambu-lab-p3c', '8,299')],
    'bambu-lab-p3c-saudi-arabia-price-specs': [('bambu-lab-p3c', '8,299')],
}

# ---------------------------------------------------------------- 3. year in titles
YEAR_RX = re.compile(r'(\(2026\)|\(2026 (?:Guide|Price Guide)|: 2026 Top Picks|Saudi Arabia 2026|Saudi Arabia in 2026|'
                     r'Worth It in 2026\?|السعودية 2026|دليل 2026|دليل أسعار 2026)')


def year_fix(text):
    return YEAR_RX.sub(lambda m: m.group(0).replace('2026', '2027'), text)


# ---------------------------------------------------------------- 4. new sections
def p_en(pid):
    return '/3d/product/%s/' % pid


def p_ar(pid):
    return '/3d/ar/product/%s/' % pid


FIL = [  # id, EN name, EN use, AR name, AR use, shown price
    ('yarn-pla-filament', 'YARN PLA', 'Saudi-made PLA in 20 colours', 'YARN PLA', 'فلمنت PLA بصناعة سعودية بـ20 لونًا', '84'),
    ('sunlu-pla-classic-filament', 'SUNLU PLA Classic', 'everyday PLA with a matte look, made for fast printing', 'SUNLU PLA Classic', 'PLA يومي بلمسة مطفية ومناسب للطباعة السريعة', '75'),
    ('kingroon-pla-matte-filament', 'KINGROON Matte PLA', 'low-gloss finish that hides layer lines', 'KINGROON Matte PLA', 'لمسة مطفية تخفي خطوط الطبقات', '65'),
    ('kingroon-pla-silk-filament', 'KINGROON Silk PLA', 'shiny, pearl-like finish for vases and display pieces', 'KINGROON Silk PLA', 'لمعان حريري للمزهريات وقطع العرض', '75'),
    ('esun-pla-matte-filament', 'eSUN PLA-Matte', 'matte finish in 22 colours, including rainbow gradients', 'eSUN PLA-Matte', 'لمسة مطفية بـ22 لونًا منها تدرجات قوس قزح', '85'),
    ('esun-abs-plus-filament', 'eSUN ABS+', 'tough, heat-resistant functional parts (best on an enclosed printer)', 'eSUN ABS+', 'قطع وظيفية متينة تتحمل الحرارة (الأفضل على طابعة مغلقة)', '80'),
    ('esun-asa-plus-filament', 'eSUN ASA+', 'outdoor and car parts that face sun and weather (best on an enclosed printer)', 'eSUN ASA+', 'قطع خارجية وقطع سيارات تتعرض للشمس والعوامل الجوية (الأفضل على طابعة مغلقة)', '109'),
    ('esun-tpu-95a-filament', 'eSUN eTPU-95A', 'flexible parts such as phone cases, grips and bumpers', 'eSUN eTPU-95A', 'قطع مرنة مثل أغطية الجوال والمقابض والمصدات', '120'),
    ('bambu-lab-tpu-95a-hf-filament', 'Bambu Lab TPU 95A HF', 'flexible TPU made for fast printing', 'Bambu Lab TPU 95A HF', 'TPU مرن مصمم للطباعة السريعة', '220'),
]
FIL_BY = {f[0]: f for f in FIL}


def fil_rows(ids, lang):
    out = []
    for i in ids:
        f = FIL_BY[i]
        if lang == 'en':
            out.append('<tr><td><a href="%s">%s</a></td><td>%s</td><td>%s</td></tr>' % (p_en(i), f[1], f[2], sp(i, f[5])))
        else:
            out.append('<tr><td><a href="%s"><bdi>%s</bdi></a></td><td>%s</td><td>%s</td></tr>' % (p_ar(i), f[3], f[4], sp(i, f[5])))
    return '\n                '.join(out)


def fil_table(ids, lang):
    head = ('<thead><tr><th>Filament</th><th>Best for</th><th>Price (SAR)</th></tr></thead>' if lang == 'en'
            else '<thead><tr><th>الفلمنت</th><th>الأنسب لـ</th><th>السعر (ريال)</th></tr></thead>')
    return ('<div class="b3d-table-wrap">\n            <table>\n              ' + head + '\n              <tbody>\n                '
            + fil_rows(ids, lang) + '\n              </tbody>\n            </table>\n          </div>')


ALL_FIL = [f[0] for f in FIL]
STOCK_EN = '<p>Stock changes by colour, so each product page shows what is in stock today. Pack offers (5, 10 or 15 spools) mix any brands; TPU is not counted.</p>'
STOCK_AR = '<p>يتغير المخزون حسب اللون، لذلك تعرض صفحة كل منتج المتوفر اليوم. عروض الباقات (5 أو 10 أو 15 بكرة) تجمع أي علامات تجارية، ولا يُحتسب فيها TPU.</p>'

SECTIONS = {
    '3d-printer-filament-price-saudi-arabia': (
        '<h2>More filaments now in our shop</h2>\n          <p>Since this guide was first written we have added more brands and finishes. All are 1.75&nbsp;mm, 1&nbsp;kg spools, VAT included:</p>\n          '
        + fil_table(ALL_FIL, 'en') + '\n          ' + STOCK_EN,
        '<h2>فلمنتات جديدة في متجرنا</h2>\n          <p>منذ كتابة هذا الدليل أضفنا علامات تجارية وأنواعًا جديدة. كلها بقطر 1.75 مم وبكرات 1 كجم، والأسعار شاملة الضريبة:</p>\n          '
        + fil_table(ALL_FIL, 'ar') + '\n          ' + STOCK_AR),
    'esun-filament-price-saudi-arabia': (
        '<h2>The rest of the eSUN range</h2>\n          <p>Besides PLA Basic and PETG-Basic, we now stock four more eSUN filaments:</p>\n          '
        + fil_table(['esun-pla-matte-filament', 'esun-abs-plus-filament', 'esun-asa-plus-filament', 'esun-tpu-95a-filament'], 'en')
        + '\n          <p>PLA-Matte, ABS+ and ASA+ count towards the pack offers; eTPU-95A does not.</p>',
        '<h2>باقي فلمنتات eSUN</h2>\n          <p>إلى جانب PLA Basic وPETG-Basic، أصبح لدينا أربعة أنواع أخرى من eSUN:</p>\n          '
        + fil_table(['esun-pla-matte-filament', 'esun-abs-plus-filament', 'esun-asa-plus-filament', 'esun-tpu-95a-filament'], 'ar')
        + '\n          <p>تُحتسب PLA-Matte وABS+ وASA+ ضمن عروض الباقات، أما eTPU-95A فلا.</p>'),
    'kingroon-filament-pla-vs-petg-vs-petg-hs': (
        '<h2>Also from KINGROON: Matte and Silk PLA</h2>\n          <p>Two newer KINGROON finishes print like normal PLA, with the same settings:</p>\n          '
        + fil_table(['kingroon-pla-matte-filament', 'kingroon-pla-silk-filament'], 'en'),
        '<h2>من KINGROON أيضًا: Matte وSilk PLA</h2>\n          <p>نوعان أحدث من KINGROON يُطبعان مثل PLA العادي وبالإعدادات نفسها:</p>\n          '
        + fil_table(['kingroon-pla-matte-filament', 'kingroon-pla-silk-filament'], 'ar')),
    'pla-vs-petg-vs-abs-filament-guide': (
        '<h2>Where to buy ABS and ASA in Saudi Arabia</h2>\n          <p>We now stock eSUN ABS+ and its outdoor cousin ASA+. Both need higher temperatures than PLA and print best in an enclosed printer, such as the Bambu Lab P2S or X2D:</p>\n          '
        + fil_table(['esun-abs-plus-filament', 'esun-asa-plus-filament'], 'en')
        + '\n          <p>Choose ASA+ for anything that sits in the sun: it keeps its colour and strength outdoors better than ABS.</p>',
        '<h2>أين تشتري ABS وASA في السعودية</h2>\n          <p>أصبح لدينا eSUN ABS+ وASA+ المخصص للاستخدام الخارجي. كلاهما يحتاج حرارة أعلى من PLA ويُطبع أفضل في طابعة مغلقة مثل بامبو لاب P2S أو X2D:</p>\n          '
        + fil_table(['esun-abs-plus-filament', 'esun-asa-plus-filament'], 'ar')
        + '\n          <p>اختر ASA+ لأي قطعة توضع تحت الشمس، فهو يحافظ على لونه وقوته في الخارج أفضل من ABS.</p>'),
    'which-filament-for-which-print': (
        '<h2>Quick shopping list</h2>\n          <p>Which spool from our shop fits which job:</p>\n          '
        + fil_table(['yarn-pla-filament', 'kingroon-pla-matte-filament', 'kingroon-pla-silk-filament', 'esun-abs-plus-filament', 'esun-asa-plus-filament', 'esun-tpu-95a-filament'], 'en'),
        '<h2>قائمة شراء سريعة</h2>\n          <p>أي بكرة من متجرنا تناسب أي استخدام:</p>\n          '
        + fil_table(['yarn-pla-filament', 'kingroon-pla-matte-filament', 'kingroon-pla-silk-filament', 'esun-abs-plus-filament', 'esun-asa-plus-filament', 'esun-tpu-95a-filament'], 'ar')),
    '3d-printing-filament-saudi-heat-humidity': (
        '<h2>For parts that live outdoors: ASA+</h2>\n          <p>PLA softens in a hot car or on a sunny balcony. For outdoor parts, car parts and anything left in the Saudi sun, use <a href="' + p_en('esun-asa-plus-filament') + '">eSUN ASA+</a> ('
        + sp('esun-asa-plus-filament', '109') + '&nbsp;SAR): it resists UV and weather and stays rigid in the heat. Print it in an enclosed printer and dry it like PETG before use.</p>',
        '<h2>للقطع الخارجية: ASA+</h2>\n          <p>يلين PLA داخل السيارة الحارة أو على شرفة مشمسة. للقطع الخارجية وقطع السيارات وأي شيء يبقى تحت شمس السعودية، استخدم <a href="' + p_ar('esun-asa-plus-filament') + '">eSUN ASA+</a> ('
        + sp('esun-asa-plus-filament', '109') + ' ريالًا): فهو يقاوم الأشعة فوق البنفسجية والعوامل الجوية ويبقى صلبًا في الحرارة. اطبعه في طابعة مغلقة وجففه مثل PETG قبل الاستخدام.</p>'),
    'best-filament-for-bambu-lab-a1-ams-lite': (
        '<h2>New PLA options for the A1</h2>\n          <p>These newer PLA spools load in the AMS lite and print with the normal PLA profile:</p>\n          '
        + fil_table(['yarn-pla-filament', 'sunlu-pla-classic-filament', 'kingroon-pla-matte-filament', 'kingroon-pla-silk-filament'], 'en')
        + '\n          <p>Flexible TPU is not for the AMS lite: feed it from the external spool holder. ABS and ASA are best left to an enclosed printer.</p>',
        '<h2>خيارات PLA جديدة لطابعة A1</h2>\n          <p>هذه البكرات الأحدث من PLA تُركّب في AMS lite وتُطبع بإعدادات PLA العادية:</p>\n          '
        + fil_table(['yarn-pla-filament', 'sunlu-pla-classic-filament', 'kingroon-pla-matte-filament', 'kingroon-pla-silk-filament'], 'ar')
        + '\n          <p>فلمنت TPU المرن لا يناسب AMS lite، لذا غذِّه من حامل البكرة الخارجي. ويُفضّل ترك ABS وASA للطابعات المغلقة.</p>'),
    'multi-color-3d-printing-explained': (
        '<h2>New: tool changers</h2>\n          <p>Bambu Lab&#39;s newest printers skip most of the purging altogether. Instead of one nozzle that flushes between colours, a tool changer keeps a separate PrintTool for each material and swaps them in about 6 seconds:</p>\n          <ul>\n'
        '            <li><a href="' + p_en('bambu-lab-h3c') + '">Bambu Lab H3C</a> (' + sp('bambu-lab-h3c', '18,199') + '&nbsp;SAR): nine PrintTools and the AMS 3H, which holds nine spools and dries two at a time. In stock.</li>\n'
        '            <li><a href="' + p_en('bambu-lab-p3c') + '">Bambu Lab P3C Combo</a> (' + sp('bambu-lab-p3c', '8,299') + '&nbsp;SAR): seven tool slots with five PrintTools and the built-in AMS 3P. On pre-order.</li>\n'
        '          </ul>\n          <p>Less purge means less wasted filament on every multi-colour print. Our <a href="/3d/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">H3C vs P3C guide</a> compares the two.</p>',
        '<h2>جديد: طابعات تغيير الأدوات</h2>\n          <p>أحدث طابعات بامبو لاب تستغني عن معظم التنظيف بين الألوان. فبدل فوهة واحدة تُفرغ المادة عند كل لون، تحتفظ طابعة تغيير الأدوات بأداة طباعة مستقلة لكل مادة وتبدّلها في نحو 6 ثوانٍ:</p>\n          <ul>\n'
        '            <li><a href="' + p_ar('bambu-lab-h3c') + '">بامبو لاب H3C</a> (' + sp('bambu-lab-h3c', '18,199') + ' ريالًا): تسع أدوات طباعة ونظام AMS 3H الذي يحفظ تسع بكرات ويجفف بكرتين في الوقت نفسه. متوفرة الآن.</li>\n'
        '            <li><a href="' + p_ar('bambu-lab-p3c') + '">بامبو لاب P3C كومبو</a> (' + sp('bambu-lab-p3c', '8,299') + ' ريالًا): سبع خانات للأدوات مع خمس أدوات طباعة ووحدة AMS 3P مدمجة. متاحة للطلب المسبق.</li>\n'
        '          </ul>\n          <p>تنظيف أقل يعني فلمنتًا مهدرًا أقل في كل طبعة متعددة الألوان. ويقارن <a href="/3d/ar/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">دليل H3C مقابل P3C</a> بين الطابعتين.</p>'),
    'bambu-lab-ams-lite-vs-ams-2-pro-vs-ams-ht': (
        '<h2>AMS 3H and AMS 3P: the tool-changer units</h2>\n          <p>Bambu Lab&#39;s tool changers come with their own AMS:</p>\n          <ul>\n'
        '            <li><strong>AMS 3H</strong> comes with the <a href="' + p_en('bambu-lab-h3c') + '">H3C</a>: nine spools in a sealed chamber, RFID recognition, and drying for two spools at a time at up to 85&nbsp;&deg;C.</li>\n'
        '            <li><strong>AMS 3P</strong> is built into the <a href="' + p_en('bambu-lab-p3c') + '">P3C Combo</a>.</li>\n'
        '          </ul>\n          <p>If you already own one of the printers above, the AMS lite, AMS 2 Pro and AMS HT are still the units to compare.</p>',
        '<h2>AMS 3H وAMS 3P: وحدات طابعات تغيير الأدوات</h2>\n          <p>تأتي طابعات تغيير الأدوات من بامبو لاب مع وحدة AMS خاصة بها:</p>\n          <ul>\n'
        '            <li><strong>AMS 3H</strong> تأتي مع <a href="' + p_ar('bambu-lab-h3c') + '">H3C</a>: تسع بكرات في حجرة محكمة، وتتعرف عليها عبر RFID، وتجفف بكرتين في الوقت نفسه حتى 85 درجة.</li>\n'
        '            <li><strong>AMS 3P</strong> مدمجة في <a href="' + p_ar('bambu-lab-p3c') + '">P3C كومبو</a>.</li>\n'
        '          </ul>\n          <p>إن كانت لديك إحدى الطابعات المذكورة أعلاه، فالمقارنة تبقى بين AMS lite وAMS 2 Pro وAMS HT.</p>'),
    'best-3d-printer-for-beginners-saudi-arabia': (
        '<h2>New: a lower-cost 4-colour option</h2>\n          <p>The <a href="' + p_en('flashforge-ad5x') + '">Flashforge AD5X</a> (' + sp('flashforge-ad5x', '1,999') + '&nbsp;SAR, pre-order) prints in up to four colours with its built-in IFS system, at a lower price than most multi-colour combos. Our <a href="/3d/blog/flashforge-ad5x-price-saudi-arabia/">AD5X guide</a> compares it with the Bambu Lab A1 mini.</p>',
        '<h2>جديد: خيار أرخص بأربعة ألوان</h2>\n          <p>تطبع <a href="' + p_ar('flashforge-ad5x') + '">فلاش فورج AD5X</a> (' + sp('flashforge-ad5x', '1,999') + ' ريال، طلب مسبق) حتى أربعة ألوان بنظام IFS المدمج، بسعر أقل من معظم باقات الطباعة متعددة الألوان. ويقارنها <a href="/3d/ar/blog/flashforge-ad5x-price-saudi-arabia/">دليل AD5X</a> مع بامبو لاب A1 mini.</p>'),
}

FAQ_HEADS = ['<h2>Frequently asked questions</h2>', '<h2>FAQ</h2>', '<h2>Frequently Asked Questions</h2>',
             '<h2>أسئلة شائعة</h2>', '<h2>الأسئلة الشائعة</h2>']


def insert_section(html, key, block):
    mark = '<!--refresh-2027-01:%s-->' % key
    if mark in html:
        return html, False
    art = re.search(r'<article.*?</article>', html, re.S)
    if not art:
        return html, False
    body = art.group(0)
    pos = -1
    for h in FAQ_HEADS:
        pos = body.find(h)
        if pos >= 0:
            break
    if pos < 0:
        pos = body.find('<div class="b3d-article__cta">')
    if pos < 0:
        return html, False
    new_body = body[:pos] + mark + '\n          ' + block + '\n\n          ' + body[pos:]
    return html[:art.start()] + new_body + html[art.end():], True


def liveify(html, pid, shown):
    art = re.search(r'<article.*?</article>', html, re.S)
    if not art:
        return html
    body = art.group(0)
    # a bare price in text (not inside a tag, not already a live tag)
    rx = re.compile(r'(?<![\d,">=])' + re.escape(shown) + r'(?=(?:&nbsp;| )(?:SAR|ريال))')
    out, last = [], 0
    for m in rx.finditer(body):
        before = body[:m.start()]
        if before.rfind('<') > before.rfind('>'):
            continue  # inside a tag attribute
        out.append(body[last:m.start()] + sp(pid, shown))
        last = m.end()
    out.append(body[last:])
    return html[:art.start()] + ''.join(out) + html[art.end():]


def bump_dates(html, lang):
    html = re.sub(r'"dateModified":\s*"\d{4}-\d{2}-\d{2}"', '"dateModified": "%s"' % TODAY, html)
    upd = UPDATED_EN if lang == 'en' else UPDATED_AR

    def meta(m):
        parts = m.group(2).split(' &middot; ')
        if len(parts) >= 3:
            parts[1] = upd
        return m.group(1) + ' &middot; '.join(parts)
    return re.sub(r'(class="b3d-article__meta">)([^<]*)', meta, html, count=1)


def main():
    changed_posts = []
    used = set()
    for lang, base in (('en', '3d/blog'), ('ar', '3d/ar/blog')):
        for f in sorted(glob.glob(os.path.join(ROOT, base, '*', 'index.html'))):
            slug = os.path.basename(os.path.dirname(f))
            with io.open(f, encoding='utf-8') as fh:
                html = orig = fh.read()
            for i, (old, new) in enumerate(REPL):
                if old in html:
                    html = html.replace(old, new)
                    used.add(i)
            for pid, shown in LIVEIFY.get(slug, []):
                html = liveify(html, pid, shown)
            if slug in SECTIONS:
                html, _ = insert_section(html, slug, SECTIONS[slug][0 if lang == 'en' else 1])
            h1 = re.search(r'<h1>[^<]*</h1>', html)
            # a real update: facts/prices/sections changed, or the post's own title got the new year
            real = html != orig or bool(h1 and year_fix(h1.group(0)) != h1.group(0))
            html = year_fix(html)
            if html != orig:
                if real and '"dateModified": "%s"' % TODAY not in orig:
                    html = bump_dates(html, lang)
                with io.open(f, 'w', encoding='utf-8', newline='\n') as fh:
                    fh.write(html)
                changed_posts.append('%s/%s' % (lang, slug))
    # other pages that link to the posts by title (blog index, shop guide boxes, related links)
    others = 0
    for f in glob.glob(os.path.join(ROOT, '3d', '**', '*.html'), recursive=True):
        if os.sep + 'blog' + os.sep in f and not f.endswith(os.path.join('blog', 'index.html')):
            continue
        with io.open(f, encoding='utf-8') as fh:
            t = fh.read()
        n = year_fix(t)
        if n != t:
            with io.open(f, 'w', encoding='utf-8', newline='\n') as fh:
                fh.write(n)
            others += 1
    # source scripts: same text fixes, so a rebuild keeps them
    srcs = 0
    for f in glob.glob(os.path.join(ROOT, 'scripts', '*.py')):
        if f.endswith('blog_refresh_2027_01.py'):
            continue
        with io.open(f, encoding='utf-8') as fh:
            t = fh.read()
        n = t
        for old, new in REPL:
            n = n.replace(old, new)
        n = year_fix(n)
        if n != t:
            with io.open(f, 'w', encoding='utf-8', newline='') as fh:
                fh.write(n)
            srcs += 1
    print('posts changed: %d' % len(changed_posts))
    for c in changed_posts:
        print('  ' + c)
    print('other pages (titles): %d, source scripts: %d' % (others, srcs))
    unused = [REPL[i][0][:70] for i in range(len(REPL)) if i not in used]
    print('replacements not found in any post: %d' % len(unused))
    for u in unused:
        print('  - ' + u)


if __name__ == '__main__':
    main()
