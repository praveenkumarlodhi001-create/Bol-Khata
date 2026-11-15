# v1.19.4 — Icons: missing icons fixed, 90+ icons, automatic tests

## Fixed (real bugs)
- `chatbubble` (Ask tab + Assistant header), `send` (Assistant send button) and `swap-horizontal` (Profile) did not exist
  in `Icon.js`, so only a dot was drawn. They now exist.
- Unknown icon names used to draw a huge circle (wrong scale in the old default case). Now a small "?" icon is drawn and
  a one-time warning is printed in development.
- `MyAccounts.js` used `Linking` without importing it, so tapping a shop phone number threw an error. Imported; the 📞
  emoji is replaced by the `call` icon.

## Icon.js
- ~50 new icons: cash, call, search, share, qr-code, download, upload, cloud-upload, copy, calendar, document-text, mail,
  people, person-add, lock-closed, eye, eye-off, notifications, shield-checkmark, location, storefront, settings,
  language, menu, list, arrows/chevrons, trending-up/down, checkmark-done, checkbox, radio buttons and more.
- Ionicons-style aliases (`-outline`, `lock`, `bell`, `pencil`, `refresh` …). Existing icons are drawn exactly as before.
- Optional `label` prop for screen readers (icons stay hidden without it). `ICON_NAMES` / `hasIcon` are exported.
- A wrong alias target now fails loudly at start-up instead of crashing when the icon is drawn.

## Tests (`npm test`: 78 → 82)
- Every icon name used anywhere in the app must exist in `Icon.js`.
- Every icon is built at 3 sizes; no NaN sizes/positions and nothing outside its box.
- Wrong name does not crash; `label` accessibility behaviour.
- Test stubs: added `View`, `memo`, JSX runtime (additive only).
