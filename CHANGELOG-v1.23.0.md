# v1.23.0 — Profile improvements

- **Shop details** (new row, sellers): shop name, address, optional GST number. Server: `PATCH /api/auth/profile/shop` with validation (name ≤ 80, address ≤ 200, GSTIN format). `shopName` now appears on reminders, statements, receipts and in the buyer's "My accounts" list; falls back to the owner's name when empty.
- **Business type** can now be changed from Profile (uses the existing `/api/auth/business`).
- **Completion bar**: missing items are tappable chips that open the right row (or the photo picker). "Add shop name" is part of the seller's completion.
- **Phone-only accounts** see "Set a password" and no old-password field.
- **Help & FAQ** moved to the bottom of Profile.
- Not included: email add/change, active sessions list, GST on PDFs.
