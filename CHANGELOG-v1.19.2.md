# v1.19.2 — new home header, string safety net

- Home screen: the plain title/avatar row is replaced by a gradient header card (greeting, name, role/business chip,
  profile photo with a white ring). It follows the chosen accent colour in light and dark mode. No decorative shapes.
- New test `tests/i18n-keys.test.js`: every `tr('key')` in the app must exist in Hindi and English.
  The screenshot showed raw names such as `p6Title` — those strings exist in this source, so that phone is running an
  older/mismatched build. Install a fresh `eas build` of this version.
- About the big circles and the gear over the avatar: the app contains no circle/ripple/overlay drawing code
  (searched `App.js` and `src/`). They appear in the same place across screenshots, which points to a phone overlay.
  Quick check: open the phone's Settings app — if the circles/gear are there too, they are not from Bol-Khata.
