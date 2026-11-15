# Bol-Khata v1.17.0

## UI and workspace update
- Added Buyer/Seller workspace switching without changing the account's original signup role or logging out.
- Added persistent backend `activeMode`; API authorization follows the active workspace while ledger ownership remains tied to the authenticated user.
- Added a confirmation step and loading feedback for workspace changes.
- Added System theme option that follows device appearance, alongside Light and Dark.
- Kept existing login/session and ledger data structures intact.

## Validation notes
- Server JavaScript syntax checks passed during packaging.
- Full mobile/server integration tests and Android build were not run in this environment. Test the mode-specific API permissions and native Android build before production release.
