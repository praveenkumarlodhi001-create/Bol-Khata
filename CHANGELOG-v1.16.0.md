# Bol-Khata v1.16.0 — Phase 6 (AI ledger assistant)

Built on v1.15.0 (Phases 1–3). Phases 4, 5 and 7 are **not** part of this release.

## What it does
A new **Assistant** tab (shopkeeper accounts only) answers questions about the shop's own ledger in Hindi, English or Hinglish:
- "सबसे ज़्यादा बकाया किसका है?" / "Who owes the most?"
- "कुल बकाया कितना है?", "कितने ग्राहकों से पैसे लेने बाकी हैं?"
- "आज की वसूली", "इस हफ्ते / इस महीने / पिछले महीने का उधार", "अब तक की वसूली"
- "राम का बकाया", "Sita ne last payment kab di", "30 दिन से किसने payment नहीं दी?"
- "इस महीने सबसे ज़्यादा नया उधार किसे दिया?"

## Safety rules (all enforced on the server, `server/src/assistant.js`)
- **Only authorised data.** `POST /api/assistant/ask` is seller-only and rate-limited. The owner id comes from the verified login token, never from the request. Customers and entries are loaded strictly for that owner. A `customerId` sent by the app is accepted only if it is one of that owner's customers.
- **No AI model is called.** Questions are understood by plain keyword/name matching and every number is calculated in code from the real entries, in whole paise (no float drift). Nothing leaves the server, so there is nothing for an unauthorised AI request to leak. (If a language model is ever added, it should only rephrase an already verified result.)
- **Verified calculations.** Each customer's stored totals (given / paid / entry count) are compared with what their entries add up to. If anything disagrees, the assistant shows **no amount** and says why (`unverified`).
- **No guessing.** Vague questions, a missing period ("कितनी वसूली हुई?"), an unknown customer name, or several customers with the same name each get a clarification with tappable choices. "इस महीने सबसे ज़्यादा बकाया" asks whether you mean the total outstanding or the new credit given this month, because outstanding is a running total.
- **Read-only.** "जोड़ो / delete / माफ कर दो / add …" are refused; the assistant never creates, edits, deletes or marks an entry.
- **Out of scope refused:** other shopkeepers' or users' data, passwords, OTPs, "ignore previous instructions".
- **Privacy.** Question text is not stored or logged; replies are `Cache-Control: no-store`; the chat lives only in memory on the phone. Too-large ledgers (> 100,000 entries) are refused rather than answered from partial data.
- Hindi names match English-spelled customers by sound (राम ↔ Ram, सुरेश ↔ Suresh); the longest exact name wins ("राम कुमार" over "राम").
- Entries still waiting on the phone (offline) are not on the server yet; the app notes this under an answer when any are pending.

## Files
- New: `server/src/assistant.js`, `server/test/assistant.test.js`, `src/components/AssistantTab.js`, `src/services/assistantClient.js`, `src/i18n/phase6.js`, `tests/phase6.test.js`.
- Changed: `server/src/ledger.js` (route), `src/services/dataService.js` (`askAssistant`), `src/components/Icon.js` (chat and send icons), `src/i18n/index.js`, `App.js` (tab), `tests/run.js`, versions → 1.16.0.
- No new packages, no new native modules; works in Expo Go. Deploy the **server first**; an updated app against an old server shows "could not get an answer" in the Assistant tab only.

## Tests
- `cd server && node --test test/assistant.test.js` → 24 tests, no database needed (answers, ambiguity, read-only, other-shop isolation, tampered totals, paise sums).
- `npm test` → 53 app tests, including: every suggestion chip really gets a verified answer from the server engine, and every follow-up choice the server offers is itself answerable.

## Still requires you
- In the environment this was written in, `npm install` and MongoDB were not available. The assistant logic and the data step were tested against in-memory data and fake models; the Express route itself and the screen were **not** run against a real server or on a phone. Please try: ask each suggested question, a Hindi name for an English-spelled customer, two customers with the same first name, an unknown name, "जोड़ो", airplane mode, and a second shop's account.
- The assistant understands a fixed set of question types (above). Anything else gets suggestions, by design. New question types should be added to `assistant.js` with a test, not guessed by a model.
- Not in this phase: voice input for the assistant (the Phase 1 microphone flow could feed `ask()` later), and the Phase 5 dashboard it will share figures with.
