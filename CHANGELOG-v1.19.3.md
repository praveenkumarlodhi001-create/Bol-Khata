# v1.19.3 — Profile screen rebuilt to be error-proof

## Fixed (real bug)
- `Row` / `Group` were declared *inside* the Profile screen's render function. Every typed letter created a new
  component type, so the text box was thrown away and recreated — on a phone this closes the keyboard after each
  character (name, mobile, OTP, passwords). They are now top-level components.

## Profile screen
- **Messages next to the field.** An error or hint now appears inside the section being edited (it used to appear at the
  very top, out of sight). The message is shown in the user's language.
- **Checks before sending**, same rules as the server: name 2-60 characters and actually changed; mobile = 10 digits
  starting 6-9 and different from the current number (letters/spaces/+91 are stripped as you type); OTP = 6 digits;
  password 6-64 characters, different from the old one, and typed twice.
- **Mobile number flow in 3 steps** (enter number → OTP → saved). The OTP box appears only after the OTP is sent,
  "Resend OTP" has a 30-second countdown, and "Change number" goes back.
- **Password:** repeat-password field, a note that every phone is logged out, and a confirmation before it happens.
  Accounts with no email (mobile-OTP sign-up) are not forced to type an old password.
- **Profile completeness bar** on the top card (photo, mobile, UPI, business type) naming what is still missing.
- Buttons are locked while a request runs (no double submit); the name field refreshes if the name changes elsewhere.
- Logout confirmation explains that unsynced entries stay on the phone.

## Files
New: `src/utils/profileValidation.js`, `src/i18n/phase19.js`, `tests/profile.test.js`.
Changed: `src/components/ProfileTab.js`, `src/i18n/index.js`, `tests/run.js`, versions -> 1.19.3.
No new packages, no server change (deploy not required).

## Microphone
No microphone code changed in this version: the manifest already declares RECORD_AUDIO and nothing blocks it.
Open Profile -> App permissions: it shows the exact state (Allowed / Blocked / Ask / Not in this build / speech service
missing) with a one-tap fix. If it says "Not in this build" you are on Expo Go or an old APK — install a new `eas build`.

## Tests
`npm test` (needs `npm install` for esbuild). Checked here without a phone: the new tests/profile.test.js (6) and the
i18n-keys test pass; the other app tests and the Profile screen on a real device were NOT run here.
