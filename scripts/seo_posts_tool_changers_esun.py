"""Bilingual (EN + AR) posts, 30 November 2026: Bambu Lab P3C, H3C vs P3C, and eSUN filament prices.

Data only, same schema as scripts/seo_posts_products.py.
Sources: P3C facts from Bambu Lab's launch post (blog.bambulab.com, 24 Nov 2026, technical specification and
prices); P3C price at Black Arrow 3D 8,299 SAR (confirmed by Afzal 9 Dec 2026); H3C facts,
prices, colours and eSUN settings from the live store (3d/assets/data/3d-products.json) and the eSUN post
(scripts/seo_posts_esun.py, eSUN's official pages). Pack offers from api/_lib/pricing.js (Starter 5 spools 2 SAR off
each, Maker 10 spools 4 SAR off, Pro 15 spools 5 SAR off).
"""

EN_DATE = 'November 30, 2026'
AR_DATE = '30 نوفمبر 2026'

P3C = '/3d/product/bambu-lab-p3c/'
H3C = '/3d/product/bambu-lab-h3c/'
P3C_AR = '/3d/ar/product/bambu-lab-p3c/'
H3C_AR = '/3d/ar/product/bambu-lab-h3c/'
ESUN_PLA = '/3d/product/esun-pla-basic-filament/'
ESUN_PETG = '/3d/product/esun-petg-basic-filament/'
ESUN_PLA_AR = '/3d/ar/product/esun-pla-basic-filament/'
ESUN_PETG_AR = '/3d/ar/product/esun-petg-basic-filament/'
OFFERS = '/3d/offers/'
OFFERS_AR = '/3d/ar/offers/'

POSTS = [
    # ------------------------------------------------------------------ P3C
    {
        'slug': 'bambu-lab-p3c-saudi-arabia-price-specs',
        'en': {
            'headline': 'Bambu Lab P3C in Saudi Arabia: Price, Specs and Pre-Order',
            'title': 'Bambu Lab P3C Price in Saudi Arabia (KSA) | Black Arrow 3D',
            'desc': 'Bambu Lab P3C Combo in Saudi Arabia: 8,299 SAR pre-order, 7-slot Swaptek tool changer with 5 PrintTools, 6-second colour change, AMS 3P, full specs.',
            'meta_line': 'Printer guide &middot; ' + EN_DATE + ' &middot; 5 min read',
            'lead': 'The Bambu Lab P3C takes the tool changer from the H3C and puts it in a smaller, cheaper printer. Here is what it is, what it costs in Saudi Arabia, the full specs, and who should buy it.',
            'card': ('Printer guide', '5 min read', 'Bambu Lab P3C in Saudi Arabia: price, specs, what is in the box and who it is for.'),
            'body': '''
          <h2>Quick answer</h2>
          <p>The <a href="''' + P3C + '''">Bambu Lab P3C Combo</a> is <strong>8,299&nbsp;SAR</strong> at Black Arrow 3D, VAT included, and is open for pre-order with delivery across Saudi Arabia. It is a multi-colour printer that <strong>changes tools instead of purging</strong>: five PrintTools come in the box, a colour change takes about 6 seconds, and far less filament ends up in the bin. Bambu Lab launched it on 24 November 2026 as the H3C's technology at about half the price.</p>

          <h2>What makes it different</h2>
          <p>Most multi-colour printers have one nozzle. To switch colour they cut the filament, load the next one and push the old colour out as waste, which is slow and uses a lot of plastic. The P3C uses Bambu Lab's <strong>Swaptek</strong> system instead: each colour sits in its own PrintTool with its own nozzle and heater, and the printer simply picks up the next tool. That is why a material change takes about 6 seconds and why multi-colour prints waste much less filament.</p>
          <p>It has <strong>seven tool slots</strong>. The Combo fills five with 0.4&nbsp;mm PrintTools and leaves two free, so you can add more colours, another nozzle size or a 2.85&nbsp;mm tool later. Spools live in the <strong>built-in AMS 3P</strong>, in closed compartments that help keep filament dry, which matters in humid coastal cities.</p>

          <h2>Full specifications</h2>
          <div class="b3d-table-wrap">
            <table>
              <tbody>
                <tr><td>Build volume</td><td>256 × 256 × 260&nbsp;mm</td></tr>
                <tr><td>Tool system</td><td>7-slot Swaptek tool changer, 5 PrintTools included</td></tr>
                <tr><td>Material change</td><td>About 6 seconds (Bambu Lab)</td></tr>
                <tr><td>Hot end / bed</td><td>Up to 300&nbsp;°C / up to 110&nbsp;°C</td></tr>
                <tr><td>Nozzles</td><td>Hardened steel, HRC 55+; 0.4&nbsp;mm included, 0.2, 0.6 and 0.8&nbsp;mm optional</td></tr>
                <tr><td>Filament</td><td>1.75&nbsp;mm; 2.85&nbsp;mm through the bypass feed</td></tr>
                <tr><td>Filament system</td><td>Built-in AMS 3P; optional drying of 2 slots up to 75&nbsp;°C</td></tr>
                <tr><td>Materials</td><td>PLA, PETG, PCTG, TPU, ABS, ASA, PA, PC, PET, PPA, carbon and glass-fibre grades, PVA and BVOH supports</td></tr>
                <tr><td>Air filtration</td><td>HEPA H11</td></tr>
                <tr><td>Size and weight</td><td>413 × 538 × 540&nbsp;mm, 26.5&nbsp;kg with the AMS 3P</td></tr>
              </tbody>
            </table>
          </div>
          <p>Bambu Lab has not published the P3C's top speed or camera details yet; we will add them when it does.</p>

          <h2>What is in the box</h2>
          <ul>
            <li>Bambu Lab P3C printer</li>
            <li>AMS 3P filament system</li>
            <li>Five 0.4&nbsp;mm PrintTools</li>
            <li>Textured PEI build plate and accessory box</li>
          </ul>
          <p>You only need filament to start. The drying module, extra PrintTools, other nozzle sizes and the 2.85&nbsp;mm tool are optional.</p>

          <h2>Who should buy the P3C</h2>
          <ul>
            <li><strong>Multi-colour printing without the waste:</strong> keychains, figures, signs and gifts in several colours print faster and use less filament than on a single-nozzle printer.</li>
            <li><strong>Small businesses and makers</strong> who print colour items to sell and are tired of purge waste and long colour-change times.</li>
            <li><strong>Mixed materials:</strong> rigid PLA with soft TPU parts, or dissolvable supports, in one print.</li>
          </ul>
          <p>If you need a bigger build volume, a heated chamber for engineering materials or nine tools, look at the <a href="/3d/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">H3C vs P3C comparison</a>. If you print mostly in one colour, a single-nozzle printer such as the Bambu Lab A1 or P2S costs much less.</p>

          <h2>Frequently asked questions</h2>
          <h3>How much is the Bambu Lab P3C in Saudi Arabia?</h3>
          <p>The P3C Combo with the AMS 3P and five PrintTools is 8,299&nbsp;SAR at Black Arrow 3D, VAT included.</p>
          <h3>When will it arrive?</h3>
          <p>It is on pre-order, with delivery expected by 7 January 2027. Pay half by bank transfer to reserve and the rest before delivery. We confirm the exact date with you on WhatsApp. Bambu Lab ships the printer and the AMS 3P in separate boxes, so they can arrive on different days.</p>
          <h3>How many colours can it print?</h3>
          <p>Five out of the box, seven with two extra PrintTools. With Bambu Lab's optional buffer and up to four external AMS units it can reach 22 colours in one print.</p>
          <h3>Does filament get cheaper with the printer?</h3>
          <p>Yes. With our <a href="''' + OFFERS + '''">Printer Starter Deal</a>, every filament spool in the same order as the printer is 5&nbsp;SAR off.</p>

          <div class="b3d-article__cta">
            <p>Bambu Lab P3C Combo, 8,299 SAR, pre-order now.</p>
            <a href="''' + P3C + '''" class="btn btn-primary">Pre-order the P3C</a>
            <a href="''' + OFFERS + '''" class="btn btn-outline">Filament offers</a>
          </div>

          <h2>Related</h2>
          <div class="b3d-article__related">
            <a href="/3d/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">H3C vs P3C</a>
            <a href="/3d/blog/bambu-lab-h3c-tool-changer-saudi-arabia/">Bambu Lab H3C in Saudi Arabia</a>
            <a href="/3d/blog/bambu-lab-printers-saudi-arabia-prices/">Bambu Lab printer prices in Saudi Arabia</a>
            <a href="/3d/shop/3d-printers/">All 3D printers</a>
          </div>
''',
        },
        'ar': {
            'headline': 'بامبو لاب P3C في السعودية: السعر والمواصفات والطلب المسبق',
            'title': 'سعر طابعة بامبو لاب P3C في السعودية | Black Arrow 3D',
            'desc': 'بامبو لاب P3C كومبو في السعودية: 8,299 ريال بالطلب المسبق، نظام Swaptek بسبع خانات وخمس أدوات طباعة، وتبديل اللون في 6 ثوانٍ، ووحدة AMS 3P.',
            'meta_line': 'دليل الطابعات &middot; ' + AR_DATE + ' &middot; 5 دقائق قراءة',
            'lead': 'تأخذ بامبو لاب P3C نظام تغيير الأدوات من طابعة H3C وتضعه في طابعة أصغر وأرخص. إليك ما هي، وكم سعرها في السعودية، ومواصفاتها الكاملة، ولمن تناسب.',
            'card': ('دليل الطابعات', '5 دقائق قراءة', 'بامبو لاب P3C في السعودية: السعر والمواصفات ومحتويات العلبة ولمن تناسب.'),
            'body': '''
          <h2>الإجابة السريعة</h2>
          <p>سعر <a href="''' + P3C_AR + '''">بامبو لاب P3C كومبو</a> في Black Arrow 3D هو <strong>8,299 ريال</strong> شامل الضريبة، ومتاحة للطلب المسبق مع التوصيل لجميع مناطق السعودية. هي طابعة متعددة الألوان <strong>تبدّل الأدوات بدل تنظيف الفوهة</strong>: خمس أدوات طباعة في العلبة، وتغيير اللون في نحو 6 ثوانٍ، وهدر أقل بكثير من الفلمنت. أطلقتها بامبو لاب في 24 نوفمبر 2026 كتقنية H3C بنحو نصف السعر.</p>

          <h2>ما الذي يميزها</h2>
          <p>معظم الطابعات متعددة الألوان فيها فوهة واحدة؛ ولتبديل اللون تقطع الفلمنت وتحمّل اللون التالي وتُخرج اللون القديم كهدر، وهذا بطيء ويستهلك كثيرًا من البلاستيك. أما P3C فتستخدم نظام <strong>Swaptek</strong> من بامبو لاب: كل لون في أداة طباعة PrintTool خاصة بفوهتها وسخانها، والطابعة تلتقط الأداة التالية فقط. لهذا يستغرق تبديل المادة نحو 6 ثوانٍ ويقل الهدر كثيرًا.</p>
          <p>فيها <strong>سبع خانات للأدوات</strong>؛ باقة Combo تملأ خمسًا منها بأدوات 0.4 مم وتترك خانتين فارغتين لتضيف لاحقًا ألوانًا أو مقاس فوهة آخر أو أداة 2.85 مم. وتُحفظ البكرات في <strong>وحدة AMS 3P المدمجة</strong> بحجرات مغلقة تساعد على إبقاء الفلمنت جافًا، وهذا مهم في المدن الساحلية الرطبة.</p>

          <h2>المواصفات الكاملة</h2>
          <div class="b3d-table-wrap">
            <table>
              <tbody>
                <tr><td>حجم الطباعة</td><td>256 × 256 × 260 مم</td></tr>
                <tr><td>نظام الأدوات</td><td>Swaptek بسبع خانات، مع 5 أدوات طباعة</td></tr>
                <tr><td>تبديل المادة</td><td>نحو 6 ثوانٍ (بامبو لاب)</td></tr>
                <tr><td>الهوت إند / السرير</td><td>حتى 300 °م / حتى 110 °م</td></tr>
                <tr><td>الفوهات</td><td>فولاذ مقسّى HRC 55+؛ 0.4 مم مرفقة، و0.2 و0.6 و0.8 مم اختيارية</td></tr>
                <tr><td>الفلمنت</td><td>1.75 مم؛ و2.85 مم عبر التغذية الجانبية</td></tr>
                <tr><td>نظام الفلمنت</td><td>وحدة AMS 3P مدمجة؛ تجفيف اختياري لخانتين حتى 75 °م</td></tr>
                <tr><td>الخامات</td><td>PLA وPETG وPCTG وTPU وABS وASA وPA وPC وPET وPPA، والأنواع المقوّاة بألياف الكربون والزجاج، ودعامات PVA وBVOH</td></tr>
                <tr><td>فلترة الهواء</td><td>HEPA H11</td></tr>
                <tr><td>الحجم والوزن</td><td>413 × 538 × 540 مم، و26.5 كجم مع وحدة AMS 3P</td></tr>
              </tbody>
            </table>
          </div>
          <p>لم تنشر بامبو لاب بعد السرعة القصوى لطابعة P3C ولا تفاصيل الكاميرا؛ سنضيفها عند نشرها.</p>

          <h2>محتويات العلبة</h2>
          <ul>
            <li>طابعة بامبو لاب P3C</li>
            <li>نظام الفلمنت AMS 3P</li>
            <li>خمس أدوات طباعة PrintTool مقاس 0.4 مم</li>
            <li>لوح طباعة PEI محبّب وعلبة ملحقات</li>
          </ul>
          <p>تحتاج إلى الفلمنت فقط لتبدأ. وحدة التجفيف وأدوات الطباعة الإضافية ومقاسات الفوهات الأخرى وأداة 2.85 مم كلها اختيارية.</p>

          <h2>لمن تناسب P3C</h2>
          <ul>
            <li><strong>الطباعة متعددة الألوان بلا هدر:</strong> الميداليات والمجسمات واللوحات والهدايا بعدة ألوان تُطبع أسرع وبفلمنت أقل من الطابعات ذات الفوهة الواحدة.</li>
            <li><strong>المشاريع الصغيرة وصنّاع المحتوى</strong> الذين يطبعون منتجات ملونة للبيع وتعبوا من هدر التنظيف وطول وقت تبديل الألوان.</li>
            <li><strong>خلط الخامات:</strong> أجزاء PLA صلبة مع أجزاء TPU مرنة، أو دعامات قابلة للذوبان، في طباعة واحدة.</li>
          </ul>
          <p>إن كنت تحتاج إلى حجم طباعة أكبر أو حجرة مسخّنة للخامات الهندسية أو تسع أدوات، فاطّلع على <a href="/3d/ar/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">مقارنة H3C وP3C</a>. وإن كنت تطبع غالبًا بلون واحد، فطابعة بفوهة واحدة مثل بامبو لاب A1 أو P2S أرخص بكثير.</p>

          <h2>أسئلة شائعة</h2>
          <h3>كم سعر بامبو لاب P3C في السعودية؟</h3>
          <p>سعر P3C كومبو مع وحدة AMS 3P وخمس أدوات طباعة هو 8,299 ريال في Black Arrow 3D شامل الضريبة.</p>
          <h3>متى تصل؟</h3>
          <p>متاحة بالطلب المسبق، والتسليم المتوقع بحلول 7 يناير 2027. ادفع النصف بالتحويل البنكي للحجز والباقي قبل التسليم، ونؤكد معك الموعد الدقيق عبر واتساب. تشحن بامبو لاب الطابعة ووحدة AMS 3P في صندوقين منفصلين، لذا قد يصلان في يومين مختلفين.</p>
          <h3>كم لونًا يمكنها أن تطبع؟</h3>
          <p>خمسة ألوان مباشرة، وسبعة بإضافة أداتي طباعة. ومع وحدة Buffer الاختيارية وحتى أربع وحدات AMS خارجية تصل إلى 22 لونًا في طباعة واحدة.</p>
          <h3>هل يرخص الفلمنت مع الطابعة؟</h3>
          <p>نعم. مع <a href="''' + OFFERS_AR + '''">عرض بداية الطابعة</a> تصبح كل بكرة فلمنت في طلب الطابعة نفسه أرخص بـ5 ريالات.</p>

          <div class="b3d-article__cta">
            <p>بامبو لاب P3C كومبو، 8,299 ريال، اطلبها الآن مسبقًا.</p>
            <a href="''' + P3C_AR + '''" class="btn btn-primary">اطلب P3C مسبقًا</a>
            <a href="''' + OFFERS_AR + '''" class="btn btn-outline">عروض الفلمنت</a>
          </div>

          <h2>مقالات ذات صلة</h2>
          <div class="b3d-article__related">
            <a href="/3d/ar/blog/bambu-lab-h3c-vs-p3c-which-tool-changer/">مقارنة H3C وP3C</a>
            <a href="/3d/ar/blog/bambu-lab-h3c-tool-changer-saudi-arabia/">بامبو لاب H3C في السعودية</a>
            <a href="/3d/ar/blog/bambu-lab-printers-saudi-arabia-prices/">أسعار طابعات بامبو لاب في السعودية</a>
            <a href="/3d/ar/shop/3d-printers/">كل الطابعات</a>
          </div>
''',
        },
    },
    # ------------------------------------------------------------------ H3C vs P3C
    {
        'slug': 'bambu-lab-h3c-vs-p3c-which-tool-changer',
        'en': {
            'headline': 'Bambu Lab H3C vs P3C: Which Tool Changer Should You Buy?',
            'title': 'Bambu Lab H3C vs P3C: Which to Buy in Saudi Arabia | Black Arrow 3D',
            'desc': 'Bambu Lab H3C vs P3C compared for Saudi buyers: price (18,199 vs 8,299 SAR), build volume, tools, temperatures, drying, size and which tool changer to choose.',
            'meta_line': 'Comparison &middot; ' + EN_DATE + ' &middot; 5 min read',
            'lead': 'Bambu Lab now makes two tool-changing printers. Both swap PrintTools in about 6 seconds instead of purging, but they are built for different buyers. Here is the difference in plain terms.',
            'card': ('Comparison', '5 min read', 'Bambu Lab H3C vs P3C: price, size, tools, temperatures and which tool changer to buy.'),
            'body': '''
          <h2>Quick answer</h2>
          <p>Buy the <a href="''' + P3C + '''">P3C</a> (8,299&nbsp;SAR) if you want fast, low-waste multi-colour printing in PLA, PETG and TPU at a sensible price. Buy the <a href="''' + H3C + '''">H3C</a> (18,199&nbsp;SAR) if you need bigger parts, nine tools, a heated chamber and higher temperatures for engineering materials. The H3C is in stock and the P3C is on pre-order at Black Arrow 3D, with delivery across Saudi Arabia.</p>

          <h2>Side by side</h2>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>H3C</th><th>P3C</th></tr></thead>
              <tbody>
                <tr><td>Price at Black Arrow 3D</td><td>18,199&nbsp;SAR</td><td>8,299&nbsp;SAR</td></tr>
                <tr><td>Build volume</td><td>330 × 320 × 325&nbsp;mm</td><td>256 × 256 × 260&nbsp;mm</td></tr>
                <tr><td>PrintTools</td><td>9 included</td><td>7 slots, 5 included</td></tr>
                <tr><td>Material change</td><td>About 6 seconds</td><td>About 6 seconds</td></tr>
                <tr><td>Hot end / bed</td><td>350&nbsp;°C / 120&nbsp;°C</td><td>300&nbsp;°C / 110&nbsp;°C</td></tr>
                <tr><td>Active chamber heating</td><td>Up to 65&nbsp;°C</td><td>Not listed by Bambu Lab</td></tr>
                <tr><td>Filament system</td><td>AMS 3H, 9 slots, 2 drying slots up to 85&nbsp;°C</td><td>AMS 3P, optional drying of 2 slots up to 75&nbsp;°C</td></tr>
                <tr><td>Max speed</td><td>1,400&nbsp;mm/s</td><td>Not published yet</td></tr>
                <tr><td>Filtration</td><td>HEPA H11</td><td>HEPA H11</td></tr>
                <tr><td>Weight</td><td>36.28&nbsp;kg with AMS 3H</td><td>26.5&nbsp;kg with AMS 3P</td></tr>
              </tbody>
            </table>
          </div>
          <p>Specs are Bambu Lab's own. Both printers use hardened-steel nozzles (0.2 to 0.8&nbsp;mm) and the FlexFeed extruder for 1.75&nbsp;mm and 2.85&nbsp;mm filament.</p>

          <h2>What they share</h2>
          <p>The core idea is the same. Each colour or material has its own PrintTool with its own nozzle and heater, so the printer changes tools instead of cutting and purging filament. That makes multi-colour prints faster and much less wasteful than on single-nozzle printers with an AMS. Both can mix nozzle sizes and rigid and flexible materials in one print.</p>

          <h2>Choose the P3C if</h2>
          <ul>
            <li>You print colourful items: keychains, figures, signs, gifts or products to sell.</li>
            <li>Most of your parts fit in 256&nbsp;mm and you print PLA, PETG, TPU or fibre-filled PLA/PETG.</li>
            <li>You want the tool-changer advantage for well under half the H3C's price, and room for two more tools later.</li>
          </ul>

          <h2>Choose the H3C if</h2>
          <ul>
            <li>You need large parts up to 330&nbsp;mm or nine materials ready at once.</li>
            <li>You print engineering materials such as nylon, PC or carbon-fibre grades that benefit from a heated chamber and a 350&nbsp;°C hot end.</li>
            <li>You run production for a business and value speed and capacity over price.</li>
          </ul>

          <h2>Frequently asked questions</h2>
          <h3>Is the P3C a cheaper H3C?</h3>
          <p>It uses the same Swaptek tool-changing idea in a smaller printer with fewer tools, lower maximum temperatures and no listed chamber heating, at well under half the price.</p>
          <h3>Can I add tools to the P3C later?</h3>
          <p>Yes. It has seven slots and the Combo fills five, so two more PrintTools can be added.</p>
          <h3>When do they arrive?</h3>
          <p>The H3C is in stock now. P3C delivery is expected by 7 January 2027.</p>

          <div class="b3d-article__cta">
            <p>The H3C is in stock now and the P3C is on pre-order.</p>
            <a href="''' + P3C + '''" class="btn btn-primary">Bambu Lab P3C, 8,299 SAR</a>
            <a href="''' + H3C + '''" class="btn btn-outline">Bambu Lab H3C, 18,199 SAR</a>
          </div>

          <h2>Related</h2>
          <div class="b3d-article__related">
            <a href="/3d/blog/bambu-lab-p3c-saudi-arabia-price-specs/">Bambu Lab P3C in Saudi Arabia</a>
            <a href="/3d/blog/bambu-lab-h3c-tool-changer-saudi-arabia/">Bambu Lab H3C in Saudi Arabia</a>
            <a href="/3d/blog/bambu-lab-vs-creality-vs-snapmaker/">Bambu Lab vs Creality vs Snapmaker</a>
            <a href="/3d/shop/3d-printers/">All 3D printers</a>
          </div>
''',
        },
        'ar': {
            'headline': 'بامبو لاب H3C مقابل P3C: أي طابعة لتغيير الأدوات تشتري؟',
            'title': 'مقارنة بامبو لاب H3C وP3C: أيهما تشتري في السعودية | Black Arrow 3D',
            'desc': 'مقارنة بامبو لاب H3C وP3C للمشترين في السعودية: السعر (18,199 مقابل 8,299 ريال)، وحجم الطباعة، والأدوات، والحرارة، والتجفيف، وأيهما تختار.',
            'meta_line': 'مقارنة &middot; ' + AR_DATE + ' &middot; 5 دقائق قراءة',
            'lead': 'أصبحت لدى بامبو لاب طابعتان لتغيير الأدوات. كلتاهما تبدّل أدوات الطباعة في نحو 6 ثوانٍ بدل التنظيف، لكن كل واحدة مصممة لمشترٍ مختلف. إليك الفرق بوضوح.',
            'card': ('مقارنة', '5 دقائق قراءة', 'بامبو لاب H3C مقابل P3C: السعر والحجم والأدوات والحرارة وأيهما تشتري.'),
            'body': '''
          <h2>الإجابة السريعة</h2>
          <p>اشترِ <a href="''' + P3C_AR + '''">P3C</a> (8,299 ريال) إن كنت تريد طباعة متعددة الألوان سريعة وقليلة الهدر بخامات PLA وPETG وTPU بسعر معقول. واشترِ <a href="''' + H3C_AR + '''">H3C</a> (18,199 ريال) إن كنت تحتاج إلى قطع أكبر وتسع أدوات وحجرة مسخّنة وحرارة أعلى للخامات الهندسية. H3C متوفرة الآن وP3C متاحة للطلب المسبق في Black Arrow 3D، مع التوصيل لجميع مناطق السعودية.</p>

          <h2>جنبًا إلى جنب</h2>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>H3C</th><th>P3C</th></tr></thead>
              <tbody>
                <tr><td>السعر في Black Arrow 3D</td><td>18,199 ريال</td><td>8,299 ريال</td></tr>
                <tr><td>حجم الطباعة</td><td>330 × 320 × 325 مم</td><td>256 × 256 × 260 مم</td></tr>
                <tr><td>أدوات الطباعة</td><td>9 مرفقة</td><td>7 خانات، 5 مرفقة</td></tr>
                <tr><td>تبديل المادة</td><td>نحو 6 ثوانٍ</td><td>نحو 6 ثوانٍ</td></tr>
                <tr><td>الهوت إند / السرير</td><td>350 °م / 120 °م</td><td>300 °م / 110 °م</td></tr>
                <tr><td>تسخين الحجرة النشط</td><td>حتى 65 °م</td><td>غير مذكور من بامبو لاب</td></tr>
                <tr><td>نظام الفلمنت</td><td>AMS 3H بتسع خانات وخانتي تجفيف حتى 85 °م</td><td>AMS 3P مع تجفيف اختياري لخانتين حتى 75 °م</td></tr>
                <tr><td>السرعة القصوى</td><td>1,400 مم/ث</td><td>لم تُنشر بعد</td></tr>
                <tr><td>الفلترة</td><td>HEPA H11</td><td>HEPA H11</td></tr>
                <tr><td>الوزن</td><td>36.28 كجم مع AMS 3H</td><td>26.5 كجم مع AMS 3P</td></tr>
              </tbody>
            </table>
          </div>
          <p>المواصفات من بامبو لاب نفسها. وتستخدم الطابعتان فوهات من الفولاذ المقسّى (من 0.2 إلى 0.8 مم) وطارد FlexFeed لفلمنت 1.75 مم و2.85 مم.</p>

          <h2>ما المشترك بينهما</h2>
          <p>الفكرة الأساسية واحدة: لكل لون أو خامة أداة طباعة خاصة بفوهتها وسخانها، فتبدّل الطابعة الأداة بدل قطع الفلمنت وتنظيفه. هذا يجعل الطباعة متعددة الألوان أسرع وأقل هدرًا بكثير من الطابعات ذات الفوهة الواحدة مع وحدة AMS. وكلتاهما تستطيع الجمع بين مقاسات فوهات مختلفة وبين خامات صلبة ومرنة في طباعة واحدة.</p>

          <h2>اختر P3C إن</h2>
          <ul>
            <li>كنت تطبع منتجات ملونة: ميداليات ومجسمات ولوحات وهدايا أو منتجات للبيع.</li>
            <li>كانت معظم قطعك ضمن 256 مم وتطبع PLA أو PETG أو TPU أو PLA/PETG المقوّى بالألياف.</li>
            <li>كنت تريد ميزة تغيير الأدوات بأقل من نصف سعر H3C، مع مكان لأداتين إضافيتين لاحقًا.</li>
          </ul>

          <h2>اختر H3C إن</h2>
          <ul>
            <li>كنت تحتاج إلى قطع كبيرة حتى 330 مم أو تسع خامات جاهزة معًا.</li>
            <li>كنت تطبع خامات هندسية مثل النايلون وPC والأنواع المقوّاة بألياف الكربون التي تستفيد من الحجرة المسخّنة وهوت إند 350 °م.</li>
            <li>كنت تدير إنتاجًا لمشروعك وتهمك السرعة والسعة أكثر من السعر.</li>
          </ul>

          <h2>أسئلة شائعة</h2>
          <h3>هل P3C نسخة أرخص من H3C؟</h3>
          <p>تستخدم فكرة Swaptek نفسها لتغيير الأدوات في طابعة أصغر بأدوات أقل وحرارة قصوى أقل ودون تسخين حجرة مذكور، وبأقل من نصف السعر.</p>
          <h3>هل يمكنني إضافة أدوات إلى P3C لاحقًا؟</h3>
          <p>نعم، فيها سبع خانات وتملأ باقة Combo خمسًا منها، فيمكن إضافة أداتي طباعة.</p>
          <h3>متى تصلان؟</h3>
          <p>طابعة H3C متوفرة الآن. أما P3C فالتسليم المتوقع بحلول 7 يناير 2027.</p>

          <div class="b3d-article__cta">
            <p>طابعة H3C متوفرة الآن، وطابعة P3C متاحة للطلب المسبق.</p>
            <a href="''' + P3C_AR + '''" class="btn btn-primary">بامبو لاب P3C، 8,299 ريال</a>
            <a href="''' + H3C_AR + '''" class="btn btn-outline">بامبو لاب H3C، 18,199 ريال</a>
          </div>

          <h2>مقالات ذات صلة</h2>
          <div class="b3d-article__related">
            <a href="/3d/ar/blog/bambu-lab-p3c-saudi-arabia-price-specs/">بامبو لاب P3C في السعودية</a>
            <a href="/3d/ar/blog/bambu-lab-h3c-tool-changer-saudi-arabia/">بامبو لاب H3C في السعودية</a>
            <a href="/3d/ar/blog/bambu-lab-vs-creality-vs-snapmaker/">بامبو لاب مقابل كريالتي وسنابميكر</a>
            <a href="/3d/ar/shop/3d-printers/">كل الطابعات</a>
          </div>
''',
        },
    },
    # ------------------------------------------------------------------ eSUN prices + packs
    {
        'slug': 'esun-filament-price-saudi-arabia',
        'en': {
            'headline': 'eSUN Filament Price in Saudi Arabia: Colours, Settings and Pack Deals',
            'title': 'eSUN Filament Price in Saudi Arabia (2027) | Black Arrow 3D',
            'desc': 'eSUN filament in Saudi Arabia: PLA Basic and PETG-Basic at 65 SAR per kilo, print settings, colours, and pack prices down to 60 SAR a spool.',
            'meta_line': 'Filament guide &middot; ' + EN_DATE + ' &middot; 4 min read',
            'lead': 'eSUN is one of the best-known filament makers, and its Basic Series is now stocked in Saudi Arabia. Here are the prices, the colours, the settings to start with, and how to pay less per spool.',
            'card': ('Filament guide', '4 min read', 'eSUN filament price in Saudi Arabia: PLA Basic and PETG-Basic, colours, settings and pack deals.'),
            'body': '''
          <h2>Quick answer</h2>
          <p><a href="''' + ESUN_PLA + '''">eSUN PLA Basic</a> and <a href="''' + ESUN_PETG + '''">eSUN PETG-Basic</a> are <strong><span data-b3d-price="esun-pla-basic-filament">65</span>&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D, VAT included, with delivery across Saudi Arabia. Buy them in a pack and the price drops to as little as <strong>60&nbsp;SAR a spool</strong>.</p>

          <h2>Pack prices</h2>
          <p>Mix any colours, and any brands, in one cart. The cart applies the pack by itself, with no code:</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th>Spools in your cart</th><th>Pack</th><th>eSUN price per spool</th><th>You save</th></tr></thead>
              <tbody>
                <tr><td>1–4</td><td>Normal price</td><td>65&nbsp;SAR</td><td>–</td></tr>
                <tr><td>5–9</td><td>Starter Pack</td><td>63&nbsp;SAR</td><td>10&nbsp;SAR on 5</td></tr>
                <tr><td>10–14</td><td>Maker Pack</td><td>61&nbsp;SAR</td><td>40&nbsp;SAR on 10</td></tr>
                <tr><td>15 or more</td><td>Pro Pack</td><td>60&nbsp;SAR</td><td>75&nbsp;SAR on 15</td></tr>
              </tbody>
            </table>
          </div>
          <p>Buying a 3D printer too? Then the <a href="''' + OFFERS + '''">Printer Starter Deal</a> makes every spool 5&nbsp;SAR off instead. See all offers on the <a href="''' + OFFERS + '''">Offers page</a>, or use <strong>Build your pack</strong> there to pick colours with a live counter.</p>

          <h2>Colours</h2>
          <p><strong>eSUN PLA Basic:</strong> Black, White, Grey, Blue, Dark Blue, Aqua, Green, Peak Green, Yellow, Orange, RGB Red, Pink, Barbie Pink, Purple, Brown and Gold.</p>
          <p><strong>eSUN PETG-Basic:</strong> Black, White, Grey, Silver, Blue and Red.</p>
          <p>Stock changes often; the product pages show what is available right now, with a photo of each colour.</p>

          <h2>Settings to start with</h2>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>Nozzle</td><td>210–230&nbsp;°C</td><td>240–260&nbsp;°C</td></tr>
                <tr><td>Bed</td><td>45–60&nbsp;°C</td><td>75–90&nbsp;°C</td></tr>
                <tr><td>Speed</td><td>up to 300&nbsp;mm/s</td><td>under 150&nbsp;mm/s</td></tr>
                <tr><td>Drying</td><td>50&nbsp;°C, 8–12 hours</td><td>60&nbsp;°C, 8 hours</td></tr>
              </tbody>
            </table>
          </div>
          <p>These are eSUN's own recommendations. On a Bambu Lab printer, the built-in eSUN PLA+ profile is a good starting point for PLA Basic. For a full comparison of the two materials, read <a href="/3d/blog/esun-pla-basic-vs-petg-basic-filament-guide/">eSUN PLA Basic vs PETG-Basic</a>.</p>

          <h2>Which one should I buy?</h2>
          <ul>
            <li><strong>PLA Basic</strong> for models, decor, gifts, keychains and school projects: easy to print, stiff and fast.</li>
            <li><strong>PETG-Basic</strong> for parts that sit in the sun, in a car or near heat, or that need to bend a little without snapping.</li>
          </ul>

          <h2>Frequently asked questions</h2>
          <h3>How much is eSUN filament in Saudi Arabia?</h3>
          <p><span data-b3d-price="esun-pla-basic-filament">65</span>&nbsp;SAR per 1&nbsp;kg spool for PLA Basic and PETG-Basic at Black Arrow 3D, VAT included, and less in packs: 63&nbsp;SAR from 5 spools, 61&nbsp;SAR from 10 and 60&nbsp;SAR from 15.</p>
          <h3>Can I mix eSUN with other brands in a pack?</h3>
          <p>Yes. Every filament spool in the cart counts towards the pack, whatever the brand or colour. Only TPU is not counted.</p>
          <h3>Does eSUN work in the Bambu Lab AMS?</h3>
          <p>Yes, the 1.75&nbsp;mm, 1&nbsp;kg spools load like any standard spool.</p>

          <div class="b3d-article__cta">
            <p>eSUN PLA Basic and PETG-Basic, 65 SAR, or 60 SAR in a Pro Pack.</p>
            <a href="''' + ESUN_PLA + '''" class="btn btn-primary">Shop eSUN PLA Basic</a>
            <a href="''' + OFFERS + '''" class="btn btn-outline">Build your pack</a>
          </div>

          <h2>Related</h2>
          <div class="b3d-article__related">
            <a href="/3d/blog/esun-pla-basic-vs-petg-basic-filament-guide/">eSUN PLA Basic vs PETG-Basic</a>
            <a href="/3d/blog/3d-printer-filament-price-saudi-arabia/">Filament prices in Saudi Arabia</a>
            <a href="/3d/blog/which-filament-for-which-print/">Which filament for which print</a>
            <a href="/3d/shop/filament/">All filament</a>
          </div>
''',
        },
        'ar': {
            'headline': 'سعر فلمنت eSUN في السعودية: الألوان والإعدادات وعروض الباقات',
            'title': 'سعر فلمنت eSUN في السعودية 2027 | Black Arrow 3D',
            'desc': 'فلمنت eSUN في السعودية: PLA Basic وPETG-Basic بسعر 65 ريالًا للكيلو، والألوان، وإعدادات الطباعة، وأسعار الباقات حتى 60 ريالًا للبكرة.',
            'meta_line': 'دليل الفلمنت &middot; ' + AR_DATE + ' &middot; 4 دقائق قراءة',
            'lead': 'eSUN من أشهر مصنّعي الفلمنت، وسلسلة Basic منها متوفرة الآن في السعودية. إليك الأسعار والألوان والإعدادات التي تبدأ بها، وكيف تدفع أقل للبكرة.',
            'card': ('دليل الفلمنت', '4 دقائق قراءة', 'سعر فلمنت eSUN في السعودية: PLA Basic وPETG-Basic والألوان والإعدادات وعروض الباقات.'),
            'body': '''
          <h2>الإجابة السريعة</h2>
          <p>سعر <a href="''' + ESUN_PLA_AR + '''">eSUN PLA Basic</a> و<a href="''' + ESUN_PETG_AR + '''">eSUN PETG-Basic</a> في Black Arrow 3D هو <strong><span data-b3d-price="esun-pla-basic-filament">65</span> ريالًا لبكرة 1 كجم</strong> شامل الضريبة، مع التوصيل لجميع مناطق السعودية. وعند الشراء بالباقة ينخفض السعر حتى <strong>60 ريالًا للبكرة</strong>.</p>

          <h2>أسعار الباقات</h2>
          <p>اخلط أي ألوان وأي علامات في سلة واحدة، والسلة تطبّق الباقة تلقائيًا دون كود:</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th>عدد البكرات في سلتك</th><th>الباقة</th><th>سعر بكرة eSUN</th><th>توفيرك</th></tr></thead>
              <tbody>
                <tr><td>1–4</td><td>السعر العادي</td><td>65 ريالًا</td><td>–</td></tr>
                <tr><td>5–9</td><td>باقة البداية</td><td>63 ريالًا</td><td>10 ريالات على 5</td></tr>
                <tr><td>10–14</td><td>باقة الصانع</td><td>61 ريالًا</td><td>40 ريالًا على 10</td></tr>
                <tr><td>15 فأكثر</td><td>باقة المحترفين</td><td>60 ريالًا</td><td>75 ريالًا على 15</td></tr>
              </tbody>
            </table>
          </div>
          <p>ستشتري طابعة ثلاثية الأبعاد أيضًا؟ عندها يجعل <a href="''' + OFFERS_AR + '''">عرض بداية الطابعة</a> كل بكرة أرخص بـ5 ريالات بدلًا من ذلك. شاهد كل العروض في <a href="''' + OFFERS_AR + '''">صفحة العروض</a>، أو استخدم <strong>كوّن باقتك</strong> هناك لاختيار الألوان مع عدّاد مباشر.</p>

          <h2>الألوان</h2>
          <p><strong>eSUN PLA Basic:</strong> أسود، أبيض، رمادي، أزرق، أزرق داكن، أزرق مائي، أخضر، أخضر فاتح، أصفر، برتقالي، أحمر RGB، وردي، باربي وردي، بنفسجي، بني، ذهبي.</p>
          <p><strong>eSUN PETG-Basic:</strong> أسود، أبيض، رمادي، فضي، أزرق، أحمر.</p>
          <p>يتغير المخزون باستمرار؛ صفحات المنتجات تعرض المتوفر الآن مع صورة لكل لون.</p>

          <h2>الإعدادات التي تبدأ بها</h2>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>الفوهة</td><td>210–230 °م</td><td>240–260 °م</td></tr>
                <tr><td>السرير</td><td>45–60 °م</td><td>75–90 °م</td></tr>
                <tr><td>السرعة</td><td>حتى 300 مم/ث</td><td>أقل من 150 مم/ث</td></tr>
                <tr><td>التجفيف</td><td>50 °م لمدة 8–12 ساعة</td><td>60 °م لمدة 8 ساعات</td></tr>
              </tbody>
            </table>
          </div>
          <p>هذه توصيات eSUN نفسها. وعلى طابعات بامبو لاب يعد ملف eSUN PLA+ المدمج نقطة بداية جيدة لـ PLA Basic. وللمقارنة الكاملة بين الخامتين اقرأ <a href="/3d/ar/blog/esun-pla-basic-vs-petg-basic-filament-guide/">eSUN PLA Basic مقابل PETG-Basic</a>.</p>

          <h2>أيهما أشتري؟</h2>
          <ul>
            <li><strong>PLA Basic</strong> للمجسمات والديكور والهدايا والميداليات والمشاريع المدرسية: سهل الطباعة وصلب وسريع.</li>
            <li><strong>PETG-Basic</strong> للقطع المعرّضة للشمس أو داخل السيارة أو قرب الحرارة، أو التي تحتاج أن تنثني قليلًا دون أن تنكسر.</li>
          </ul>

          <h2>أسئلة شائعة</h2>
          <h3>كم سعر فلمنت eSUN في السعودية؟</h3>
          <p><span data-b3d-price="esun-pla-basic-filament">65</span> ريالًا لبكرة 1 كجم من PLA Basic وPETG-Basic في Black Arrow 3D شامل الضريبة، وأقل في الباقات: 63 ريالًا من 5 بكرات، و61 ريالًا من 10، و60 ريالًا من 15.</p>
          <h3>هل يمكنني خلط eSUN مع علامات أخرى في الباقة؟</h3>
          <p>نعم. كل بكرة فلمنت في السلة تُحسب في الباقة مهما كانت العلامة أو اللون، ما عدا TPU.</p>
          <h3>هل يعمل eSUN في وحدة AMS من بامبو لاب؟</h3>
          <p>نعم، البكرات مقاس 1.75 مم ووزن 1 كجم تُركّب مثل أي بكرة قياسية.</p>

          <div class="b3d-article__cta">
            <p>eSUN PLA Basic وPETG-Basic بسعر 65 ريالًا، أو 60 ريالًا في باقة المحترفين.</p>
            <a href="''' + ESUN_PLA_AR + '''" class="btn btn-primary">تسوّق eSUN PLA Basic</a>
            <a href="''' + OFFERS_AR + '''" class="btn btn-outline">كوّن باقتك</a>
          </div>

          <h2>مقالات ذات صلة</h2>
          <div class="b3d-article__related">
            <a href="/3d/ar/blog/esun-pla-basic-vs-petg-basic-filament-guide/">eSUN PLA Basic مقابل PETG-Basic</a>
            <a href="/3d/ar/blog/3d-printer-filament-price-saudi-arabia/">أسعار الفلمنت في السعودية</a>
            <a href="/3d/ar/blog/which-filament-for-which-print/">أي فلمنت لأي طباعة</a>
            <a href="/3d/ar/shop/filament/">كل الفلمنت</a>
          </div>
''',
        },
    },
]
