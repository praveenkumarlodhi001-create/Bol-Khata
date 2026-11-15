# v1.24.2 — Readable names instead of "p6" keys

Pure rename (no visible behaviour change): every `p6*` translation key and file now has a descriptive name.

- `src/i18n/phase6.js` → `src/i18n/assistantStrings.js` (`PHASE6` → `ASSISTANT_STRINGS`); `tests/phase6.test.js` → `tests/assistant-strings.test.js`.
- `p6Tab` → `assistantTabLabel`, `p6Title` → `assistantScreenTitle`, `p6Intro` → `assistantIntro`, `p6Privacy` → `assistantPrivacyNote`, `p6Placeholder` → `assistantInputPlaceholder`, `p6Send` → `assistantSendButton`, `p6Asking` → `assistantLoadingText`, `p6New` → `assistantNewChatButton`, `p6TryAsking` → `assistantTryAskingLabel`, `p6Verified/Unverified` → `assistantVerifiedBadge/UnverifiedBadge`, `p6You` → `assistantYouLabel`, `p6Pending` → `assistantPendingNote`.
- Errors: `p6Err_network|timeout|rate|session|seller|generic` → `assistantErrorNetwork|Timeout|RateLimited|Session|SellerOnly|Generic`.
- Suggested questions: `p6Chip_<id>` → `assistantQuestion_<id>` (ids top, total, today, given, count, month, inactive are shared with the server and unchanged).
