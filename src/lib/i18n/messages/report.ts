/** The report total, the downloads, accounting files and the "ready to file" checklist. */
import type { Entry } from "../translate";

export const report = {
  "totals.heading": { en: "Report total", hi: "रिपोर्ट का कुल" },
  "totals.from": {
    en: {
      one: "From {counted} of {count} receipt, each converted at the rate for its own date.",
      other: "From {counted} of {count} receipts, each converted at the rate for its own date.",
    },
    hi: {
      one: "{count} में से {counted} रसीद से, हर एक अपनी तारीख की दर पर बदली गई।",
      other: "{count} में से {counted} रसीदों से, हर एक अपनी तारीख की दर पर बदली गई।",
    },
  },
  "totals.over": {
    en: "Over the {budget} {currency} budget by {left}",
    hi: "{budget} {currency} के बजट से {left} ज़्यादा",
  },
  "totals.used": {
    en: "{percent}% of the {budget} {currency} budget used, {left} left",
    hi: "{budget} {currency} के बजट का {percent}% इस्तेमाल हुआ, {left} बाकी",
  },
  "totals.advance": {
    en: "Advance received: {advance} {currency}",
    hi: "मिली अग्रिम राशि: {advance} {currency}",
  },
  "totals.companyOwes": {
    en: "The company owes you {balance} {currency}",
    hi: "कंपनी को आपको {balance} {currency} देने हैं",
  },
  "totals.youReturn": {
    en: "You return {balance} {currency} to the company",
    hi: "आपको कंपनी को {balance} {currency} लौटाने हैं",
  },
  "totals.settled": {
    en: "The advance covers the report exactly",
    hi: "अग्रिम राशि रिपोर्ट के बराबर है, कुछ लेना-देना नहीं",
  },
  "totals.notCounted": { en: "Not counted yet ({count})", hi: "अभी गिनी नहीं गईं ({count})" },
  "totals.receipt": { en: "Receipt", hi: "रसीद" },

  "export.csv": { en: "Download CSV", hi: "CSV डाउनलोड करें" },
  "export.excel": { en: "Download Excel", hi: "Excel डाउनलोड करें" },
  "export.pdf": { en: "Download PDF", hi: "PDF डाउनलोड करें" },
  "export.agentLog": {
    en: "Add the agent's step log to the PDF (which model read each receipt, what the checks found)",
    hi: "PDF में एजेंट का कदम-दर-कदम ब्योरा जोड़ें (किस मॉडल ने रसीद पढ़ी, जाँच में क्या मिला)",
  },
  "export.csvSaved": { en: "CSV saved.", hi: "CSV सहेजी गई।" },
  "export.excelBuilding": { en: "Building the Excel file…", hi: "Excel फ़ाइल बन रही है…" },
  "export.excelSaved": {
    en: "Excel file saved: receipts, totals by category as formulas, and what to check.",
    hi: "Excel फ़ाइल सहेजी गई: रसीदें, श्रेणी के हिसाब से कुल (फ़ॉर्मूले के रूप में), और क्या जाँचना है।",
  },
  "export.excelFailed": {
    en: "Could not build the Excel file: {error}",
    hi: "Excel फ़ाइल नहीं बन सकी: {error}",
  },
  "export.pdfBuilding": { en: "Building the PDF…", hi: "PDF बन रही है…" },
  "export.pdfSaved": { en: "PDF saved. Totals reconcile.", hi: "PDF सहेजी गई। जोड़ मेल खाते हैं।" },
  "export.pdfUnbalanced": {
    en: "PDF saved, but totals do not reconcile.",
    hi: "PDF सहेजी गई, पर जोड़ मेल नहीं खाते।",
  },
  "export.pdfFailed": { en: "Could not build the PDF: {error}", hi: "PDF नहीं बन सकी: {error}" },
  "export.leaveOut": { en: "Leave it out of the PDF", hi: "इसे PDF में न रखें" },

  "accounting.summary": { en: "For accounting software", hi: "अकाउंटिंग सॉफ़्टवेयर के लिए" },
  "accounting.help": {
    en: "One line per counted expense, ready to import as transactions. Pick the date order your company uses, and check the import preview before you confirm it.",
    hi: "हर गिने गए खर्च की एक पंक्ति, लेन-देन के रूप में इम्पोर्ट के लिए तैयार। अपनी कंपनी का तारीख क्रम चुनें, और पुष्टि से पहले इम्पोर्ट का प्रीव्यू जाँच लें।",
  },
  "accounting.format": { en: "Format", hi: "फ़ॉर्मैट" },
  "accounting.quickbooks": {
    en: "QuickBooks (Date, Description, Amount)",
    hi: "QuickBooks (कॉलम: Date, Description, Amount)",
  },
  "accounting.xero": {
    en: "Xero (Date, Amount, Payee, Description, Reference)",
    hi: "Xero (कॉलम: Date, Amount, Payee, Description, Reference)",
  },
  "accounting.dateOrder": { en: "Date order", hi: "तारीख का क्रम" },
  "accounting.dayFirst": { en: "Day first (31/03/2026)", hi: "पहले दिन (31/03/2026)" },
  "accounting.monthFirst": { en: "Month first (03/31/2026)", hi: "पहले महीना (03/31/2026)" },
  "accounting.download": { en: "Download for {app}", hi: "{app} के लिए डाउनलोड करें" },
  "accounting.saved": {
    en: "{app} file saved: {lines} expenses in {currency}, money out as negative amounts.",
    hi: "{app} फ़ाइल सहेजी गई: {currency} में {lines} खर्च, बाहर गया पैसा ऋणात्मक राशि के रूप में।",
  },
  "accounting.undated": {
    en: " Left out until they have a date: {names}.",
    hi: " तारीख मिलने तक छोड़ी गईं: {names}।",
  },

  "readiness.heading": { en: "Ready to file?", hi: "जमा करने को तैयार?" },
  "readiness.ready": {
    en: "Ready: every receipt is checked and counted.",
    hi: "तैयार: हर रसीद जाँची और गिनी गई है।",
  },
  "readiness.count": {
    en: {
      one: "{count} thing to chase before you file",
      other: "{count} things to chase before you file",
    },
    hi: { one: "जमा करने से पहले {count} बात देखनी है", other: "जमा करने से पहले {count} बातें देखनी हैं" },
  },
} as const satisfies Record<string, Entry>;
