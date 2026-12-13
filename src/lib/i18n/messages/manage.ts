/** Charts, comparison, settling up, report details, policy, past reports, backup and Telegram. */
import type { Entry } from "../translate";

export const manage = {
  "charts.heading": {
    en: "Where the money went ({currency}, counted receipts)",
    hi: "पैसा कहाँ गया ({currency}, गिनी गई रसीदें)",
  },
  "charts.byCategory": { en: "By category", hi: "श्रेणी के हिसाब से" },
  "charts.byWeek": { en: "By week", hi: "हफ़्ते के हिसाब से" },
  "charts.undated": { en: "Undated", hi: "बिना तारीख" },
  "charts.weekOf": { en: "Week of {week}", hi: "{week} का हफ़्ता" },

  "compare.heading": { en: "Compared with {name}", hi: "{name} से तुलना" },
  "compare.help": {
    en: "Each category of this report against your last past report in {currency}.",
    hi: "इस रिपोर्ट की हर श्रेणी, {currency} में आपकी पिछली रिपोर्ट के सामने।",
  },
  "compare.same": { en: "unchanged", hi: "कोई बदलाव नहीं" },
  "compare.new": { en: "new this time", hi: "इस बार नया" },
  "compare.none": { en: "none this time", hi: "इस बार कुछ नहीं" },
  "compare.up": { en: "up {percent}%", hi: "{percent}% ज़्यादा" },
  "compare.down": { en: "down {percent}%", hi: "{percent}% कम" },

  "settle.heading": { en: "Settle up", hi: "हिसाब बराबर करें" },
  "settle.even": { en: "Everyone is even.", hi: "सबका हिसाब बराबर है।" },
  "settle.pays": {
    en: "{from} pays {to} {amount} {currency}",
    hi: "{from}, {to} को {amount} {currency} देंगे",
  },
  "settle.note": {
    en: "Equal shares of counted receipts, in the fewest payments.",
    hi: "गिनी गई रसीदों के बराबर हिस्से, कम से कम भुगतानों में।",
  },

  "details.heading": { en: "Report details", hi: "रिपोर्ट का विवरण" },
  "details.help": {
    en: "Printed at the top of the PDF. Saved in this browser.",
    hi: "PDF में सबसे ऊपर छपता है। इसी ब्राउज़र में सहेजा जाता है।",
  },
  "details.name": { en: "Your name", hi: "आपका नाम" },
  "details.reportFor": { en: "Report for", hi: "रिपोर्ट किसके लिए" },
  "details.reportForHint": { en: "Client, club or team", hi: "क्लाइंट, क्लब या टीम" },
  "details.purpose": { en: "Purpose", hi: "उद्देश्य" },
  "details.purposeHint": {
    en: "Sales visit to Berlin and Tokyo",
    hi: "बर्लिन और टोक्यो की सेल्स यात्रा",
  },
  "details.from": { en: "From", hi: "से" },
  "details.to": { en: "To", hi: "तक" },
  "details.budget": { en: "Budget ({currency}, optional)", hi: "बजट ({currency}, वैकल्पिक)" },
  "details.advance": {
    en: "Cash advance received ({currency}, optional)",
    hi: "पहले मिली नकद अग्रिम राशि ({currency}, वैकल्पिक)",
  },
  "details.advanceInvalid": {
    en: "Enter the advance as an amount, such as 20000 or 1,250.00",
    hi: "अग्रिम राशि रक़म के रूप में लिखें, जैसे 20000 या 1,250.00",
  },
  "details.budgetInvalid": {
    en: "Enter the budget as an amount, such as 50000 or 1,250.00",
    hi: "बजट राशि के रूप में लिखें, जैसे 50000 या 1,250.00",
  },

  "policy.heading": { en: "Spending policy", hi: "खर्च की नीति" },
  "policy.label": {
    en: "Write the rules in plain words ({currency})",
    hi: "नियम सीधे शब्दों में लिखें ({currency})",
  },
  "policy.example": {
    en: "Meals up to 1500 per person. No alcohol. Entertainment is not reimbursed.",
    hi: "भोजन प्रति व्यक्ति 1500 तक। शराब नहीं। मनोरंजन का पैसा वापस नहीं मिलेगा।",
  },
  "policy.submit": { en: "Turn into rules", hi: "नियमों में बदलें" },
  "policy.reading": { en: "Reading the policy…", hi: "नीति पढ़ी जा रही है…" },
  "policy.saved": {
    en: { one: "{count} rule saved.", other: "{count} rules saved." },
    hi: { one: "{count} नियम सहेजा गया।", other: "{count} नियम सहेजे गए।" },
  },
  "policy.rejected": { en: " Could not use: {list}.", hi: " इस्तेमाल नहीं हो सके: {list}।" },
  "policy.rules": { en: "Rules being checked", hi: "जाँचे जा रहे नियम" },
  "policy.remove": { en: "Remove", hi: "हटाएँ" },
  "policy.removeRule": { en: " rule: {label}", hi: " नियम: {label}" },
  "policy.none": { en: "No receipt breaks these rules.", hi: "कोई रसीद इन नियमों को नहीं तोड़ती।" },
  "policy.flags": {
    en: {
      one: "{count} policy flag on receipts below.",
      other: "{count} policy flags on receipts below.",
    },
    hi: {
      one: "नीचे की रसीदों पर {count} नीति चेतावनी।",
      other: "नीचे की रसीदों पर {count} नीति चेतावनियाँ।",
    },
  },

  "history.summary": { en: "Past reports", hi: "पिछली रिपोर्टें" },
  "history.summaryCount": { en: "Past reports ({count})", hi: "पिछली रिपोर्टें ({count})" },
  "history.help": {
    en: "Claim one trip at a time: start a new report and this one is kept below, to reopen, download again or delete.",
    hi: "एक बार में एक यात्रा का दावा करें: नई रिपोर्ट शुरू करें, यह वाली नीचे रखी रहेगी, फिर से खोलने, दोबारा डाउनलोड करने या हटाने के लिए।",
  },
  "history.start": { en: "Start a new report", hi: "नई रिपोर्ट शुरू करें" },
  "history.busy": { en: "Wait until the agent has finished reading.", hi: "एजेंट के पढ़ लेने तक रुकें।" },
  "history.list": { en: "Past reports", hi: "पिछली रिपोर्टें" },
  "history.line": {
    en: {
      one: "{count} receipt, {total} {currency}; saved {date}",
      other: "{count} receipts, {total} {currency}; saved {date}",
    },
    hi: {
      one: "{count} रसीद, {total} {currency}; {date} को सहेजी गई",
      other: "{count} रसीदें, {total} {currency}; {date} को सहेजी गई",
    },
  },
  "history.reopen": { en: "Reopen", hi: "फिर से खोलें" },
  "history.delete": { en: "Delete", hi: "हटाएँ" },
  "history.emptyNow": {
    en: "Saved to past reports. This report is empty now.",
    hi: "पिछली रिपोर्टों में सहेजी गई। यह रिपोर्ट अब खाली है।",
  },
  "history.reopenedKept": {
    en: "Reopened “{name}”; the report you had open is in past reports.",
    hi: "“{name}” फिर से खोली गई; जो रिपोर्ट खुली थी वह पिछली रिपोर्टों में है।",
  },
  "history.reopened": { en: "Reopened “{name}”.", hi: "“{name}” फिर से खोली गई।" },
  "history.confirmDelete": {
    en: "Delete “{name}” and its receipt images for good?",
    hi: "“{name}” और उसकी रसीदों की तस्वीरें हमेशा के लिए हटाएँ?",
  },
  "history.deleted": { en: "Deleted “{name}”.", hi: "“{name}” हटाई गई।" },

  "backup.heading": { en: "Backup", hi: "बैकअप" },
  "backup.help": {
    en: "Your report lives in this browser. Save it to a file to move it or keep it safe.",
    hi: "आपकी रिपोर्ट इसी ब्राउज़र में रहती है। उसे कहीं ले जाने या सुरक्षित रखने के लिए फ़ाइल में सहेजें।",
  },
  "backup.save": { en: "Save backup", hi: "बैकअप सहेजें" },
  "backup.restore": { en: "Restore from file", hi: "फ़ाइल से वापस लाएँ" },
  "backup.saving": { en: "Saving…", hi: "सहेजा जा रहा है…" },
  "backup.saved": {
    en: "Backup saved. Restore it here or in any browser.",
    hi: "बैकअप सहेजा गया। इसे यहाँ या किसी भी ब्राउज़र में वापस ला सकते हैं।",
  },
  "backup.saveFailed": {
    en: "Could not save the backup: {error}",
    hi: "बैकअप सहेजा नहीं जा सका: {error}",
  },
  "backup.restoring": { en: "Restoring…", hi: "वापस लाया जा रहा है…" },
  "backup.notRestored": { en: "Not restored: {error}.", hi: "वापस नहीं लाया गया: {error}।" },
  "backup.restored": {
    en: {
      one: "Restored {count} receipt; {skipped} already here were kept as they are.",
      other: "Restored {count} receipts; {skipped} already here were kept as they are.",
    },
    hi: {
      one: "{count} रसीद वापस लाई गई; पहले से मौजूद {skipped} जैसी थीं वैसी रखी गईं।",
      other: "{count} रसीदें वापस लाई गईं; पहले से मौजूद {skipped} जैसी थीं वैसी रखी गईं।",
    },
  },

  "email.send": {
    en: "Or email receipts (photos or PDFs attached) to",
    hi: "या रसीदें (फ़ोटो या PDF संलग्न) ईमेल करें:",
  },
  "email.limit": {
    en: "Up to 512 KB per email; forward from Gmail or any mail app.",
    hi: "हर ईमेल 512 KB तक; Gmail या किसी भी मेल ऐप से फ़ॉरवर्ड करें।",
  },
  "telegram.heading": { en: "Send from your phone", hi: "अपने फ़ोन से भेजें" },
  "telegram.help": {
    en: "Forward receipt photos to a Telegram bot.",
    hi: "रसीदों की फ़ोटो एक Telegram बॉट को फ़ॉरवर्ड करें।",
  },
  "telegram.connect": { en: "Connect Telegram", hi: "Telegram जोड़ें" },
  "telegram.send": { en: "Send", hi: "भेजें:" },
  "telegram.to": { en: "to", hi: "इस बॉट को:" },
  "telegram.theBot": { en: "the bot", hi: "बॉट" },
  "telegram.waiting": { en: "Waiting for the code in Telegram…", hi: "Telegram में कोड का इंतज़ार…" },
  "telegram.paired": {
    en: "Paired. Photos sent to the bot appear here.",
    hi: "जुड़ गया। बॉट को भेजी गई फ़ोटो यहाँ दिखेंगी।",
  },
  "telegram.expired": {
    en: "The pairing expired. Connect again.",
    hi: "जोड़ने की अवधि खत्म हो गई। फिर से जोड़ें।",
  },
  "telegram.error": {
    en: "Could not check Telegram just now; retrying.",
    hi: "अभी Telegram जाँचा नहीं जा सका; फिर से कोशिश हो रही है।",
  },
  "telegram.received": { en: " {count} received this visit.", hi: " इस बार {count} मिलीं।" },
  "telegram.disconnect": { en: "Disconnect", hi: "अलग करें" },
  "telegram.privacy": {
    en: "Telegram holds the photo; this server keeps only its file id until your browser collects it.",
    hi: "फ़ोटो Telegram के पास रहती है; यह सर्वर सिर्फ़ उसकी फ़ाइल id रखता है, जब तक आपका ब्राउज़र उसे ले न ले।",
  },
} as const satisfies Record<string, Entry>;
