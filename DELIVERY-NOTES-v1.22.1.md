# Bol-Khata v1.22.1 — Guide reliability patch

## Fixed
- Checklist close now merges the existing `vk_guide` object instead of overwriting coach/congratulations state.
- One-time 5/5 congratulations is persisted with `congratsShown` under `vk_guide`.
- Existing seller ledgers are migrated past first-run coach tips when a prior onboarding marker and saved customers are present.
- Microphone rationale is displayed on every attempt, including after cancelling the previous prompt.
- Getting Started uses dedicated bilingual descriptions for each seller/buyer step.
- Demo panel provides local-only sample entry and reminder-preview actions; it does not call dataService or send a message.
- Coach tips now appear over a dimmed overlay with a directional cue; overlay shade itself does not intercept touches.
- Phase 6 assistant-key test checks the merged `DICT` so keys added in later phases are accepted.

## Verification
- Syntax transpilation: changed JS/JSX files passed.
- Focused checks: malformed/old `vk_guide`, state merge, empty checklist status, Hindi/English Phase 22 key parity, and all 3 voice parser examples passed.
- `npm test`: **verify nahi hua** — `esbuild` is not installed; `npm ci` did not complete in the available environment.
- Server tests: not rerun; this patch changes app guide/UI and test assertions only.
- Real Android device and production MongoDB: **verify nahi hua**.

No new npm dependency was added. Existing storage keys and backup format were not changed.
