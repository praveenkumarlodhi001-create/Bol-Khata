# Bol-Khata v1.16.2 — UI foundation update

## Included
- Theme preference now supports Light, Dark, and System (follows the device appearance).
- Existing `vk_theme` and `vk_accent` storage keys are preserved; existing Light/Dark preferences continue to work.
- Profile theme controls include the System option and profile card spacing is refined.
- App/package version bumped to 1.16.2.

## Buyer/Seller switching safety note
This package does not fake a Buyer/Seller switch by changing the account's server role. In this version, role controls which API/ledger is loaded, and changing it in-place could hide or misroute existing data. A safe implementation requires server-side support for one account with two separately scoped ledger contexts, explicit active-mode routing, and migration/tests before exposing the switch. Existing login, customer data, transactions, backup behavior, AsyncStorage `vk_*` keys, and bundle/package identifiers are intentionally left untouched.
