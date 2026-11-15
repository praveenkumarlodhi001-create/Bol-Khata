# v1.19.0 — Profile redesign, permission check, tab-bar fix

## Profile (rewritten)
- Old: one long page of ~13 always-open cards, forms for name/phone/password always expanded, hardcoded Hindi text.
- New: header card (photo, name, contact, role/business chip) + Seller/Buyer switch, then grouped settings rows that expand one at a time:
  Account (personal details, mobile, password) · Shop & business (UPI & QR, items, reminders — Seller only) ·
  Preferences (language, theme & colour) · Security & data (app lock, backup — Seller only, permissions, privacy, delete account) · Logout.
- Everything is translated (Hindi/English); no hardcoded strings left in the Workspace switch.

## Mic and Contacts
- New "Permissions" row in Profile shows, for the Microphone and Contacts: On / Off / Not allowed yet / Not in this build,
  with an Allow button or Open Settings, plus a clear reason when the phone has no speech service or the app runs in Expo Go / an old build.
- Verified with `expo prebuild`: the generated AndroidManifest contains RECORD_AUDIO and READ_CONTACTS. If the mic or contacts still fail on your phone,
  the installed app is an OLD build — these are native permissions, a new `eas build` is required (JS reload or Expo Go is not enough).
- Removed permissions the app never uses (WRITE_CONTACTS, SYSTEM_ALERT_WINDOW, READ/WRITE_EXTERNAL_STORAGE) via `blockedPermissions`; Play review flags them.

## Bottom tab bar
- The bar now adds the phone's navigation/gesture-bar inset itself (`useSafeAreaInsets`), so the last tab (Profile) cannot hide behind the system bar.
  Floating button, toast and save animation move with it.

## Also (from v1.17.3)
- Seller mode works for accounts that signed up as Buyer (server follows `activeMode`).

## Verified here
- Lint (no undefined identifiers), 56/56 client tests, new Profile rendered in a browser (react-native-web) in Hindi, `expo prebuild` manifest check.
- NOT run: a real phone, server integration tests (need MongoDB).
