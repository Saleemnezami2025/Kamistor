// Tailor notifications in the tailor's own language (English, Dari, Pashto, Urdu).
// The tailor picks the language in the Atelier; it is saved as users.language.
// Numbers and order numbers stay in Latin digits so they match labels, receipts and tracking.

const LANGS = ['en', 'fa', 'ps', 'ur'];
const LOCALES = { en: 'en-US', fa: 'fa-AF-u-ca-gregory-nu-latn', ps: 'ps-AF-u-ca-gregory-nu-latn', ur: 'ur-PK-u-ca-gregory-nu-latn' };
const cleanLang = (l) => (LANGS.includes(l) ? l : 'en');

// Fabric, colour, collar and sleeve words in the tailor's language (one list shared with the Atelier app)
let WORDS = {};
try { WORDS = require('../../frontend/src/lib/i18n/garment-words.json'); } catch { /* backend deployed alone: English words */ }
const wordKey = (v) => String(v || '').replace(/\(.*?\)/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const word = (v, lang) => {
  if (v === undefined || v === null || v === '') return v;
  const row = WORDS[wordKey(v)];
  return row ? (row[LANGS.indexOf(lang)] || row[0]) : String(v).replace(/_/g, ' ');
};
const WORD_VARS = ['color', 'fabric', 'collar', 'sleeve'];
const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
const monthName = (period, lang) => {
  try {
    return new Date(`${period}-15T12:00:00Z`).toLocaleDateString(LOCALES[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch {
    return period;
  }
};

const DOCS = {
  photo_id: { en: 'Photo ID', fa: 'کارت هویت عکس‌دار', ps: 'عکس لرونکی پېژند کارت', ur: 'تصویر والا شناختی کارڈ' },
  w9: { en: 'IRS Form W-9', fa: 'فورم W-9', ps: 'W-9 فورمه', ur: 'فارم W-9' },
  proof_of_address: { en: 'Proof of address', fa: 'سند آدرس', ps: 'د پتې سند', ur: 'پتے کا ثبوت' },
  work_sample: { en: 'Work sample', fa: 'نمونه کار', ps: 'د کار بېلګه', ur: 'کام کا نمونہ' },
  seller_permit: { en: "Seller's permit", fa: 'جواز فروش', ps: 'د پلور جواز', ur: 'فروخت کا اجازت نامہ' },
  other: { en: 'Document', fa: 'سند', ps: 'سند', ur: 'دستاویز' }
};
const docName = (type, lang) => (DOCS[type] || DOCS.other)[lang];

// Each message: title and body for every language; v = values for that message
const MESSAGES = {
  new_order: {
    title: { en: 'New order for you', fa: 'فرمایش جدید برای شما', ps: 'ستاسو لپاره نوې فرمایش', ur: 'آپ کے لیے نیا آرڈر' },
    body: {
      en: v => `${v.order} · ${v.garment} for ${v.customer}${v.due ? ` · due ${v.due}` : ''}${v.fee ? ` · pay ${usd(v.fee)}` : ''}`,
      fa: v => `${v.order} · ${v.garment} برای ${v.customer}${v.due ? ` · موعد ${v.due}` : ''}${v.fee ? ` · مزد ${usd(v.fee)}` : ''}`,
      ps: v => `${v.order} · ${v.garment} د ${v.customer} لپاره${v.due ? ` · نېټه ${v.due}` : ''}${v.fee ? ` · مزد ${usd(v.fee)}` : ''}`,
      ur: v => `${v.order} · ${v.garment} برائے ${v.customer}${v.due ? ` · آخری تاریخ ${v.due}` : ''}${v.fee ? ` · اجرت ${usd(v.fee)}` : ''}`
    }
  },
  design_order: {
    title: { en: 'New order for your design', fa: 'فرمایش جدید برای دیزاین شما', ps: 'ستاسو ډیزاین ته نوې فرمایش', ur: 'آپ کے ڈیزائن کا نیا آرڈر' },
    body: {
      en: v => `${v.order} · ${v.garment} in ${v.color}, ${v.fabric}. Kamistor will confirm it before you start — don't cut yet.`,
      fa: v => `${v.order} · ${v.garment}، رنگ ${v.color}، تکه ${v.fabric}. کامیستور پیش از شروع آن را تأیید می‌کند — هنوز تکه را قطع نکنید.`,
      ps: v => `${v.order} · ${v.garment}، رنګ ${v.color}، ټوکر ${v.fabric}. کامیستور به یې د پیل نه مخکې تایید کړي — لا ټوکر مه پرې کوئ.`,
      ur: v => `${v.order} · ${v.garment}، رنگ ${v.color}، کپڑا ${v.fabric}۔ کامیسٹور شروع سے پہلے تصدیق کرے گا — ابھی کٹائی نہ کریں۔`
    }
  },
  start: {
    title: { en: 'Confirmed — you can start', fa: 'تأیید شد — می‌توانید شروع کنید', ps: 'تایید شو — پیل کولی شئ', ur: 'تصدیق ہو گئی — آپ شروع کر سکتے ہیں' },
    body: {
      en: v => `${v.order} · ${v.garment} for ${v.customer}${v.due ? ` · due ${v.due}` : ''}`,
      fa: v => `${v.order} · ${v.garment} برای ${v.customer}${v.due ? ` · موعد ${v.due}` : ''}`,
      ps: v => `${v.order} · ${v.garment} د ${v.customer} لپاره${v.due ? ` · نېټه ${v.due}` : ''}`,
      ur: v => `${v.order} · ${v.garment} برائے ${v.customer}${v.due ? ` · آخری تاریخ ${v.due}` : ''}`
    }
  },
  cancelled: {
    title: { en: 'Order cancelled', fa: 'فرمایش لغو شد', ps: 'فرمایش لغوه شوه', ur: 'آرڈر منسوخ ہو گیا' },
    body: {
      en: v => `${v.order} · ${v.garment} was cancelled. Please don't work on it.`,
      fa: v => `${v.order} · ${v.garment} لغو شد. لطفاً روی آن کار نکنید.`,
      ps: v => `${v.order} · ${v.garment} لغوه شوه. مهرباني وکړئ کار پرې مه کوئ.`,
      ur: v => `${v.order} · ${v.garment} منسوخ ہو گیا۔ براہ کرم اس پر کام نہ کریں۔`
    }
  },
  approved_ship: {
    title: { en: 'Approved — please ship', fa: 'تأیید شد — لطفاً ارسال کنید', ps: 'تایید شو — مهرباني وکړئ ولېږئ', ur: 'منظور — براہ کرم بھیج دیں' },
    body: {
      en: v => `${v.order} · ${v.garment} passed quality check. Post it to ${v.customer}.`,
      fa: v => `${v.order} · ${v.garment} از کنترول کیفیت گذشت. آن را برای ${v.customer} بفرستید.`,
      ps: v => `${v.order} · ${v.garment} د کیفیت له کنټرول تېر شو. ${v.customer} ته یې ولېږئ.`,
      ur: v => `${v.order} · ${v.garment} کوالٹی چیک میں پاس ہو گیا۔ اسے ${v.customer} کو بھیج دیں۔`
    }
  },
  changes: {
    title: { en: 'Changes needed', fa: 'نیاز به اصلاح', ps: 'اصلاح ته اړتیا ده', ur: 'تبدیلی کی ضرورت ہے' },
    body: {
      en: v => `${v.order} · ${v.garment}${v.note ? `: ${v.note}` : ' needs more work.'}`,
      fa: v => `${v.order} · ${v.garment}${v.note ? `: ${v.note}` : ' به کار بیشتر نیاز دارد.'}`,
      ps: v => `${v.order} · ${v.garment}${v.note ? `: ${v.note}` : ' نور کار ته اړتیا لري.'}`,
      ur: v => `${v.order} · ${v.garment}${v.note ? `: ${v.note}` : ' پر مزید کام کی ضرورت ہے۔'}`
    }
  },
  design_live: {
    title: { en: 'Your design is live', fa: 'دیزاین شما در فروشگاه است', ps: 'ستاسو ډیزاین په پلورنځي کې دی', ur: 'آپ کا ڈیزائن دکان میں لگ گیا' },
    body: {
      en: v => `${v.design} is now on Kamistor. Customers pay from ${usd(v.price)}; you're paid ${usd(v.fee)} plus fabric and embroidery extras.`,
      fa: v => `${v.design} اکنون در کامیستور است. مشتری از ${usd(v.price)} می‌پردازد؛ مزد شما ${usd(v.fee)} به‌علاوه هزینه اضافی تکه و گلدوزی است.`,
      ps: v => `${v.design} اوس په کامیستور کې دی. پېرودونکی له ${usd(v.price)} ورکوي؛ ستاسو مزد ${usd(v.fee)} او د ټوکر او ګلدوزۍ اضافي پیسې دي.`,
      ur: v => `${v.design} اب کامیسٹور پر ہے۔ گاہک ${usd(v.price)} سے ادا کرتے ہیں؛ آپ کی اجرت ${usd(v.fee)} اور کپڑے و کڑھائی کی اضافی رقم ہے۔`
    }
  },
  design_changes: {
    title: { en: 'Changes needed on your design', fa: 'دیزاین شما نیاز به اصلاح دارد', ps: 'ستاسو ډیزاین اصلاح ته اړتیا لري', ur: 'آپ کے ڈیزائن میں تبدیلی درکار ہے' },
    body: { en: v => `${v.design}: ${v.note}`, fa: v => `${v.design}: ${v.note}`, ps: v => `${v.design}: ${v.note}`, ur: v => `${v.design}: ${v.note}` }
  },
  doc_ok: {
    title: { en: 'Document verified', fa: 'سند تأیید شد', ps: 'سند تایید شو', ur: 'دستاویز کی تصدیق ہو گئی' },
    body: {
      en: v => `${docName(v.doc, 'en')} was approved.`,
      fa: v => `${docName(v.doc, 'fa')} تأیید شد.`,
      ps: v => `${docName(v.doc, 'ps')} تایید شو.`,
      ur: v => `${docName(v.doc, 'ur')} منظور ہو گئی۔`
    }
  },
  doc_bad: {
    title: { en: 'Document needs attention', fa: 'سند نیاز به توجه دارد', ps: 'سند پاملرنې ته اړتیا لري', ur: 'دستاویز پر توجہ درکار ہے' },
    body: {
      en: v => `${docName(v.doc, 'en')}${v.note ? `: ${v.note}` : ' was not accepted. Please upload a new one.'}`,
      fa: v => `${docName(v.doc, 'fa')}${v.note ? `: ${v.note}` : ' پذیرفته نشد. لطفاً یک سند جدید بارگذاری کنید.'}`,
      ps: v => `${docName(v.doc, 'ps')}${v.note ? `: ${v.note}` : ' ونه منل شو. مهرباني وکړئ نوی سند پورته کړئ.'}`,
      ur: v => `${docName(v.doc, 'ur')}${v.note ? `: ${v.note}` : ' قبول نہیں ہوئی۔ براہ کرم نئی دستاویز اپ لوڈ کریں۔'}`
    }
  },
  welcome_tailor: {
    title: { en: 'Welcome to Kamistor', fa: 'به کامیستور خوش آمدید', ps: 'کامیستور ته ښه راغلاست', ur: 'کامیسٹور میں خوش آمدید' },
    body: {
      en: () => 'Your tailor account is ready. New orders will appear here.',
      fa: () => 'حساب خیاطی شما آماده است. فرمایش‌های جدید اینجا نشان داده می‌شوند.',
      ps: () => 'ستاسو د خیاط حساب چمتو دی. نوې فرمایشونه به دلته ښکاري.',
      ur: () => 'آپ کا درزی اکاؤنٹ تیار ہے۔ نئے آرڈر یہاں نظر آئیں گے۔'
    }
  },
  paid: {
    title: {
      en: v => `You've been paid ${usd(v.amount)}`, fa: v => `مبلغ ${usd(v.amount)} به شما پرداخت شد`,
      ps: v => `تاسو ته ${usd(v.amount)} ورکړل شول`, ur: v => `آپ کو ${usd(v.amount)} ادا کر دیے گئے`
    },
    body: {
      en: v => `Payment for ${monthName(v.period, 'en')}${v.method ? ` by ${v.method}` : ''}.`,
      fa: v => `پرداخت برای ${monthName(v.period, 'fa')}${v.method ? ` از طریق ${v.method}` : ''}.`,
      ps: v => `د ${monthName(v.period, 'ps')} تادیه${v.method ? ` د ${v.method} له لارې` : ''}.`,
      ur: v => `${monthName(v.period, 'ur')} کی ادائیگی${v.method ? ` بذریعہ ${v.method}` : ''}۔`
    }
  }
};

// { title, body } for one message in one language (English if the message or language is unknown)
function messageFor(key, lang, vars = {}) {
  const m = MESSAGES[key];
  if (!m) return null;
  const l = cleanLang(lang);
  vars = { ...vars };
  for (const k of WORD_VARS) if (k in vars) vars[k] = word(vars[k], l);
  const pick = (part) => {
    const x = part[l] ?? part.en;
    return typeof x === 'function' ? x(vars) : x;
  };
  return { title: pick(m.title), body: pick(m.body) };
}

module.exports = { messageFor, cleanLang, LANGS, MESSAGES };
