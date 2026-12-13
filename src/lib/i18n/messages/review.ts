/** One receipt card: its fields, confidence, the agent's steps and the editors under it. */
import type { Entry } from "../translate";

export const review = {
  "level.high": { en: "Sure", hi: "पक्का" },
  "level.medium": { en: "Check", hi: "जाँचें" },
  "level.low": { en: "Unsure", hi: "संदेह" },

  "status.pending": { en: "Waiting", hi: "प्रतीक्षा में" },
  "status.running": { en: "Running", hi: "चल रहा है" },
  "status.done": { en: "Done", hi: "पूरा" },
  "status.warning": { en: "Needs a look", hi: "देखना ज़रूरी" },
  "status.failed": { en: "Failed", hi: "विफल" },
  "status.skipped": { en: "Skipped", hi: "छोड़ा गया" },

  "step.quality": { en: "Image quality", hi: "तस्वीर की गुणवत्ता" },
  "step.read": { en: "AI read", hi: "AI ने पढ़ा" },
  "step.verify": { en: "Verify", hi: "जाँच" },
  "step.convert": { en: "Currency", hi: "मुद्रा" },
  "step.checks": { en: "Report checks", hi: "रिपोर्ट जाँच" },
  "step.list": { en: "What the agent did", hi: "एजेंट ने क्या किया" },
  "gst.heading": { en: "GST input credit (Indian bills)", hi: "GST इनपुट क्रेडिट (भारतीय बिल)" },
  "gst.claimable": {
    en: {
      one: "You can claim {amount} INR, from {count} seller with a valid GSTIN",
      other: "You can claim {amount} INR, from {count} sellers with a valid GSTIN",
    },
    hi: {
      one: "आप {amount} INR का दावा कर सकते हैं, सही GSTIN वाले {count} विक्रेता से",
      other: "आप {amount} INR का दावा कर सकते हैं, सही GSTIN वाले {count} विक्रेताओं से",
    },
  },
  "gst.notClaimable": {
    en: "Not claimable: {amount} INR",
    hi: "दावा नहीं हो सकता: {amount} INR",
  },
  "opinion.summary": { en: "Check with a second model", hi: "दूसरे मॉडल से जाँचें" },
  "opinion.noteLabel": {
    en: "Anything the AI should know? (optional)",
    hi: "AI को कुछ बताना है? (वैकल्पिक)",
  },
  "opinion.notePlaceholder": {
    en: "e.g. the total is the bottom line, in yen",
    hi: "जैसे: कुल राशि सबसे नीचे की पंक्ति है, येन में",
  },
  "opinion.help": {
    en: "A different model reads the photo again. Your note only tells it where to look; it still reports only what is printed, and nothing changes unless you pick a value.",
    hi: "एक दूसरा मॉडल तस्वीर फिर से पढ़ता है। आपका नोट सिर्फ़ बताता है कि कहाँ देखें; वह वही बताता है जो छपा है, और जब तक आप कोई मान न चुनें, कुछ नहीं बदलता।",
  },
  "opinion.ask": { en: "Ask a second model", hi: "दूसरे मॉडल से पूछें" },
  "opinion.asking": { en: "A second model is reading the photo…", hi: "दूसरा मॉडल तस्वीर पढ़ रहा है…" },
  "opinion.noImage": {
    en: "The photo is no longer stored, so it cannot be read again.",
    hi: "तस्वीर अब सहेजी नहीं है, इसलिए फिर से पढ़ी नहीं जा सकती।",
  },
  "opinion.result": {
    en: "The two models agree on {agree} of {compared} fields.",
    hi: "दोनों मॉडल {compared} में से {agree} फ़ील्ड पर सहमत हैं।",
  },
  "opinion.caption": { en: "Both readings, field by field", hi: "दोनों रीडिंग, हर फ़ील्ड" },
  "opinion.field": { en: "Field", hi: "फ़ील्ड" },
  "opinion.now": { en: "In use now", hi: "अभी लागू" },
  "opinion.action": { en: "Choose", hi: "चुनें" },
  "opinion.agree": { en: "✓ Both agree", hi: "✓ दोनों सहमत" },
  "opinion.use": { en: "Use {value}", hi: "{value} लागू करें" },
  "activity.heading": { en: "Agent activity", hi: "एजेंट की गतिविधि" },
  "activity.help": {
    en: "What the agent is doing right now, and every step it has finished, newest first.",
    hi: "एजेंट अभी क्या कर रहा है, और उसके पूरे किए हर कदम, सबसे नए पहले।",
  },
  "activity.now": { en: "Now", hi: "अभी" },
  "activity.more": {
    en: { one: "and {count} more step", other: "and {count} more steps" },
    hi: { one: "और {count} कदम", other: "और {count} कदम" },
  },
  "activity.queued": {
    en: "Waiting for the next step ({done} of {total} receipts done)",
    hi: "अगले कदम की प्रतीक्षा ({total} में से {done} रसीदें पूरी)",
  },
  "activity.idle": {
    en: "Idle: every receipt has finished its steps.",
    hi: "खाली: हर रसीद के सभी कदम पूरे हो गए।",
  },
  "activity.list": { en: "Timeline of the agent's steps", hi: "एजेंट के कदमों की समयरेखा" },

  "card.policyFlags": { en: "Policy flags", hi: "नीति चेतावनियाँ" },
  "card.policy": { en: "Policy:", hi: "नीति:" },
  "card.auditNotes": { en: "Audit notes", hi: "ऑडिट नोट" },
  "card.audit": { en: "Audit:", hi: "ऑडिट:" },
  "card.readAgain": { en: "Read again", hi: "फिर से पढ़ें" },
  "card.remove": { en: "Remove receipt", hi: "रसीद हटाएँ" },
  "card.counted": { en: "Counted: {amount} {currency}", hi: "गिना गया: {amount} {currency}" },
  "card.notCounted": { en: "Not in the total yet", hi: "अभी कुल में नहीं" },
  "card.noProblems": { en: "No problems found.", hi: "कोई समस्या नहीं मिली।" },
  "card.problems": { en: "Problems found", hi: "मिली समस्याएँ" },
  "card.seeOther": { en: "See the other receipt", hi: "दूसरी रसीद देखें" },
  "card.keepBoth": { en: "Not a duplicate: keep both", hi: "दोहराव नहीं है: दोनों रखें" },
  "card.outlined": {
    en: "Outlined on the photo: where the {field} is printed, found by the separate OCR check.",
    hi: "फ़ोटो पर घेरा: जहाँ {field} छपा है, अलग OCR जाँच से मिला।",
  },
  "card.notFoundByOcr": {
    en: "The OCR check did not find this {field} on the photo. Compare it by eye.",
    hi: "OCR जाँच को फ़ोटो पर यह {field} नहीं मिला। आँख से मिलान करें।",
  },
  "card.noImage": { en: "No image", hi: "कोई तस्वीर नहीं" },
  "card.imageAlt": { en: "Receipt: {title}", hi: "रसीद: {title}" },

  "field.save": { en: "Save", hi: "सहेजें" },
  "field.confirm": { en: "This is right: confirm {field}", hi: "यह सही है: {field} पक्का करें" },
  "field.chooseCategory": { en: "Choose a category", hi: "श्रेणी चुनें" },
  "field.notOnReceipt": { en: "Not found on the receipt", hi: "रसीद पर नहीं मिला" },

  "taxId.list": { en: "Tax numbers on this receipt", hi: "इस रसीद पर टैक्स नंबर" },
  "taxId.vat": { en: "VAT number", hi: "VAT नंबर" },
  "taxId.correct": { en: "✓ check digit correct", hi: "✓ जाँच अंक सही" },
  "taxId.wrong": {
    en: "✗ check digit wrong: compare with the photo",
    hi: "✗ जाँच अंक ग़लत: फ़ोटो से मिलान करें",
  },

  "charged.summary": { en: "Bank charged a different amount?", hi: "बैंक ने अलग राशि काटी?" },
  "charged.summarySet": {
    en: "Charged on your statement: {amount} {currency}",
    hi: "आपके स्टेटमेंट पर कटा: {amount} {currency}",
  },
  "charged.help": {
    en: "Banks add a margin to the exchange rate. Type what your statement shows and the report uses it for this receipt, next to what the ECB rate would give.",
    hi: "बैंक विनिमय दर पर अपना मार्जिन जोड़ते हैं। आपके स्टेटमेंट पर जो राशि है वह लिखें; रिपोर्ट इस रसीद के लिए वही लेगी, और साथ में ECB दर वाली राशि भी दिखाएगी।",
  },
  "charged.amount": { en: "Amount charged ({currency})", hi: "कटी राशि ({currency})" },
  "charged.use": { en: "Use this amount", hi: "यही राशि लें" },
  "charged.useEcb": { en: "Use the ECB rate", hi: "ECB दर लें" },
  "charged.saved": { en: "Statement amount saved.", hi: "स्टेटमेंट की राशि सहेजी गई।" },
  "charged.cleared": { en: "Back to the ECB rate.", hi: "फिर से ECB दर पर।" },

  "attendees.summary": { en: "Who was there?", hi: "कौन-कौन था?" },
  "attendees.people": { en: "{people} people", hi: "{people} लोग" },
  "attendees.peopleEach": {
    en: "{people} people: {each} {currency} each",
    hi: "{people} लोग: हर एक {each} {currency}",
  },
  "attendees.label": {
    en: "Attendees, with company for guests (comma-separated)",
    hi: "मौजूद लोग, मेहमानों के साथ उनकी कंपनी (अल्पविराम से अलग)",
  },
  "attendees.help": {
    en: "Approvers ask who was at a business meal; a per-person policy limit divides the bill by this count.",
    hi: "मंज़ूरी देने वाले पूछते हैं कि बिज़नेस भोजन पर कौन था; प्रति व्यक्ति नीति सीमा बिल को इसी गिनती से बाँटती है।",
  },
  "attendees.saveButton": { en: "Save attendees", hi: "लोग सहेजें" },

  "billable.summary": { en: "Bill this to a client?", hi: "क्या यह खर्च किसी क्लाइंट से लेना है?" },
  "billable.summaryTo": { en: "Billed to {client}", hi: "{client} से लिया जाएगा" },
  "billable.label": { en: "Client or project", hi: "क्लाइंट या प्रोजेक्ट" },
  "billable.help": {
    en: "Leave empty to stop billing it. The report adds up what to invoice each client.",
    hi: "बिल न करना हो तो ख़ाली छोड़ें। रिपोर्ट हर क्लाइंट का कुल जोड़ देती है।",
  },
  "billable.save": { en: "Save client", hi: "क्लाइंट सहेजें" },
  "billable.saved": { en: "Saved.", hi: "सहेज दिया।" },
  "billable.heading": { en: "To bill to clients", hi: "क्लाइंट से लेना है" },
  "attendees.saved": { en: "Attendees saved.", hi: "लोग सहेजे गए।" },

  "split.summary": { en: "Split this cost", hi: "यह खर्च बाँटें" },
  "split.summaryPaid": { en: "Split this cost: paid by {name}", hi: "यह खर्च बाँटें: {name} ने भरा" },
  "split.paidBy": { en: "Paid by", hi: "किसने भरा" },
  "split.sharedBy": { en: "Shared by (comma-separated)", hi: "किन-किन में बँटा (अल्पविराम से अलग)" },
  "split.saveButton": { en: "Save split", hi: "बँटवारा सहेजें" },
  "split.saved": { en: "Split saved.", hi: "बँटवारा सहेजा गया।" },
} as const satisfies Record<string, Entry>;
