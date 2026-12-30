"""Bilingual (EN + AR) eSUN filament post (November 2026): eSUN PLA Basic vs PETG-Basic.

Data only, same schema as scripts/seo_posts_products.py. Settings and material values are eSUN's own,
from its official product pages (esun3d.com/pla-basic-product and esun3d.com/petg-product, the
"Basic Series" PLA and PETG, read 28 Nov 2026). eSUN's test methods are its own, so the numbers are
compared only with each other, never with other brands' data sheets. Prices and colours are from the
live store (3d/assets/data/3d-products.json); the posts point to the product pages for current stock.
"""

EN_DATE = 'November 28, 2026'
AR_DATE = '28 نوفمبر 2026'

PLA = '/3d/product/esun-pla-basic-filament/'
PETG = '/3d/product/esun-petg-basic-filament/'
PLA_AR = '/3d/ar/product/esun-pla-basic-filament/'
PETG_AR = '/3d/ar/product/esun-petg-basic-filament/'

POSTS = [
    {
        'slug': 'esun-pla-basic-vs-petg-basic-filament-guide',
        'en': {
            'headline': 'eSUN PLA Basic vs PETG-Basic: Settings, Strength and Which to Buy',
            'title': 'eSUN PLA Basic vs PETG-Basic Filament (KSA) | Black Arrow 3D',
            'desc': 'eSUN filament in Saudi Arabia: official settings for eSUN PLA Basic and PETG-Basic, strength and heat compared, Bambu Lab use, drying, colours and price.',
            'meta_line': 'Filament guide &middot; ' + EN_DATE + ' &middot; 6 min read',
            'lead': 'eSUN is now at Black Arrow 3D. Its Basic Series covers the two filaments most people print with: PLA Basic for everyday models and PETG-Basic for tougher, heat-resistant parts. Here are eSUN\'s official settings and numbers, and which one to buy for what.',
            'card': ('Filament guide', '6 min read', 'eSUN PLA Basic vs PETG-Basic: official settings, strength and heat compared, Bambu Lab use, drying and colours.'),
            'body': '''
          <h2>Quick answer</h2>
          <p>Buy <a href="''' + PLA + '''">eSUN PLA Basic</a> for models, decor, gifts, prototypes and school projects: it is stiffer, prints more easily and runs fast, up to <strong>300&nbsp;mm/s</strong> according to eSUN. Buy <a href="''' + PETG + '''">eSUN PETG-Basic</a> for parts that get warm, sit outside or take knocks: it takes more heat before it deforms and absorbs impacts better. Both are <strong><span data-b3d-price="esun-pla-basic-filament">65</span>&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D, VAT included, 1.75&nbsp;mm, and eSUN says both work across the full Bambu Lab range.</p>

          <h2>Official print settings</h2>
          <p>These are eSUN's recommended settings from its official product pages:</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th>Setting</th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>Nozzle temperature</td><td>210–230&nbsp;°C</td><td>240–260&nbsp;°C</td></tr>
                <tr><td>Bed temperature</td><td>45–60&nbsp;°C</td><td>75–90&nbsp;°C</td></tr>
                <tr><td>Heated bed</td><td>Required</td><td>Required</td></tr>
                <tr><td>Part cooling fan</td><td>100%</td><td>100%</td></tr>
                <tr><td>Print speed</td><td>up to 300&nbsp;mm/s</td><td>under 150&nbsp;mm/s</td></tr>
                <tr><td>Drying</td><td>50&nbsp;°C, 8–12 hours</td><td>60&nbsp;°C, 8 hours</td></tr>
                <tr><td>Diameter / weight</td><td>1.75&nbsp;mm / 1&nbsp;kg</td><td>1.75&nbsp;mm / 1&nbsp;kg</td></tr>
              </tbody>
            </table>
          </div>
          <p>The big practical difference is speed. PLA Basic is made for fast printers and can be pushed hard. PETG-Basic wants to go slower, under 150&nbsp;mm/s, and hotter: run it fast and it strings and blobs. If you are not sure, start in the middle of each temperature range and adjust in 5&nbsp;°C steps.</p>

          <h2>Strength and heat compared</h2>
          <p>Both columns come from eSUN's own published data for the Basic Series. They show how the two materials compare with each other; real parts depend on the model, walls and infill.</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>Heat deflection temperature</td><td>about 54&nbsp;°C</td><td>about 64&nbsp;°C</td></tr>
                <tr><td>Tensile strength (XY / Z)</td><td>64 / 32&nbsp;MPa</td><td>35 / 29&nbsp;MPa</td></tr>
                <tr><td>Flexural strength (XY)</td><td>107&nbsp;MPa</td><td>42&nbsp;MPa</td></tr>
                <tr><td>Stiffness (flexural modulus XY)</td><td>3775&nbsp;MPa</td><td>1228&nbsp;MPa</td></tr>
                <tr><td>Elongation at break (XY)</td><td>4.6%</td><td>5.2%</td></tr>
                <tr><td>IZOD impact strength (XY)</td><td>3.3&nbsp;kJ/m²</td><td>4.9&nbsp;kJ/m²</td></tr>
                <tr><td>Density</td><td>1.24&nbsp;g/cm³</td><td>1.27&nbsp;g/cm³</td></tr>
              </tbody>
            </table>
          </div>
          <p>Read it like this: PLA Basic is much stiffer and stronger when you pull or bend it, so it holds sharp detail and stays rigid. PETG-Basic bends a little before it breaks, absorbs more impact and takes about 10&nbsp;°C more heat. That is why PETG is the one for clips, hooks, brackets and anything that gets dropped or warm, and PLA is the one for display pieces.</p>

          <h2>What eSUN says about each</h2>
          <p><strong>PLA Basic</strong> is eSUN's low-cost everyday PLA, with rich, consistent colours from basic shades to brighter ones. <strong>PETG-Basic</strong> is eSUN's standard PETG: eSUN describes it as tougher than ABS, resistant to water, chemicals and UV, keeping its colour outdoors, with a naturally glossy finish and strong layer adhesion, and says it prints without warping or cracking and needs no heated enclosure.</p>

          <h2>Saudi heat and humidity</h2>
          <p>A heat deflection temperature of about 54&nbsp;°C means PLA can soften in a hot store room or a car. PETG-Basic, at about 64&nbsp;°C, is the safer choice near windows, in the shade outdoors and in hot rooms. A car dashboard in summer sun can get hotter than both, so keep printed parts off the dash or test first. Both materials take in moisture from the air, PETG more so: in Jeddah, Dammam and Khobar keep opened spools in a sealed box with silica gel, and dry them at eSUN's temperatures if prints start to string or pop. Our <a href="/3d/blog/3d-printing-filament-saudi-heat-humidity/">heat and humidity guide</a> has more.</p>

          <h2>On Bambu Lab printers</h2>
          <p>eSUN says its filaments are compatible with the full Bambu Lab range and publishes Bambu Lab default settings on its website. The simple route in Bambu Studio is to pick a <em>Generic PLA</em> or <em>Generic PETG</em> profile and set eSUN's temperatures from the table above. For PETG on a smooth plate, a thin layer of glue helps the part release cleanly. Our <a href="/3d/blog/best-filament-for-bambu-lab-a1-ams-lite/">filament guide for the Bambu Lab A1 and AMS lite</a> covers the A1 series in more detail.</p>

          <h2>Colours and price</h2>
          <p>Both are <strong><span data-b3d-price="esun-pla-basic-filament">65</span>&nbsp;SAR per 1&nbsp;kg spool</strong> at Black Arrow 3D, VAT included, which works out at about <strong>0.065&nbsp;SAR per gram</strong>: a 50&nbsp;g phone stand uses about 3&nbsp;SAR of filament.</p>
          <ul>
            <li><strong>eSUN PLA Basic</strong>, 16 colours: Black, Aqua, Peak Green, RGB Red, Barbie Pink, Brown, White, Grey, Gold, Blue, Dark Blue, Green, Yellow, Orange, Pink and Purple.</li>
            <li><strong>eSUN PETG-Basic</strong>, 6 colours: Blue, Red, Silver, Grey, White and Black.</li>
          </ul>
          <p>The product pages show which colours are in stock today.</p>

          <h2>FAQ</h2>
          <h3>Is eSUN a good filament brand?</h3>
          <p>eSUN makes a wide range of filaments, and its Basic Series is its everyday line. It publishes its own print settings and test data, which are the figures in this guide.</p>
          <h3>What temperature for eSUN PLA Basic?</h3>
          <p>eSUN recommends 210–230&nbsp;°C on the nozzle and 45–60&nbsp;°C on the bed, with the part fan at 100%.</p>
          <h3>What temperature for eSUN PETG-Basic?</h3>
          <p>eSUN recommends 240–260&nbsp;°C on the nozzle and 75–90&nbsp;°C on the bed, with the part fan at 100% and a print speed under 150&nbsp;mm/s.</p>
          <h3>Does eSUN filament work with Bambu Lab printers?</h3>
          <p>Yes. eSUN says its filaments are compatible with the full Bambu Lab range and publishes Bambu Lab default settings. You can also start from a Generic PLA or Generic PETG profile.</p>
          <h3>Which is stronger, PLA Basic or PETG-Basic?</h3>
          <p>It depends on what you mean. In eSUN's data PLA Basic is stronger in pulling and bending and much stiffer; PETG-Basic absorbs more impact and takes more heat.</p>
          <h3>How much is eSUN filament in Saudi Arabia?</h3>
          <p>At Black Arrow 3D, eSUN PLA Basic and eSUN PETG-Basic are <span data-b3d-price="esun-pla-basic-filament">65</span>&nbsp;SAR per 1&nbsp;kg spool, VAT included, with delivery across Saudi Arabia.</p>

          <div class="b3d-article__cta">
            <p>eSUN PLA Basic and PETG-Basic, 65 SAR per kilo.</p>
            <a href="''' + PLA + '''" class="btn btn-primary">Shop eSUN PLA Basic</a>
            <a href="''' + PETG + '''" class="btn btn-outline">Shop eSUN PETG-Basic</a>
          </div>

          <h2>Related</h2>
          <div class="b3d-article__related">
            <a href="/3d/blog/pla-vs-petg-vs-abs-filament-guide/">PLA vs PETG vs ABS</a>
            <a href="/3d/blog/which-filament-for-which-print/">Which filament for which print</a>
            <a href="/3d/blog/3d-print-stringing-fix/">How to fix stringing</a>
            <a href="/3d/blog/3d-printer-filament-price-saudi-arabia/">Filament prices in Saudi Arabia</a>
            <a href="/3d/shop/filament/">All filament</a>
          </div>
''',
        },
        'ar': {
            'headline': 'فلمنت eSUN PLA Basic مقابل PETG-Basic: الإعدادات والقوة وأيهما تشتري',
            'title': 'فلمنت eSUN PLA Basic مقابل PETG-Basic في السعودية | Black Arrow 3D',
            'desc': 'فلمنت eSUN في السعودية: إعدادات الطباعة الرسمية لـ eSUN PLA Basic وPETG-Basic، ومقارنة القوة والحرارة، والاستخدام مع بامبو لاب، والتجفيف والألوان وسعر الكيلو.',
            'meta_line': 'دليل الفلمنت &middot; ' + AR_DATE + ' &middot; 6 دقائق قراءة',
            'lead': 'أصبح فلمنت eSUN متوفرًا في Black Arrow 3D. تضم سلسلة Basic منه الخامتين الأكثر استخدامًا: PLA Basic للمجسمات اليومية وPETG-Basic للقطع الأمتن والمقاومة للحرارة. إليك إعدادات eSUN الرسمية وأرقامها، وأي واحدة تشتري ولأي غرض.',
            'card': ('دليل الفلمنت', '6 دقائق قراءة', 'فلمنت eSUN PLA Basic مقابل PETG-Basic: الإعدادات الرسمية ومقارنة القوة والحرارة والاستخدام مع بامبو لاب والتجفيف والألوان.'),
            'body': '''
          <h2>الإجابة المختصرة</h2>
          <p>اشترِ <a href="''' + PLA_AR + '''">eSUN PLA Basic</a> للمجسمات والديكور والهدايا والنماذج الأولية والمشاريع المدرسية: فهو أصلب وأسهل طباعة وسريع، حتى <strong>300 مم/ث</strong> حسب eSUN. واشترِ <a href="''' + PETG_AR + '''">eSUN PETG-Basic</a> للقطع التي تسخن أو توضع في الخارج أو تتعرض للصدمات: فهو يتحمل حرارة أعلى قبل أن يتشوه ويمتص الصدمات أفضل. سعر كل منهما <strong><span data-b3d-price="esun-pla-basic-filament">65</span> ريالًا لبكرة 1 كجم</strong> في Black Arrow 3D شامل الضريبة، بقطر 1.75 مم، وتقول eSUN إن كليهما يعمل مع جميع طابعات بامبو لاب.</p>

          <h2>إعدادات الطباعة الرسمية</h2>
          <p>هذه هي الإعدادات الموصى بها من eSUN في صفحات منتجاتها الرسمية:</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th>الإعداد</th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>حرارة الفوهة</td><td>210–230 درجة</td><td>240–260 درجة</td></tr>
                <tr><td>حرارة السرير</td><td>45–60 درجة</td><td>75–90 درجة</td></tr>
                <tr><td>السرير الساخن</td><td>مطلوب</td><td>مطلوب</td></tr>
                <tr><td>مروحة التبريد</td><td>100%</td><td>100%</td></tr>
                <tr><td>سرعة الطباعة</td><td>حتى 300 مم/ث</td><td>أقل من 150 مم/ث</td></tr>
                <tr><td>التجفيف</td><td>50 درجة لمدة 8–12 ساعة</td><td>60 درجة لمدة 8 ساعات</td></tr>
                <tr><td>القطر / الوزن</td><td>1.75 مم / 1 كجم</td><td>1.75 مم / 1 كجم</td></tr>
              </tbody>
            </table>
          </div>
          <p>الفرق العملي الأكبر هو السرعة. صُنع PLA Basic للطابعات السريعة ويتحمل السرعة العالية، أما PETG-Basic فيحتاج إلى سرعة أقل من 150 مم/ث وحرارة أعلى، وإذا أسرعت به ظهرت الخيوط والكتل. إن لم تكن متأكدًا فابدأ من منتصف نطاق الحرارة وعدّل بخطوات 5 درجات.</p>

          <h2>مقارنة القوة والحرارة</h2>
          <p>الأرقام في العمودين من بيانات eSUN المنشورة لسلسلة Basic، وتوضح الفرق بين الخامتين فقط؛ القطع الفعلية تعتمد على المجسم والجدران والتعبئة.</p>
          <div class="b3d-table-wrap">
            <table>
              <thead><tr><th></th><th>PLA Basic</th><th>PETG-Basic</th></tr></thead>
              <tbody>
                <tr><td>درجة الانحراف الحراري</td><td>حوالي 54 درجة</td><td>حوالي 64 درجة</td></tr>
                <tr><td>مقاومة الشد (XY / Z)</td><td>64 / 32 ميجاباسكال</td><td>35 / 29 ميجاباسكال</td></tr>
                <tr><td>مقاومة الانحناء (XY)</td><td>107 ميجاباسكال</td><td>42 ميجاباسكال</td></tr>
                <tr><td>الصلابة (معامل الانحناء XY)</td><td>3775 ميجاباسكال</td><td>1228 ميجاباسكال</td></tr>
                <tr><td>الاستطالة عند الكسر (XY)</td><td>4.6%</td><td>5.2%</td></tr>
                <tr><td>مقاومة الصدمات IZOD (XY)</td><td>3.3 كيلوجول/م²</td><td>4.9 كيلوجول/م²</td></tr>
                <tr><td>الكثافة</td><td>1.24 جم/سم³</td><td>1.27 جم/سم³</td></tr>
              </tbody>
            </table>
          </div>
          <p>المعنى: PLA Basic أصلب بكثير وأقوى عند الشد والانحناء، فيحافظ على التفاصيل الدقيقة ويبقى متماسكًا. أما PETG-Basic فينثني قليلًا قبل أن ينكسر، ويمتص صدمات أكثر، ويتحمل حرارة أعلى بحوالي 10 درجات. لهذا يُستخدم PETG للمشابك والخطافات والحوامل وكل ما قد يسقط أو يسخن، ويُستخدم PLA لقطع العرض.</p>

          <h2>ماذا تقول eSUN عن كل منهما</h2>
          <p><strong>PLA Basic</strong> هو فلمنت PLA اليومي منخفض التكلفة من eSUN، بألوان غنية وثابتة من الدرجات الأساسية إلى الأكثر حيوية. و<strong>PETG-Basic</strong> هو فلمنت PETG القياسي من eSUN: تصفه eSUN بأنه أمتن من ABS، ومقاوم للماء والمواد الكيميائية والأشعة فوق البنفسجية، ويحافظ على لونه في الخارج، بلمعة طبيعية وترابط قوي بين الطبقات، وتقول إنه يُطبع دون تقوّس أو تشقق ولا يحتاج إلى حجرة مغلقة ساخنة.</p>

          <h2>حرارة السعودية ورطوبتها</h2>
          <p>درجة انحراف حراري تبلغ حوالي 54 درجة تعني أن PLA قد يلين في مستودع حار أو داخل السيارة. أما PETG-Basic بحوالي 64 درجة فهو الخيار الأكثر أمانًا قرب النوافذ وفي الظل خارج المنزل وفي الغرف الحارة. وقد يصبح تابلوه السيارة تحت شمس الصيف أسخن من الاثنين، فأبعد القطع المطبوعة عنه أو جرّبها أولًا. كلتا الخامتين تمتص الرطوبة من الهواء، وPETG أكثر: في جدة والدمام والخبر احفظ البكرات المفتوحة في صندوق محكم مع السيليكا جل، وجففها على حرارة eSUN إذا بدأت الطباعة تُخرج خيوطًا أو فرقعة. اقرأ <a href="/3d/ar/blog/3d-printing-filament-saudi-heat-humidity/">دليل الحرارة والرطوبة</a> للمزيد.</p>

          <h2>على طابعات بامبو لاب</h2>
          <p>تقول eSUN إن فلمنتاتها متوافقة مع جميع طابعات بامبو لاب، وتنشر إعدادات بامبو لاب الافتراضية على موقعها. الطريقة الأسهل في Bambu Studio هي اختيار ملف <em>Generic PLA</em> أو <em>Generic PETG</em> وضبط حرارة eSUN من الجدول أعلاه. ومع PETG على اللوح الأملس تساعد طبقة رقيقة من الغراء على فصل القطعة بسهولة. ويشرح <a href="/3d/ar/blog/best-filament-for-bambu-lab-a1-ams-lite/">دليل الفلمنت لطابعة بامبو لاب A1 وAMS lite</a> سلسلة A1 بتفصيل أكثر.</p>

          <h2>الألوان والسعر</h2>
          <p>سعر كل منهما <strong><span data-b3d-price="esun-pla-basic-filament">65</span> ريالًا لبكرة 1 كجم</strong> في Black Arrow 3D شامل الضريبة، أي حوالي <strong>0.065 ريال للجرام</strong>: حامل جوال وزنه 50 جم يستهلك فلمنت بحوالي 3 ريالات.</p>
          <ul>
            <li><strong>eSUN PLA Basic</strong> بـ16 لونًا: أسود، أزرق مائي، أخضر فاتح، أحمر RGB، وردي باربي، بني، أبيض، رمادي، ذهبي، أزرق، أزرق داكن، أخضر، أصفر، برتقالي، وردي، بنفسجي.</li>
            <li><strong>eSUN PETG-Basic</strong> بستة ألوان: أزرق، أحمر، فضي، رمادي، أبيض، أسود.</li>
          </ul>
          <p>تعرض صفحات المنتجات الألوان المتوفرة اليوم.</p>

          <h2>الأسئلة الشائعة</h2>
          <h3>هل eSUN علامة فلمنت جيدة؟</h3>
          <p>تصنع eSUN مجموعة واسعة من الفلمنتات، وسلسلة Basic هي خطها اليومي. وهي تنشر إعدادات الطباعة وبيانات الاختبار الخاصة بها، وهي الأرقام الواردة في هذا الدليل.</p>
          <h3>ما درجة الحرارة لـ eSUN PLA Basic؟</h3>
          <p>توصي eSUN بحرارة فوهة 210–230 درجة وسرير 45–60 درجة، مع مروحة تبريد 100%.</p>
          <h3>ما درجة الحرارة لـ eSUN PETG-Basic؟</h3>
          <p>توصي eSUN بحرارة فوهة 240–260 درجة وسرير 75–90 درجة، مع مروحة تبريد 100% وسرعة طباعة أقل من 150 مم/ث.</p>
          <h3>هل يعمل فلمنت eSUN مع طابعات بامبو لاب؟</h3>
          <p>نعم. تقول eSUN إن فلمنتاتها متوافقة مع جميع طابعات بامبو لاب وتنشر إعدادات بامبو لاب الافتراضية. ويمكنك أيضًا البدء من ملف Generic PLA أو Generic PETG.</p>
          <h3>أيهما أقوى، PLA Basic أم PETG-Basic؟</h3>
          <p>يعتمد على المقصود. حسب بيانات eSUN فإن PLA Basic أقوى عند الشد والانحناء وأصلب بكثير، أما PETG-Basic فيمتص صدمات أكثر ويتحمل حرارة أعلى.</p>
          <h3>كم سعر فلمنت eSUN في السعودية؟</h3>
          <p>في Black Arrow 3D سعر eSUN PLA Basic وeSUN PETG-Basic هو <span data-b3d-price="esun-pla-basic-filament">65</span> ريالًا لبكرة 1 كجم شامل الضريبة، مع التوصيل لكل مناطق السعودية.</p>

          <div class="b3d-article__cta">
            <p>فلمنت eSUN PLA Basic وPETG-Basic بسعر 65 ريالًا للكيلو.</p>
            <a href="''' + PLA_AR + '''" class="btn btn-primary">تسوّق eSUN PLA Basic</a>
            <a href="''' + PETG_AR + '''" class="btn btn-outline">تسوّق eSUN PETG-Basic</a>
          </div>

          <h2>مقالات ذات صلة</h2>
          <div class="b3d-article__related">
            <a href="/3d/ar/blog/pla-vs-petg-vs-abs-filament-guide/">مقارنة PLA وPETG وABS</a>
            <a href="/3d/ar/blog/which-filament-for-which-print/">أي فلمنت لأي طباعة</a>
            <a href="/3d/ar/blog/3d-print-stringing-fix/">كيف تعالج الخيوط في الطباعة</a>
            <a href="/3d/ar/blog/3d-printer-filament-price-saudi-arabia/">أسعار الفلمنت في السعودية</a>
            <a href="/3d/ar/shop/filament/">كل الفلمنت</a>
          </div>
''',
        },
    },
]
