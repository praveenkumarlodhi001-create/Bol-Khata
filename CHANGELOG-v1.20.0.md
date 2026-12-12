# v1.20.0 — "Aaj ki vasooli" (daily collection list)

Feature 1 of 4 (next: referral, credit limit + late alerts, customer payment page).

## New
- **Aaj ki vasooli card** on the shop home screen: the customers who still owe money, with the amount, how many days
  since their last entry, and an "Overdue" mark after 7 days. Most overdue first, then the biggest amount.
- **One-tap "Remind"** opens the existing editable WhatsApp/SMS preview with the usual reminder text (UPI link included).
  Nothing is sent silently. A customer counts as "reminded" only after a send button in the preview is pressed.
  A reminder is a request to pay, never proof of payment.
- **"Tomorrow"** hides a customer for today; they come back automatically the next day.
- Progress bar ("1/4 reminded") and a **streak** (days in a row with at least one reminder).
- **Evening notification** now says how many customers and how much is left to collect.
- Stored only on the phone (`vk_collect`); no server change. Hindi and English strings included.

## Tests (`npm test`: 82 → 92)
- Only customers with a real outstanding balance (and not phone-only) are listed; ordering; overdue rule.
- Progress, snooze (hidden today, back tomorrow), new-day reset, streak rules (grows, breaks, no double count).
- Bad / old saved state never crashes. All new strings exist in Hindi and English.
