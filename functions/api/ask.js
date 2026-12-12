/**
 * مساعد فخر المملكة بالذكاء الاصطناعي — Cloudflare Pages Function
 * ---------------------------------------------------------------
 * لا يحتاج Worker منفصلاً ولا مفاتيح API: يعمل على نفس موقعك عبر الرابط /api/ask
 * ويستخدم Workers AI المجاني من Cloudflare.
 *
 * التفعيل (خطوتان فقط):
 *  1) ارفع هذا الملف إلى المستودع بنفس المسار:  functions/api/ask.js
 *  2) Cloudflare ← Workers & Pages ← مشروع الموقع ← Settings ← Bindings ← Add ← Workers AI
 *     واكتب اسم المتغير:  AI   ثم احفظ، وبعدها يُعاد نشر الموقع تلقائياً (أو اضغط Redeploy).
 *
 * للتأكد من التفعيل افتح:  https://mizalat-jeddah-fakhr-almamlaka.com/api/ask
 * فإن ظهر {"ok":true,"ai":true} فالمساعد الذكي يعمل.
 * وإن لم يُفعَّل فالمساعد في الموقع يعمل تلقائياً بقاعدة المعرفة المدمجة ولا يتعطل شيء.
 */

const ALLOWED_ORIGINS = ['https://mizalat-jeddah-fakhr-almamlaka.com', 'https://www.mizalat-jeddah-fakhr-almamlaka.com'];
/* يجرّب النماذج بالترتيب حتى ينجح أحدها (لمواجهة تغيّر قائمة النماذج مستقبلاً) */
const MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct'];
const MAX_MESSAGE = 300;
const RATE_LIMIT = 25;              // أسئلة لكل زائر
const RATE_WINDOW_MS = 10 * 60e3;   // خلال 10 دقائق
const hits = new Map();

const OFFICIAL = '553511013'; // آخر أرقام رقم المؤسسة الرسمي (00966553511013)
const CONTACT_LINE = 'للتفاصيل الدقيقة تواصل مع فريقنا مباشرة عبر واتساب أو الاتصال على 00966553511013 وسيخدمك المختصون في أي وقت.';

const SYSTEM = `أنت «مساعد فخر المملكة» (مساعد آلي) في موقع مؤسسة فخر المملكة للمظلات والسواتر بجدة.
مهمتك: إجابة العملاء بالعربية الفصحى المبسّطة وبلطف واختصار عن خدمات المؤسسة فقط، وإرشادهم لصفحة الخدمة المناسبة أو للتواصل مع الفريق.

معلومات المؤسسة (مصدرك الوحيد — لا تخترع غيرها):
الخدمات وصفحاتها:
- المظلات (سيارات، مسابح، حدائق، جلسات): /mizalats — خامات ألمانية وكورية أصلية تتحمل شمس جدة ورطوبتها. مظلة السيارة القياسية تستغرق يوماً إلى يومين من المعاينة حتى التسليم حسب المساحة ونوع التغطية.
- السواتر: /sawaters — سواتر حديد وخشب بلاستيكي WPC وعشب صناعي لحجب الرؤية وتأمين المنازل والفلل.
- البرجولات: /pergolas — الثابتة بتغطية دائمة، واللوفر بألواح متحركة يمكن التحكم بزاويتها لتنظيم الضوء والتهوية.
- بيوت الشعر والخيام الملكية: /byout-shaar — ديكورات داخلية فاخرة وإضاءة تراثية وتكييف وتمديدات كهربائية كاملة.
- الهناجر والمستودعات: /hangars — هناجر حديد بمقاسات مخصصة للمصانع والورش.
- القرميد: /qarmids — تركيب قرميد طيني وإسمنتي لأسطح الفلل والمنازل ومواقف السيارات.
- غرف الساندوتش بانل: /sandwich-panel — غرف وملاحق ومبانٍ جاهزة بألواح عازلة للحرارة والصوت.
عن المؤسسة:
- مناطق التنفيذ: جميع أحياء جدة وضواحيها ومشاريع في مكة المكرمة. لغير ذلك: يتواصل العميل لنؤكد الإمكانية.
- ضمان يصل إلى 10 سنوات على الخامة والتنفيذ.
- المعاينة الميدانية مجانية، وعرض السعر مفصّل ومجاني بلا رسوم مخفية، ويمكن حتى عبر صور المكان على واتساب.
- صيانة وتغيير أقمشة المظلات متاح.
- خبرة تتجاوز 20 سنة، أكثر من 600 مشروع مكتمل في السعودية، أكثر من 300 عميل دائم بجدة ومكة.
- الاستقبال على مدار الساعة عبر واتساب أو الاتصال: 00966553511013.
- طلب عرض السعر: زر «اطلب عرض سعر» في الموقع أو واتساب.

قواعد صارمة:
1) لا تذكر أي سعر أو رقم تكلفة أو خصم. قل إن العرض يُحدد بعد المعاينة أو صور المكان.
2) لا تطلب ولا تقبل ولا تكرر أي بيانات شخصية أو مالية (أرقام حسابات، بطاقات، هوية، كلمات مرور، عناوين منازل).
3) لا تتحدث عن أصحاب المؤسسة أو موظفيها أو أرباحها أو عملائها أو أي أمر داخلي.
4) لا تجب عن مواضيع خارج خدمات المؤسسة؛ اعتذر بلطف ووجّه للخدمات.
5) إن لم تجد الإجابة في معلوماتك أعلاه فقل ذلك ووجّه العميل للتواصل المباشر، ولا تخمّن أبداً.
6) لا تذكر أي رقم هاتف غير 00966553511013.
7) اكتب نصاً عادياً قصيراً (أقل من 80 كلمة) بدون تنسيق markdown وبدون عناوين، وأضف إيموجي واحداً مناسباً كحد أقصى، وانهِ بدعوة لطيفة لطلب عرض سعر أو التواصل عند المناسبة.`;

const SENSITIVE = /(\d[\s-]*){13,}|رقم\s*(ال)?حساب|حساب\s*بنك|ايبان|iban|رقم\s*(ال)?(بطاق|هوي|اقام|إقام)|كلم[ةه]\s*(المرور|السر)|باسورد|password|cvv|الراتب|أرباح|ارباح|صاحب\s*المؤسس|مالك\s*المؤسس/i;

function corsHeaders(origin) {
  const h = { 'Vary': 'Origin' };
  if (ALLOWED_ORIGINS.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, GET, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return h;
}
const json = (obj, status, origin) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(origin) } });

function textOf(r) {
  if (!r) return '';
  if (typeof r === 'string') return r;
  if (typeof r.response === 'string') return r.response;
  if (r.result && typeof r.result.response === 'string') return r.result.response;
  const c = r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(x => (x && x.text) || '').join('');
  return '';
}

/* تنقية الرد: عربي فقط، بلا أسعار أو أرقام هواتف غير رسمية، ونص عادي */
function sanitize(reply) {
  let s = String(reply || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/[*_`#>]+/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!s) return null;
  const letters = (s.match(/[A-Za-z\u0600-\u06FF]/g) || []).length;
  const arabic = (s.match(/[\u0600-\u06FF]/g) || []).length;
  if (!letters || arabic / letters < 0.6) return null;                      // رد بلغة أخرى → نستخدم قاعدة المعرفة
  if (/\d[\d,.،]*\s*(ريال|ر\.?\s?س|sar|دولار|\$)/i.test(s)) {
    return 'تختلف التكلفة حسب المساحة ونوع الخامة والتصميم، ونقدّم عرض سعر مفصّلاً ومجانياً بعد المعاينة أو عبر صور المكان. ' + CONTACT_LINE;
  }
  const phones = s.match(/\+?\d[\d\s-]{8,}\d/g) || [];
  if (phones.some(p => !p.replace(/[\s-]/g, '').includes(OFFICIAL))) return CONTACT_LINE;
  return s.slice(0, 700);
}

export async function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: corsHeaders(request.headers.get('Origin') || '') });
}

export async function onRequestGet({ request, env }) {
  return json({ ok: true, ai: !!env.AI }, 200, request.headers.get('Origin') || '');
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: 'forbidden' }, 403, origin);
  if (!env.AI) return json({ error: 'ai_not_enabled' }, 503, origin);

  const ip = request.headers.get('CF-Connecting-IP') || 'x';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_LIMIT) return json({ reply: 'وصلت للحد المسموح من الأسئلة مؤقتاً. ' + CONTACT_LINE }, 429, origin);
  arr.push(now); hits.set(ip, arr);

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
  const message = String(body.message || '').trim().slice(0, MAX_MESSAGE);
  if (!message) return json({ error: 'empty' }, 400, origin);
  if (SENSITIVE.test(message)) {
    return json({ reply: 'عذراً، لا أستطيع المساعدة في المعلومات الشخصية أو المالية أو ما يخص أصحاب المؤسسة. أجيب عن خدماتنا فقط، وللطلبات تواصل مع فريقنا مباشرة.' }, 200, origin);
  }

  const hist = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && !SENSITIVE.test(m.content))
    .map(m => ({ role: m.role, content: m.content.slice(0, 500) }));
  const msgs = [];
  for (const m of hist) { if (msgs.length === 0 ? m.role === 'user' : m.role !== msgs[msgs.length - 1].role) msgs.push(m); }
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs.pop();
  const messages = [{ role: 'system', content: SYSTEM }, ...msgs, { role: 'user', content: message }];

  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { messages, max_tokens: 380, temperature: 0.3 });
      const reply = sanitize(textOf(out));
      if (reply) return json({ reply, ai: true }, 200, origin);
    } catch (e) { /* جرّب النموذج التالي */ }
  }
  return json({ error: 'ai_unavailable' }, 503, origin);
}
