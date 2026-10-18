// Backup / restore / export logic — pure functions (no database), so it can be unit-tested without MongoDB.
//
// Formats
//   v1 (older apps): { v:1, app, at, c:[[name, phone]], t:[[customerIndex, type, amount, reason, ms, items?]] }
//   v2 (this release): same rows plus  s = { c, t, g, p }  (counts, total credit, total payments)
//                       and chk = sha256 of JSON.stringify([c, t])  — detects truncated / edited / corrupt text.
// v1 backups are still read (no integrity check is possible for them, the preview says so).
const crypto = require('crypto')
const { BRAND_NAME, isSupportedBackupApp } = require('./brand')
const { parseLines } = require('./items')

const PHONE_RE = /^[6-9]\d{9}$/
const MAX_AMOUNT = 10000000
const REASON_MAX = 60
const NAME_MAX = 60
const MAX_CUSTOMERS = 1000
const MAX_TXNS = 20000
const MIN_DATE_MS = 946684800000 // 2000-01-01
const DAY_MS = 24 * 60 * 60 * 1000
const CURRENT_VERSION = 2
const SUPPORTED_VERSIONS = [1, 2]

const money = (n) => Math.round((Number(n) || 0) * 100) / 100
const str = (v) => (typeof v === 'string' ? v : '')
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

// Error with a machine-readable code; the app shows its own (Hindi/English) text for the code.
class BackupError extends Error {
  constructor(code, status, message) {
    super(message)
    this.name = 'BackupError'
    this.code = code
    this.status = status
  }
}
const MESSAGES = {
  bad_backup: [400, 'यह Bol-khata की backup नहीं लगती।'],
  bad_customer: [400, 'Backup में ग्राहक का नाम सही नहीं है।'],
  bad_entry: [400, 'Backup की कोई entry सही नहीं है।'],
  backup_version: [400, 'यह backup किसी नए version की है, पहले ऐप अपडेट करो।'],
  backup_corrupt: [400, 'Backup अधूरी या बदली हुई है, इसलिए restore नहीं की गई।'],
  backup_empty: [400, 'इस backup में कोई ग्राहक या entry नहीं है।'],
  too_big: [413, 'Backup बहुत बड़ी है।'],
  confirm_required: [400, 'Restore से पहले preview देखकर confirm करना ज़रूरी है।'],
  preview_stale: [409, 'Backup preview के बाद बदल गई है, दोबारा जाँच करो।']
}
const fail = (code) => new BackupError(code, MESSAGES[code][0], MESSAGES[code][1])

// ---------- integrity ----------
const checksum = (c, t) => sha256(JSON.stringify([c, t]))

// ---------- export (backup) ----------
// customers = Customer docs (sorted), txns = Transaction docs of those customers (sorted by date)
function buildBackup(customers, txns, now = new Date()) {
  const index = new Map(customers.map((c, i) => [String(c._id), i]))
  const c = customers.map((x) => [x.name, x.phone || ''])
  const t = txns
    .filter((x) => index.has(String(x.c)))
    .map((x) => [
      index.get(String(x.c)),
      x.t,
      money(x.a),
      x.r || '',
      new Date(x.d).getTime(),
      ...(x.i && x.i.length ? [x.i.map((y) => [y.n, y.q, y.p, y.u || ''])] : [])
    ])
  let g = 0
  let p = 0
  for (const row of t) {
    if (row[1] === 0) g = money(g + row[2])
    else p = money(p + row[2])
  }
  return { v: CURRENT_VERSION, app: BRAND_NAME, at: now.toISOString(), s: { c: c.length, t: t.length, g, p }, chk: checksum(c, t), c, t }
}

// ---------- validate + normalise ----------
// Returns { version, legacy, at, customers:[{name,phone}], txns:[{ci,t,a,r,d,i?}], warnings:{...}, digest }
// Throws BackupError. Nothing here touches the database.
function parseBackup(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail('bad_backup')
  if (!Number.isInteger(body.v) || body.v < 1) throw fail('bad_backup')
  if (body.v > CURRENT_VERSION) throw fail('backup_version')
  if (!isSupportedBackupApp(body.app) || !Array.isArray(body.c) || !Array.isArray(body.t)) throw fail('bad_backup')
  if (body.c.length > MAX_CUSTOMERS || body.t.length > MAX_TXNS) throw fail('too_big')
  if (!body.c.length && !body.t.length) throw fail('backup_empty')

  const legacy = body.v === 1
  if (!legacy) {
    if (typeof body.chk !== 'string' || body.chk !== checksum(body.c, body.t)) throw fail('backup_corrupt')
    const s = body.s
    if (!s || typeof s !== 'object' || s.c !== body.c.length || s.t !== body.t.length) throw fail('backup_corrupt')
  }

  const warnings = { duplicateCustomers: 0, duplicateEntries: 0, phonesDropped: 0, reasonsShortened: 0 }

  // customers (same name twice in one file -> one customer; their entries are combined)
  const customers = []
  const byName = new Map()
  const remap = []
  for (const row of body.c) {
    const name = Array.isArray(row) ? str(row[0]).trim() : ''
    const rawPhone = Array.isArray(row) ? str(row[1]).trim() : ''
    if (!name || name.length > NAME_MAX) throw fail('bad_customer')
    const phone = PHONE_RE.test(rawPhone) ? rawPhone : ''
    if (rawPhone && !phone) warnings.phonesDropped++
    if (byName.has(name)) {
      const at = byName.get(name)
      if (!customers[at].phone && phone) customers[at].phone = phone
      remap.push(at)
      warnings.duplicateCustomers++
    } else {
      byName.set(name, customers.length)
      remap.push(customers.length)
      customers.push({ name, phone })
    }
  }

  // entries
  const now = Date.now() + DAY_MS
  const seen = new Set()
  const txns = []
  for (const row of body.t) {
    if (!Array.isArray(row)) throw fail('bad_entry')
    const [ci, t, a, r, d, rawItems] = row
    const amount = money(a)
    if (
      !Number.isInteger(ci) || ci < 0 || ci >= remap.length ||
      (t !== 0 && t !== 1) ||
      typeof a !== 'number' || !(amount > 0) || amount > MAX_AMOUNT ||
      typeof d !== 'number' || !Number.isFinite(d) || d < MIN_DATE_MS || d > now
    ) throw fail('bad_entry')
    const rawReason = str(r).trim()
    const reason = rawReason.slice(0, REASON_MAX)
    if (reason.length !== rawReason.length) warnings.reasonsShortened++
    let items
    if (rawItems !== undefined) {
      const parsed = t === 0 && Array.isArray(rawItems)
        ? parseLines(rawItems.map((x) => (Array.isArray(x) ? { name: x[0], qty: x[1], rate: x[2], unit: x[3] || undefined } : null)))
        : { error: 'bad' }
      if (parsed.error) throw fail('bad_entry')
      items = parsed.items
    }
    const mapped = remap[ci]
    const ms = Math.trunc(d)
    // The same entry twice in one file (same customer, type, amount and time) is a duplicate, not two payments.
    const key = `${mapped}|${t}|${amount}|${ms}`
    if (seen.has(key)) { warnings.duplicateEntries++; continue }
    seen.add(key)
    txns.push({ ci: mapped, t, a: amount, r: reason, d: ms, ...(items ? { i: items } : {}) })
  }

  let at = null
  if (typeof body.at === 'string') {
    const ms = new Date(body.at).getTime()
    if (Number.isFinite(ms)) at = new Date(ms).toISOString()
  }
  // The digest identifies exactly what will be restored; the confirm step must quote the digest shown in the preview.
  const digest = sha256(JSON.stringify([customers, txns]))
  return { version: body.v, legacy, at, customers, txns, warnings, digest }
}

// ---------- plan ----------
// existing: Map(name -> { hasEntries }) for customers this shop already has.
// Rule (unchanged from earlier versions, and deliberately cautious): a customer who already has any entry is left
// completely alone — we never add to, change or delete a ledger that is already in use. New customers and
// customers with no entries get the entries from the backup.
function planRestore(parsed, existing) {
  const per = parsed.customers.map((c, i) => ({ index: i, name: c.name, entries: 0, given: 0, paid: 0, status: 'new' }))
  for (const t of parsed.txns) {
    const p = per[t.ci]
    p.entries++
    if (t.t === 0) p.given = money(p.given + t.a)
    else p.paid = money(p.paid + t.a)
  }
  const totals = { newCustomers: 0, fillCustomers: 0, skipCustomers: 0, entriesToAdd: 0, entriesToSkip: 0, givenToAdd: 0, paidToAdd: 0 }
  for (const p of per) {
    const have = existing.get(p.name)
    if (!have) p.status = 'new'
    else if (have.hasEntries && p.entries > 0) p.status = 'skip'
    else p.status = p.entries > 0 ? 'fill' : 'same'
    if (p.status === 'new') totals.newCustomers++
    else if (p.status === 'fill') totals.fillCustomers++
    else if (p.status === 'skip') totals.skipCustomers++
    if (p.status === 'skip') totals.entriesToSkip += p.entries
    else {
      totals.entriesToAdd += p.entries
      totals.givenToAdd = money(totals.givenToAdd + p.given)
      totals.paidToAdd = money(totals.paidToAdd + p.paid)
    }
  }
  return { customers: per, totals }
}

const PREVIEW_ROWS = 60
// What the app shows before the shopkeeper confirms.
function describePreview(parsed, plan) {
  let given = 0
  let paid = 0
  let from = null
  let to = null
  for (const t of parsed.txns) {
    if (t.t === 0) given = money(given + t.a)
    else paid = money(paid + t.a)
    if (from === null || t.d < from) from = t.d
    if (to === null || t.d > to) to = t.d
  }
  const rank = { new: 0, fill: 1, skip: 2, same: 3 }
  const list = plan.customers.slice().sort((a, b) => rank[a.status] - rank[b.status] || b.entries - a.entries)
  return {
    ok: true,
    version: parsed.version,
    legacy: parsed.legacy,
    backupAt: parsed.at,
    digest: parsed.digest,
    backup: {
      customers: parsed.customers.length,
      entries: parsed.txns.length,
      given,
      paid,
      from: from === null ? null : new Date(from).toISOString(),
      to: to === null ? null : new Date(to).toISOString()
    },
    plan: plan.totals,
    customers: list.slice(0, PREVIEW_ROWS).map(({ name, status, entries, given: g, paid: p }) => ({ name, status, entries, given: g, paid: p })),
    moreCustomers: Math.max(0, list.length - PREVIEW_ROWS),
    warnings: parsed.warnings
  }
}

// ---------- export (readable copy of everything the user owns) ----------
// customers/txns as stored; returns a plain structure the app turns into CSV.
function buildLedgerExport(customers, txns, { withOwner = false } = {}) {
  const byCustomer = new Map(customers.map((c) => [String(c._id), []]))
  for (const t of txns) {
    const list = byCustomer.get(String(t.c))
    if (list) list.push(t)
  }
  return customers
    .map((c) => {
      const rows = (byCustomer.get(String(c._id)) || []).slice().sort((a, b) => new Date(a.d) - new Date(b.d))
      let given = 0
      let paid = 0
      const transactions = rows.map((t) => {
        if (t.t === 0) given = money(given + t.a)
        else paid = money(paid + t.a)
        return {
          at: new Date(t.d).toISOString(),
          type: t.t === 0 ? 'udhar' : 'payment',
          amount: money(t.a),
          reason: t.r || '',
          ...(t.i && t.i.length ? { items: t.i.map((y) => ({ name: y.n, qty: y.q, rate: y.p, unit: y.u || '' })) } : {})
        }
      })
      return { ...(withOwner ? { owner: String(c.ownerId) } : {}), name: c.name, phone: c.phone || '', given, paid, balance: money(given - paid), transactions }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

module.exports = {
  CURRENT_VERSION, SUPPORTED_VERSIONS, MAX_CUSTOMERS, MAX_TXNS,
  BackupError, checksum, buildBackup, parseBackup, planRestore, describePreview, buildLedgerExport
}
