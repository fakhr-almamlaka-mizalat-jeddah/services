/* ============================================================
   مساعد فخر المملكة (مساعد آلي)
   - يجيب عن الخدمات والضمان ومناطق التنفيذ وطريقة طلب العرض من معلومات الموقع نفسها.
   - لا يطلب ولا يقبل أي بيانات شخصية أو مالية، ولا يتكلم عن أصحاب المؤسسة.
   - لا يحفظ المحادثات ولا يرسلها لأي جهة (إلا إذا فعّلت الربط الاختياري FK_AI_URL).
   ============================================================ */
(function(){
  'use strict';

  /* الذكاء الاصطناعي: دالة الموقع /api/ask (ملف functions/api/ask.js + ربط Workers AI بالاسم AI).
     إن لم تُفعَّل بعد فالمساعد يعمل تلقائياً بقاعدة المعرفة المدمجة دون أي خلل. اتركها فارغة لتعطيل الذكاء الاصطناعي. */
  var FK_AI_URL = '/api/ask';

  var WA = '966553511013', TEL = '00966553511013';

  /* ---------------- تطبيع النص العربي ---------------- */
  function norm(s){
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function nk(arr){ return arr.map(norm); }

  /* ---------------- حماية: بيانات حساسة ---------------- */
  var SENSITIVE_WORDS = nk(['رقم الحساب','رقم حساب','حساب بنكي','ايبان','iban','رقم البطاقه','بطاقه بنكيه','بطاقه ائتمان','فيزا','ماستر كارد','cvv',
    'كلمه المرور','كلمه السر','باسورد','password','رقم الهويه','رقم الاقامه','الراتب','راتب','ارباح المؤسسه','ايرادات','دخل المؤسسه',
    'صاحب المؤسسه','مالك المؤسسه','المالك','جوال صاحب','عنوان منزل','بيانات العملاء','قائمه العملاء','اختراق','هكر','سحب الاموال','تحويل بنكي']);
  function isSensitive(raw){
    var digits = String(raw).replace(/[\s\-]/g, '');
    if(/\d{13,}/.test(digits)) return true;                 // رقم بطاقة/حساب محتمل
    var n = norm(raw);
    for(var i = 0; i < SENSITIVE_WORDS.length; i++){ if(n.indexOf(SENSITIVE_WORDS[i]) > -1) return true; }
    return false;
  }
  function maskNumbers(s){ return String(s).replace(/\d{6,}/g, '••••'); }

  /* ---------------- قاعدة المعرفة (من معلومات الموقع) ---------------- */
  var L = {
    mizalats: {l:'🚗 صفحة المظلات', h:'/mizalats'}, sawaters: {l:'🏡 صفحة السواتر', h:'/sawaters'},
    pergolas: {l:'🌿 صفحة البرجولات', h:'/pergolas'}, byout: {l:'🏕️ صفحة بيوت الشعر', h:'/byout-shaar'},
    hangars: {l:'🏢 صفحة الهناجر', h:'/hangars'}, qarmids: {l:'🧱 صفحة القرميد', h:'/qarmids'},
    sandwich: {l:'🏠 صفحة الساندوتش بانل', h:'/sandwich-panel'}
  };
  var KB = [
    {id:'greet', kw:['مرحبا','السلام عليكم','اهلا','هلا','صباح الخير','مساء الخير','هاي'], min:3,
     a:'أهلاً بك في مؤسسة فخر المملكة 👋\nأنا المساعد الآلي، أجيب عن خدماتنا (المظلات، السواتر، البرجولات، بيوت الشعر، الهناجر، القرميد، الساندوتش بانل) ومناطق التنفيذ والضمان وطريقة طلب عرض السعر. كيف أخدمك؟'},
    {id:'services', kw:['خدمات','ماذا تقدمون','ايش عندكم','وش عندكم','وش تقدمون','ايش تقدمون','المنتجات','ما هي خدماتكم','تقدمون'], min:4,
     a:'نقدّم في فخر المملكة سبع خدمات متكاملة في جدة ومكة:\n🚗 المظلات (سيارات، مسابح، حدائق)\n🏡 السواتر وحجب الرؤية\n🌿 البرجولات والجلسات الخارجية\n🏕️ بيوت الشعر والخيام الملكية\n🏢 الهناجر والمستودعات\n🧱 تركيب القرميد\n🏠 غرف الساندوتش بانل\nاختر الخدمة التي تهمك لأشرح لك التفاصيل.',
     links:[L.mizalats,L.sawaters,L.pergolas,L.byout,L.hangars,L.qarmids,L.sandwich]},
    {id:'pool', kw:['مسبح','مسابح','شد انشائي','شراع','اشرعه','حديقه','حدائق','جلسات خارجيه','مظله مسبح','مظلات مسابح'], min:4,
     a:'ننفّذ مظلات المسابح والحدائق والجلسات الخارجية بالشد الإنشائي وأقمشة PVC وبتصاميم تناسب مساحة مكانك، بخامات تتحمل الشمس والرطوبة. شاهد نماذج أعمالنا في صفحة المظلات.', links:[L.mizalats]},
    {id:'car', kw:['مظله','مظلات','مواقف','موقف سيارات','كراج','سياره','سيارات','مظلة سيارة'], min:4,
     a:'نركّب مظلات السيارات بتصاميم عصرية ومتينة، بخامات ألمانية وكورية أصلية تتحمل شمس جدة ورطوبتها. المظلة القياسية تستغرق عادة يوماً إلى يومين من المعاينة حتى التسليم، حسب المساحة ونوع التغطية.', links:[L.mizalats], act:['quote']},
    {id:'sawater', kw:['ساتر','سواتر','خصوصيه','حجب','سور','اسوار','حوائط','عشب صناعي','wpc','خشب بلاستيك','خشب بلاستيكي'], min:4,
     a:'ننفّذ سواتر حديد وخشب بلاستيكي WPC وعشب صناعي لكل أنواع الأسوار والحوائط، بخصوصية كاملة وتصاميم تناسب واجهة منزلك أو منشأتك.', links:[L.sawaters], act:['quote']},
    {id:'pergola', kw:['برجوله','برجولات','لوفر','جلسه','جلسات','برغولا','pergola'], min:4,
     a:'نصمم وننفّذ البرجولات للحدائق والأسطح والمداخل. والفرق بين النوعين: البرجولة الثابتة تغطية دائمة بزاوية واحدة، بينما برجولة اللوفر ألواحها متحركة يمكن التحكم بزاويتها لتنظيم الضوء والتهوية حسب الحاجة.', links:[L.pergolas], act:['quote']},
    {id:'byout', kw:['بيت شعر','بيوت شعر','خيمه','خيام','مجلس','ملكيه','مخيم','استراحه','استراحات'], min:4,
     a:'نصمم وننفّذ بيوت الشعر والخيام الملكية بديكورات داخلية فاخرة حسب ذوقك، وتشمل الإضاءة التراثية والتكييف والتمديدات الكهربائية الكاملة.', links:[L.byout], act:['quote']},
    {id:'hangar', kw:['هنجر','هناجر','مستودع','مستودعات','مصنع','مصانع','ورشه','ورش'], min:4,
     a:'نصمم وننفّذ هناجر الحديد والمستودعات الصناعية بمقاسات مخصصة للمصانع والورش، مع خيار التغطية بألواح الساندوتش بانل العازلة للحرارة والصوت.', links:[L.hangars], act:['quote']},
    {id:'qarmid', kw:['قرميد','قراميد','سقف','اسقف','سطح الفيلا','اسطح'], min:4,
     a:'نركّب القرميد بأنواعه الطينية والإسمنتية لأسطح الفلل والمنازل ومواقف السيارات، بخامات مقاومة للحرارة والأمطار.', links:[L.qarmids], act:['quote']},
    {id:'sandwich', kw:['ساندوتش','بانل','غرف جاهزه','ملحق','ملاحق','عزل','كبينه','كبائن'], min:4,
     a:'نركّب غرف وملاحق ومباني جاهزة بألواح الساندوتش بانل العازلة للحرارة والصوت، بتنفيذ سريع ومظهر عصري.', links:[L.sandwich], act:['quote']},
    {id:'warranty', kw:['ضمان','كفاله','ضمانه','سنوات الضمان'], min:4,
     a:'نقدّم ضماناً يصل إلى 10 سنوات على الخامة والتنفيذ، يغطي التغطيات الأصلية والهياكل المعدنية المستخدمة في التركيب.'},
    {id:'price', kw:['سعر','اسعار','تكلفه','كم تكلف','كم سعر','عرض سعر','ثمن','كم يكلف','بكم','تكاليف','ميزانيه'], min:3,
     a:'تختلف التكلفة حسب المساحة ونوع الخامة والتصميم المطلوب، ولذلك لا أستطيع تحديد رقم دقيق هنا. نرسل لك عرض سعر مفصّلاً ومجانياً بعد معاينة الموقع، أو حتى عبر صور المكان على واتساب، وبلا أي رسوم مخفية.', act:['quote','wa']},
    {id:'inspect', kw:['معاينه','زياره','قياس','مقاسات','يزور','تجون','تجي'], min:4,
     a:'نعم، المعاينة الميدانية مجانية بالكامل لتحديد المقاسات والخامة المناسبة، وبعدها نرسل لك عرض سعر واضح بلا رسوم مخفية.', act:['quote','wa']},
    {id:'coverage', kw:['مناطق','منطقه','جده','مكه','حي ','احياء','توصلون','تغطون','تنفذون في','اماكن','طائف','رابغ','مدينه','خارج جده'], min:3,
     a:'نغطي جميع أحياء مدينة جدة وضواحيها، بالإضافة إلى مشاريع في مكة المكرمة. وإن كان موقعك خارج هذه المناطق فتواصل معنا لنؤكد لك إمكانية التنفيذ.', act:['wa']},
    {id:'duration', kw:['مده','كم يوم','كم تستغرق','متى تنتهون','وقت التركيب','سرعه','مدة التركيب','كم ياخذ'], min:3,
     a:'مظلة السيارة القياسية تستغرق عادة يوماً إلى يومين من المعاينة حتى التسليم. أما المشاريع الأكبر (هناجر، بيوت شعر، برجولات...) فتختلف مدتها حسب المساحة والتصميم، ويحددها فريقنا بدقة بعد المعاينة.'},
    {id:'maint', kw:['صيانه','تغيير قماش','تبديل قماش','ترميم','قماش تالف','تصليح','اصلاح'], min:4,
     a:'نعم، نقدّم صيانة شاملة للمظلات والبرجولات والسواتر والهناجر، وتغيير أقمشة التغطية التالفة بخامات ألمانية وكورية أصلية.', act:['wa']},
    {id:'materials', kw:['خامه','خامات','قماش','pvc','الماني','كوري','حديد','جوده','مواد'], min:3,
     a:'نعمل بخامات معتمدة وأصلية (ألمانية وكورية) تتحمل شمس جدة ورطوبتها، مع هياكل معدنية متينة، وتنفيذ هندسي دقيق.'},
    {id:'hours', kw:['ساعات العمل','دوام','متى تفتحون','اوقات العمل','مواعيد العمل'], min:3,
     a:'فريقنا يستقبل طلباتكم واستفساراتكم على مدار الساعة عبر واتساب أو الاتصال المباشر.', act:['wa','call']},
    {id:'contact', kw:['تواصل','رقم','جوال','اتصال','اتصل','واتساب','واتس','هاتف','ايميل','بريد','كيف اتواصل','تلفون'], min:3,
     a:'يمكنك التواصل معنا مباشرة عبر واتساب على الرقم 00966553511013 في أي وقت، أو الاتصال الهاتفي المباشر.', act:['wa','call']},
    {id:'howto', kw:['كيف اطلب','كيف احصل','طريقه الطلب','طريقه طلب','كيف احجز','احجز','طلب عرض سعر','اطلب خدمه','طلب خدمه','خطوات الطلب'], min:5,
     a:'طلب عرض السعر سهل وسريع: اضغط «اطلب عرض سعر» لتعبئة نموذج قصير يصلنا على واتساب خلال دقائق، أو أرسل لنا صور المكان مباشرة وسنعود إليك بعرض واضح.', act:['quote','wa']},
    {id:'about', kw:['من انتم','عن المؤسسه','عن الشركه','خبره','سنوات خبره','مشاريع منفذه','تعريف','نبذه'], min:4,
     a:'مؤسسة فخر المملكة للمظلات والسواتر بجدة: خبرة تتجاوز 20 سنة، وأكثر من 600 مشروع مكتمل في السعودية، وأكثر من 300 عميل دائم بجدة ومكة، بخامات معتمدة وضمان يصل إلى 10 سنوات.'},
    {id:'thanks', kw:['شكرا','مشكور','يعطيك العافيه','جزاك الله','تسلم'], min:4,
     a:'العفو! يسعدنا خدمتك 🌟 وإن احتجت أي شيء آخر فأنا هنا، أو تواصل مع فريقنا مباشرة.', act:['wa']},
    {id:'bye', kw:['مع السلامه','باي','الى اللقاء','وداعا'], min:4, a:'في أمان الله 👋 نسعد بخدمتك متى أردت.'}
  ];
  var BIAS = {howto:10, price:8, warranty:6, duration:6, coverage:4, inspect:4, maint:3, hours:3};
KB.forEach(function(it){
    var seen = {}; it.k = nk(it.kw).filter(function(k){ if(!k || seen[k]) return false; seen[k] = 1; return true; });
    it.w = 1; it.b = BIAS[it.id] || 0;
  });

  var FALLBACK = {id:'fallback',
    a:'لم أجد إجابة دقيقة لسؤالك. يمكنك اختيار أحد الأسئلة المقترحة، أو التواصل مع فريقنا مباشرة وسيجيبك المختصون في أي وقت.', act:['wa','call','quote']};
  var REFUSE = {id:'refuse',
    a:'عذراً، لا أستطيع المساعدة في المعلومات الشخصية أو المالية (كالحسابات والبطاقات والرواتب) أو ما يخص أصحاب المؤسسة. أجيب فقط عن خدماتنا ومناطق التنفيذ والضمان وطريقة الطلب. وللطلبات الرسمية تواصل مع فريقنا مباشرة.', act:['wa','call']};

  function answer(raw){
    if(isSensitive(raw)) return REFUSE;
    var n = norm(raw), best = null, bestScore = 0;
    KB.forEach(function(it){
      var sc = 0;
      it.k.forEach(function(k){ if(n.indexOf(k) > -1) sc += k.length * it.w; });
      if(sc >= it.min * it.w) sc += it.b; else sc = 0;
      if(sc > bestScore){ best = it; bestScore = sc; }
    });
    return best || FALLBACK;
  }

  /* ---------------- GA ---------------- */
  function ga(name, p){ try{ if(typeof gtag === 'function') gtag('event', name, p || {}); }catch(e){} }

  /* ---------------- واجهة المساعد ---------------- */
  var CSS = '' +
  '.fa-pill{position:fixed;right:14px;bottom:16px;z-index:90;display:flex;align-items:center;gap:8px;padding:10px 16px 10px 12px;border-radius:40px;border:2px solid #e7bd75;cursor:pointer;color:#fff;font:700 .95rem/1 "IBM Plex Sans Arabic",Tahoma,sans-serif;background:linear-gradient(135deg,#0f2342,#2a4a8a);box-shadow:0 10px 26px rgba(10,24,48,.45)}' +
  '.fa-pill i{font-style:normal;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:rgba(231,189,117,.22);font-size:1.15rem;animation:faPulse 2.6s ease-in-out infinite}' +
  '@keyframes faPulse{0%,100%{box-shadow:0 0 0 0 rgba(231,189,117,.55)}50%{box-shadow:0 0 0 9px rgba(231,189,117,0)}}' +
  '.fa-panel{position:fixed;right:14px;bottom:78px;z-index:95;width:min(400px,calc(100vw - 28px));height:min(620px,calc(100vh - 110px));height:min(620px,calc(100dvh - 110px));display:none;flex-direction:column;border-radius:26px;padding:5px;background:#0f2342;box-shadow:0 26px 70px rgba(0,0,0,.5)}' +
  '.fa-panel.open{display:flex;animation:faIn .22s ease}@keyframes faIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
  '.fa-panel::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:5px;background:linear-gradient(135deg,#f08a3c 0%,#fbd9bd 38%,#fff 52%,#8b95e6 78%,#4d5fd0 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);pointer-events:none}' +
  '.fa-in{display:flex;flex-direction:column;min-height:0;flex:1;border-radius:21px;overflow:hidden;background:#faf7f0;font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif}' +
  '.fa-head{position:relative;padding:15px 18px 13px;color:#fff;background:linear-gradient(135deg,#0a1830,#1f3f7a)}' +
  '.fa-head b{display:block;font-size:1.08rem}.fa-head span{font-size:.8rem;color:#d9e2f5}' +
  '.fa-x{position:absolute;top:12px;left:12px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.15);color:#fff;font-size:1.4rem;line-height:1;cursor:pointer}' +
  '.fa-msgs{flex:1;min-height:0;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}' +
  '.fa-m{max-width:88%;padding:10px 13px;border-radius:16px;font-size:.92rem;line-height:1.85;white-space:pre-line;word-wrap:break-word}' +
  '.fa-m.bot{align-self:flex-start;background:#fff;border:1px solid #e6dcc4;color:#1c1b19;border-top-right-radius:4px}' +
  '.fa-m.me{align-self:flex-end;background:linear-gradient(135deg,#0f2342,#2a4a8a);color:#fff;border-top-left-radius:4px}' +
  '.fa-links{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px}' +
  '.fa-links a,.fa-links button{display:inline-block;padding:7px 12px;border-radius:20px;border:1.5px solid #b8863d;background:#fffaf0;color:#7a541e;font:700 .8rem "IBM Plex Sans Arabic",Tahoma,sans-serif;text-decoration:none;cursor:pointer}' +
  '.fa-links .wa{background:#25d366;border-color:#25d366;color:#fff}.fa-links .qt{background:linear-gradient(135deg,#f08a3c,#d9ac5e);border-color:transparent;color:#1c1b19}' +
  '.fa-chips{display:flex;flex-wrap:wrap;gap:7px;padding:0 14px 10px}' +
  '.fa-chips button{padding:8px 12px;border-radius:20px;border:1.5px solid #f08a3c;background:#fff;color:#a9560f;font:700 .8rem "IBM Plex Sans Arabic",Tahoma,sans-serif;cursor:pointer}' +
  '.fa-typing{align-self:flex-start;display:flex;gap:5px;padding:12px 14px;background:#fff;border:1px solid #e6dcc4;border-radius:16px}' +
  '.fa-typing i{width:7px;height:7px;border-radius:50%;background:#b8863d;animation:faDot 1s infinite}.fa-typing i:nth-child(2){animation-delay:.15s}.fa-typing i:nth-child(3){animation-delay:.3s}' +
  '@keyframes faDot{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1)}}' +
  '.fa-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e6dcc4;background:#fff}' +
  '.fa-form input{flex:1;min-width:0;padding:11px 14px;border-radius:24px;border:2px solid #e2d7ba;font:inherit;font-size:.93rem;background:#faf7f0}.fa-form input:focus{outline:none;border-color:#f08a3c}' +
  '.fa-form button{flex:0 0 44px;height:44px;border-radius:50%;border:0;background:linear-gradient(135deg,#f08a3c,#d9ac5e);color:#1c1b19;font-size:1.2rem;cursor:pointer}' +
  '.fa-note{padding:7px 14px 11px;font-size:.72rem;line-height:1.7;color:#6b665b;background:#fff}.fa-note b{color:#a9560f}' +
  '@media(max-width:480px){.fa-pill{padding:9px 13px 9px 10px;font-size:.88rem}.fa-panel{right:8px;width:calc(100vw - 16px);bottom:74px}}' +
  '@media(prefers-reduced-motion:reduce){.fa-pill i,.fa-typing i,.fa-panel.open{animation:none}}';

  var root, panel, msgs, input, chipsBox, pill, opened = false, busy = false, hist = [];

  function el(tag, cls, txt){ var e = document.createElement(tag); if(cls) e.className = cls; if(txt != null) e.textContent = txt; return e; }
  function scrollDown(){ msgs.scrollTop = msgs.scrollHeight; }

  function addMsg(type, text, entry){
    var m = el('div', 'fa-m ' + type, text);
    if(entry){
      var box = el('div', 'fa-links');
      (entry.links || []).forEach(function(k){ var a = el('a', '', k.l); a.href = k.h; box.appendChild(a); });
      (entry.act || []).forEach(function(x){
        if(x === 'quote'){ var b = el('button', 'qt', '📝 اطلب عرض سعر'); b.type = 'button'; b.setAttribute('data-quote', ''); b.addEventListener('click', function(){ closePanel(); }); box.appendChild(b); }
        if(x === 'wa'){ var a = el('a', 'wa', '💬 تواصل واتساب'); a.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('مرحباً مؤسسة فخر المملكة، لدي استفسار.'); a.target = '_blank'; a.rel = 'noopener'; box.appendChild(a); }
        if(x === 'call'){ var c = el('a', '', '📞 اتصال مباشر'); c.href = 'tel:' + TEL; box.appendChild(c); }
      });
      if(box.childNodes.length) m.appendChild(box);
    }
    msgs.appendChild(m); scrollDown(); return m;
  }

  function typing(){ var t = el('div', 'fa-typing'); t.innerHTML = '<i></i><i></i><i></i>'; msgs.appendChild(t); scrollDown(); return t; }

  var aiFails = 0;
  function askAI(text){
    if(!FK_AI_URL || !window.fetch || aiFails >= 2) return Promise.resolve(null);
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var to = setTimeout(function(){ if(ctl) ctl.abort(); }, 9000);
    return fetch(FK_AI_URL, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, mode: 'cors', credentials: 'omit',
      body: JSON.stringify({message: text, history: hist.slice(-6), page: location.pathname}),
      signal: ctl ? ctl.signal : undefined
    }).then(function(r){ clearTimeout(to); return r.ok ? r.json() : null; })
      .then(function(d){ var ok = d && d.reply; aiFails = ok ? 0 : aiFails + 1; return ok ? String(d.reply).slice(0, 1200) : null; })
      .catch(function(){ clearTimeout(to); aiFails++; return null; });
  }

  function send(raw, fromChip){
    raw = String(raw || '').trim().slice(0, 300);
    if(!raw || busy) return;
    busy = true; chipsBox.style.display = 'none';
    addMsg('me', maskNumbers(raw));
    var entry = answer(raw);
    ga('assistant_question', {intent: entry.id});
    var t = typing();
    var wait = new Promise(function(r){ setTimeout(r, 550 + Math.random() * 350); });
    var ai = (entry.id === 'refuse' || fromChip) ? Promise.resolve(null) : askAI(raw);
    Promise.all([ai, wait]).then(function(res){
      t.remove();
      var reply = res[0];
      if(reply){ ga('assistant_ai_reply', {intent: entry.id}); addMsg('bot', reply, {links: entry.links || [], act: ['quote', 'wa']}); hist.push({role: 'user', content: raw}, {role: 'assistant', content: reply}); }
      else { addMsg('bot', entry.a, entry); hist.push({role: 'user', content: maskNumbers(raw)}, {role: 'assistant', content: entry.a}); }
      busy = false;
    });
  }

  var CHIPS = ['ما الخدمات التي تقدمونها؟','كيف أطلب عرض سعر؟','هل توصلون إلى حيّي؟','ما مدة التركيب؟','ما الضمان المقدم؟','ما الفرق بين البرجولة الثابتة واللوفر؟'];

  function build(){
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

    pill = el('button', 'fa-pill'); pill.type = 'button';
    pill.setAttribute('aria-haspopup', 'dialog'); pill.setAttribute('aria-expanded', 'false');
    pill.innerHTML = '<i aria-hidden="true">✨</i><span>اسأل مساعد فخر المملكة</span>';
    document.body.appendChild(pill);

    panel = el('div', 'fa-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'مساعد فخر المملكة');
    panel.innerHTML =
      '<div class="fa-in">' +
        '<div class="fa-head"><button type="button" class="fa-x" aria-label="إغلاق">×</button><b>✨ مساعد فخر المملكة</b><span>مساعد آلي يجيب عن خدماتنا ومناطق التنفيذ</span></div>' +
        '<div class="fa-msgs" aria-live="polite"></div>' +
        '<div class="fa-chips"></div>' +
        '<form class="fa-form" autocomplete="off"><input type="text" maxlength="300" placeholder="اكتب سؤالك هنا…" aria-label="اكتب سؤالك"><button type="submit" aria-label="إرسال">➤</button></form>' +
        '<div class="fa-note">مساعد آلي يجيب عن المنتجات والخدمات فقط، <b>ولا يطلب بياناتك الشخصية أو المالية</b>. للطلبات والأسعار تواصل مع فريقنا: <b dir="ltr">+966 55 351 1013</b></div>' +
      '</div>';
    document.body.appendChild(panel);

    msgs = panel.querySelector('.fa-msgs'); input = panel.querySelector('input'); chipsBox = panel.querySelector('.fa-chips');
    CHIPS.forEach(function(q){ var b = el('button', '', q); b.type = 'button'; b.addEventListener('click', function(){ send(q, true); }); chipsBox.appendChild(b); });

    panel.querySelector('.fa-x').addEventListener('click', closePanel);
    panel.querySelector('form').addEventListener('submit', function(e){ e.preventDefault(); var v = input.value; input.value = ''; send(v); });
    pill.addEventListener('click', function(){ opened ? closePanel() : openPanel(); });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && opened) closePanel(); });
  }

  function openPanel(){
    opened = true; panel.classList.add('open'); pill.setAttribute('aria-expanded', 'true');
    if(!msgs.childNodes.length) addMsg('bot', 'أهلاً بك في مؤسسة فخر المملكة 👋\nأنا المساعد الآلي، اسألني عن المظلات والسواتر والبرجولات وبيوت الشعر والهناجر والقرميد والساندوتش بانل، وعن الضمان ومناطق التنفيذ وطريقة طلب عرض السعر.');
    ga('assistant_open', {page_path: location.pathname});
    if(window.matchMedia && !matchMedia('(pointer:coarse)').matches) setTimeout(function(){ input.focus(); }, 80);
  }
  function closePanel(){ opened = false; if(panel){ panel.classList.remove('open'); pill.setAttribute('aria-expanded', 'false'); } }

  /* للاختبار خارج المتصفح */
  window.FKA = {answer: answer, norm: norm, isSensitive: isSensitive};

  function init(){
    if(document.getElementById('faPill')) return;
    build();
  }
  if(typeof document !== 'undefined' && document.readyState){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})();
