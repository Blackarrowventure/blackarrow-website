"""Hand-written buyer advice for Bambu Lab product pages (EN + AR).

Added 24 Dec 2026 for the Bambu Lab SEO push: product pages had only template text,
so Google ranked our blog reviews above them for buy searches ("bambu lab a1 combo").
Each entry is unique text: who the product suits, Saudi-specific tips, and when to
pick another model (links to that product page). No prices here: prices are live
and already shown by seo_product_extras.lead_text().

Keys are catalog product ids. 'alt' = [(product id, EN reason, AR reason)].
"""

E = {
'bambu-lab-a1-mini': {
 'en': ["The A1 mini is the easiest way into 3D printing we sell. It levels itself, calibrates itself and prints straight from the Bambu Handy app, so most first-time owners in Saudi Arabia start their first print soon after unboxing.",
        "Its 180 mm cube is enough for keychains, phone stands, toys, name plates and school projects. The Combo adds the AMS lite for up to four colours in one print, which is what most families and students end up wanting.",
        "It is an open-frame printer: keep it away from the AC outlet and direct sun, and print PLA, PETG or TPU. In humid cities such as Jeddah and Dammam, store opened spools in a sealed box, because the AMS lite does not dry filament."],
 'ar': ["طابعة A1 mini هي أسهل بداية في عالم الطباعة ثلاثية الأبعاد في متجرنا. تضبط مستوى السرير والمعايرة بنفسها، وتطبع مباشرة من تطبيق Bambu Handy، لذلك يبدأ أغلب المالكين الجدد في السعودية أول طباعة بعد فتح الصندوق بوقت قصير.",
        "مساحة الطباعة 180 مم تكفي للميداليات وحوامل الجوال والألعاب ولوحات الأسماء والمشاريع المدرسية. وتضيف باقة Combo وحدة AMS lite للطباعة بأربعة ألوان في القطعة نفسها، وهذا ما تفضّله أغلب العائلات والطلاب.",
        "الطابعة مفتوحة الإطار: أبعدها عن فتحة المكيف وأشعة الشمس، واطبع بخامات PLA وPETG وTPU. وفي المدن الرطبة مثل جدة والدمام احفظ البكرات المفتوحة في علبة محكمة، لأن AMS lite لا يجفف الفلمنت."],
 'alt': [('bambu-lab-a1', 'you want bigger prints (256 mm) with the same easy setup', 'تريد قطعًا أكبر (256 مم) بنفس سهولة الإعداد'),
         ('bambu-lab-p1s', 'you plan to print ABS or ASA, which need an enclosed printer', 'تنوي الطباعة بخامة ABS أو ASA التي تحتاج طابعة مغلقة')]},

'bambu-lab-a1': {
 'en': ["The A1 is the printer we recommend most often to home users and small businesses in Saudi Arabia. It keeps the A1 mini's automatic calibration and quiet motion, but the 256 mm cube fits helmets, organisers, cosplay parts and four keychains at once.",
        "Choose the Combo if you want colour: the AMS lite feeds four spools and swaps them during the print, so signs, logos and gifts come out multi-colour without painting. You can add the AMS lite later, but the Combo costs less than buying the two separately.",
        "Like the A1 mini it is open-frame, so it suits PLA, PETG and TPU rather than ABS. The quick-swap hot end makes nozzle changes a one-minute job, and we sell spare A1 hot ends."],
 'ar': ["طابعة A1 هي أكثر طابعة ننصح بها للاستخدام المنزلي والمشاريع الصغيرة في السعودية. تحتفظ بالمعايرة التلقائية والحركة الهادئة الموجودة في A1 mini، لكن مساحة 256 مم تتسع للخوذ والمنظمات وقطع الكوسبلاي أو أربع ميداليات دفعة واحدة.",
        "اختر باقة Combo إذا كنت تريد الألوان: وحدة AMS lite تغذي أربع بكرات وتبدّل بينها أثناء الطباعة، فتخرج اللوحات والشعارات والهدايا ملونة بدون دهان. يمكنك إضافة AMS lite لاحقًا، لكن سعر الباقة أقل من شراء القطعتين منفصلتين.",
        "مثل A1 mini هي مفتوحة الإطار، لذلك تناسب PLA وPETG وTPU وليس ABS. ورأس الطباعة سريع الفك يجعل تغيير النوزل عملًا لا يتجاوز دقيقة، ونبيع رؤوس A1 الاحتياطية."],
 'alt': [('bambu-lab-a2l', 'you need an even larger plate (330 x 320 mm)', 'تحتاج سريرًا أكبر (330 × 320 مم)'),
         ('bambu-lab-p2s', 'you want an enclosed, faster printer for ABS, ASA and carbon-fibre blends', 'تريد طابعة مغلقة وأسرع لخامات ABS وASA والمخلوطة بألياف الكربون'),
         ('bambu-lab-a1-mini', 'your prints are small and budget matters most', 'قطعك صغيرة والميزانية هي الأهم')]},

'bambu-lab-a2l': {
 'en': ["The A2L is the large-format member of the A series: 330 x 320 x 325 mm of build space with the same automatic calibration, built-in filament cutter and app control as the A1.",
        "It is the printer to pick when you print big signs, display stands, architecture models or batches of products for a shop, and you do not want to split parts into pieces. Flow-dynamics calibration runs on its own before each print, which keeps large flat parts consistent.",
        "It stays open-frame, so it is best with PLA, PETG and TPU. In summer keep the room steady (no fan blowing on the bed) to avoid warping on long, wide prints. The Combo adds the AMS lite for four colours."],
 'ar': ["طابعة A2L هي الطابعة كبيرة الحجم في سلسلة A: مساحة طباعة 330 × 320 × 325 مم مع نفس المعايرة التلقائية وقاطع الفلمنت المدمج والتحكم عبر التطبيق الموجود في A1.",
        "اخترها عندما تطبع لوحات كبيرة أو حوامل عرض أو مجسمات معمارية أو دفعات من المنتجات للبيع، ولا تريد تقسيم القطع. وتعمل معايرة التدفق تلقائيًا قبل كل طباعة، فتبقى القطع المسطحة الكبيرة متناسقة.",
        "تبقى مفتوحة الإطار، لذلك تناسبها خامات PLA وPETG وTPU. وفي الصيف حافظ على جو الغرفة ثابتًا (بدون مروحة على السرير) لتجنب الانحناء في الطباعات الطويلة والعريضة. وتضيف باقة Combo وحدة AMS lite لأربعة ألوان."],
 'alt': [('bambu-lab-a1', 'most of your prints fit inside 256 mm', 'أغلب قطعك تتسع في 256 مم'),
         ('bambu-lab-h2s-combo', 'you want the same big size in an enclosed, heated-chamber printer', 'تريد نفس الحجم الكبير في طابعة مغلقة بحجرة مُدفّأة')]},

'bambu-lab-p1s': {
 'en': ["The P1S is the simplest enclosed Bambu Lab printer. The closed body and carbon filter make it the entry point for ABS and ASA, the plastics that survive a car interior in a Saudi summer, while it still prints PLA and PETG at full speed.",
        "It is a proven, well-documented machine with a large community, so spare parts, profiles and fixes are easy to find. The AMS is sold separately, so you can start single-colour and add colour later.",
        "Pick it if you want enclosure on a tighter budget. If you want the newer screen, faster motion and the AMS 2 Pro with filament drying, the P2S Combo is the step up."],
 'ar': ["طابعة P1S هي أبسط طابعة مغلقة من Bambu Lab. الهيكل المغلق وفلتر الكربون يجعلانها نقطة البداية لخامتي ABS وASA، وهما البلاستيك الذي يتحمل حرارة السيارة في صيف السعودية، مع طباعة PLA وPETG بسرعتها الكاملة.",
        "طابعة مجربة وموثقة جيدًا ولها مجتمع كبير، لذلك من السهل إيجاد قطع الغيار وإعدادات الطباعة والحلول. وحدة AMS تُباع منفصلة، فيمكنك البدء بلون واحد وإضافة الألوان لاحقًا.",
        "اخترها إذا كنت تريد طابعة مغلقة بميزانية أقل. وإذا أردت الشاشة الأحدث والحركة الأسرع ووحدة AMS 2 Pro مع تجفيف الفلمنت فإن P2S Combo هي الخطوة التالية."],
 'alt': [('bambu-lab-p2s', 'you want the newer enclosed model with filament drying in the Combo', 'تريد الطراز المغلق الأحدث مع تجفيف الفلمنت في باقة Combo'),
         ('bambu-lab-a1', 'you only print PLA and want multi-colour for less', 'تطبع PLA فقط وتريد ألوانًا متعددة بتكلفة أقل')]},

'bambu-lab-p2s': {
 'en': ["The P2S is the enclosed all-rounder of the current line-up: hardened-steel nozzle, 600 mm/s top speed, a 5-inch touchscreen and an activated-carbon filter. It handles PLA and PETG for everyday parts and ABS, ASA, PC, nylon and carbon-fibre blends for functional ones.",
        "The Combo comes with the AMS 2 Pro, which dries filament up to 65 °C while it feeds four colours. That matters in Saudi Arabia: coastal humidity ruins PETG and nylon spools, and drying them in the AMS saves buying a separate dryer.",
        "It is the printer we suggest for engineers, workshops, print farms and makers who have outgrown an A1 and want one machine that does everything."],
 'ar': ["طابعة P2S هي الطابعة المغلقة الشاملة في التشكيلة الحالية: نوزل من الفولاذ المقوّى، وسرعة قصوى 600 مم/ث، وشاشة لمس 5 بوصات، وفلتر كربون نشط. تطبع PLA وPETG للقطع اليومية، وABS وASA وPC والنايلون والخامات المخلوطة بألياف الكربون للقطع الوظيفية.",
        "تأتي باقة Combo مع وحدة AMS 2 Pro التي تجفف الفلمنت حتى 65 درجة مئوية أثناء تغذية أربعة ألوان. وهذا مهم في السعودية: رطوبة المدن الساحلية تُفسد بكرات PETG والنايلون، وتجفيفها داخل AMS يغنيك عن شراء مجفف منفصل.",
        "هي الطابعة التي ننصح بها للمهندسين والورش ومزارع الطباعة والهواة الذين تجاوزوا A1 ويريدون جهازًا واحدًا يفعل كل شيء."],
 'alt': [('bambu-lab-p1s', 'you want an enclosed printer for less and can add an AMS later', 'تريد طابعة مغلقة بسعر أقل ويمكنك إضافة AMS لاحقًا'),
         ('bambu-lab-x2d-combo', 'you want two nozzles for soluble supports or two materials in one print', 'تريد نوزلين للدعامات القابلة للذوبان أو خامتين في الطباعة نفسها'),
         ('bambu-lab-p3c', 'you want almost no purge waste when printing many colours', 'تريد هدرًا شبه معدوم عند الطباعة بألوان كثيرة')]},

'bambu-lab-p3c': {
 'en': ["The P3C is Bambu Lab's tool-changer for the 256 mm class. Instead of purging one nozzle between colours, it swaps between up to seven PrintTools (five included), so a colour change takes about six seconds and wastes almost no filament.",
        "That changes the cost of multi-colour work: a four-colour sign that throws away a pile of purge on a single-nozzle printer comes out nearly clean here. It also lets you mix materials, such as PLA with a soluble support, in the same print.",
        "Pick it if you sell multi-colour products, logos and keychains, or simply hate purge waste. The built-in AMS 3P keeps spools in closed compartments and can dry two of them."],
 'ar': ["طابعة P3C هي طابعة تبديل الأدوات من Bambu Lab بفئة 256 مم. بدل تنظيف نوزل واحد بين الألوان، تبدّل بين ما يصل إلى سبع أدوات طباعة (خمس منها مرفقة)، فيستغرق تغيير اللون حوالي ست ثوانٍ مع هدر شبه معدوم للفلمنت.",
        "هذا يغيّر تكلفة الطباعة الملونة: لوحة بأربعة ألوان ترمي كومة من الهدر في الطابعة ذات النوزل الواحد تخرج هنا شبه نظيفة. كما تسمح بخلط الخامات، مثل PLA مع دعامات قابلة للذوبان، في الطباعة نفسها.",
        "اخترها إذا كنت تبيع منتجات وشعارات وميداليات ملونة، أو لا تحب هدر الفلمنت. ووحدة AMS 3P المدمجة تحفظ البكرات في حجرات مغلقة ويمكنها تجفيف اثنتين منها."],
 'alt': [('bambu-lab-h3c', 'you need the bigger 330 mm build size, nine tools and a heated chamber', 'تحتاج مساحة 330 مم الأكبر وتسع أدوات وحجرة مُدفّأة'),
         ('bambu-lab-p2s', 'you mostly print one or two colours', 'تطبع غالبًا بلون أو لونين')]},

'bambu-lab-h3c': {
 'en': ["The H3C is the flagship tool-changer: a 330 x 320 x 325 mm build volume, nine PrintTools, hot ends up to 350 °C and an actively heated chamber up to 65 °C. The AMS 3H holds nine spools and dries two at up to 85 °C.",
        "It is built for businesses: large multi-colour signage, engineering parts in PC and nylon, and production runs where every gram of purge waste costs money. Colour and material swaps take about six seconds each.",
        "If you do not need the large size or engineering materials, the P3C gives you the same tool-changing idea in a smaller, lower-cost printer."],
 'ar': ["طابعة H3C هي طابعة تبديل الأدوات الرائدة: مساحة طباعة 330 × 320 × 325 مم، وتسع أدوات طباعة، ورؤوس حتى 350 درجة مئوية، وحجرة مُدفّأة حتى 65 درجة. ووحدة AMS 3H تتسع لتسع بكرات وتجفف اثنتين حتى 85 درجة.",
        "صُممت للشركات: لوحات كبيرة متعددة الألوان، وقطع هندسية من PC والنايلون، وإنتاج بكميات يكون فيه كل غرام من الهدر تكلفة. ويستغرق تبديل اللون أو الخامة حوالي ست ثوانٍ.",
        "إذا لم تكن تحتاج الحجم الكبير أو الخامات الهندسية، فإن P3C تقدم فكرة تبديل الأدوات نفسها في طابعة أصغر وأقل تكلفة."],
 'alt': [('bambu-lab-p3c', 'a 256 mm build size is enough', 'تكفيك مساحة 256 مم'),
         ('bambu-lab-h2d-combo', 'two nozzles are enough and you want the H2 platform', 'يكفيك نوزلان وتريد منصة H2')]},

'bambu-lab-x2d-combo': {
 'en': ["The X2D puts two nozzles, an actively heated chamber (up to 65 °C) and HEPA plus carbon filtration into the 256 mm size class. The AMS 2 Pro is included for four colours with drying.",
        "Two nozzles mean one can print the part and the other a different material, such as soluble PVA supports or flexible TPU on a rigid body, with far less purging than a single-nozzle printer.",
        "It suits offices, labs and schools that want closed, filtered printing of engineering plastics without the larger footprint of the H2 series."],
 'ar': ["تجمع طابعة X2D نوزلين وحجرة مُدفّأة (حتى 65 درجة مئوية) وفلترة HEPA مع الكربون في فئة 256 مم. ووحدة AMS 2 Pro مرفقة لأربعة ألوان مع التجفيف.",
        "وجود نوزلين يعني أن أحدهما يطبع القطعة والآخر يطبع خامة مختلفة، مثل دعامات PVA القابلة للذوبان أو TPU المرن على جسم صلب، مع هدر أقل بكثير من الطابعة ذات النوزل الواحد.",
        "تناسب المكاتب والمختبرات والمدارس التي تريد طباعة مغلقة ومفلترة للخامات الهندسية بدون الحجم الأكبر لسلسلة H2."],
 'alt': [('bambu-lab-h2d-combo', 'you want two nozzles and a much bigger build volume', 'تريد نوزلين ومساحة طباعة أكبر بكثير'),
         ('bambu-lab-p2s', 'one nozzle is enough for your work', 'يكفي عملك نوزل واحد')]},

'bambu-lab-h2s-combo': {
 'en': ["The H2S is the single-nozzle H2 printer: the tallest build volume in the H2 family (340 x 320 x 340 mm), 350 °C hot end, actively heated chamber and full HEPA plus carbon filtration. The AMS 2 Pro is included.",
        "Pick it for large functional parts in ABS, ASA, PC and nylon, such as enclosures, jigs and fixtures, where size and a warm chamber matter more than a second nozzle.",
        "It is the large, enclosed alternative to the open-frame A2L for workshops that print engineering materials."],
 'ar': ["طابعة H2S هي طابعة H2 ذات النوزل الواحد: أعلى مساحة طباعة في عائلة H2 (340 × 320 × 340 مم)، ورأس حتى 350 درجة مئوية، وحجرة مُدفّأة، وفلترة HEPA مع الكربون. ووحدة AMS 2 Pro مرفقة.",
        "اخترها للقطع الوظيفية الكبيرة من ABS وASA وPC والنايلون، مثل الصناديق والقوالب وأدوات التثبيت، حيث يهم الحجم والحجرة الدافئة أكثر من نوزل ثانٍ.",
        "هي البديل الكبير والمغلق لطابعة A2L المفتوحة للورش التي تطبع الخامات الهندسية."],
 'alt': [('bambu-lab-h2d-combo', 'you want two nozzles for supports or two materials', 'تريد نوزلين للدعامات أو لخامتين'),
         ('bambu-lab-a2l', 'you print mostly PLA and want a big printer for less', 'تطبع غالبًا PLA وتريد طابعة كبيرة بسعر أقل')]},

'bambu-lab-h2d-combo': {
 'en': ["The H2D is the dual-nozzle H2 printer: 350 x 320 x 325 mm across both nozzles, 350 °C hot ends, heated chamber, HEPA plus carbon filtration, and the AMS 2 Pro included.",
        "With two nozzles it prints soluble supports, two materials or two colours with very little purge, which makes it a strong choice for product designers, universities and engineering teams.",
        "Choose the H2C instead if you want quick nozzle switching for many colours, or the H2S if one nozzle and its taller build volume suit you better."],
 'ar': ["طابعة H2D هي طابعة H2 ذات النوزلين: مساحة 350 × 320 × 325 مم بالنوزلين معًا، ورؤوس حتى 350 درجة مئوية، وحجرة مُدفّأة، وفلترة HEPA مع الكربون، ووحدة AMS 2 Pro مرفقة.",
        "بفضل النوزلين تطبع دعامات قابلة للذوبان أو خامتين أو لونين بهدر قليل جدًا، مما يجعلها خيارًا قويًا لمصممي المنتجات والجامعات والفرق الهندسية.",
        "اختر H2C بدلًا منها إذا أردت تبديلًا سريعًا للنوزل لألوان كثيرة، أو H2S إذا كان النوزل الواحد مع مساحتها الأعلى يناسبك أكثر."],
 'alt': [('bambu-lab-h2c-combo', 'you print many colours and want less purge waste', 'تطبع ألوانًا كثيرة وتريد هدرًا أقل'),
         ('bambu-lab-h2s-combo', 'one nozzle is enough', 'يكفيك نوزل واحد')]},

'bambu-lab-h2c-combo': {
 'en': ["The H2C takes the H2 platform (330 x 320 x 325 mm, 350 °C, heated chamber up to 65 °C, HEPA plus carbon) and adds fast nozzle switching for multi-colour and multi-material printing with far less purge waste.",
        "It is aimed at studios and businesses printing colourful products in volume, where purge waste and print time add up quickly. The AMS 2 Pro is included and dries filament up to 65 °C.",
        "If you mostly need two materials rather than many colours, the H2D is the simpler choice."],
 'ar': ["تأخذ طابعة H2C منصة H2 (330 × 320 × 325 مم، و350 درجة مئوية، وحجرة مُدفّأة حتى 65 درجة، وفلترة HEPA مع الكربون) وتضيف تبديلًا سريعًا للنوزل للطباعة متعددة الألوان والخامات بهدر أقل بكثير.",
        "موجهة للاستوديوهات والشركات التي تطبع منتجات ملونة بكميات كبيرة، حيث يتراكم الهدر ووقت الطباعة بسرعة. ووحدة AMS 2 Pro مرفقة وتجفف الفلمنت حتى 65 درجة.",
        "إذا كنت تحتاج غالبًا خامتين وليس ألوانًا كثيرة، فإن H2D هي الخيار الأبسط."],
 'alt': [('bambu-lab-h2d-combo', 'two materials matter more than many colours', 'تهمك خامتان أكثر من ألوان كثيرة'),
         ('bambu-lab-h3c', 'you want nine tools and an AMS that dries at 85 °C', 'تريد تسع أدوات ووحدة AMS تجفف حتى 85 درجة')]},

'bambu-lab-x1e-combo': {
 'en': ["The X1E is the enterprise version of the X1: enclosed, actively heated chamber up to 60 °C, 320 °C hardened-steel hot end, HEPA plus carbon filtration, lidar and AI failure detection.",
        "What sets it apart is the network side: Ethernet, WPA2-Enterprise Wi-Fi and a LAN-only mode, so it can run on company and government networks that block cloud services.",
        "Buy it when IT security rules decide the printer. For home and small business use, the P2S or H2 series give you more for the money."],
 'ar': ["طابعة X1E هي النسخة المؤسسية من X1: مغلقة مع حجرة مُدفّأة حتى 60 درجة مئوية، ورأس فولاذ مقوّى حتى 320 درجة، وفلترة HEPA مع الكربون، وليدار وكشف أخطاء بالذكاء الاصطناعي.",
        "ما يميزها هو الشبكة: منفذ Ethernet، وWi-Fi بمعيار WPA2-Enterprise، ووضع العمل على الشبكة المحلية فقط، لتعمل على شبكات الشركات والجهات الحكومية التي تحجب الخدمات السحابية.",
        "اشترها عندما تكون قواعد أمن المعلومات هي التي تحدد الطابعة. أما للاستخدام المنزلي والأعمال الصغيرة فإن P2S أو سلسلة H2 تقدم قيمة أكبر."],
 'alt': [('bambu-lab-p2s', 'you do not need enterprise network features', 'لا تحتاج ميزات الشبكات المؤسسية'),
         ('bambu-lab-h2s-combo', 'you want a bigger, newer enclosed printer', 'تريد طابعة مغلقة أكبر وأحدث')]},

'bambu-ams-lite': {
 'en': ["The AMS lite turns an A1, A1 mini or A2L into a four-colour printer. It reads Bambu Lab spools by RFID, so colour and material settings fill in by themselves, and it switches spools during the print.",
        "It has no drying and no cover, so in humid Saudi cities keep spare spools sealed and use a filament dryer for PETG and TPU. If you are buying the printer now, the Combo bundle is the cheaper way to get the AMS lite."],
 'ar': ["وحدة AMS lite تحوّل طابعات A1 وA1 mini وA2L إلى طابعة بأربعة ألوان. تقرأ بكرات Bambu Lab عبر RFID فتُملأ إعدادات اللون والخامة تلقائيًا، وتبدّل البكرات أثناء الطباعة.",
        "لا تحتوي على تجفيف ولا غطاء، لذلك في المدن الرطبة احفظ البكرات الاحتياطية محكمة واستخدم مجفف فلمنت لخامتي PETG وTPU. وإذا كنت ستشتري الطابعة الآن فإن باقة Combo هي الطريقة الأرخص للحصول على AMS lite."],
 'alt': [('bambu-ams-2-pro', 'you have a P or X series printer, or want built-in drying', 'لديك طابعة من سلسلة P أو X أو تريد تجفيفًا مدمجًا')]},

'bambu-ams-2-pro': {
 'en': ["The AMS 2 Pro is Bambu Lab's four-spool feeder with active drying up to 65 °C. It dries PETG, TPU and nylon while it prints, which is the main reason we recommend it for buyers in Jeddah, Dammam, Khobar and other humid cities.",
        "You can chain AMS units for up to 24 filaments on supported printers. It works with the P2S, H2 series, X2D and older X1 and P1 printers; some models need extra accessories, so ask us before ordering."],
 'ar': ["وحدة AMS 2 Pro هي وحدة التغذية بأربع بكرات من Bambu Lab مع تجفيف نشط حتى 65 درجة مئوية. تجفف PETG وTPU والنايلون أثناء الطباعة، وهذا هو السبب الرئيسي لنصيحتنا بها للمشترين في جدة والدمام والخبر وغيرها من المدن الرطبة.",
        "يمكنك ربط عدة وحدات AMS حتى 24 فلمنت على الطابعات المدعومة. تعمل مع P2S وسلسلة H2 وX2D وطابعات X1 وP1 الأقدم، وبعض الطرازات تحتاج ملحقات إضافية، لذلك اسألنا قبل الطلب."],
 'alt': [('bambu-ams-ht', 'you need hotter drying (85 °C) for one engineering spool', 'تحتاج تجفيفًا أعلى (85 درجة) لبكرة خامة هندسية واحدة'),
         ('bambu-ams-lite', 'you have an A1, A1 mini or A2L and print PLA', 'لديك A1 أو A1 mini أو A2L وتطبع PLA')]},

'bambu-ams-ht': {
 'en': ["The AMS HT is a single-spool unit that dries at up to 85 °C with a rotating mode, made for moisture-hungry engineering filaments such as nylon, PC and carbon-fibre blends.",
        "Add it next to an AMS 2 Pro to keep one demanding material dry and ready, or use it on its own as a dry box that feeds the printer directly."],
 'ar': ["وحدة AMS HT تتسع لبكرة واحدة وتجفف حتى 85 درجة مئوية مع وضع تدوير، وصُممت للخامات الهندسية التي تمتص الرطوبة بسرعة مثل النايلون وPC والخامات المخلوطة بألياف الكربون.",
        "أضفها بجانب AMS 2 Pro لتبقى خامة صعبة واحدة جافة وجاهزة، أو استخدمها وحدها كصندوق تجفيف يغذي الطابعة مباشرة."],
 'alt': [('bambu-ams-2-pro', 'you want four colours with drying', 'تريد أربعة ألوان مع التجفيف')]},

'bambu-lab-pla-basic-filament': {
 'en': ["Bambu Lab PLA Basic is the filament we use for most everyday prints: it prints at the default profile on every Bambu Lab printer, the RFID tag fills in the colour and settings in the AMS, and it gives a smooth, slightly glossy finish.",
        "Each colour has its Bambu Lab code (for example Black 10101, Red 10200), so you can match a colour you already use. Refills are the same filament without the plastic spool: they fit on a reusable Bambu spool and cost less.",
        "It is low-emission (UL GREENGUARD), fine for home and school use, and works in any 1.75 mm printer, not only Bambu Lab."],
 'ar': ["فلمنت Bambu Lab PLA Basic هو الذي نستخدمه لأغلب الطباعات اليومية: يطبع بالإعدادات الافتراضية على كل طابعات Bambu Lab، وتملأ شريحة RFID اللون والإعدادات تلقائيًا في AMS، ويعطي سطحًا ناعمًا بلمعة خفيفة.",
        "لكل لون رمزه من Bambu Lab (مثل الأسود 10101 والأحمر 10200)، فتستطيع مطابقة لون تستخدمه مسبقًا. والعبوات البديلة (Refill) هي الفلمنت نفسه بدون البكرة البلاستيكية: تُركّب على بكرة Bambu قابلة لإعادة الاستخدام وسعرها أقل.",
        "منخفض الانبعاثات (UL GREENGUARD)، مناسب للمنزل والمدرسة، ويعمل على أي طابعة 1.75 مم وليس على Bambu Lab فقط."],
 'alt': [('bambu-lab-pla-matte-filament', 'you want a matte finish that hides layer lines', 'تريد سطحًا مطفيًا يخفي خطوط الطبقات'),
         ('bambu-lab-tpu-95a-hf-filament', 'you need flexible parts', 'تحتاج قطعًا مرنة')]},

'bambu-lab-pla-matte-filament': {
 'en': ["Bambu Lab PLA Matte prints like PLA Basic but with a flat, non-shiny surface that hides layer lines, which makes figurines, décor and gifts look more finished straight off the plate.",
        "It is RFID-tagged for the AMS and prints on the default profile. Refills fit a reusable Bambu spool for a lower price per kilo."],
 'ar': ["فلمنت Bambu Lab PLA Matte يطبع مثل PLA Basic لكن بسطح مطفي غير لامع يخفي خطوط الطبقات، فتبدو المجسمات والديكورات والهدايا أكثر احترافية مباشرة بعد الطباعة.",
        "يحمل شريحة RFID لوحدة AMS ويطبع بالإعدادات الافتراضية. والعبوات البديلة تُركّب على بكرة Bambu قابلة لإعادة الاستخدام بسعر أقل للكيلو."],
 'alt': [('bambu-lab-pla-basic-filament', 'you want more colours and a smooth, glossier finish', 'تريد ألوانًا أكثر وسطحًا أنعم وأكثر لمعانًا')]},

'bambu-lab-tpu-95a-hf-filament': {
 'en': ["TPU 95A HF is Bambu Lab's high-flow flexible filament: rubbery enough for phone cases, watch straps, gaskets and bumpers, yet fast to print.",
        "Feed it directly from the external spool holder: it is not compatible with the AMS or AMS lite. Print at 220-260 °C with a cool bed (30-36 °C), and keep the spool dry, because TPU absorbs moisture quickly in humid weather."],
 'ar': ["فلمنت TPU 95A HF هو الفلمنت المرن عالي التدفق من Bambu Lab: مرن بما يكفي لأغطية الجوال وأحزمة الساعات والحشوات والمصدات، ومع ذلك سريع الطباعة.",
        "غذِّه مباشرة من حامل البكرة الخارجي: فهو غير متوافق مع AMS أو AMS lite. اطبع على 220 إلى 260 درجة مئوية مع سرير بارد (30 إلى 36 درجة)، واحفظ البكرة جافة لأن TPU يمتص الرطوبة بسرعة في الجو الرطب."],
 'alt': [('bambu-lab-pla-basic-filament', 'you need rigid parts', 'تحتاج قطعًا صلبة')]},

'bambu-hotend-a1-series': {
 'en': ["This is the genuine quick-swap hot end for the Bambu Lab A1 and A1 mini. It clips in without tools, so a clogged or worn nozzle is replaced in about a minute.",
        "Keep a spare 0.4 mm stainless one at home. Choose 0.2 mm for fine detail such as miniatures, 0.6 or 0.8 mm for fast, strong parts, and the 0.4 mm hardened steel for glow-in-the-dark or carbon-fibre filaments that wear stainless nozzles."],
 'ar': ["هذا هو رأس الطباعة الأصلي سريع الفك لطابعتي Bambu Lab A1 وA1 mini. يُركّب بدون أدوات، فيُستبدل النوزل المسدود أو المستهلك في حوالي دقيقة.",
        "احتفظ بواحد احتياطي 0.4 مم ستانلس في المنزل. اختر 0.2 مم للتفاصيل الدقيقة مثل المجسمات الصغيرة، و0.6 أو 0.8 مم للقطع السريعة والقوية، و0.4 مم فولاذ مقوّى للفلمنت المضيء أو المخلوط بألياف الكربون الذي يستهلك نوزل الستانلس."],
 'alt': [('bambu-lab-a1', 'you are still choosing a printer', 'ما زلت تختار طابعة')]},
}


def block(pid, lang, name, tx, esc, link, name_for):
    """HTML for the editorial section, or '' when the product has none.
    link(pid, lang) -> product URL; name_for(pid, lang) -> product name or None."""
    e = E.get(pid)
    if not e:
        return ''
    out = ['<h2>' + esc(tx(lang, 'Is the ' + name + ' right for you?', 'هل ' + name + ' مناسب لك؟')) + '</h2>']
    out += ['<p>' + esc(t) + '</p>' for t in e[lang]]
    alts = [(a, en, ar) for a, en, ar in e.get('alt', []) if name_for(a, lang)]
    if alts:
        out.append('<p><strong>' + esc(tx(lang, 'Choose another model if:', 'اختر منتجًا آخر إذا:')) + '</strong></p><ul class="b3d-pg__guides">'
                   + ''.join('<li>' + esc(tx(lang, en, ar)) + tx(lang, ': ', ': ') + '<a href="' + link(a, lang) + '">'
                             + esc(name_for(a, lang)) + '</a></li>' for a, en, ar in alts) + '</ul>')
    return ''.join(out)
