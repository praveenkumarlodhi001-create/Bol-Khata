# v1.19.1 — dark theme readability, tab bar, first-run guide

## Why the screenshot looked bad
- Dark mode used the SAME deep green for titles, links and tab icons as light mode, so "Pk", "रिपोर्ट देखो" and the
  active tab icon were dark green on near-black. Dark mode now uses a lighter tint for text/icons (`milk`) and keeps the
  deep colour for filled buttons (`brand`). New `tests/ux.test.js` checks contrast (WCAG 4.5:1) for every accent in both modes.
- The big grey circle and the gear over the avatar are NOT drawn by this app (no such code exists). They look like a phone
  overlay (Circle to Search / Gemini home-pill gesture, a floating assistive ball or a screen recorder). Close it and the
  tab bar is free. If it persists after that, send a screenshot taken with the overlay off.

## Changes
- Tab bar: icons are now full-contrast, active tab has a filled pill, larger labels, and a soft shadow that separates it from the page.
- 6 accent colours (added Teal and Rose), named in Hindi/English; orange darkened so text on white passes contrast.
- New first-run guide (3 numbered steps) on the empty customer list (seller) and the empty "my accounts" screen (buyer).
