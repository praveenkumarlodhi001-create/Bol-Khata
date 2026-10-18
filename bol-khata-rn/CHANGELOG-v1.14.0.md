# Bol-Khata v1.14.0 — Phase 1 (Voice Khata) + Phase 2 (WhatsApp reminders, receipts, statements)

Phases 3–7 of `IMPLEMENTATION-ROADMAP-v1.14.md` are **not** part of this release.

## Phase 1 — Voice Khata and microphone reliability
- New parser (`src/services/parseHindiSpeech.js`): Hindi and English, Devanagari digits, spoken numbers
  (सौ, हज़ार, ढाई सौ, साढ़े तीन सौ, "two hundred and fifty"), and phrases like
  “राम के खाते में 250 रुपये उधार जोड़ो।”, “सीता ने 100 जमा किए”, “Add 250 credit to Ram”.
- The parser never guesses silently: unclear credit/payment → type left empty; several amounts → amount left empty.
- Editable confirmation panel before saving (name, amount, type, optional reason). Existing customers with a similar name
  are offered as tap-to-choose chips; the panel says whether the entry goes to an existing or a new customer.
- “Payment received” cannot be saved until the shopkeeper ticks that the money was actually received.
- Microphone handling: permission check → ask → "permanently denied" message with an *Open Settings* button;
  start timeout (8 s), listening timeout (20 s), no-speech, offline (one retry with on-device recognition when available),
  language unsupported, microphone busy, service not allowed; stops on app background; repeated taps ignored.
- Hindi / English speaking-language switch on the voice card; customer names are passed to the recogniser as hints.
- Saving is idempotent: a retry of the same confirmation reuses one operation id (`addTransaction(..., opId)`), and the
  transcript and edits stay on screen if saving fails.

## Phase 2 — Reminders, receipts, statements
- Reminder text is built from the customer's real outstanding balance (empty when nothing is owed), in Hindi or English,
  and always opens an **editable preview**. Nothing is sent until a button is pressed (WhatsApp / SMS / Share).
- Receipt for every transaction (entry → *Send receipt*), as text or PDF, including the balance after that entry.
- Customer statement with quick ranges plus a custom date range (DD/MM/YYYY): opening balance, credit given, payments
  received, closing balance. Totals come from the ledger rows (`src/utils/ledger.js`); if they do not reconcile the
  statement is not shared.
- Statement and receipt share as WhatsApp text or PDF (`expo-print`, `expo-sharing` added).
- No code path adds a “received” entry from a reminder, WhatsApp share, or UPI link.

## Fixes
- `CustomerDetail`: `range` was used before it was declared (would throw when opening a customer).
- PDF sharing previously needed packages that were not in `package.json`; they are now declared.

## Tests
`npm install && npm test` runs 34 unit tests (parser, validation, balances, statements, messages).

## Still requires you
- Real-device test of voice in an EAS development/production build (Expo Go has no speech module).
- Run `npx expo install --check` and `npx expo-doctor`, then build and test an AAB.
- Known limit: server-side duplicate protection for non-recurring entries is Phase 4. The new operation id prevents
  duplicates inside the phone's queue only.
