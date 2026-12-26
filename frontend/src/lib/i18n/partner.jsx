import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { auth } from "@/api/apiClient";
import WORDS from "./garment-words.json";

// Tailor app (Atelier) in the website's languages: English, Dari, Pashto and Urdu.
// Dari, Pashto and Urdu read right to left. Prices, order numbers and measurements keep
// 0–9 digits so they match labels, receipts and tracking numbers.
// Outside the Atelier (e.g. the Seller Centre) the shared partner screens stay in English.

export const LANGS = [
  { code: "en", name: "English", dir: "ltr", locale: "en-US" },
  { code: "fa", name: "دری", dir: "rtl", locale: "fa-AF-u-ca-gregory-nu-latn" },
  { code: "ps", name: "پښتو", dir: "rtl", locale: "ps-AF-u-ca-gregory-nu-latn" },
  { code: "ur", name: "اردو", dir: "rtl", locale: "ur-PK-u-ca-gregory-nu-latn" },
];
const IDX = { en: 0, fa: 1, ps: 2, ur: 3 };
const KEY = "kamistorLang";
// Set once the tailor has picked a language on this phone (the big chooser is shown until then)
export const CHOSEN = "kamistorLangChosen";

// [English, Dari, Pashto, Urdu]
const T = {
  // sign in
  "login.tagline": ["The tailor app. Sign in with your email or username.", "اپلیکیشن خیاطان. با ایمیل یا نام کاربری وارد شوید.", "د خیاطانو اپلیکیشن. په برېښنالیک یا کارن نوم ننوځئ.", "درزیوں کی ایپ۔ ای میل یا یوزر نیم سے سائن اِن کریں۔"],
  "login.user": ["Username or email", "نام کاربری یا ایمیل", "کارن نوم یا برېښنالیک", "یوزر نیم یا ای میل"],
  "login.password": ["Password", "رمز عبور", "پټنوم", "پاس ورڈ"],
  "login.forgot": ["Forgot password?", "رمز عبور را فراموش کرده‌اید؟", "پټنوم مو هېر شوی؟", "پاس ورڈ بھول گئے؟"],
  "login.submit": ["Sign in", "ورود", "ننوتل", "سائن اِن"],
  "login.noAccess": ["This account doesn't have workroom access.", "این حساب به کارگاه دسترسی ندارد.", "دا حساب کارځای ته لاسرسی نه لري.", "اس اکاؤنٹ کو ورک روم تک رسائی نہیں۔"],
  "login.wrong": ["Wrong username or password.", "نام کاربری یا رمز عبور اشتباه است.", "کارن نوم یا پټنوم غلط دی.", "یوزر نیم یا پاس ورڈ غلط ہے۔"],
  "login.failed": ["Couldn't sign in. Try again.", "ورود انجام نشد. دوباره کوشش کنید.", "ننوتل ونه شول. بیا هڅه وکړئ.", "سائن اِن نہیں ہو سکا۔ دوبارہ کوشش کریں۔"],
  "login.stay": ["You stay signed in on this phone until you sign out.", "تا وقتی خودتان خارج نشوید، روی این تلفن وارد می‌مانید.", "تر هغه چې پخپله ونه وځئ، په دې تلیفون کې ننوتلي پاتې کېږئ.", "جب تک آپ خود سائن آؤٹ نہ کریں، اس فون پر سائن اِن رہیں گے۔"],
  "login.apply": ["Are you a tailor?", "خیاط هستید؟", "خیاط یاست؟", "کیا آپ درزی ہیں؟"],
  "login.applyLink": ["Apply to sew for Kamistor", "برای خیاطی با کامیستور درخواست دهید", "له کامیستور سره د ګنډلو غوښتنه وکړئ", "کامیسٹور کے لیے سلائی کی درخواست دیں"],
  "language": ["Language", "زبان", "ژبه", "زبان"],
  "loading": ["Loading…", "در حال بارگذاری…", "پورته کېږي…", "لوڈ ہو رہا ہے…"],

  // header and tabs
  "lang.later": ["You can change it any time from the top of the app.", "هر وقت خواستید می‌توانید آن را از بالای اپلیکیشن تغییر دهید.", "هر وخت یې د اپلیکیشن له سره بدلولای شئ.", "آپ اسے کسی بھی وقت ایپ کے اوپر سے بدل سکتے ہیں۔"],
  "head.language": ["Change language", "تغییر زبان", "ژبه بدلول", "زبان بدلیں"],
  "row.open": ["Open order", "باز کردن فرمایش", "فرمایش پرانیستل", "آرڈر کھولیں"],
  "head.refresh": ["Refresh orders", "تازه کردن فرمایش‌ها", "فرمایشونه تازه کړئ", "آرڈر تازہ کریں"],
  "head.signOut": ["Sign out", "خروج", "وتل", "سائن آؤٹ"],
  "head.signOutConfirm": ["Sign out of the Atelier on this phone?", "از اتلیه در این تلفن خارج می‌شوید؟", "په دې تلیفون کې له اتلیې وځئ؟", "اس فون پر ایٹیلیئر سے سائن آؤٹ کریں؟"],
  "tab.orders": ["Orders", "فرمایش‌ها", "فرمایشونه", "آرڈر"],
  "tab.designs": ["My designs", "دیزاین‌های من", "زما ډیزاینونه", "میرے ڈیزائن"],
  "tab.earnings": ["My pay", "مزد من", "زما مزد", "میری اجرت"],
  "tab.documents": ["Documents", "اسناد", "اسناد", "دستاویزات"],

  // order queues
  "q.new": ["New", "جدید", "نوي", "نئے"],
  "q.todo": ["To start", "برای شروع", "د پیل لپاره", "شروع کرنا"],
  "q.progress": ["Sewing", "در حال دوخت", "ګنډل کېږي", "سلائی جاری"],
  "q.ship": ["To ship", "برای ارسال", "د لېږلو لپاره", "بھیجنا"],
  "q.done": ["Sent", "ارسال شده", "لېږل شوي", "بھیج دیے"],
  "empty.new": ["No new orders. When a customer orders one of your designs it shows here first, while Kamistor confirms it.", "فرمایش جدیدی نیست. وقتی مشتری یکی از دیزاین‌های شما را فرمایش دهد، اول اینجا نشان داده می‌شود تا کامیستور آن را تأیید کند.", "نوې فرمایش نشته. کله چې پېرودونکی ستاسو یو ډیزاین فرمایش کړي، لومړی دلته ښکاري تر څو کامیستور یې تایید کړي.", "کوئی نیا آرڈر نہیں۔ جب کوئی گاہک آپ کا ڈیزائن آرڈر کرے گا تو پہلے یہاں دکھے گا جب تک کامیسٹور تصدیق کرے۔"],
  "empty.todo": ["Nothing new to start. New orders appear here — and on your phone — when they're assigned to you.", "چیز تازه‌ای برای شروع نیست. فرمایش‌های جدید وقتی به شما سپرده شوند، اینجا و در تلفن شما نشان داده می‌شوند.", "د پیل لپاره نوی څه نشته. کله چې نوې فرمایشونه تاسو ته وسپارل شي، دلته او ستاسو په تلیفون کې ښکاري.", "شروع کرنے کو کچھ نیا نہیں۔ نئے آرڈر آپ کو ملتے ہی یہاں اور آپ کے فون پر نظر آئیں گے۔"],
  "empty.other": ["No orders here.", "اینجا فرمایشی نیست.", "دلته فرمایش نشته.", "یہاں کوئی آرڈر نہیں۔"],
  "orders.loadFail": ["Couldn't load your orders.", "فرمایش‌ها بارگذاری نشدند.", "فرمایشونه پورته نه شول.", "آرڈر لوڈ نہیں ہو سکے۔"],
  "orders.new": ["New order", "فرمایش جدید", "نوې فرمایش", "نیا آرڈر"],

  // pay
  "pay.loadFail": ["Couldn't load your pay.", "مزد شما بارگذاری نشد.", "ستاسو مزد پورته نه شو.", "آپ کی اجرت لوڈ نہیں ہو سکی۔"],
  "pay.madeMonth": ["Made this month", "دوخته‌شده در این ماه", "په دې میاشت کې ګنډل شوي", "اس مہینے تیار"],
  "pay.earnedMonth": ["Earned this month", "عاید این ماه", "د دې میاشتې عاید", "اس مہینے کی کمائی"],
  "pay.garmentsMade": ["Garments made", "لباس‌های دوخته‌شده", "ګنډل شوې جامې", "تیار کیے گئے کپڑے"],
  "pay.waiting": ["Waiting to be paid", "در انتظار پرداخت", "د تادیې په تمه", "ادائیگی باقی"],
  "pay.note": ["A garment counts once Kamistor approves it at quality check. You're paid for each month after it ends.", "هر لباس وقتی حساب می‌شود که کامیستور آن را در کنترول کیفیت تأیید کند. مزد هر ماه بعد از پایان همان ماه پرداخت می‌شود.", "هره جامه هغه وخت حسابېږي چې کامیستور یې د کیفیت په کنټرول کې تایید کړي. د هرې میاشتې مزد د میاشتې له پای وروسته ورکول کېږي.", "کوئی بھی کپڑا تب شمار ہوتا ہے جب کامیسٹور کوالٹی چیک میں منظور کرے۔ ہر مہینے کی اجرت مہینہ ختم ہونے کے بعد ملتی ہے۔"],
  "pay.byMonth": ["By month", "به تفکیک ماه", "د میاشتې له مخې", "مہینہ وار"],
  "pay.garments": ["Garments", "لباس‌ها", "جامې", "کپڑے"],
  "pay.noGarments": ["No garments yet.", "هنوز لباسی نیست.", "تر اوسه جامه نشته.", "ابھی کوئی کپڑا نہیں۔"],
  "pay.approvedOn": ["approved {date}", "تأیید شده {date}", "تایید شوی {date}", "منظور {date}"],
  "month.nothing": ["Nothing yet — your first month will show here.", "هنوز چیزی نیست — اولین ماه شما اینجا نشان داده می‌شود.", "تر اوسه هېڅ نشته — ستاسو لومړۍ میاشت به دلته ښکاره شي.", "ابھی کچھ نہیں — آپ کا پہلا مہینہ یہاں دکھے گا۔"],
  "month.garment": ["{n} garment", "{n} لباس", "{n} جامه", "{n} کپڑا"],
  "month.garments": ["{n} garments", "{n} لباس", "{n} جامې", "{n} کپڑے"],
  "month.paid": ["Paid {amount}", "{amount} پرداخت شد", "{amount} ورکړل شول", "{amount} ادا ہو گئے"],
  "month.open": ["This month — paid after month end", "این ماه — بعد از پایان ماه پرداخت می‌شود", "دا میاشت — د میاشتې له پای وروسته ورکول کېږي", "یہ مہینہ — مہینے کے آخر کے بعد ادائیگی"],
  "month.due": ["Payment due", "پرداخت باقی است", "تادیه پاتې ده", "ادائیگی واجب"],

  // due dates
  "due.none": ["No due date", "بدون موعد", "نېټه نه لري", "کوئی آخری تاریخ نہیں"],
  "due.overdue": ["Overdue · {date}", "از موعد گذشته · {date}", "وخت تېر شوی · {date}", "تاریخ گزر گئی · {date}"],
  "due.today": ["Due today", "موعد: امروز", "نېټه: نن", "آج تک"],
  "due.tomorrow": ["Due tomorrow", "موعد: فردا", "نېټه: سبا", "کل تک"],
  "due.inDays": ["Due in {n} days", "موعد: {n} روز دیگر", "نېټه: {n} ورځې وروسته", "{n} دن میں"],
  "due.on": ["Due {date}", "موعد {date}", "نېټه {date}", "آخری تاریخ {date}"],

  // order list and sheet
  "row.for": ["for {name}", "برای {name}", "د {name} لپاره", "برائے {name}"],
  "row.waitConfirm": ["Waiting for Kamistor to confirm — don't cut yet", "در انتظار تأیید کامیستور — هنوز قطع نکنید", "د کامیستور د تایید په تمه — لا یې مه پرې کوئ", "کامیسٹور کی تصدیق کا انتظار — ابھی کٹائی نہ کریں"],
  "row.approvedShip": ["Approved — ship to {city}", "تأیید شد — به {city} بفرستید", "تایید شو — {city} ته یې ولېږئ", "منظور — {city} بھیجیں"],
  "sheet.back": ["All orders", "همه فرمایش‌ها", "ټول فرمایشونه", "تمام آرڈر"],
  "sheet.print": ["Print sheet", "چاپ برگه", "پاڼه چاپ کړئ", "شیٹ پرنٹ کریں"],
  "sheet.yourPay": ["Your pay {amount}", "مزد شما {amount}", "ستاسو مزد {amount}", "آپ کی اجرت {amount}"],
  "sheet.newDesignTitle": ["New order for your design.", "فرمایش جدید برای دیزاین شما.", "ستاسو ډیزاین ته نوې فرمایش.", "آپ کے ڈیزائن کا نیا آرڈر۔"],
  "sheet.newDesignText": ["Kamistor is checking the measurements and payment with the customer. Please don't cut the cloth yet — you'll get a message when it's confirmed, with the delivery address and due date.", "کامیستور اندازه‌ها و پرداخت را با مشتری بررسی می‌کند. لطفاً هنوز تکه را قطع نکنید — وقتی تأیید شد، با آدرس تحویل و موعد به شما پیام می‌آید.", "کامیستور له پېرودونکي سره اندازې او تادیه ګوري. مهرباني وکړئ لا ټوکر مه پرې کوئ — کله چې تایید شي، د سپارلو پتې او نېټې سره به پیغام درشي.", "کامیسٹور گاہک کے ساتھ ناپ اور ادائیگی چیک کر رہا ہے۔ براہ کرم ابھی کپڑا نہ کاٹیں — تصدیق ہوتے ہی ڈیلیوری کے پتے اور تاریخ کے ساتھ پیغام آئے گا۔"],
  "sheet.cancelledTitle": ["Cancelled.", "لغو شد.", "لغوه شوه.", "منسوخ۔"],
  "sheet.cancelledText": ["Please don't work on this order.", "لطفاً روی این فرمایش کار نکنید.", "مهرباني وکړئ په دې فرمایش کار مه کوئ.", "براہ کرم اس آرڈر پر کام نہ کریں۔"],
  "sheet.progress": ["Progress", "پیشرفت", "پرمختګ", "پیش رفت"],
  "sheet.measurements": ["Measurements ({unit})", "اندازه‌ها ({unit})", "اندازې ({unit})", "ناپ ({unit})"],
  "sheet.design": ["Design", "دیزاین", "ډیزاین", "ڈیزائن"],
  "sheet.collar": ["Collar", "یخن", "یخن", "کالر"],
  "sheet.sleeves": ["Sleeves", "آستین", "لستوڼي", "آستینیں"],
  "sheet.embroidery": ["Embroidery", "گلدوزی", "ګلدوزي", "کڑھائی"],
  "sheet.yes": ["Yes", "بلی", "هو", "ہاں"],
  "sheet.customerNote": ["Customer note", "یادداشت مشتری", "د پېرودونکي یادښت", "گاہک کا نوٹ"],
  "sheet.deliverTo": ["Customer · deliver to", "مشتری · آدرس تحویل", "پېرودونکی · د سپارلو پته", "گاہک · ڈیلیوری کا پتہ"],
  "sheet.qcPhotos": ["Photos sent for quality check", "عکس‌های فرستاده‌شده برای کنترول کیفیت", "د کیفیت کنټرول لپاره لېږل شوي انځورونه", "کوالٹی چیک کے لیے بھیجی گئی تصاویر"],
  "sheet.sentBy": ["Sent by {carrier} · {tracking}", "ارسال‌شده با {carrier} · {tracking}", "د {carrier} له لارې لېږل شوی · {tracking}", "{carrier} سے بھیجا گیا · {tracking}"],
  "sheet.notes": ["Workroom notes", "یادداشت‌های کارگاه", "د کارځای یادښتونه", "ورک روم نوٹس"],
  "sheet.notesPh": ["Fabric issues, questions for the manager…", "مشکل تکه، سوال برای مدیر…", "د ټوکر ستونزې، له مدیر څخه پوښتنې…", "کپڑے کے مسائل، مینیجر سے سوال…"],
  "sheet.saveNotes": ["Save notes", "ذخیره یادداشت", "یادښت خوندي کړئ", "نوٹس محفوظ کریں"],
  "sheet.notesSaved": ["Notes saved", "یادداشت ذخیره شد", "یادښت خوندي شو", "نوٹس محفوظ ہو گئے"],
  "sheet.notesFail": ["Couldn't save notes.", "یادداشت ذخیره نشد.", "یادښت خوندي نه شو.", "نوٹس محفوظ نہیں ہو سکے۔"],
  "sheet.finishedPhotos": ["Photos of the finished garment", "عکس‌های لباس آماده", "د بشپړې جامې انځورونه", "تیار کپڑے کی تصاویر"],
  "sheet.finishedPhotosHint": ["Front, back and any embroidery. Kamistor checks them before you ship.", "پیش‌رو، پشت و هر گلدوزی. کامیستور پیش از ارسال آن‌ها را بررسی می‌کند.", "مخ، شا او هره ګلدوزي. کامیستور یې د لېږلو نه مخکې ګوري.", "آگے، پیچھے اور کڑھائی۔ کامیسٹور بھیجنے سے پہلے انہیں چیک کرتا ہے۔"],
  "sheet.measureFinished": ["Measure the finished garment ({unit})", "لباس آماده را اندازه کنید ({unit})", "بشپړه جامه اندازه کړئ ({unit})", "تیار کپڑے کا ناپ لیں ({unit})"],
  "sheet.measureHint": ["Lay it flat and measure. Kamistor compares these with the order.", "آن را هموار بگذارید و اندازه بگیرید. کامیستور آن‌ها را با فرمایش مقایسه می‌کند.", "هواره یې کېږدئ او اندازه یې کړئ. کامیستور یې له فرمایش سره پرتله کوي.", "اسے سیدھا بچھا کر ناپیں۔ کامیسٹور آرڈر سے موازنہ کرتا ہے۔"],
  "sheet.ordered": ["Ordered: {v}", "فرمایش: {v}", "فرمایش: {v}", "آرڈر: {v}"],
  "qc.qad_height": ["Kameez length", "قد پیراهن", "د کمیس قد", "قمیض کی لمبائی"],
  "qc.baghal_chest": ["Chest", "بغل", "سینه", "چھاتی"],
  "qc.asteen_sleeve": ["Sleeve", "آستین", "لستوڼی", "آستین"],
  "sheet.shipTitle": ["Approved — post it to the customer", "تأیید شد — آن را برای مشتری بفرستید", "تایید شو — پېرودونکي ته یې ولېږئ", "منظور — گاہک کو بھیج دیں"],
  "sheet.shipHint": ["Pack it carefully, send it to the address above, then enter the tracking number.", "با دقت بسته‌بندی کنید، به آدرس بالا بفرستید و بعد شماره پیگیری را بنویسید.", "په احتیاط یې بسته کړئ، پورته پتې ته یې ولېږئ، بیا د تعقیب شمېره ولیکئ.", "احتیاط سے پیک کریں، اوپر والے پتے پر بھیجیں، پھر ٹریکنگ نمبر درج کریں۔"],
  "sheet.carrier": ["Carrier", "شرکت ارسال", "لېږدونکی شرکت", "کوریئر"],
  "sheet.handDelivered": ["Hand delivered", "تحویل دستی", "په لاس سپارل", "ہاتھ سے پہنچایا"],
  "sheet.tracking": ["Tracking number", "شماره پیگیری", "د تعقیب شمېره", "ٹریکنگ نمبر"],
  "sheet.shippedBtn": ["Shipped — tell the customer", "ارسال شد — به مشتری خبر بده", "ولېږل شو — پېرودونکي ته خبر ورکړئ", "بھیج دیا — گاہک کو بتائیں"],
  "sheet.needQc": ["Add a photo and the 3 measurements", "یک عکس و 3 اندازه را اضافه کنید", "یو انځور او 3 اندازې زیاتې کړئ", "ایک تصویر اور 3 ناپ شامل کریں"],
  "sheet.waitingQc": ["Kamistor is checking your photos. You'll get a notification when it's approved to ship, or if it needs changes.", "کامیستور عکس‌های شما را بررسی می‌کند. وقتی برای ارسال تأیید شد یا نیاز به اصلاح داشت، به شما اطلاع داده می‌شود.", "کامیستور ستاسو انځورونه ګوري. کله چې د لېږلو لپاره تایید شي یا اصلاح ته اړتیا ولري، خبر به شئ.", "کامیسٹور آپ کی تصاویر چیک کر رہا ہے۔ بھیجنے کی منظوری یا تبدیلی کی صورت میں آپ کو اطلاع ملے گی۔"],
  "sheet.orderIs": ["This order is {stage}.", "وضعیت این فرمایش: {stage}.", "د دې فرمایش حالت: {stage}.", "اس آرڈر کی حالت: {stage}۔"],
  "toast.qc": ["Sent to Kamistor for quality check", "برای کنترول کیفیت به کامیستور فرستاده شد", "د کیفیت کنټرول لپاره کامیستور ته ولېږل شو", "کوالٹی چیک کے لیے کامیسٹور کو بھیج دیا"],
  "toast.shipped": ["Marked as shipped — the customer has been emailed", "ارسال ثبت شد — به مشتری ایمیل فرستاده شد", "د لېږلو په توګه ثبت شو — پېرودونکي ته برېښنالیک ولېږل شو", "بھیجا گیا درج ہو گیا — گاہک کو ای میل بھیج دی گئی"],
  "toast.moved": ["Moved to {stage}", "به مرحله {stage} رفت", "{stage} مرحلې ته ولاړ", "{stage} پر منتقل"],
  "toast.updateFail": ["Couldn't update the order.", "فرمایش به‌روز نشد.", "فرمایش تازه نه شو.", "آرڈر اپ ڈیٹ نہیں ہو سکا۔"],
  "photo.add": ["Add photo", "افزودن عکس", "انځور زیات کړئ", "تصویر شامل کریں"],
  "photo.remove": ["Remove photo", "حذف عکس", "انځور لرې کړئ", "تصویر ہٹائیں"],
  "photo.fail": ["Photo upload failed", "بارگذاری عکس ناکام شد", "د انځور پورته کول ناکام شول", "تصویر اپ لوڈ نہیں ہوئی"],
  "photo.finished": ["Finished garment", "لباس آماده", "بشپړه جامه", "تیار کپڑا"],

  // stages and the big button
  "stage.pending": ["Received", "دریافت شد", "ترلاسه شو", "موصول"],
  "stage.confirmed": ["Confirmed", "تأیید شد", "تایید شو", "تصدیق شدہ"],
  "stage.assigned": ["Assigned", "سپرده شد", "وسپارل شو", "سپرد"],
  "stage.cutting": ["Cutting", "قطع", "پرې کول", "کٹائی"],
  "stage.stitching": ["Stitching", "دوخت", "ګنډل", "سلائی"],
  "stage.finishing": ["Finishing", "تکمیل", "بشپړول", "فنشنگ"],
  "stage.quality_check": ["Quality check", "کنترول کیفیت", "د کیفیت کنټرول", "کوالٹی چیک"],
  "stage.ready_to_ship": ["Ready to ship", "آماده ارسال", "لېږلو ته چمتو", "بھیجنے کو تیار"],
  "stage.shipped": ["Shipped", "ارسال شد", "ولېږل شو", "بھیج دیا"],
  "stage.delivered": ["Delivered", "تحویل شد", "وسپارل شو", "پہنچ گیا"],
  "stage.cancelled": ["Cancelled", "لغو شد", "لغوه شو", "منسوخ"],
  "next.assigned": ["Start cutting", "شروع قطع", "پرې کول پیل کړئ", "کٹائی شروع کریں"],
  "next.cutting": ["Cutting done — start stitching", "قطع تمام شد — شروع دوخت", "پرې کول بشپړ شول — ګنډل پیل کړئ", "کٹائی مکمل — سلائی شروع کریں"],
  "next.stitching": ["Stitching done — start finishing", "دوخت تمام شد — شروع تکمیل", "ګنډل بشپړ شول — بشپړول پیل کړئ", "سلائی مکمل — فنشنگ شروع کریں"],
  "next.finishing": ["Finished — send photos for quality check", "تمام شد — عکس‌ها را برای کنترول کیفیت بفرستید", "بشپړ شو — د کیفیت کنټرول لپاره انځورونه ولېږئ", "مکمل — کوالٹی چیک کے لیے تصاویر بھیجیں"],

  // measurements
  "m.qad_height": ["Kameez length (Qad)", "قد پیراهن", "د کمیس قد", "قمیض کی لمبائی"],
  "m.baghal_chest": ["Chest (Baghal)", "بغل", "بغل (سینه)", "چھاتی"],
  "m.shanah_shoulder": ["Shoulder (Shanah)", "شانه", "اوږه", "کندھا"],
  "m.yakhan_collar": ["Collar (Yakhan)", "یخن", "یخن", "کالر"],
  "m.asteen_sleeve": ["Sleeve (Asteen)", "آستین", "لستوڼی", "آستین"],
  "m.qad_tunban_salwar_height": ["Shalwar length (Tunban)", "قد تنبان", "د پرتوګ قد", "شلوار کی لمبائی"],
  "m.daman_bottom": ["Hem width (Daman)", "دامن", "لمن", "دامن کی چوڑائی"],

  // phone app card
  "app.put": ["Put {app} on your phone", "{app} را روی تلفن خود نصب کنید", "{app} په خپل تلیفون کې ولګوئ", "{app} اپنے فون پر لگائیں"],
  "app.likeApp": ["Opens like an app and you stay signed in.", "مثل یک اپلیکیشن باز می‌شود و وارد می‌مانید.", "د اپلیکیشن په څېر خلاصېږي او ننوتلي پاتې کېږئ.", "ایپ کی طرح کھلتی ہے اور آپ سائن اِن رہتے ہیں۔"],
  "app.install": ["Install app", "نصب اپلیکیشن", "اپلیکیشن ولګوئ", "ایپ انسٹال کریں"],
  "app.ios": ["In Safari, tap Share {icon} then “Add to Home Screen”. Open {app} from your home screen to get order alerts.", "در Safari روی Share {icon} بزنید و بعد «Add to Home Screen» را انتخاب کنید. {app} را از صفحه اصلی باز کنید تا اطلاع فرمایش‌ها را بگیرید.", "په Safari کې Share {icon} ووهئ او بیا «Add to Home Screen» وټاکئ. {app} له کور پاڼې خلاص کړئ چې د فرمایشونو خبرتیاوې ترلاسه کړئ.", "Safari میں Share {icon} دبائیں پھر «Add to Home Screen» چنیں۔ آرڈر کی اطلاعات کے لیے {app} ہوم اسکرین سے کھولیں۔"],
  "app.getNotif": ["Get a notification for every new order", "برای هر فرمایش جدید اطلاع بگیرید", "د هرې نوې فرمایش لپاره خبرتیا ترلاسه کړئ", "ہر نئے آرڈر کی اطلاع پائیں"],
  "app.turnOn": ["Turn on notifications", "روشن کردن اطلاعیه‌ها", "خبرتیاوې چالانې کړئ", "اطلاعات آن کریں"],
  "app.on": ["Notifications are on for this device", "اطلاعیه‌ها برای این دستگاه روشن شد", "په دې وسیله خبرتیاوې چالانې شوې", "اس ڈیوائس پر اطلاعات آن ہو گئیں"],
  "app.blockedToast": ["Notifications were blocked. Allow them in your phone's settings.", "اطلاعیه‌ها مسدود شدند. در تنظیمات تلفن اجازه دهید.", "خبرتیاوې بندې شوې. د تلیفون په تنظیماتو کې اجازه ورکړئ.", "اطلاعات بلاک ہو گئیں۔ فون کی سیٹنگز میں اجازت دیں۔"],
  "app.blocked": ["Notifications are blocked for this site. Turn them on in your phone or browser settings to get order alerts.", "اطلاعیه‌ها برای این سایت مسدود است. برای گرفتن اطلاع فرمایش‌ها، آن را در تنظیمات تلفن یا مرورگر روشن کنید.", "د دې سایټ لپاره خبرتیاوې بندې دي. د فرمایشونو خبرتیاوو لپاره یې د تلیفون یا براوزر په تنظیماتو کې چالانې کړئ.", "اس سائٹ کی اطلاعات بلاک ہیں۔ آرڈر کی اطلاعات کے لیے فون یا براؤزر کی سیٹنگز میں آن کریں۔"],

  // notifications bell
  "bell.title": ["Notifications", "اطلاعیه‌ها", "خبرتیاوې", "اطلاعات"],
  "bell.new": ["Notifications, {n} new", "اطلاعیه‌ها، {n} جدید", "خبرتیاوې، {n} نوې", "اطلاعات، {n} نئی"],
  "bell.nothing": ["Nothing yet.", "هنوز چیزی نیست.", "تر اوسه هېڅ نشته.", "ابھی کچھ نہیں۔"],
  "time.now": ["just now", "همین حالا", "همدا اوس", "ابھی ابھی"],
  "time.min": ["{n} min ago", "{n} دقیقه پیش", "{n} دقیقې مخکې", "{n} منٹ پہلے"],
  "time.hour": ["{n} h ago", "{n} ساعت پیش", "{n} ساعته مخکې", "{n} گھنٹے پہلے"],

  // documents
  "doc.verification": ["Verification", "تأیید هویت", "تایید", "تصدیق"],
  "doc.reqAccount": ["Required for your account", "برای حساب شما لازم است", "ستاسو حساب ته اړین دی", "آپ کے اکاؤنٹ کے لیے ضروری"],
  "doc.reqPay": ["Needed before we can pay you", "پیش از پرداخت مزد لازم است", "د مزد ورکولو نه مخکې اړین دی", "ادائیگی سے پہلے ضروری"],
  "doc.verified": ["Verified", "تأیید شد", "تایید شو", "تصدیق شدہ"],
  "doc.checking": ["Being checked", "در حال بررسی", "کتل کېږي", "جانچ جاری"],
  "doc.missing": ["Missing", "موجود نیست", "نشته", "موجود نہیں"],
  "doc.notAccepted": ["Not accepted", "پذیرفته نشد", "ونه منل شو", "قبول نہیں"],
  "doc.yours": ["Your documents", "اسناد شما", "ستاسو اسناد", "آپ کی دستاویزات"],
  "doc.none": ["No documents yet.", "هنوز سندی نیست.", "تر اوسه سند نشته.", "ابھی کوئی دستاویز نہیں۔"],
  "doc.openFail": ["Couldn't open the file", "فایل باز نشد", "فایل خلاص نه شو", "فائل نہیں کھل سکی"],
  "doc.loadFail": ["Couldn't load your documents.", "اسناد بارگذاری نشدند.", "اسناد پورته نه شول.", "دستاویزات لوڈ نہیں ہو سکیں۔"],
  "doc.uploadTitle": ["Upload a document", "بارگذاری سند", "سند پورته کړئ", "دستاویز اپ لوڈ کریں"],
  "doc.label": ["Document", "سند", "سند", "دستاویز"],
  "doc.file": ["Photo or PDF (up to 10 MB)", "عکس یا PDF (تا 10 MB)", "انځور یا PDF (تر 10 MB)", "تصویر یا PDF (زیادہ سے زیادہ 10 MB)"],
  "doc.upload": ["Upload", "بارگذاری", "پورته کول", "اپ لوڈ"],
  "doc.uploaded": ["Uploaded — we'll check it soon", "بارگذاری شد — به‌زودی بررسی می‌کنیم", "پورته شو — ژر به یې وګورو", "اپ لوڈ ہو گئی — جلد چیک کریں گے"],
  "doc.uploadFail": ["Upload failed", "بارگذاری ناکام شد", "پورته کول ناکام شول", "اپ لوڈ ناکام"],
  "doc.private": ["Documents are stored privately and only the Kamistor team can see them.", "اسناد به‌صورت خصوصی نگهداری می‌شوند و فقط تیم کامیستور آن‌ها را می‌بیند.", "اسناد په پټه ساتل کېږي او یوازې د کامیستور ټیم یې لیدلی شي.", "دستاویزات نجی طور پر محفوظ ہیں اور صرف کامیسٹور ٹیم دیکھ سکتی ہے۔"],
  "doctype.photo_id": ["Government photo ID", "کارت هویت عکس‌دار", "عکس لرونکی پېژند کارت", "سرکاری تصویری شناختی کارڈ"],
  "doctype.seller_permit": ["Seller's permit or business licence", "جواز فروش یا جواز کسب", "د پلور جواز یا د سوداګرۍ جواز", "فروخت کا اجازت نامہ یا کاروباری لائسنس"],
  "doctype.w9": ["IRS Form W-9", "فورم W-9 (مالیات امریکا)", "W-9 فورمه (د امریکا مالیه)", "فارم W-9 (امریکی ٹیکس)"],
  "doctype.proof_of_address": ["Proof of address", "سند آدرس", "د پتې سند", "پتے کا ثبوت"],
  "doctype.work_sample": ["Work sample", "نمونه کار", "د کار بېلګه", "کام کا نمونہ"],
  "doctype.other": ["Other document", "سند دیگر", "بل سند", "دیگر دستاویز"],

  // my designs
  "d.title": ["My designs", "دیزاین‌های من", "زما ډیزاینونه", "میرے ڈیزائن"],
  "d.intro": ["Add the garments you can make, with photos, fabrics and colours. Kamistor checks each design and sets the price customers pay. When someone orders one of your designs, the order comes straight to you.", "لباس‌هایی را که می‌توانید بدوزید با عکس، تکه و رنگ اضافه کنید. کامیستور هر دیزاین را بررسی می‌کند و قیمت مشتری را تعیین می‌کند. وقتی کسی دیزاین شما را فرمایش دهد، فرمایش مستقیم به شما می‌رسد.", "هغه جامې چې ګنډلی یې شئ د انځور، ټوکر او رنګ سره زیاتې کړئ. کامیستور هر ډیزاین ګوري او د پېرودونکي بیه ټاکي. کله چې څوک ستاسو ډیزاین فرمایش کړي، فرمایش مستقیم تاسو ته درځي.", "وہ کپڑے شامل کریں جو آپ سی سکتے ہیں، تصاویر، کپڑے اور رنگوں کے ساتھ۔ کامیسٹور ہر ڈیزائن چیک کر کے گاہک کی قیمت طے کرتا ہے۔ جب کوئی آپ کا ڈیزائن آرڈر کرے تو آرڈر سیدھا آپ کو ملتا ہے۔"],
  "d.add": ["Add a design", "افزودن دیزاین", "ډیزاین زیات کړئ", "ڈیزائن شامل کریں"],
  "d.none": ["No designs yet", "هنوز دیزاینی نیست", "تر اوسه ډیزاین نشته", "ابھی کوئی ڈیزائن نہیں"],
  "d.noneHint": ["Start with the garment you make best. Good, bright photos of a finished piece help it get approved quickly.", "با لباسی شروع کنید که بهتر از همه می‌دوزید. عکس‌های روشن و خوب از کار آماده کمک می‌کند زود تأیید شود.", "له هغې جامې پیل وکړئ چې تر ټولو ښه یې ګنډئ. د بشپړ کار روښانه او ښه انځورونه ژر تایید سره مرسته کوي.", "اس کپڑے سے شروع کریں جو آپ سب سے اچھا سیتے ہیں۔ تیار کام کی اچھی، روشن تصاویر جلد منظوری میں مدد دیتی ہیں۔"],
  "d.loadFail": ["Couldn't load your designs.", "دیزاین‌ها بارگذاری نشدند.", "ډیزاینونه پورته نه شول.", "ڈیزائن لوڈ نہیں ہو سکے۔"],
  "d.fabricsN": ["{n} fabrics", "{n} نوع تکه", "{n} ډوله ټوکر", "{n} کپڑے"],
  "d.colorsN": ["{n} colours", "{n} رنگ", "{n} رنګونه", "{n} رنگ"],
  "d.yourPay": ["Your pay", "مزد شما", "ستاسو مزد", "آپ کی اجرت"],
  "d.customersPay": ["Customers pay", "قیمت مشتری", "د پېرودونکي بیه", "گاہک کی قیمت"],
  "d.from": ["from {price}", "از {price}", "له {price}", "{price} سے"],
  "d.atReview": ["set at review", "هنگام بررسی تعیین می‌شود", "د کتنې پر مهال ټاکل کېږي", "جائزے میں طے ہوگی"],
  "d.orders": ["Orders", "فرمایش‌ها", "فرمایشونه", "آرڈر"],
  "d.inProgress": ["({n} in progress)", "({n} در جریان)", "({n} روان)", "({n} جاری)"],
  "d.kamistor": ["Kamistor:", "کامیستور:", "کامیستور:", "کامیسٹور:"],
  "d.edit": ["Edit", "ویرایش", "سمول", "ترمیم"],
  "d.pause": ["Pause", "توقف", "درول", "روکیں"],
  "d.resume": ["Resume", "ادامه", "بیا پیل", "دوبارہ شروع"],
  "d.delete": ["Delete", "حذف", "ړنګول", "حذف"],
  "d.paused": ["Paused — customers can't order it for now", "متوقف شد — فعلاً مشتری نمی‌تواند فرمایش دهد", "ودرول شو — اوس پېرودونکي فرمایش نه شي ورکولی", "روک دیا — ابھی گاہک آرڈر نہیں کر سکتے"],
  "d.resumed": ["Taking orders again", "دوباره فرمایش گرفته می‌شود", "بیا فرمایشونه اخلي", "دوبارہ آرڈر لے رہے ہیں"],
  "d.deleteConfirm": ["Delete “{name}”? This can't be undone.", "«{name}» حذف شود؟ این کار برگشت ندارد.", "«{name}» ړنګ شي؟ بېرته نه راګرځي.", "«{name}» حذف کریں؟ یہ واپس نہیں ہو سکتا۔"],
  "d.deleted": ["Design deleted", "دیزاین حذف شد", "ډیزاین ړنګ شو", "ڈیزائن حذف ہو گیا"],
  "d.failed": ["That did not work", "انجام نشد", "ونه شو", "نہیں ہو سکا"],
  "d.editTitle": ["Edit {name}", "ویرایش {name}", "{name} سمول", "{name} میں ترمیم"],
  "d.reReview": ["Saving changes sends this design back to Kamistor for review. It won't show in the shop until it's approved again. To stop orders for a while, use Pause instead.", "ذخیره تغییرات، این دیزاین را دوباره برای بررسی به کامیستور می‌فرستد و تا تأیید دوباره در فروشگاه نشان داده نمی‌شود. برای توقف موقت فرمایش‌ها از «توقف» استفاده کنید.", "د بدلونونو خوندي کول دا ډیزاین بیا کامیستور ته د کتنې لپاره لېږي او تر بیا تایید په پلورنځي کې نه ښکاري. د لنډ وخت لپاره د فرمایشونو درولو ته «درول» وکاروئ.", "تبدیلیاں محفوظ کرنے سے یہ ڈیزائن دوبارہ کامیسٹور کے جائزے میں جائے گا اور منظوری تک دکان میں نہیں دکھے گا۔ کچھ دیر آرڈر روکنے کے لیے «روکیں» استعمال کریں۔"],
  "d.s1": ["Photos", "عکس‌ها", "انځورونه", "تصاویر"],
  "d.s1hint": ["Up to {n}. The first photo is the one customers see first. Use daylight and show the whole garment.", "تا {n} عکس. عکس اول همان است که مشتری اول می‌بیند. در روشنی روز عکس بگیرید و تمام لباس را نشان دهید.", "تر {n} پورې. لومړی انځور هغه دی چې پېرودونکی یې لومړی ویني. د ورځې په رڼا کې انځور واخلئ او ټوله جامه وښایاست.", "{n} تک۔ پہلی تصویر وہی ہے جو گاہک سب سے پہلے دیکھتا ہے۔ دن کی روشنی میں پورا کپڑا دکھائیں۔"],
  "d.main": ["Main photo", "عکس اصلی", "اصلي انځور", "مرکزی تصویر"],
  "d.makeMain": ["Make main", "اصلی شود", "اصلي یې کړئ", "مرکزی بنائیں"],
  "d.addPhotos": ["Add photos", "افزودن عکس", "انځورونه زیات کړئ", "تصاویر شامل کریں"],
  "d.s2": ["About the design", "درباره دیزاین", "د ډیزاین په اړه", "ڈیزائن کے بارے میں"],
  "d.s2hint": ["Customers read the name and details in the shop, which is in English — write them in English if you can (Kamistor can help).", "مشتری نام و جزئیات را در فروشگاه می‌خواند که به زبان انگلیسی است — اگر می‌توانید به انگلیسی بنویسید (کامیستور کمک می‌کند).", "پېرودونکی نوم او جزییات په پلورنځي کې لولي چې په انګلیسي دی — که کولی شئ په انګلیسي یې ولیکئ (کامیستور مرسته کوي).", "گاہک نام اور تفصیل دکان میں پڑھتے ہیں جو انگریزی میں ہے — ہو سکے تو انگریزی میں لکھیں (کامیسٹور مدد کرے گا)۔"],
  "d.name": ["Design name", "نام دیزاین", "د ډیزاین نوم", "ڈیزائن کا نام"],
  "d.namePh": ["e.g. Kandahari embroidered perahan", "e.g. Kandahari embroidered perahan", "e.g. Kandahari embroidered perahan", "e.g. Kandahari embroidered perahan"],
  "d.type": ["Type of garment", "نوع لباس", "د جامې ډول", "کپڑے کی قسم"],
  "d.choose": ["Choose…", "انتخاب…", "وټاکئ…", "منتخب کریں…"],
  "d.details": ["Details", "جزئیات", "جزییات", "تفصیل"],
  "d.detailsPh": ["Describe the cut and finish: neckline and collar, sleeves, buttons, pockets, embroidery, lining, how it fits.", "برش و دوخت را شرح دهید: یخن، آستین، دکمه، جیب، گلدوزی، آستر و اندازه‌شدن آن.", "پرې کول او بشپړول تشریح کړئ: یخن، لستوڼي، تڼۍ، جیبونه، ګلدوزي، استر او څنګه برابرېږي.", "کٹ اور فنشنگ بتائیں: گلا اور کالر، آستینیں، بٹن، جیبیں، کڑھائی، استر اور فٹنگ۔"],
  "d.chars": ["{n}/2000 · at least 20 characters", "{n}/2000 · حداقل 20 حرف", "{n}/2000 · لږ تر لږه 20 توري", "{n}/2000 · کم از کم 20 حروف"],
  "d.s3": ["Fabrics you can make it in", "تکه‌هایی که با آن‌ها می‌دوزید", "هغه ټوکرونه چې پرې یې ګنډلی شئ", "جن کپڑوں میں آپ سی سکتے ہیں"],
  "d.s3hint": ["List each cloth you can use, with a short description. “Extra” is added to the price when a customer picks it — and to your pay, because you buy the cloth.", "هر تکه‌ای را که استفاده می‌کنید با شرح کوتاه بنویسید. «اضافه» وقتی مشتری آن را انتخاب کند به قیمت و به مزد شما اضافه می‌شود، چون تکه را شما می‌خرید.", "هر ټوکر چې کاروئ یې د لنډ تشریح سره ولیکئ. «اضافه» هغه وخت په بیه او ستاسو په مزد ورزیاتېږي چې پېرودونکی یې وټاکي، ځکه ټوکر تاسو اخلئ.", "ہر کپڑا مختصر تفصیل کے ساتھ لکھیں۔ «اضافی» رقم گاہک کے انتخاب پر قیمت اور آپ کی اجرت دونوں میں شامل ہوتی ہے، کیونکہ کپڑا آپ خریدتے ہیں۔"],
  "d.fabric": ["Fabric", "تکه", "ټوکر", "کپڑا"],
  "d.clothDetails": ["Cloth details", "مشخصات تکه", "د ټوکر جزییات", "کپڑے کی تفصیل"],
  "d.clothPh": ["e.g. 100% cotton, light, good for summer", "e.g. 100% cotton, light, good for summer", "e.g. 100% cotton, light, good for summer", "e.g. 100% cotton, light, good for summer"],
  "d.extra": ["Extra ($)", "اضافه ($)", "اضافه ($)", "اضافی ($)"],
  "d.removeFabric": ["Remove fabric {n}", "حذف تکه {n}", "ټوکر {n} لرې کړئ", "کپڑا {n} ہٹائیں"],
  "d.addFabric": ["Add another fabric", "افزودن تکه دیگر", "بل ټوکر زیات کړئ", "ایک اور کپڑا شامل کریں"],
  "d.s4": ["Colours", "رنگ‌ها", "رنګونه", "رنگ"],
  "d.s4hint": ["Tap every colour you can make it in. Customers can only order the colours you choose.", "روی هر رنگی که می‌توانید بدوزید بزنید. مشتری فقط رنگ‌های انتخابی شما را می‌تواند فرمایش دهد.", "په هر هغه رنګ ټک وکړئ چې ګنډلی یې شئ. پېرودونکی یوازې ستاسو ټاکلي رنګونه فرمایش کولی شي.", "ہر وہ رنگ دبائیں جس میں آپ سی سکتے ہیں۔ گاہک صرف آپ کے منتخب رنگ آرڈر کر سکتے ہیں۔"],
  "d.anotherColor": ["Another colour (in English)", "رنگ دیگر (به انگلیسی)", "بل رنګ (په انګلیسي)", "دوسرا رنگ (انگریزی میں)"],
  "d.pickColor": ["Pick the colour", "انتخاب رنگ", "رنګ وټاکئ", "رنگ چنیں"],
  "d.addBtn": ["Add", "افزودن", "زیاتول", "شامل کریں"],
  "d.chosen": ["{n} chosen", "{n} انتخاب شد", "{n} وټاکل شول", "{n} منتخب"],
  "d.colorName": ["Give the colour a name, e.g. “Emerald”", "برای رنگ نام بگذارید، مثلاً «Emerald»", "رنګ ته نوم ورکړئ، لکه «Emerald»", "رنگ کا نام لکھیں، مثلاً «Emerald»"],
  "d.colorExists": ["That colour is already in the list", "این رنگ قبلاً در فهرست است", "دا رنګ لا دمخه په لېست کې دی", "یہ رنگ پہلے سے فہرست میں ہے"],
  "d.s5": ["Embroidery", "گلدوزی", "ګلدوزي", "کڑھائی"],
  "d.canEmbroider": ["I can add embroidery when a customer asks for it", "وقتی مشتری بخواهد، می‌توانم گلدوزی کنم", "کله چې پېرودونکی وغواړي، ګلدوزي کولی شم", "گاہک کے کہنے پر میں کڑھائی کر سکتا ہوں"],
  "d.embExtra": ["Extra for embroidery ($)", "اضافه برای گلدوزی ($)", "د ګلدوزۍ اضافه ($)", "کڑھائی کی اضافی رقم ($)"],
  "d.s6": ["Your pay and time", "مزد و زمان شما", "ستاسو مزد او وخت", "آپ کی اجرت اور وقت"],
  "d.payLabel": ["Your pay for this design ($)", "مزد شما برای این دیزاین ($)", "د دې ډیزاین لپاره ستاسو مزد ($)", "اس ڈیزائن کی آپ کی اجرت ($)"],
  "d.payHint": ["What you want for making one, before fabric and embroidery extras.", "مزدی که برای دوخت یک دانه می‌خواهید، بدون اضافه تکه و گلدوزی.", "د یوې دانې د ګنډلو مزد چې غواړئ، د ټوکر او ګلدوزۍ له اضافې پرته.", "ایک کی سلائی کی اجرت، کپڑے اور کڑھائی کی اضافی رقم کے بغیر۔"],
  "d.days": ["Days to make it", "روزهای دوخت", "د ګنډلو ورځې", "تیاری کے دن"],
  "d.daysHint": ["From when Kamistor confirms the order until it's ready to post.", "از تأیید فرمایش توسط کامیستور تا آماده‌شدن برای ارسال.", "د کامیستور له تایید نه تر لېږلو ته چمتو کېدو پورې.", "کامیسٹور کی تصدیق سے بھیجنے کے لیے تیار ہونے تک۔"],
  "d.example": ["Example: an order in {fabric} pays you {amount}", "مثال: فرمایش با {fabric} برای شما {amount} مزد دارد", "بېلګه: د {fabric} فرمایش تاسو ته {amount} مزد درکوي", "مثال: {fabric} میں آرڈر پر آپ کو {amount} ملیں گے"],
  "d.withEmb": ["({amount} with embroidery)", "({amount} با گلدوزی)", "({amount} له ګلدوزۍ سره)", "(کڑھائی کے ساتھ {amount})"],
  "d.firstFabric": ["the first fabric", "تکه اول", "لومړی ټوکر", "پہلا کپڑا"],
  "d.priceSetBy": ["Kamistor sets the price customers pay when it approves the design.", "کامیستور هنگام تأیید دیزاین، قیمت مشتری را تعیین می‌کند.", "کامیستور د ډیزاین د تایید پر مهال د پېرودونکي بیه ټاکي.", "کامیسٹور ڈیزائن منظور کرتے وقت گاہک کی قیمت طے کرتا ہے۔"],
  "d.cancel": ["Cancel", "لغو", "لغوه", "منسوخ"],
  "d.send": ["Send for review", "فرستادن برای بررسی", "کتنې ته لېږل", "جائزے کے لیے بھیجیں"],
  "d.sending": ["Sending…", "در حال فرستادن…", "لېږل کېږي…", "بھیجا جا رہا ہے…"],
  "d.sent": ["Sent to Kamistor for review. We'll let you know when it's live.", "برای بررسی به کامیستور فرستاده شد. وقتی در فروشگاه قرار گرفت خبرتان می‌کنیم.", "کامیستور ته د کتنې لپاره ولېږل شو. کله چې په پلورنځي کې شي، خبر به مو کړو.", "جائزے کے لیے کامیسٹور کو بھیج دیا۔ دکان میں لگتے ہی آپ کو بتائیں گے۔"],
  "d.saveFail": ["Could not save the design", "دیزاین ذخیره نشد", "ډیزاین خوندي نه شو", "ڈیزائن محفوظ نہیں ہو سکا"],
  "d.photoN": ["Design photo {n}", "عکس دیزاین {n}", "د ډیزاین انځور {n}", "ڈیزائن کی تصویر {n}"],

  // design status and garment types
  "status.pending": ["Waiting for review", "در انتظار بررسی", "د کتنې په تمه", "جائزے کا انتظار"],
  "status.rejected": ["Changes needed", "نیاز به اصلاح", "اصلاح ته اړتیا", "تبدیلی درکار"],
  "status.paused": ["Paused", "متوقف", "درول شوی", "روکا گیا"],
  "status.live": ["Live in the shop", "در فروشگاه", "په پلورنځي کې", "دکان میں موجود"],
  "style.shalwar_kameez": ["Shalwar kameez", "شلوار قمیض", "شلوار قمیص", "شلوار قمیض"],
  "style.perahan_tunban": ["Perahan tunban", "پیراهن تنبان", "پرتوګ کمیس", "پیراہن تنبان"],
  "style.kurta": ["Kurta", "کرتی", "کرتی", "کرتا"],
  "style.waistcoat": ["Waistcoat", "واسکت", "واسکټ", "واسکٹ"],
  "style.sherwani": ["Sherwani", "شیروانی", "شېرواني", "شیروانی"],
  "style.kameez": ["Kameez only", "فقط پیراهن", "یوازې کمیس", "صرف قمیض"],
  "style.frock": ["Frock", "فراک", "فراک", "فراک"],
  "style.anarkali": ["Anarkali", "انارکلی", "انارکلي", "انارکلی"],
  "style.lehenga": ["Lehenga", "لهنگا", "لهنګا", "لہنگا"],
  "style.gharara": ["Gharara", "غراره", "غراره", "غرارہ"],
  "style.abaya": ["Abaya", "عبایه", "عبایه", "عبایا"],
  "style.kids_shalwar_kameez": ["Kids shalwar kameez", "شلوار قمیض اطفال", "د ماشومانو شلوار قمیص", "بچوں کی شلوار قمیض"],
  "style.kids_frock": ["Kids frock", "فراک اطفال", "د ماشومانو فراک", "بچوں کا فراک"],
  "style.other": ["Other", "دیگر", "نور", "دیگر"],

  // colour names (saved in English for the shop; shown to the tailor in their language)
  "color.White": ["White", "سفید", "سپین", "سفید"],
  "color.Off white": ["Off white", "شیری", "شیدی سپین", "آف وائٹ"],
  "color.Cream": ["Cream", "کرمی", "کریمي", "کریم"],
  "color.Beige": ["Beige", "نخودی", "نخودي", "بیج"],
  "color.Black": ["Black", "سیاه", "تور", "سیاہ"],
  "color.Charcoal": ["Charcoal", "ذغالی", "سکاره یي", "چارکول"],
  "color.Grey": ["Grey", "خاکستری", "خړ", "سرمئی"],
  "color.Navy blue": ["Navy blue", "سرمه‌ای", "تیاره آبي", "نیوی بلیو"],
  "color.Royal blue": ["Royal blue", "آبی شاهی", "شاهي آبي", "رائل بلیو"],
  "color.Sky blue": ["Sky blue", "آسمانی", "اسماني", "آسمانی"],
  "color.Bottle green": ["Bottle green", "سبز تیره", "تیاره شین", "بوتل گرین"],
  "color.Olive": ["Olive", "زیتونی", "زیتوني", "زیتونی"],
  "color.Maroon": ["Maroon", "عنابی", "عنابي", "میرون"],
  "color.Burgundy": ["Burgundy", "شرابی", "شرابي", "برگنڈی"],
  "color.Brown": ["Brown", "قهوه‌ای", "نصواري", "بھورا"],
  "color.Mustard": ["Mustard", "خردلی", "زېړ خړ", "سرسوں"],
  "color.Gold": ["Gold", "طلایی", "طلايي", "سنہری"],
  "color.Pink": ["Pink", "گلابی", "ګلابي", "گلابی"],
  "color.Magenta": ["Magenta", "سرخابی", "ارغواني ګلابي", "میجنٹا"],
  "color.Peach": ["Peach", "شفتالویی", "شفتالو رنګ", "آڑو رنگ"],
  "color.Lilac": ["Lilac", "یاسی", "یاسي", "لیلک"],
};

// Pashto month names (phones often don't have them built in)
const PS_MONTHS = ["جنوري", "فبروري", "مارچ", "اپرېل", "مۍ", "جون", "جولای", "اګست", "سپتمبر", "اکتوبر", "نومبر", "ډسمبر"];

// Order details (fabric, colour, collar, sleeves) in the tailor's language
const wordKey = (v) => String(v || "").replace(/\(.*?\)/g, "").replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

const fill = (text, vars) => (vars ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : text);

const guessLang = () => {
  const saved = typeof localStorage !== "undefined" && localStorage.getItem(KEY);
  if (saved && IDX[saved] !== undefined) return saved;
  const nav = (typeof navigator !== "undefined" && navigator.language || "").toLowerCase();
  if (nav.startsWith("fa") || nav.startsWith("prs")) return "fa";
  if (nav.startsWith("ps")) return "ps";
  if (nav.startsWith("ur")) return "ur";
  // Kamistor's tailors work in Afghanistan: Dari unless the phone or the tailor says otherwise
  return "fa";
};

const build = (lang) => {
  const meta = LANGS.find(l => l.code === lang) || LANGS[0];
  const i = IDX[meta.code];
  const t = (key, vars) => {
    const row = T[key];
    if (!row) return fill(key, vars);
    return fill(row[i] || row[0], vars);
  };
  const date = (d, options = { month: "short", day: "numeric" }) => {
    const x = new Date(d);
    // Full month names read better than abbreviations in Dari, Pashto and Urdu
    const opts = meta.dir === "rtl" && options.month === "short" ? { ...options, month: "long" } : options;
    if (meta.code === "ps") {
      return [opts.day ? x.getDate() : null, opts.month ? PS_MONTHS[x.getMonth()] : null, opts.year ? x.getFullYear() : null].filter(v => v !== null).join(" ");
    }
    try { return x.toLocaleDateString(meta.locale, opts); } catch { return x.toLocaleDateString(); }
  };
  // word("navy_blue") → "سرمه‌ای"; unknown words (a tailor's own fabric name) are shown as typed
  const word = (v) => {
    if (!v) return "";
    const style = T[`style.${String(v)}`];
    if (style) return style[i] || style[0];
    const row = WORDS[wordKey(v)];
    if (row) return row[i] || row[0];
    return String(v).replace(/_/g, " ");
  };
  return { lang: meta.code, dir: meta.dir, locale: meta.locale, t, date, word };
};

const ENGLISH = { ...build("en"), setLang: () => {} };
const Ctx = createContext(ENGLISH);

// Wrap the Atelier in this. `user` (when signed in) keeps the choice the same on every device.
export function PartnerI18n({ user, children }) {
  const [lang, setLangState] = useState(guessLang);

  // The language saved on the account wins (same on phone and computer)
  useEffect(() => {
    if (!user) return;
    if (user.language && IDX[user.language] !== undefined) {
      if (user.language !== lang) {
        setLangState(user.language);
        localStorage.setItem(KEY, user.language);
      }
    } else {
      // First sign-in on this account: keep the language picked on the sign-in screen
      auth.updateMe({ language: lang }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.language]);

  const setLang = useCallback((code) => {
    if (IDX[code] === undefined) return;
    setLangState(code);
    localStorage.setItem(KEY, code);
    localStorage.setItem(CHOSEN, "1");
    // Saved on the account too: notifications are sent in this language
    if (localStorage.getItem("token")) auth.updateMe({ language: code }).catch(() => {});
  }, []);

  const value = useMemo(() => ({ ...build(lang), setLang }), [lang, setLang]);
  return (
    <Ctx.Provider value={value}>
      <div dir={value.dir} lang={lang === "fa" ? "fa-AF" : lang === "ps" ? "ps-AF" : lang === "ur" ? "ur-PK" : "en"} className={value.dir === "rtl" ? "partner-rtl" : undefined}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export const usePartnerT = () => useContext(Ctx);

// Language picker (globe + the four languages written in their own script)
export function LanguagePicker({ className = "" }) {
  const { lang, setLang, t } = usePartnerT();
  return (
    <label className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
      <span aria-hidden="true">🌐</span>
      <span className="sr-only">{t("language")}</span>
      <select value={lang} onChange={(e) => setLang(e.target.value)} className="h-9 border border-ink/20 bg-white px-2 text-sm" aria-label={t("language")}>
        {LANGS.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
      </select>
    </label>
  );
}
