# Bol-Khata v1.22.1

## Guide reliability fixes
- Checklist dismissal now merges `vk_guide` state and preserves coach completion and one-time congratulations state.
- The 5/5 completion message is persisted and shown only once.
- Existing seller accounts with an existing customer ledger are migrated past first-run coach tips; new/empty accounts retain the optional tips.
- Permission rationale is shown before every microphone permission attempt, including after a cancelled prompt.
- Getting Started descriptions now use dedicated Hindi/English copy instead of unrelated FAQ answers.
- Demo preview now supports local-only practice actions for a sample entry and reminder preview; no real data is saved and no message is sent.
- Coach tips receive a dimmed, non-blocking overlay treatment and directional cue.
- Phase 6 assistant translation test now checks the merged `DICT`, including later phase dictionaries.

## Compatibility
- No new dependencies. Existing `vk_*` storage keys and backup format remain unchanged.

## Verification
- Automated tests are run for this patch; physical-device and production MongoDB verification are not claimed.
