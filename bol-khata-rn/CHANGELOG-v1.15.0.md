# Bol-Khata v1.15.0 — Phase 3 (Backup, restore, data safety)

Phases 4–7 of `IMPLEMENTATION-ROADMAP-v1.14.md` are **not** part of this release.

## Deploy order (important)
The restore API changed (preview + confirmation). Deploy the **server first**, then release the app.
- New app + old server: backup works, restore shows an error (the preview route does not exist yet).
- Old app + new server: backup works; restore is refused with `confirm_required` until the app is updated.

## Backup format
- New backups are **v2**: the same `c` / `t` rows as before, plus `s` (customer/entry counts, totals) and `chk`
  (SHA-256 of the rows). A truncated, cut-and-pasted-wrongly or edited backup no longer matches its checksum and is rejected.
- **v1 backups (and the older `V-Khatabook` app name) are still read.** They have no checksum, so the preview says so.
- Backups from a newer format version are refused with “update the app”.

## Restore (3 steps, nothing is written until the last one)
1. **Check** (`POST /api/restore/preview`): structure, version, checksum, every amount / date / name / item line is validated.
   Any bad row rejects the whole file; nothing is ever half-restored from a damaged backup.
2. **Preview** in the app: counts, date range, totals, what will be added, what will be skipped, per-customer status, warnings
   (repeated entries dropped, repeated customers merged, invalid mobile numbers ignored).
3. **Confirm** (`POST /api/restore` with `{ backup, confirm: { digest } }`): the server only restores exactly what was previewed
   (digest of the normalised content); a different file is refused with `preview_stale`.

Safety rules (enforced on the server):
- A customer who **already has any entry is never touched** — nothing is added to, changed or deleted in a ledger that is in use.
  New customers and customers with no entries get their entries. Restoring the same backup twice therefore adds nothing.
- Repeated entries inside one backup (same customer, type, amount and time) are dropped; repeated customer names are merged.
- Each customer's entries are inserted all-or-nothing: if an insert fails, that customer's partial batch is removed again, so a
  retry is safe and cannot leave a half-restored customer behind.
- Runs under the same per-shop lock as entry sync, so a restore cannot interleave with offline entries arriving.
- The app shows when the last backup was shared from this phone, and a plain message for: empty paste, not-a-backup text,
  corrupt/changed backup, newer version, too large, no internet, session ended, rate limit. After a timeout it says the restore
  may have finished and that repeating it is safe.

## Data export, recovery, privacy, deletion
- **Export my data** (`GET /api/export`, Profile → Data safety): all customers and entries as a CSV via the share sheet
  (shopkeepers: their ledger; customers: the shop accounts linked to them). Formula-injection safe, dates in India time.
- **Account recovery status** card: password accounts need a linked mobile (OTP reset); the card warns when none is linked.
  (The reset flow itself already existed and is unchanged.)
- **Privacy information** in plain Hindi / English: what is stored, who can see it, contacts, voice, backups, deletion.
  *Please review this text against your own privacy policy and the Play “Data safety” form before release.*
- **Account deletion** is now four steps: see what will be lost → type `DELETE` → password / OTP → final confirmation.
  The server enforces the typed word (`confirm_text`), still requires the password / OTP, and is rate-limited.
- Fix: deleting an account **did not delete the shop's item catalogue** on the server — it does now. The app also clears the
  local PIN lock, last-entry memory and backup note of the deleted account.
- `delete-account.html` rewritten to describe the in-app flow (the support e-mail is still a placeholder — set your own).

## Tests
- `server/test/backup.test.js` (11 tests, no database needed): format, checksum, validation, duplicates, plan, preview, export.
- `tests/phase3.test.js` + existing: `npm test` → 46 client tests (backup text parsing, CSV, translation key coverage).
- `server/test/api.test.js` was updated for the new restore/export/delete flow (needs `TEST_MONGODB_URI`).

## Still requires you
- Run `npm test` in the app folder and `server/` after `npm install`, and the API test against a real MongoDB.
  In the environment this was written in, the npm registry and MongoDB were unreachable, so the routes were exercised against an
  in-memory stand-in for the database, not a real MongoDB, and nothing was run on a phone.
- Test on a device: back up, restore into a second account, restore the same text again, edit one character of the text and try
  again, paste an old v1 backup, switch to airplane mode during check, delete a test account.
- Known limit: the backup is shared as text (Android's share sheet handles roughly up to ~1 MB). A very large ledger may not
  share; a file-based backup would need `expo-file-system` / `expo-document-picker` and a new native build.
- Known limit: no “undo restore”. Because restore only adds to empty customers, nothing existing is lost, but added entries
  would have to be deleted by hand.
