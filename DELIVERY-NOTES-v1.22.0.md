# Delivery notes — v1.22.0

Implemented in this source update:
- Practical three-slide onboarding with first-screen language selection and view-only mock cards.
- Home checklist with status derived from customers, real transaction summary, reminder history, UPI ID, and last-backup status. Its collapsed preference and coach completion live only in `vk_guide`.
- Skippable/replayable home coach tips and profile replay controls.
- Voice examples that were checked against `parseHindiSpeech` and a microphone permission explanation before requesting OS permission.
- Profile FAQ and seller/buyer-specific empty-state instructions.
- Assistant landing copy and quick questions simplified in Hindi and English.

Known scope limitations:
- The onboarding demo is a **view-only sample preview**, not the full interactive demo ledger requested. It cannot add a temporary demo entry or open an interactive reminder preview.
- Coach tips are a non-blocking help card, not pixel-anchored arrow callouts over the exact controls.
- The checklist opens the add-entry sheet, reminder preview, or the relevant Profile section; it does not auto-create any data.

Verification:
- Changed JS/JSX files passed TypeScript transpile syntax checks.
- Hindi and English Phase 22 keys match (79 each).
- The three speech examples returned the expected name, amount, and type from `parseHindiSpeech` in a direct parser check.
- Guide status helper checks passed for empty and completed data; malformed guide values normalized safely.
- `npm test`: **not run to completion** — local `esbuild` package was unavailable and npm install timed out.
- Server tests: **verify nahi hua** — server dependencies were not installed in this environment.
- Real Android device, actual permissions, and live MongoDB: **verify nahi hua**.
- Backup completion now updates the checklist immediately after a successful backup share.
- The intro screen respects the OS reduce-motion preference; large content remains scrollable.
