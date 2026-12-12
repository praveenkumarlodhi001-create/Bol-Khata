// Phase 3: reading a backup the shopkeeper pasted. Pure functions (no React Native), so they are unit-tested.
// These are quick, friendly pre-checks. The server stays the authority: it re-validates everything,
// verifies the v2 checksum and tells us exactly what a restore would do (preview).

export const SUPPORTED_APPS = ['Bol-khata', 'V-Khatabook'] // V-Khatabook = backups made by older versions
export const CURRENT_VERSION = 2
export const MAX_CUSTOMERS = 1000
export const MAX_ENTRIES = 20000
export const MAX_BACKUP_CHARS = 3 * 1024 * 1024 // the server accepts at most 3 MB

// Text pasted from WhatsApp / Gmail / Notes may carry extra words ("Sent from…") around the { … }.
// -> { ok: true, backup } | { ok: false, code: 'empty' | 'not_json' | 'too_big' }
export function extractBackup(text) {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (!raw) return { ok: false, code: 'empty' }
  const from = raw.indexOf('{')
  const to = raw.lastIndexOf('}')
  if (from < 0 || to < from) return { ok: false, code: 'not_json' }
  const slice = raw.slice(from, to + 1)
  if (slice.length > MAX_BACKUP_CHARS) return { ok: false, code: 'too_big' }
  // Some keyboards turn " into “ ”. Only the double quotes are structural; the v2 checksum (checked by the server)
  // guarantees that this repair can never silently change a name or an amount.
  for (const candidate of [slice, slice.replace(/[“”]/g, '"')]) {
    try {
      const value = JSON.parse(candidate)
      if (value && typeof value === 'object' && !Array.isArray(value)) return { ok: true, backup: value }
    } catch (e) { /* try the next form */ }
  }
  return { ok: false, code: 'not_json' }
}

// Structure check before anything is sent. -> { code } on a problem, or { code: null, customers, entries, version }
export function checkBackupShape(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { code: 'bad_backup' }
  if (!Number.isInteger(b.v) || b.v < 1) return { code: 'bad_backup' }
  if (b.v > CURRENT_VERSION) return { code: 'backup_version' }
  if (!SUPPORTED_APPS.includes(b.app) || !Array.isArray(b.c) || !Array.isArray(b.t)) return { code: 'bad_backup' }
  if (b.c.length > MAX_CUSTOMERS || b.t.length > MAX_ENTRIES) return { code: 'too_big' }
  if (!b.c.length && !b.t.length) return { code: 'backup_empty' }
  return { code: null, customers: b.c.length, entries: b.t.length, version: b.v }
}

// Error code (ours or the server's) -> translation key
const KNOWN = [
  'empty', 'not_json', 'too_big', 'bad_backup', 'bad_customer', 'bad_entry', 'backup_version', 'backup_corrupt',
  'backup_empty', 'confirm_required', 'preview_stale', 'rate_limited', 'seller_only', 'bad_token', 'no_token', 'network'
]
export const backupErrorKey = (code) => (KNOWN.includes(code) ? `p3Err_${code}` : 'p3Err_other')
