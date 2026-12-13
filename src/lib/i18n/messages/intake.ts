/** The header, the intro, and every way of adding a receipt or an expense. */
import type { Entry } from "../translate";

export const intake = {
  "tour.start": { en: "Take the tour", hi: "टूर देखें (अंग्रेज़ी में)" },
  "skip.main": { en: "Skip to main content", hi: "मुख्य सामग्री पर जाएँ" },
  "header.theme": { en: "Theme", hi: "थीम" },
  "theme.system": { en: "System", hi: "सिस्टम" },
  "theme.light": { en: "Light", hi: "हल्का" },
  "theme.dark": { en: "Dark", hi: "गहरा" },

  "intro.tagline": {
    en: "A pile of receipts in, a checked expense report out.",
    hi: "रसीदों का ढेर दीजिए, जाँची हुई खर्च रिपोर्ट पाइए।",
  },
  "intro.lead": {
    en: "Drop in a pile of receipts in any language and currency. The AI reads them, code checks every number, and you get an expense report that adds up.",
    hi: "किसी भी भाषा और मुद्रा की रसीदें डालिए। AI उन्हें पढ़ता है, कोड हर संख्या जाँचता है, और आपको ऐसी खर्च रिपोर्ट मिलती है जिसका जोड़ सही बैठता है।",
  },
  "intro.how": { en: "How it works", hi: "यह कैसे काम करता है" },
  "intro.step1": {
    en: "Upload photos, PDFs and screenshots",
    hi: "फ़ोटो, PDF और स्क्रीनशॉट अपलोड करें",
  },
  "intro.step2": { en: "Check image quality", hi: "तस्वीर की गुणवत्ता जाँचें" },
  "intro.step3": { en: "Read each receipt with a vision model", hi: "हर रसीद को विज़न मॉडल से पढ़ें" },
  "intro.step4": { en: "Verify every number in code", hi: "हर संख्या कोड से जाँचें" },
  "intro.step5": {
    en: "Convert at each receipt's own exchange rate",
    hi: "हर रसीद को उसकी अपनी तारीख की विनिमय दर पर बदलें",
  },
  "intro.step6": {
    en: "Flag duplicates, gaps and mismatched totals",
    hi: "दोहराव, कमियाँ और न मिलने वाले जोड़ चिह्नित करें",
  },
  "intro.step7": { en: "Review, correct and export", hi: "जाँचें, सुधारें और एक्सपोर्ट करें" },

  "workspace.working": {
    en: "Agent working: {done} of {total} done",
    hi: "एजेंट काम कर रहा है: {total} में से {done} पूरे",
  },
  "workspace.receipts": { en: "Receipts ({count})", hi: "रसीदें ({count})" },
  "currency.label": { en: "Report currency", hi: "रिपोर्ट की मुद्रा" },

  "drop.add": { en: "Add receipts", hi: "रसीदें जोड़ें" },
  "drop.sample": { en: "Load sample trip", hi: "नमूना यात्रा लोड करें" },
  "drop.photo": { en: "Take a photo", hi: "फ़ोटो खींचें" },
  "drop.adding": {
    en: { one: "Adding {count} file…", other: "Adding {count} files…" },
    hi: { one: "{count} फ़ाइल जोड़ी जा रही है…", other: "{count} फ़ाइलें जोड़ी जा रही हैं…" },
  },
  "drop.added": {
    en: {
      one: "Added {count} receipt. Reading now.",
      other: "Added {count} receipts. Reading now.",
    },
    hi: {
      one: "{count} रसीद जोड़ी गई। अब पढ़ी जा रही है।",
      other: "{count} रसीदें जोड़ी गईं। अब पढ़ी जा रही हैं।",
    },
  },
  "drop.addFailed": { en: "Could not add the files: {error}", hi: "फ़ाइलें नहीं जुड़ सकीं: {error}" },
  "drop.loadingSamples": { en: "Loading the sample trip…", hi: "नमूना यात्रा लोड हो रही है…" },
  "drop.samplesAdded": {
    en: "Added {count} sample receipts from a trip to Bengaluru, Delhi, Berlin, Tokyo and New York.",
    hi: "बेंगलुरु, दिल्ली, बर्लिन, टोक्यो और न्यूयॉर्क की यात्रा की {count} नमूना रसीदें जोड़ी गईं।",
  },
  "drop.samplesFailed": {
    en: "Could not load the samples: {error}",
    hi: "नमूने लोड नहीं हो सके: {error}",
  },
  "drop.help": {
    en: "Photos, screenshots or PDFs, up to {max} at a time. Drop them here or paste with Ctrl+V. Each image is sent to an AI model to be read; your receipts and report are stored only in this browser.",
    hi: "फ़ोटो, स्क्रीनशॉट या PDF, एक बार में {max} तक। उन्हें यहाँ छोड़ें या Ctrl+V से पेस्ट करें। हर तस्वीर पढ़ने के लिए एक AI मॉडल को भेजी जाती है; आपकी रसीदें और रिपोर्ट सिर्फ़ इसी ब्राउज़र में रखी जाती हैं।",
  },
  "drop.noReceipts": { en: "No receipts to hand?", hi: "पास में रसीदें नहीं हैं?" },
  "drop.downloadSamples": { en: "Download the sample receipts", hi: "नमूना रसीदें डाउनलोड करें" },
  "drop.samplesNote": {
    en: "(11 photos in four languages, plus a blurry, a cropped and a duplicate one) and upload them yourself.",
    hi: "(चार भाषाओं में 11 फ़ोटो, साथ में एक धुंधली, एक कटी हुई और एक दोहराई हुई) और उन्हें ख़ुद अपलोड करें।",
  },

  "undo.done": { en: "Undone: {what}.", hi: "पूर्ववत किया: {what}।" },
  "undo.failed": { en: "Could not undo: {error}", hi: "पूर्ववत नहीं हो सका: {error}" },
  "undo.button": { en: "Undo", hi: "पूर्ववत करें" },
  "undo.dismiss": { en: "Dismiss", hi: "बंद करें" },

  "declare.summary": {
    en: "Lost a receipt? Add the expense by hand",
    hi: "रसीद खो गई? खर्च हाथ से जोड़ें",
  },
  "declare.added": {
    en: "Added. It is counted and marked as having no receipt.",
    hi: "जोड़ दिया। यह जोड़ में गिना गया है और बिना रसीद के रूप में चिह्नित है।",
  },
  "form.notAdded": { en: "Not added: {error}.", hi: "नहीं जुड़ा: {error}।" },
  "declare.where": { en: "Where", hi: "कहाँ" },
  "declare.amount": { en: "Amount", hi: "राशि" },
  "declare.taxOptional": { en: "Tax (optional)", hi: "टैक्स (वैकल्पिक)" },
  "declare.submit": { en: "Add expense without a receipt", hi: "बिना रसीद खर्च जोड़ें" },

  "mileage.summary": { en: "Drove for work? Add mileage", hi: "काम के लिए गाड़ी चलाई? माइलेज जोड़ें" },
  "mileage.added": {
    en: "Added. The total is distance × rate, worked out in code.",
    hi: "जोड़ दिया। कुल = दूरी × दर, कोड से निकाला गया।",
  },
  "mileage.from": { en: "Drove from", hi: "कहाँ से" },
  "mileage.to": { en: "Drove to", hi: "कहाँ तक" },
  "mileage.date": { en: "Date (today if empty)", hi: "तारीख (ख़ाली हो तो आज)" },
  "mileage.distance": { en: "Distance", hi: "दूरी" },
  "mileage.rate": { en: "Rate per km or mile", hi: "प्रति किमी या मील दर" },
  "mileage.unit": { en: "Unit", hi: "इकाई" },
  "mileage.km": { en: "km", hi: "किमी" },
  "mileage.miles": { en: "miles", hi: "मील" },
  "mileage.submit": { en: "Add mileage", hi: "माइलेज जोड़ें" },

  "perDiem.summary": {
    en: "Paid a daily allowance? Add per diem",
    hi: "दैनिक भत्ता मिलता है? पर डिएम जोड़ें",
  },
  "perDiem.added": {
    en: "Added. The total is days × rate per day, worked out in code.",
    hi: "जोड़ दिया। कुल = दिन × प्रति दिन दर, कोड से निकाला गया।",
  },
  "perDiem.place": { en: "City or trip", hi: "शहर या यात्रा" },
  "perDiem.first": { en: "First day", hi: "पहला दिन" },
  "perDiem.last": { en: "Last day", hi: "आख़िरी दिन" },
  "perDiem.rate": { en: "Rate per day", hi: "प्रति दिन दर" },
  "perDiem.submit": { en: "Add per diem", hi: "पर डिएम जोड़ें" },

  "category.travel": { en: "Travel (flights, trains)", hi: "यात्रा (उड़ान, ट्रेन)" },
  "category.local_transport": { en: "Local transport", hi: "स्थानीय परिवहन" },
  "category.lodging": { en: "Lodging", hi: "ठहराव (होटल)" },
  "category.meals": { en: "Meals", hi: "भोजन" },
  "category.entertainment": { en: "Entertainment", hi: "मनोरंजन" },
  "category.office": { en: "Office and supplies", hi: "दफ़्तर और सामान" },
  "category.other": { en: "Other", hi: "अन्य" },

  "field.merchant": { en: "Merchant", hi: "विक्रेता" },
  "field.date": { en: "Date", hi: "तारीख" },
  "field.currency": { en: "Currency", hi: "मुद्रा" },
  "field.total": { en: "Total", hi: "कुल" },
  "field.tax": { en: "Tax", hi: "टैक्स" },
  "field.category": { en: "Category", hi: "श्रेणी" },
  "offline.notice": {
    en: "You are offline. Saved receipts, corrections and reports still work; new receipts are read when you are back online.",
    hi: "आप ऑफ़लाइन हैं। सहेजी रसीदें, सुधार और रिपोर्ट अब भी चलती हैं; नई रसीदें ऑनलाइन होने पर पढ़ी जाएँगी।",
  },
} as const satisfies Record<string, Entry>;
