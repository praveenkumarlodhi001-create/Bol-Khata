# v1.17.3 — fix: Seller mode for accounts that signed up as Buyer

## Bug (found in v1.17.2)
`server/src/ledger.js` `sellerOnly` checked only `user.role` (the original signup role) and ignored the new `activeMode`.
A buyer-signup account that switched to **Seller** mode saw the seller screens, but every seller API
(`/customers`, `/transactions`, `/items`, backup, report...) answered **403 seller_only**. And a seller who switched to
**Buyer** mode was still accepted by the server. Now the server follows `activeMode` (falling back to `role`).

## Also
- Switching Seller -> Buyer in Profile first tries to sync pending entries (offline entries stay safe on the phone).
- New API test for `/api/auth/mode` (buyer-signup -> Seller works, Buyer blocks shop APIs, ledger intact).

## Verified / not verified
- Reproduced the 403 on v1.17.2 and confirmed it is gone, on an in-memory fake DB. Lint clean, 56/56 client tests.
- NOT run: server integration tests (need MongoDB) and a real device.
