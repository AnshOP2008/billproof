# Sample trip eval, 2026-12-11T21:16 UTC

| Receipt                        | Models (first / second) | merchant | date | currency | total   | category    |
| ------------------------------ | ----------------------- | -------- | ---- | -------- | ------- | ----------- |
| 01-cab-bengaluru-inr.jpg       | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✗ (travel) |
| 02-dhaba-delhi-hindi.jpg       | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✓          |
| 03-gasthaus-berlin-eur.jpg     | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✓          |
| 04-hotel-berlin-eur.jpg        | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✓          |
| 05-ramen-tokyo-jpy.jpg         | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✓          |
| 06-konbini-tokyo-jpy.jpg       | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✗ (other)  |
| 07-coffee-nyc-usd.jpg          | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✗ (other)  |
| 08-taxi-nyc-total-mismatch.jpg | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✗ (travel) |
| 10-dinner-cropped.jpg          | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✗ (80) | ✓✗ (travel) |
| 11-gasthaus-photo-again.jpg    | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓      | ✓✓          |

Fields: 50. First read right: 100.0%. Second read right: 88.0% of the 50 fields it returned. First-read errors: 0, of which the second read disagreed (so the app flagged the field): 0.

Reads that failed (– above):

- none
