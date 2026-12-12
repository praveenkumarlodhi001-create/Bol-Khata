# Bol-Khata implementation roadmap — v1.14

This roadmap is intentionally ordered to protect existing customer records, transactions, authentication, backups, and the legacy `vk_*` local-storage keys.

## Current code areas found in this archive

- **Voice Khata:** `src/components/VoiceEntry.js` and `src/services/parseHindiSpeech.js` exist. Recognition needs real-device testing in an EAS development/production build; Expo Go does not include the native module.
- **Customer statements and sharing:** customer-detail UI and statement/share helpers exist. Verify that every share path uses the correct customer, date range, totals, and balance.
- **Backup and restore:** `src/components/BackupCard.js` exists. Test old backup formats and corrupted-file handling before release.
- **Offline transactions:** `src/services/dataService.js` has a local outbox/cache flow. Entry creation is queued locally and retried; customer edits/deletes still need connectivity according to the current code comments. Test queue recovery and duplicate prevention.
- **Reports/dashboard:** `StatsBar`, `DailyCard`, and `ReportCard` exist. Validate calculations against known sample ledgers.
- **UPI:** UPI/QR components exist. Never mark a payment as received merely because a QR was shown or a WhatsApp message was sent.
- **Remaining work:** a complete ledger-grounded AI assistant and referral/reward tracking are not confirmed as implemented in this archive. Build them only after authentication, data access, and abuse controls are designed.

## Implementation order

### Phase 0 — Protect and baseline
1. Keep a copy of the current production project and backup fixtures.
2. Preserve all existing `vk_*` AsyncStorage keys and old backup formats.
3. Record baseline results for signup/login, customer CRUD, credit/payment entries, backup/restore, UPI, and reports.
4. Confirm the target Google Play listing before building: Android package IDs are fixed for a listing. This configuration targets `com.bolkhata.app`; do not upload to a listing whose package is `com.vkhatabook.ledger`.

### Phase 1 — Voice Khata and microphone reliability  ✅ implemented in v1.14.0 (needs real-device test)
1. Test permission grant, deny, permanently denied, no speech, network error, unsupported language, app backgrounding, and repeated taps.
2. Parse Hindi/English customer name, amount, and transaction type; display an editable confirmation before saving.
3. Make saving idempotent and retain the transcript when saving fails.
4. Verify on a physical device with a native EAS build, not only Expo Go.

### Phase 2 — WhatsApp payment reminders, receipts, statements  ✅ implemented in v1.14.0
1. Generate a respectful reminder from verified customer name and current balance; preview/edit before sharing.
2. Use Android/iOS share intents or `whatsapp://send` with a safe fallback; do not send messages silently.
3. Generate transaction receipts and customer statements with date range, credit total, payments received, and closing balance.
4. Treat a reminder or UPI intent as a request to pay, not proof of payment.

### Phase 3 — Backup, restore, data safety  ✅ implemented in v1.15.0 (needs real-device + real-MongoDB test)
1. Validate schema/version before restore and show a preview/confirmation.
2. Keep a recoverable copy of current data before destructive restore.
3. Reject malformed or unsupported backups without overwriting current data.
4. Verify account recovery, export, privacy disclosure, and account deletion behavior.

### Phase 4 — Offline entry and sync status
1. Keep the local outbox and cache; preserve the existing keys.
2. Surface pending, syncing, synced, and failed states in the UI.
3. Use stable operation IDs and server-side idempotency to prevent duplicates.
4. Test airplane mode, force-close/relaunch, retry, expired login, and server errors.
5. Add safe conflict handling before allowing customer edits/deletes offline.

### Phase 5 — Dashboard and reports
1. Show today's credit, today's collections, total outstanding, and number of customers with positive balances.
2. Provide weekly/monthly and customer-wise reports.
3. Clearly distinguish credit given, cash collected, outstanding balance, and profit; do not infer profit from credit entries.
4. Compare all totals to ledger transactions using fixed test fixtures.

### Phase 6 — AI ledger assistant
1. Start with deterministic, read-only queries over the signed-in user's authorized ledger.
2. Calculate answers in application/backend code; use AI only to interpret the question or explain verified results.
3. Enforce user scoping server-side; never expose one user's ledger to another.
4. Handle ambiguous questions and empty data explicitly; do not invent amounts or mark transactions.

### Phase 7 — Referral and growth
1. Add a demo ledger clearly separated from real user data.
2. Shorten onboarding so a shopkeeper can add the first customer quickly.
3. Add shareable app/referral links and measure valid referrals without exposing customer data.
4. Add rewards only after abuse controls, eligibility rules, and cost limits are defined.

## Release gate

Run `npx expo config --type public`, `npx expo install --check`, and `npx expo-doctor`; then build a production AAB and test it on a physical Android device. Also test all baseline flows and old-backup restore. A clean configuration check alone does not prove the app is error-free.

## Configuration note

`app.json` was aligned to app version `1.13.4`, Android package `com.bolkhata.app`, the existing iOS bundle identifier `com.vkhatabook.ledger`, the existing API URL, and the existing EAS project ID. The Android package change is safe only if `com.bolkhata.app` is the exact package of the intended Play Console listing.
