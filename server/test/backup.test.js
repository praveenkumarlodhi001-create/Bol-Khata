// Phase 3: backup / restore logic. Pure functions — runs without MongoDB.
const test = require('node:test')
const assert = require('node:assert/strict')
const { buildBackup, parseBackup, planRestore, describePreview, buildLedgerExport, checksum } = require('../src/backup')

const T0 = Date.UTC(2026, 0, 5, 10, 0, 0)
const cust = (id, name, phone = '') => ({ _id: id, name, phone })
const txn = (c, t, a, ms, r = '', i) => ({ c, t, a, d: new Date(ms), r, ...(i ? { i } : {}) })
const sample = () =>
  buildBackup(
    [cust('c1', 'Ramu', '9876543210'), cust('c2', 'Sita')],
    [txn('c1', 0, 500, T0, 'doodh'), txn('c1', 1, 200, T0 + 1000), txn('c2', 0, 99.5, T0 + 2000, '', [{ n: 'Atta', q: 2, p: 49.75, u: 'kg' }])]
  )
const code = (fn) => { try { fn(); return null } catch (e) { return e.code || e.message } }

test('buildBackup writes v2 with counts and a checksum', () => {
  const b = sample()
  assert.equal(b.v, 2)
  assert.equal(b.app, 'Bol-khata')
  assert.deepEqual(b.s, { c: 2, t: 3, g: 599.5, p: 200 })
  assert.equal(b.chk, checksum(b.c, b.t))
  assert.deepEqual(b.t[0], [0, 0, 500, 'doodh', T0])
  assert.deepEqual(b.t[2][5], [['Atta', 2, 49.75, 'kg']])
})

test('a fresh backup survives a JSON round trip and parses', () => {
  const parsed = parseBackup(JSON.parse(JSON.stringify(sample())))
  assert.equal(parsed.legacy, false)
  assert.equal(parsed.customers.length, 2)
  assert.equal(parsed.txns.length, 3)
  assert.equal(parsed.txns[2].i[0].n, 'Atta')
  assert.match(parsed.digest, /^[a-f0-9]{64}$/)
})

test('v1 backups (older apps, either brand name) are still read', () => {
  const v1 = { v: 1, app: 'V-Khatabook', at: '2026-01-01T00:00:00.000Z', c: [['Ram', '']], t: [[0, 0, 250, '', T0]] }
  const p = parseBackup(v1)
  assert.equal(p.legacy, true)
  assert.equal(p.txns[0].a, 250)
  assert.equal(parseBackup({ ...v1, app: 'Bol-khata' }).legacy, true)
})

test('corrupt, edited, truncated or unsupported backups are rejected', () => {
  const b = JSON.parse(JSON.stringify(sample()))
  const edited = JSON.parse(JSON.stringify(b)); edited.t[0][2] = 5000
  assert.equal(code(() => parseBackup(edited)), 'backup_corrupt')
  const cut = JSON.parse(JSON.stringify(b)); cut.t.pop()
  assert.equal(code(() => parseBackup(cut)), 'backup_corrupt')
  const noChk = JSON.parse(JSON.stringify(b)); delete noChk.chk
  assert.equal(code(() => parseBackup(noChk)), 'backup_corrupt')
  const badCounts = JSON.parse(JSON.stringify(b)); badCounts.s.t = 9
  assert.equal(code(() => parseBackup(badCounts)), 'backup_corrupt')
  assert.equal(code(() => parseBackup({ ...b, v: 3 })), 'backup_version')
  assert.equal(code(() => parseBackup({ ...b, app: 'Other' })), 'bad_backup')
  assert.equal(code(() => parseBackup({ hello: 1 })), 'bad_backup')
  assert.equal(code(() => parseBackup(null)), 'bad_backup')
  assert.equal(code(() => parseBackup([])), 'bad_backup')
  assert.equal(code(() => parseBackup({ v: 1, app: 'Bol-khata', c: [], t: [] })), 'backup_empty')
})

test('bad rows are rejected, not silently skipped', () => {
  const base = { v: 1, app: 'Bol-khata', c: [['Ram', '']] }
  const t = (row) => ({ ...base, t: [row] })
  assert.equal(code(() => parseBackup(t([5, 0, 10, '', T0]))), 'bad_entry') // unknown customer
  assert.equal(code(() => parseBackup(t([0, 2, 10, '', T0]))), 'bad_entry') // unknown type
  assert.equal(code(() => parseBackup(t([0, 0, -10, '', T0]))), 'bad_entry')
  assert.equal(code(() => parseBackup(t([0, 0, '10', '', T0]))), 'bad_entry') // amount must be a number
  assert.equal(code(() => parseBackup(t([0, 0, 99999999, '', T0]))), 'bad_entry')
  assert.equal(code(() => parseBackup(t([0, 0, 10, '', 5]))), 'bad_entry') // before year 2000
  assert.equal(code(() => parseBackup(t([0, 0, 10, '', Date.now() + 3 * 86400000]))), 'bad_entry') // future
  assert.equal(code(() => parseBackup(t([0, 1, 10, '', T0, [['x', 1, 1, '']]]))), 'bad_entry') // items on a payment
  assert.equal(code(() => parseBackup(t('nope'))), 'bad_entry')
  assert.equal(code(() => parseBackup({ ...base, c: [[' ', '']], t: [] })), 'bad_customer')
  assert.equal(code(() => parseBackup({ ...base, c: [['x'.repeat(61), '']], t: [] })), 'bad_customer')
  assert.equal(code(() => parseBackup({ v: 1, app: 'Bol-khata', c: new Array(1001).fill(['a', '']), t: [] })), 'too_big')
})

test('duplicate entries and duplicate customers inside one file are merged, with a warning', () => {
  const p = parseBackup({
    v: 1, app: 'Bol-khata',
    c: [['Ram', ''], ['Ram', '9876543210']],
    t: [[0, 0, 100, '', T0], [1, 0, 100, '', T0], [1, 0, 50, '', T0 + 5]]
  })
  assert.equal(p.customers.length, 1)
  assert.equal(p.customers[0].phone, '9876543210')
  assert.equal(p.txns.length, 2)
  assert.equal(p.warnings.duplicateCustomers, 1)
  assert.equal(p.warnings.duplicateEntries, 1)
})

test('invalid phone numbers and long reasons are cleaned and reported', () => {
  const p = parseBackup({ v: 1, app: 'Bol-khata', c: [['Ram', '12345']], t: [[0, 0, 10, 'r'.repeat(80), T0]] })
  assert.equal(p.customers[0].phone, '')
  assert.equal(p.warnings.phonesDropped, 1)
  assert.equal(p.warnings.reasonsShortened, 1)
  assert.equal(p.txns[0].r.length, 60)
})

test('digest changes when the content changes and is stable otherwise', () => {
  const a = parseBackup(JSON.parse(JSON.stringify(sample())))
  const b = parseBackup(JSON.parse(JSON.stringify(sample())))
  assert.equal(a.digest, b.digest)
  const other = parseBackup({ v: 1, app: 'Bol-khata', c: [['Ram', '']], t: [[0, 0, 250, '', T0]] })
  assert.notEqual(a.digest, other.digest)
})

test('plan: customers who already have entries are never touched', () => {
  const parsed = parseBackup(JSON.parse(JSON.stringify(sample())))
  const none = planRestore(parsed, new Map())
  assert.equal(none.totals.newCustomers, 2)
  assert.equal(none.totals.entriesToAdd, 3)
  assert.equal(none.totals.givenToAdd, 599.5)
  assert.equal(none.totals.paidToAdd, 200)

  const used = planRestore(parsed, new Map([['Ramu', { hasEntries: true }], ['Sita', { hasEntries: false }]]))
  assert.equal(used.customers.find((c) => c.name === 'Ramu').status, 'skip')
  assert.equal(used.customers.find((c) => c.name === 'Sita').status, 'fill')
  assert.equal(used.totals.entriesToSkip, 2)
  assert.equal(used.totals.entriesToAdd, 1)
  assert.equal(used.totals.givenToAdd, 99.5)

  const again = planRestore(parsed, new Map([['Ramu', { hasEntries: true }], ['Sita', { hasEntries: true }]]))
  assert.equal(again.totals.entriesToAdd, 0) // restoring the same backup twice adds nothing
  assert.equal(again.totals.entriesToSkip, 3)
})

test('preview describes the backup and what will happen', () => {
  const parsed = parseBackup(JSON.parse(JSON.stringify(sample())))
  const pv = describePreview(parsed, planRestore(parsed, new Map([['Ramu', { hasEntries: true }]])))
  assert.equal(pv.ok, true)
  assert.equal(pv.legacy, false)
  assert.equal(pv.backup.entries, 3)
  assert.equal(pv.backup.given, 599.5)
  assert.equal(pv.backup.from, new Date(T0).toISOString())
  assert.equal(pv.plan.entriesToSkip, 2)
  assert.equal(pv.customers[0].status, 'new') // things that will change are listed first
  assert.equal(pv.digest, parsed.digest)
  assert.equal(pv.moreCustomers, 0)
})

test('ledger export is per customer, in date order, with running totals', () => {
  const rows = buildLedgerExport(
    [cust('c2', 'Sita'), cust('c1', 'Ramu', '9876543210')],
    [txn('c1', 1, 200, T0 + 1000), txn('c1', 0, 500, T0, 'doodh'), txn('c2', 0, 10, T0)]
  )
  assert.deepEqual(rows.map((r) => r.name), ['Ramu', 'Sita'])
  assert.equal(rows[0].balance, 300)
  assert.equal(rows[0].transactions[0].type, 'udhar')
  assert.equal(rows[0].transactions[0].reason, 'doodh')
  assert.equal(rows[0].transactions[1].type, 'payment')
})
