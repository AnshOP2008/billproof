BillProof sample receipts
=========================
Upload these at https://bill-proof.vercel.app with "Add receipts" (or drop them on the page).
All receipts are synthetic: made up for testing, no real person's bills.

Judge test 1 - other languages and currencies
  01-cab-bengaluru-inr.jpg       Indian rupees, GST, DD/MM date            845.25 INR
  02-dhaba-delhi-hindi.jpg       Hindi, Devanagari script                  1323.00 INR
  03-gasthaus-berlin-eur.jpg     German, decimal commas, beer on the bill  59.10 EUR
  04-hotel-berlin-eur.jpg        German hotel invoice, two VAT rates       296.00 EUR
  05-ramen-tokyo-jpy.jpg         Japanese, yen has no decimals             3510 JPY
  06-konbini-tokyo-jpy.jpg       Japanese store, reduced tax rate          656 JPY
  07-coffee-nyc-usd.jpg          US dollars, sales tax and a tip           12.62 USD

Judge test 2 - flagged, not guessed
  08-taxi-nyc-total-mismatch.jpg Printed total is 5.00 more than its lines: "totals don't match"
  09-pharmacy-blurry.jpg         Too blurry: never sent to a model, "retake the photo"
  10-dinner-cropped.jpg          Cut off above the total: "Total missing"

Judge test 3 - duplicate warning
  11-gasthaus-photo-again.jpg    A second, tilted photo of receipt 03: "Possible duplicate"

Extra
  card-statement-inr.csv         A card statement to try "Check against card statement"
