# Sample trip eval, 2026-12-12T11:28 UTC

| Receipt                          | Models (first / second) | merchant | date | currency | total       | category  |
| -------------------------------- | ----------------------- | -------- | ---- | -------- | ----------- | --------- |
| s01-gst-invoice-cgst-sgst.png    | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s02-konbini-8-and-10-percent.jpg | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✗✓        |
| s03-diner-tip-and-discount.jpg   | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s04-online-order-screenshot.png  | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s05-chinese-restaurant-cny.jpg   | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s06-arabic-cafe-aed.jpg          | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s07-faded-tilted-thermal.jpg     | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s08-handwritten-taxi-total.jpg   | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✓        |
| s09-invoice-page-1.png           | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✗ (2498.4) | ✓✓        |
| s09-invoice-page-2.png           | gemini / cloudflare     | ✓✓       | ✓✓   | ✓✓       | ✓✓          | ✓✗ (none) |

Fields: 50. First read right: 98.0%. Second read right: 96.0% of the 50 fields it returned. First-read errors: 1, of which the second read disagreed (so the app flagged the field): 1.

Reads that failed (– above):

- none
