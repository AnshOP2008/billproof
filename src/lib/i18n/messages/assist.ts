/** Checking against a card statement, and asking questions by text or voice. */
import type { Entry } from "../translate";

export const assist = {
  "statement.summary": { en: "Check against your card statement", hi: "अपने कार्ड स्टेटमेंट से मिलान करें" },
  "statement.help": {
    en: "Load the CSV your bank or card lets you download. Each charge is matched to a receipt with the same amount, dated up to a week earlier. The file stays in this tab: it is not saved or uploaded.",
    hi: "आपका बैंक या कार्ड जो CSV डाउनलोड करने देता है, उसे लोड करें। हर भुगतान को उसी राशि वाली रसीद से मिलाया जाता है, जिसकी तारीख एक हफ़्ते तक पहले की हो। फ़ाइल इसी टैब में रहती है: न सहेजी जाती है, न अपलोड होती है।",
  },
  "statement.currency": { en: "Statement currency", hi: "स्टेटमेंट की मुद्रा" },
  "statement.file": { en: "Card statement (CSV)", hi: "कार्ड स्टेटमेंट (CSV)" },
  "statement.trySample": { en: "Try the sample statement", hi: "नमूना स्टेटमेंट आज़माएँ" },
  "statement.sampleName": { en: "Sample card statement", hi: "नमूना कार्ड स्टेटमेंट" },
  "statement.added": {
    en: "Added the {amount} {currency} charge from {date}. Set its category on the card.",
    hi: "{date} का {amount} {currency} का भुगतान जोड़ा गया। कार्ड पर इसकी श्रेणी चुनें।",
  },
  "statement.matched": {
    en: {
      one: "{name}: {matched} of {count} charge has a receipt.",
      other: "{name}: {matched} of {count} charges have a receipt.",
    },
    hi: {
      one: "{name}: {count} में से {matched} भुगतान की रसीद है।",
      other: "{name}: {count} में से {matched} भुगतानों की रसीद है।",
    },
  },
  "statement.notMatched": { en: "Not matched: {list}.", hi: "मिलान नहीं हुआ: {list}।" },
  "statement.refunds": {
    en: { one: "{count} refund or payment", other: "{count} refunds or payments" },
    hi: { one: "{count} रिफ़ंड या भुगतान", other: "{count} रिफ़ंड या भुगतान" },
  },
  "statement.unreadable": {
    en: { one: "{count} unreadable row", other: "{count} unreadable rows" },
    hi: { one: "{count} न पढ़ी जा सकी पंक्ति", other: "{count} न पढ़ी जा सकी पंक्तियाँ" },
  },
  "statement.noReceipt": { en: "Charges with no receipt", hi: "बिना रसीद वाले भुगतान" },
  "statement.noDescription": { en: "No description", hi: "कोई विवरण नहीं" },
  "statement.addWithout": { en: "Add without a receipt", hi: "बिना रसीद जोड़ें" },
  "statement.notOnStatement": {
    en: "Receipts not on this statement",
    hi: "इस स्टेटमेंट में न मिली रसीदें",
  },
  "statement.matchedList": { en: "Matched charges", hi: "मिलान हुए भुगतान" },
  "statement.converted": {
    en: " (converted {amount}; bank margin allowed)",
    hi: " (बदली गई राशि {amount}; बैंक मार्जिन की छूट)",
  },
  "statement.forget": { en: "Forget this statement", hi: "यह स्टेटमेंट हटाएँ" },

  "ask.heading": { en: "Ask about your expenses", hi: "अपने खर्चों के बारे में पूछें" },
  "ask.question": { en: "Your question", hi: "आपका सवाल" },
  "ask.placeholder": { en: "e.g. How much on taxis in March?", hi: "जैसे: मार्च में टैक्सी पर कितना?" },
  "ask.submit": { en: "Ask", hi: "पूछें" },
  "ask.working": {
    en: "Working it out with the report's numbers…",
    hi: "रिपोर्ट की संख्याओं से हिसाब लगाया जा रहा है…",
  },
  "ask.privacy": {
    en: "Your question and the report rows (merchant, date, category, amounts) are sent to an AI model. The maths is done in code, not by the model.",
    hi: "आपका सवाल और रिपोर्ट की पंक्तियाँ (विक्रेता, तारीख, श्रेणी, राशियाँ) एक AI मॉडल को भेजी जाती हैं। हिसाब कोड करता है, मॉडल नहीं।",
  },
  "ask.unverified": {
    en: "Not from the report's numbers, check before using: {numbers}",
    hi: "ये रिपोर्ट की संख्याओं से नहीं हैं, इस्तेमाल से पहले जाँचें: {numbers}",
  },
  "ask.basedOn": { en: "Receipts this answer is based on", hi: "जिन रसीदों पर यह जवाब आधारित है" },
  "ask.added": { en: "Added to the PDF", hi: "PDF में जोड़ा गया" },
  "ask.addToPdf": {
    en: "Add this answer to the PDF as its summary",
    hi: "यह जवाब PDF में सारांश के रूप में जोड़ें",
  },
  "ask.suggest1": {
    en: "How much did we spend on local transport in March?",
    hi: "मार्च में स्थानीय परिवहन पर कितना खर्च हुआ?",
  },
  "ask.suggest2": { en: "How much did I spend on meals?", hi: "मैंने भोजन पर कितना खर्च किया?" },
  "ask.suggest3": { en: "What was my biggest expense?", hi: "मेरा सबसे बड़ा खर्च कौन सा था?" },
  "ask.suggest4": { en: "How much did I spend each week?", hi: "मैंने हर हफ़्ते कितना खर्च किया?" },
  "ask.suggest5": {
    en: "Which receipts are not counted yet?",
    hi: "कौन सी रसीदें अभी गिनी नहीं गईं?",
  },
  "ask.suggest6": {
    en: "Summarise this report for my manager",
    hi: "मेरे मैनेजर के लिए इस रिपोर्ट का सारांश बनाओ",
  },

  "voice.ask": { en: "Ask by voice", hi: "बोलकर पूछें" },
  "voice.stop": { en: "Stop listening", hi: "सुनना बंद करें" },
  "voice.speakIn": { en: "Speak in", hi: "बोलने की भाषा" },
  "voice.heard": { en: 'Heard: "{question}"', hi: 'सुना: "{question}"' },
  "voice.listening": { en: "Listening… ask your question.", hi: "सुन रहा है… अपना सवाल पूछें।" },
  "voice.note": {
    en: "Your browser turns the speech into text (Chrome uses Google's speech service); the text is then asked like a typed question.",
    hi: "आपका ब्राउज़र आवाज़ को टेक्स्ट में बदलता है (Chrome इसके लिए Google की स्पीच सेवा इस्तेमाल करता है); फिर वह टेक्स्ट लिखे गए सवाल की तरह पूछा जाता है।",
  },
  "voice.error.notAllowed": {
    en: "The microphone is blocked. Allow it from the icon in the address bar, or type the question.",
    hi: "माइक्रोफ़ोन ब्लॉक है। एड्रेस बार के आइकन से इसे अनुमति दें, या सवाल लिखें।",
  },
  "voice.error.noSpeech": {
    en: "Nothing was heard. Press the microphone and ask again.",
    hi: "कुछ सुनाई नहीं दिया। माइक्रोफ़ोन दबाएँ और फिर से पूछें।",
  },
  "voice.error.noMicrophone": {
    en: "No microphone was found. Type the question instead.",
    hi: "कोई माइक्रोफ़ोन नहीं मिला। सवाल लिखकर पूछें।",
  },
  "voice.error.network": {
    en: "The browser's speech service could not be reached. Type the question instead.",
    hi: "ब्राउज़र की स्पीच सेवा तक पहुँच नहीं हो सकी। सवाल लिखकर पूछें।",
  },
  "voice.error.other": {
    en: "Speech could not be turned into text. Type the question instead.",
    hi: "आवाज़ को टेक्स्ट में नहीं बदला जा सका। सवाल लिखकर पूछें।",
  },
} as const satisfies Record<string, Entry>;
