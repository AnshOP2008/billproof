# Sample trip eval, 2026-12-12T08:21 UTC

| Receipt                        | Models (first / second) | merchant | date | currency | total | category |
| ------------------------------ | ----------------------- | -------- | ---- | -------- | ----- | -------- |
| 01-cab-bengaluru-inr.jpg       | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 02-dhaba-delhi-hindi.jpg       | groq / gemini           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 03-gasthaus-berlin-eur.jpg     | gemini / cloudflare     | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 04-hotel-berlin-eur.jpg        | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 05-ramen-tokyo-jpy.jpg         | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 06-konbini-tokyo-jpy.jpg       | gemini / -              | ✓–       | ✓–   | ✓–       | ✓–    | ✓–       |
| 07-coffee-nyc-usd.jpg          | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 08-taxi-nyc-total-mismatch.jpg | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |
| 10-dinner-cropped.jpg          | gemini / -              | ✓–       | ✓–   | ✓–       | ✓–    | ✓–       |
| 11-gasthaus-photo-again.jpg    | gemini / groq           | ✓✓       | ✓✓   | ✓✓       | ✓✓    | ✓✓       |

Fields: 50. First read right: 100.0%. Second read right: 100.0% of the 40 fields it returned. First-read errors: 0, of which the second read disagreed (so the app flagged the field): 0.

Reads that failed (– above):

- second read: groq rate limited (429); cloudflare timed out after 15000 ms; openrouter rate limited (429)
- second read: groq rate limited (429); cloudflare timed out after 15000 ms; openrouter rate limited (429)
