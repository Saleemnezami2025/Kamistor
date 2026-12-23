// Kamistor's sales assistant for the live chat. Rule-based — no AI, no outside service.
// It reads ONLY public product facts (name, price, sizes and colours in stock, photo, link) and the
// shop's published policies. It has no access to orders, customers, admin or code, so it cannot
// reveal them. Replies in English, Dari (fa), Pashto (ps) or Urdu (ur).
const pool = require('../config/db');
const { parseJson } = require('./json');

const LANGS = ['en', 'fa', 'ps', 'ur'];
const POLICY = { freeOver: 150, flat: 10, delivery: '10–20', returnDays: 30, refundDays: '5–7' };
const WHATSAPP_URL = `https://wa.me/${(process.env.WHATSAPP_NUMBER || '+447386031797').replace(/[^\d]/g, '')}`;

// ---------- words people use (English, Dari, Pashto, Urdu, and common romanised forms) ----------
const SECTION_WORDS = {
  women: ['women', 'woman', 'ladies', 'lady', 'female', 'زنانه', 'خانم', 'زن', 'ښځینه', 'ښځو', 'ښځه', 'خواتین', 'عورت', 'لیڈیز', 'زنانہ'],
  men: ['men', 'man', 'mens', 'male', 'gents', 'him', 'مردانه', 'مرد', 'نارینه', 'نارینه‌', 'سړي', 'مردوں', 'مردانہ'],
  kids: ['kids', 'kid', 'child', 'children', 'boy', 'boys', 'baby', 'girl', 'girls', 'toddler', 'اطفال', 'طفل', 'کودک', 'بچه', 'ماشوم', 'ماشومان', 'بچے', 'بچوں', 'بچہ', 'لڑکا', 'لڑکی']
};
const TYPE_WORDS = {
  'shalwar-kameez': ['shalwar', 'salwar', 'kameez', 'qameez', 'perahan', 'tunban', 'pathani', 'شلوار', 'قمیض', 'قمیص', 'پیراهن', 'تنبان', 'پرتوګ', 'کمیس', 'پیراہن'],
  kurtas: ['kurta', 'kurtas', 'pajama', 'pyjama', 'کرتا', 'کرته', 'کرتې', 'کرتہ', 'پاجامہ'],
  kurtis: ['kurti', 'kurtis', 'tunic', 'کرتی', 'کُرتی'],
  suits: ['suit', 'suits', 'lawn', '3-piece', 'three piece', 'سوت', 'سوټ', 'جوړه', 'سوٹ', 'لان'],
  'party-wedding': ['wedding', 'party', 'bridal', 'mehndi', 'nikah', 'gharara', 'sharara', 'eid', 'عروسی', 'نکاح', 'حنا', 'واده', 'شادی', 'مہندی', 'عید', 'غراره', 'غرارہ'],
  dupattas: ['dupatta', 'dupattas', 'shawl', 'scarf', 'chadar', 'دوپټه', 'دوپٹہ', 'شال', 'چادر', 'ډوپټه'],
  waistcoats: ['waistcoat', 'waistcoats', 'vest', 'jacket', 'nehru', 'واسکت', 'واسکټ', 'واسکٹ', 'صدری'],
  girls: ['frock', 'frocks', 'فراک'],
  afghan: ['afghan', 'afghani', 'kuchi', 'افغانی', 'کوچی', 'افغاني']
};
const COLORS = {
  white: ['white', 'سفید', 'سپین'], black: ['black', 'سیاه', 'تور', 'سیاہ', 'کالا'], red: ['red', 'ruby', 'crimson', 'scarlet', 'سرخ', 'سور', 'لال'],
  blue: ['blue', 'navy', 'آبی', 'نیلی', 'شین', 'نیلا'], green: ['green', 'olive', 'emerald', 'sage', 'سبز', 'زرغون', 'ہرا', 'زیتونی'], pink: ['pink', 'گلابی', 'ګلابي'],
  yellow: ['yellow', 'زرد', 'ژیړ', 'پیلا'], maroon: ['maroon', 'burgundy', 'عنابی', 'میرون'], gold: ['gold', 'golden', 'طلایی', 'سنہری'],
  grey: ['grey', 'gray', 'خاکستری', 'خړ', 'سرمئی'], cream: ['cream', 'beige', 'off white', 'کرمی', 'شیری', 'کریم'], brown: ['brown', 'قهوه‌ای', 'نصواري', 'بھورا'],
  purple: ['purple', 'violet', 'lilac', 'lavender', 'plum', 'بنفش', 'ارغواني', 'جامنی', 'یاسی'], orange: ['orange', 'نارنجی', 'نارنجي'], peach: ['peach', 'شفتالویی']
};
const SIZES = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl', '2xl', '3xl'];

const INTENTS = {
  greet: ['hi', 'hello', 'hey', 'salam', 'salaam', 'assalam', 'سلام', 'درود', 'ستړي مه شئ', 'آداب'],
  thanks: ['thanks', 'thank', 'merci', 'tashakor', 'تشکر', 'ممنون', 'مننه', 'شکریہ', 'شکریه'],
  human: ['human', 'person', 'agent', 'someone', 'staff', 'call me', 'talk to', 'speak to', 'real', 'انسان', 'شخص', 'کارمند', 'همکار', 'سړی', 'کارکوونکی', 'بندہ', 'نمائندہ', 'بات کر'],
  order: ['how to order', 'how do i order', 'how can i order', 'buy', 'purchase', 'checkout', 'place an order', 'order', 'سفارش', 'خرید', 'فرمایش', 'اخیستل', 'آرڈر', 'خریدنا', 'خریدیں'],
  shipping: ['shipping', 'ship', 'delivery', 'deliver', 'post', 'how long', 'when will', 'ارسال', 'تحویل', 'رسیدن', 'لېږل', 'رسول', 'ڈیلیوری', 'ترسیل', 'شپنگ'],
  returns: ['return', 'returns', 'exchange', 'refund', 'money back', 'بازگشت', 'تبادله', 'پس', 'بېرته', 'بدلول', 'واپسی', 'تبدیل', 'ریفنڈ'],
  sizes: ['size guide', 'size chart', 'which size', 'what size', 'measure', 'measurement', 'fit', 'سایز', 'اندازه', 'ناپ', 'سائز'],
  custom: ['custom', 'tailor', 'made to measure', 'stitch', 'stitching', 'my measurements', 'خیاط', 'خیاطی', 'دوخت', 'درزي', 'ګنډل', 'درزی', 'سلائی', 'ناپ کے مطابق'],
  payment: ['pay', 'payment', 'card', 'zelle', 'cash', 'paypal', 'پرداخت', 'پول', 'کارت', 'تادیه', 'پیسې', 'ادائیگی', 'رقم'],
  track: ['track', 'tracking', 'where is my order', 'my order', 'order status', 'پیگیری', 'تعقیب', 'ٹریک', 'میرا آرڈر'],
  contact: ['address', 'location', 'where are you', 'phone', 'email', 'contact', 'shop location', 'store', 'آدرس', 'تماس', 'شماره', 'پته', 'اړیکه', 'پتہ', 'رابطہ', 'فون']
};

// ---------- replies ----------
const R = {
  greeting: {
    en: "Hello! I'm Hadia, Kamistor's shopping assistant. Tell me what you're looking for — for example “blue kurta size L” or “women's suits under $80” — and I'll show you what's in stock.",
    fa: 'سلام! من هادیه، دستیار خرید کامیستور هستم. بگویید چه می‌خواهید — مثلاً «کرتی آبی سایز L» یا «سوت زنانه زیر 80 دالر» — تا لباس‌های موجود را نشان دهم.',
    ps: 'سلام! زه هادیه یم، د کامیستور د پېرودلو مرستیاله. راته ووایاست څه غواړئ — لکه «آبي کرتا L سایز» یا «د 80 ډالرو نه کم زنانه سوټ» — او موجودې جامې به درته وښیم.',
    ur: 'السلام علیکم! میں ہادیہ ہوں، کامیسٹور کی شاپنگ اسسٹنٹ۔ بتائیں آپ کیا ڈھونڈ رہے ہیں — مثلاً «نیلا کرتا سائز L» یا «80 ڈالر سے کم خواتین کے سوٹ» — میں دستیاب کپڑے دکھاؤں گا۔'
  },
  found: {
    en: n => `Here ${n === 1 ? 'is 1 piece' : `are ${n} pieces`} in stock that match:`,
    fa: n => `${n} لباس موجود که با درخواست شما می‌خواند:`,
    ps: n => `${n} موجودې جامې چې ستاسو غوښتنې سره سمون لري:`,
    ur: n => `آپ کی تلاش کے مطابق ${n} دستیاب کپڑے:`
  },
  more: {
    en: n => `…and ${n} more. Open the collection to see them all.`,
    fa: n => `…و ${n} مورد دیگر. برای دیدن همه، مجموعه را باز کنید.`,
    ps: n => `…او ${n} نور. د ټولو لیدو لپاره ټولګه خلاصه کړئ.`,
    ur: n => `…اور ${n} مزید۔ سب دیکھنے کے لیے کلیکشن کھولیں۔`
  },
  none: {
    en: "I couldn't find that in stock right now. Try another colour or size, browse a collection, or ask our team — they can check new arrivals or make it to measure.",
    fa: 'فعلاً این مورد موجود نیست. رنگ یا سایز دیگری را امتحان کنید، مجموعه‌ها را ببینید، یا از تیم ما بپرسید — شاید لباس تازه داشته باشند یا آن را به اندازه شما بدوزند.',
    ps: 'دا اوس موجود نه دی. بل رنګ یا سایز وازمویئ، ټولګې وګورئ، یا زموږ له ټیم وپوښتئ — کېدای شي نوې جامې ولري یا ستاسو په اندازه یې وګنډي.',
    ur: 'یہ ابھی دستیاب نہیں۔ کوئی اور رنگ یا سائز آزمائیں، کلیکشن دیکھیں، یا ہماری ٹیم سے پوچھیں — وہ نئے کپڑے دیکھ سکتے ہیں یا آپ کے ناپ پر سلوا سکتے ہیں۔'
  },
  unknown: {
    en: "I can help with clothes in stock, prices, sizes, how to order, shipping and returns. What would you like to know? You can also talk to a person.",
    fa: 'می‌توانم درباره لباس‌های موجود، قیمت، سایز، طرز سفارش، ارسال و بازگشت کمک کنم. چه می‌خواهید بدانید؟ می‌توانید با یک همکار ما هم صحبت کنید.',
    ps: 'زه د موجودو جامو، بیې، سایز، فرمایش کولو، لېږلو او بېرته ورکولو په اړه مرسته کولی شم. څه غواړئ پوه شئ؟ له زموږ له یوه همکار سره هم خبرې کولی شئ.',
    ur: 'میں دستیاب کپڑوں، قیمتوں، سائز، آرڈر کرنے، ڈیلیوری اور واپسی میں مدد کر سکتا ہوں۔ آپ کیا جاننا چاہتے ہیں؟ آپ کسی نمائندے سے بھی بات کر سکتے ہیں۔'
  },
  order: {
    en: "Ordering is easy:\n1. Open a product and choose your size (and colour).\n2. Tap “Add to bag”.\n3. Open your bag and tap “Checkout”.\n4. Enter your name and delivery address and place the order.\nYou'll get an email with your order number to track it.",
    fa: 'سفارش ساده است:\n1. لباس را باز کنید و سایز (و رنگ) را انتخاب کنید.\n2. «Add to bag» را بزنید.\n3. سبد را باز کرده و «Checkout» را بزنید.\n4. نام و آدرس تحویل را بنویسید و سفارش را ثبت کنید.\nایمیلی با شماره سفارش برای پیگیری دریافت می‌کنید.',
    ps: 'فرمایش اسانه ده:\n1. جامه خلاصه کړئ او سایز (او رنګ) وټاکئ.\n2. «Add to bag» ووهئ.\n3. خپله کڅوړه خلاصه کړئ او «Checkout» ووهئ.\n4. نوم او د سپارلو پته ولیکئ او فرمایش ثبت کړئ.\nد تعقیب لپاره د فرمایش شمېرې سره برېښنالیک درځي.',
    ur: 'آرڈر کرنا آسان ہے:\n1. کپڑا کھولیں اور سائز (اور رنگ) منتخب کریں۔\n2. «Add to bag» دبائیں۔\n3. اپنا بیگ کھولیں اور «Checkout» دبائیں۔\n4. نام اور ڈیلیوری کا پتہ لکھ کر آرڈر دیں۔\nٹریکنگ کے لیے آرڈر نمبر کے ساتھ ای میل آئے گی۔'
  },
  shipping: {
    en: `We ship from Sacramento, California to every US state. Shipping is free on orders over $${POLICY.freeOver}; below that it's a flat $${POLICY.flat}. Delivery usually takes ${POLICY.delivery} business days. Local pickup in Sacramento is also available at checkout.`,
    fa: `از سکرامنتو، کالیفرنیا به همه ایالت‌های امریکا ارسال می‌کنیم. برای سفارش بالای ${POLICY.freeOver} دالر ارسال رایگان است و کمتر از آن ${POLICY.flat} دالر. تحویل معمولاً ${POLICY.delivery} روز کاری طول می‌کشد. تحویل حضوری در سکرامنتو هم هنگام پرداخت ممکن است.`,
    ps: `موږ له سکرامنټو، کالیفورنیا نه د امریکا ټولو ایالتونو ته لېږو. له ${POLICY.freeOver} ډالرو نه پورته فرمایش وړیا لېږل کېږي، تر هغې کم ${POLICY.flat} ډالر. سپارل معمولاً ${POLICY.delivery} کاري ورځې وخت نیسي. په سکرامنټو کې پخپله اخیستل هم شته.`,
    ur: `ہم سیکرامنٹو، کیلیفورنیا سے امریکہ کی ہر ریاست میں بھیجتے ہیں۔ ${POLICY.freeOver} ڈالر سے زیادہ کے آرڈر پر ڈیلیوری مفت ہے، اس سے کم پر ${POLICY.flat} ڈالر۔ ڈیلیوری عموماً ${POLICY.delivery} کاروباری دن لیتی ہے۔ سیکرامنٹو میں خود لینے کی سہولت بھی ہے۔`
  },
  returns: {
    en: `You can return or exchange unworn ready-to-wear items within ${POLICY.returnDays} days. Refunds reach you in ${POLICY.refundDays} business days. Made-to-measure clothes can't be returned, but our Fit Promise covers a free alteration or remake if they don't match your measurements.`,
    fa: `لباس‌های آماده و پوشیده‌نشده را تا ${POLICY.returnDays} روز می‌توانید پس بدهید یا عوض کنید. پول در ${POLICY.refundDays} روز کاری برمی‌گردد. لباس‌های دوخت سفارشی پس گرفته نمی‌شوند، اما اگر با اندازه شما نخواند، اصلاح یا دوخت دوباره رایگان است.`,
    ps: `نه اغوستل شوې تیارې جامې تر ${POLICY.returnDays} ورځو بېرته ورکولی یا بدلولی شئ. پیسې په ${POLICY.refundDays} کاري ورځو کې بېرته درځي. ځانګړې ګنډل شوې جامې نه بېرته اخیستل کېږي، خو که ستاسو له اندازې سره سمې نه وې، وړیا اصلاح یا بیا ګنډل کېږي.`,
    ur: `بغیر پہنے ریڈی میڈ کپڑے ${POLICY.returnDays} دن میں واپس یا تبدیل کیے جا سکتے ہیں۔ رقم ${POLICY.refundDays} کاروباری دنوں میں واپس آتی ہے۔ ناپ پر سلے کپڑے واپس نہیں ہوتے، لیکن ناپ کے مطابق نہ ہوں تو مفت درستی یا دوبارہ سلائی ہوتی ہے۔`
  },
  sizes: {
    en: 'Our size guide shows every size in inches and centimetres, with how to measure yourself. If you are between sizes, choose made to measure and we cut it to your own measurements.',
    fa: 'راهنمای سایز ما همه سایزها را به انچ و سانتی‌متر و طرز اندازه‌گیری نشان می‌دهد. اگر بین دو سایز هستید، دوخت سفارشی را انتخاب کنید تا به اندازه خودتان دوخته شود.',
    ps: 'زموږ د سایز لارښود ټول سایزونه په انچ او سانتي متر او د اندازه کولو لاره ښيي. که د دوو سایزونو ترمنځ یاست، ځانګړې ګنډنه وټاکئ چې ستاسو په اندازه وګنډل شي.',
    ur: 'ہماری سائز گائیڈ ہر سائز انچ اور سینٹی میٹر میں اور ناپ لینے کا طریقہ دکھاتی ہے۔ اگر آپ دو سائز کے بیچ ہیں تو ناپ پر سلائی منتخب کریں۔'
  },
  custom: {
    en: 'Yes! We make shalwar kameez and perahan tunban to your measurements. Choose the garment, fabric and colour, enter your measurements, and our tailor makes it — you can follow every stage until it reaches you.',
    fa: 'بله! شلوار قمیض و پیراهن تنبان را به اندازه شما می‌دوزیم. لباس، تکه و رنگ را انتخاب کنید، اندازه‌ها را بنویسید و خیاط ما آن را می‌دوزد — هر مرحله را تا رسیدن دنبال کرده می‌توانید.',
    ps: 'هو! شلوار قمیص او پرتوګ کمیس ستاسو په اندازه ګنډو. جامه، ټوکر او رنګ وټاکئ، اندازې ولیکئ او زموږ خیاط یې ګنډي — هر پړاو تر رسېدو پورې تعقیبولی شئ.',
    ur: 'جی ہاں! ہم شلوار قمیض اور پیراہن تنبان آپ کے ناپ پر سلواتے ہیں۔ کپڑا، فیبرک اور رنگ منتخب کریں، ناپ لکھیں اور ہمارا درزی تیار کرے گا — آپ ہر مرحلہ دیکھ سکتے ہیں۔'
  },
  paymentCard: {
    en: 'You pay securely by card at checkout. Your card details go straight to our payment provider — we never see them.',
    fa: 'هنگام پرداخت با کارت به‌صورت امن پرداخت می‌کنید. معلومات کارت مستقیم به شرکت پرداخت می‌رود — ما آن را نمی‌بینیم.',
    ps: 'د Checkout پر مهال په کارت خوندي تادیه کوئ. د کارت معلومات مستقیم د تادیې شرکت ته ځي — موږ یې نه وینو.',
    ur: 'آپ چیک آؤٹ پر کارڈ سے محفوظ ادائیگی کرتے ہیں۔ کارڈ کی معلومات سیدھی ادائیگی کمپنی کو جاتی ہیں — ہم انہیں نہیں دیکھتے۔'
  },
  paymentLater: {
    en: 'Place your order on the website, and our team will contact you by email to confirm it and arrange payment (for example Zelle or card).',
    fa: 'سفارش را در سایت ثبت کنید؛ تیم ما با ایمیل برای تأیید و هماهنگی پرداخت (مثلاً Zelle یا کارت) با شما تماس می‌گیرد.',
    ps: 'فرمایش په ویب پاڼه کې ثبت کړئ؛ زموږ ټیم به د تایید او تادیې (لکه Zelle یا کارت) لپاره درسره په برېښنالیک اړیکه ونیسي.',
    ur: 'ویب سائٹ پر آرڈر دیں، ہماری ٹیم تصدیق اور ادائیگی (مثلاً Zelle یا کارڈ) کے لیے ای میل سے رابطہ کرے گی۔'
  },
  track: {
    en: 'Open “Track order” and enter the order number from your confirmation email (it starts with KAM- or MTM-). You can also ask a person here.',
    fa: '«Track order» را باز کرده و شماره سفارش ایمیل تأیید را بنویسید (با KAM- یا MTM- شروع می‌شود). می‌توانید از همکار ما هم اینجا بپرسید.',
    ps: '«Track order» خلاص کړئ او د تایید برېښنالیک د فرمایش شمېره ولیکئ (په KAM- یا MTM- پیلېږي). دلته له همکار نه هم پوښتلی شئ.',
    ur: '«Track order» کھولیں اور تصدیقی ای میل کا آرڈر نمبر لکھیں (KAM- یا MTM- سے شروع ہوتا ہے)۔ آپ یہاں نمائندے سے بھی پوچھ سکتے ہیں۔'
  },
  contact: {
    en: 'We are an online store based in Sacramento, California. The quickest way to reach us is right here — tap “Talk to a person” — or use the contact page.',
    fa: 'ما یک فروشگاه آنلاین در سکرامنتو، کالیفرنیا هستیم. سریع‌ترین راه تماس همین‌جاست — «Talk to a person» را بزنید — یا از صفحه تماس استفاده کنید.',
    ps: 'موږ په سکرامنټو، کالیفورنیا کې یو آنلاین پلورنځی یو. د اړیکې چټکه لاره همدلته ده — «Talk to a person» ووهئ — یا د اړیکې پاڼه وکاروئ.',
    ur: 'ہم سیکرامنٹو، کیلیفورنیا میں ایک آن لائن اسٹور ہیں۔ رابطے کا سب سے تیز طریقہ یہیں ہے — «Talk to a person» دبائیں — یا رابطہ صفحہ استعمال کریں۔'
  },
  thanks: {
    en: "You're welcome! Anything else I can help you find?",
    fa: 'خواهش می‌کنم! چیز دیگری هست که پیدا کنم؟',
    ps: 'هرکله! بل څه شته چې ومومم؟',
    ur: 'خوش آمدید! کچھ اور ڈھونڈوں؟'
  },
  humanAsk: {
    en: "I'll connect you with our team. Please tap “Talk to a person” and leave your name — someone will reply here.",
    fa: 'شما را با تیم ما وصل می‌کنم. لطفاً «Talk to a person» را بزنید و نامتان را بنویسید — همکار ما همین‌جا جواب می‌دهد.',
    ps: 'تاسو زموږ له ټیم سره نښلوم. مهرباني وکړئ «Talk to a person» ووهئ او خپل نوم ولیکئ — همکار به دلته ځواب درکړي.',
    ur: 'میں آپ کو ہماری ٹیم سے ملاتا ہوں۔ «Talk to a person» دبائیں اور اپنا نام لکھیں — کوئی یہیں جواب دے گا۔'
  }
};
const BUTTONS = {
  women: { en: "Women's clothes", fa: 'لباس زنانه', ps: 'زنانه جامې', ur: 'خواتین کے کپڑے' },
  men: { en: "Men's clothes", fa: 'لباس مردانه', ps: 'نارینه جامې', ur: 'مردوں کے کپڑے' },
  kids: { en: 'Kids', fa: 'اطفال', ps: 'ماشومان', ur: 'بچے' },
  order: { en: 'How to order', fa: 'طرز سفارش', ps: 'فرمایش څنګه', ur: 'آرڈر کیسے کریں' },
  shipping: { en: 'Shipping', fa: 'ارسال', ps: 'لېږل', ur: 'ڈیلیوری' },
  returns: { en: 'Returns', fa: 'بازگشت', ps: 'بېرته ورکول', ur: 'واپسی' },
  custom: { en: 'Made to measure', fa: 'دوخت سفارشی', ps: 'ځانګړې ګنډنه', ur: 'ناپ پر سلائی' },
  human: { en: 'Talk to a person', fa: 'Talk to a person', ps: 'Talk to a person', ur: 'Talk to a person' },
  sizeGuide: { en: 'Size guide', fa: 'راهنمای سایز', ps: 'د سایز لارښود', ur: 'سائز گائیڈ' },
  track: { en: 'Track order', fa: 'Track order', ps: 'Track order', ur: 'Track order' },
  start: { en: 'Start a custom order', fa: 'شروع دوخت سفارشی', ps: 'ځانګړې فرمایش پیل کړئ', ur: 'ناپ پر آرڈر شروع کریں' },
  contactPage: { en: 'Contact page', fa: 'صفحه تماس', ps: 'د اړیکې پاڼه', ur: 'رابطہ صفحہ' },
  seeAll: { en: 'See all', fa: 'دیدن همه', ps: 'ټول وګورئ', ur: 'سب دیکھیں' },
  whatsapp: { en: 'WhatsApp us', fa: 'واتس‌اپ', ps: 'واټساپ', ur: 'واٹس ایپ' }
};
const pick = (table, lang, ...args) => {
  const v = table[lang] ?? table.en;
  return typeof v === 'function' ? v(...args) : v;
};
const btn = (key, lang, extra) => ({ label: pick(BUTTONS[key], lang), ...extra });
const MAIN_BUTTONS = (lang) => [btn('women', lang, { say: 'women' }), btn('men', lang, { say: 'men' }), btn('kids', lang, { say: 'kids' }), btn('order', lang, { say: 'how to order' }), btn('human', lang, { action: 'human' })];

// ---------- understanding the message ----------
const PERSIAN_DIGITS = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const normalise = (text) => String(text || '').toLowerCase()
  .replace(/[۰-۹٠-٩]/g, d => PERSIAN_DIGITS[d])
  .replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک')
  .replace(/[^\p{L}\p{N}$\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
const has = (text, words) => words.some(w => (/^[a-z0-9 '-]+$/.test(w) ? new RegExp(`(^|[^a-z])${w.replace(/[-]/g, '\\-')}([^a-z]|$)`).test(text) : text.includes(w)));

function readQuery(text) {
  const q = { section: null, types: [], colors: [], size: null, maxPrice: null, afghan: false, words: [] };
  for (const [s, words] of Object.entries(SECTION_WORDS)) if (has(text, words)) { q.section = q.section || s; }
  for (const [t, words] of Object.entries(TYPE_WORDS)) if (has(text, words)) (t === 'afghan' ? (q.afghan = true) : q.types.push(t));
  if (q.types.includes('girls') && !q.section) q.section = 'kids';
  // "dress" means women's wear unless kids were mentioned
  if (!q.section && has(text, ['dress', 'dresses', 'gown', 'لباس زنانه', 'پیراهن زنانه', 'جامې', 'ڈریس'])) q.section = 'women';
  for (const [c, words] of Object.entries(COLORS)) if (has(text, words)) q.colors.push(c);
  const sizeMatch = text.match(/(?:size|سایز|سائز|اندازه)\s*([a-z0-9]{1,4})/) || text.match(/(?:^|\s)(xxs|xs|s|m|l|xl|xxl|2xl|3xl)(?:\s|$)/);
  if (sizeMatch && SIZES.includes(sizeMatch[1])) q.size = sizeMatch[1].toUpperCase();
  const age = text.match(/(\d{1,2})\s*(?:y|yr|yrs|year|years|سال|کال|سال کا|سال کی)/);
  if (age) q.age = Number(age[1]);
  const price = text.match(/(?:under|below|less than|max|up to|cheaper than|زیر|کمتر از|کم تر از|تا|تر|سے کم|کم)\s*\$?\s*(\d{2,4})/) || text.match(/\$?\s*(\d{2,4})\s*(?:dollars?|ډالر|دالر|ڈالر)?\s*(?:or less|or under|نه کم|تر کم|سے کم|کمتر)/);
  if (price) q.maxPrice = Number(price[1]);
  q.words = text.split(' ').filter(w => w.length >= 3);
  return q;
}
const isSearch = (q) => Boolean(q.section || q.types.length || q.colors.length || q.afghan || q.maxPrice || q.size);

// ---------- the catalogue (public, in-stock products only) ----------
let cache = { at: 0, rows: [] };
async function catalogue() {
  if (Date.now() - cache.at < 60 * 1000) return cache.rows;
  const [rows] = await pool.query(
    `SELECT p.id, p.slug, p.name, p.description, p.price, p.original_price, p.sale, p.category, p.subcategory,
            p.images, p.sizes, p.colors, p.variants, p.stock, p.style_tags, p.fiber_content
       FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
      WHERE COALESCE(p.approval_status, 'approved') = 'approved' AND (p.vendor_id IS NULL OR v.is_active = TRUE) AND p.stock > 0
      ORDER BY p.featured DESC, p.created_date DESC`
  );
  cache = { at: Date.now(), rows: rows.map(r => ({ ...r, price: Number(r.price), original_price: r.original_price ? Number(r.original_price) : null, images: parseJson(r.images, []), sizes: parseJson(r.sizes, []), colors: parseJson(r.colors, []), variants: parseJson(r.variants, []), style_tags: parseJson(r.style_tags, []) })) };
  return cache.rows;
}

const inStockSizes = (p) => {
  const v = p.variants.filter(x => x && Number(x.stock) > 0);
  if (v.length) return [...new Set(v.map(x => x.size).filter(Boolean))];
  return p.sizes;
};
const colorNames = (p) => [...new Set([...p.colors.map(c => (typeof c === 'string' ? c : c?.name)), ...p.variants.filter(x => Number(x.stock) > 0).map(x => x.color)].filter(Boolean))];

function matches(p, q) {
  const hay = normalise([p.name, p.description, p.category, p.subcategory, (p.style_tags || []).join(' '), p.fiber_content, colorNames(p).join(' ')].join(' '));
  if (q.section && p.category !== q.section) return 0;
  let score = 1;
  if (q.types.length) {
    const ok = q.types.some(t => p.subcategory === t || has(hay, TYPE_WORDS[t].filter(w => /^[a-z]/.test(w))));
    if (!ok) return 0;
    score += 3;
  }
  if (q.afghan) { if (!has(hay, ['afghan', 'kuchi', 'perahan', 'kandahari', 'herat', 'kabul', 'mazar'])) return 0; score += 2; }
  if (q.colors.length) {
    const names = normalise(colorNames(p).join(' ') + ' ' + p.name);
    if (!q.colors.some(c => has(names, COLORS[c].filter(w => /^[a-z]/.test(w))))) return 0;
    score += 2;
  }
  if (q.size) {
    const sizes = inStockSizes(p).map(s => String(s).toUpperCase());
    if (sizes.length && !sizes.includes(q.size)) return 0;
    score += 1;
  }
  if (q.maxPrice && p.price > q.maxPrice) return 0;
  // Words from the name ("laila", "embroidered") lift close matches
  for (const w of q.words) if (/^[a-z]+$/.test(w) && w.length > 3 && hay.includes(w)) score += 0.5;
  return score;
}

const card = (p) => ({
  name: p.name,
  price: p.price.toFixed(2),
  was: p.sale && p.original_price > p.price ? p.original_price.toFixed(2) : null,
  image: p.images[0] || null,
  url: `/products/${p.slug || p.id}`,
  sizes: inStockSizes(p).slice(0, 8),
  colors: colorNames(p).slice(0, 5)
});

function collectionLink(q) {
  if (!q.section) return '/shop';
  const sub = q.types.find(t => ['shalwar-kameez', 'kurtas', 'kurtis', 'suits', 'party-wedding', 'dupattas', 'waistcoats'].includes(t));
  return sub ? `/${q.section}/${sub}` : `/${q.section}`;
}

// ---------- the reply ----------
async function reply({ text, lang = 'en', paymentsEnabled = false }) {
  const L = LANGS.includes(lang) ? lang : 'en';
  const t = normalise(text);
  if (!t) return { body: pick(R.greeting, L), actions: MAIN_BUTTONS(L) };

  const q = readQuery(t);
  const intentHit = (k) => has(t, INTENTS[k]);

  // Questions first (unless they are clearly a product search like "order a blue kurta")
  if (intentHit('human')) return { body: pick(R.humanAsk, L), actions: [btn('human', L, { action: 'human' }), btn('whatsapp', L, { href: WHATSAPP_URL })] };
  if (intentHit('track')) return { body: pick(R.track, L), actions: [btn('track', L, { href: '/TrackOrder' }), btn('human', L, { action: 'human' })] };
  if (intentHit('returns')) return { body: pick(R.returns, L), actions: [btn('human', L, { action: 'human' })] };
  if (intentHit('shipping')) return { body: pick(R.shipping, L), actions: [btn('order', L, { say: 'how to order' })] };
  if (intentHit('payment')) return { body: pick(paymentsEnabled ? R.paymentCard : R.paymentLater, L), actions: [btn('order', L, { say: 'how to order' })] };
  if (intentHit('custom')) return { body: pick(R.custom, L), actions: [btn('start', L, { href: '/CustomClothing' }), btn('sizeGuide', L, { href: '/SizeGuide' })] };
  if (intentHit('sizes') && !isSearch(q)) return { body: pick(R.sizes, L), actions: [btn('sizeGuide', L, { href: '/SizeGuide' }), btn('custom', L, { say: 'made to measure' })] };
  if (intentHit('contact')) return { body: pick(R.contact, L), actions: [btn('human', L, { action: 'human' }), btn('whatsapp', L, { href: WHATSAPP_URL }), btn('contactPage', L, { href: '/ContactUs' })] };
  if (intentHit('order') && !isSearch(q)) return { body: pick(R.order, L), actions: [btn('women', L, { say: 'women' }), btn('men', L, { say: 'men' }), btn('kids', L, { say: 'kids' })] };

  if (isSearch(q) || q.words.length) {
    const products = await catalogue();
    const scored = products.map(p => [p, matches(p, q)]).filter(([, s]) => s > (isSearch(q) ? 0 : 1)).sort((a, b) => b[1] - a[1]);
    if (scored.length) {
      const seen = new Set();
      const unique = scored.filter(([p]) => { const k = p.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
      const shown = unique.slice(0, 4).map(([p]) => card(p));
      const body = pick(R.found, L, unique.length) + (unique.length > shown.length ? '\n' + pick(R.more, L, unique.length - shown.length) : '');
      return { body, cards: shown, actions: [btn('seeAll', L, { href: collectionLink(q) }), btn('order', L, { say: 'how to order' }), btn('human', L, { action: 'human' })] };
    }
    if (isSearch(q)) return { body: pick(R.none, L), actions: [btn('seeAll', L, { href: collectionLink(q) }), btn('custom', L, { say: 'made to measure' }), btn('human', L, { action: 'human' })] };
  }
  if (intentHit('greet')) return { body: pick(R.greeting, L), actions: MAIN_BUTTONS(L) };
  if (intentHit('thanks')) return { body: pick(R.thanks, L), actions: MAIN_BUTTONS(L) };
  return { body: pick(R.unknown, L), actions: MAIN_BUTTONS(L) };
}

const greeting = (lang) => ({ body: pick(R.greeting, LANGS.includes(lang) ? lang : 'en'), actions: MAIN_BUTTONS(LANGS.includes(lang) ? lang : 'en') });

module.exports = { reply, greeting, readQuery, normalise, LANGS };
