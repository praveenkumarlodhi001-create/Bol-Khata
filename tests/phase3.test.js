const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const ROOT = process.env.BK_ROOT || path.join(__dirname, '..') // tests/run.js bundles to a temp folder, so it passes the project root
const { extractBackup, checkBackupShape, backupErrorKey } = require('../src/services/backupFormat')
const { csvCell, istStamp, ledgerCsv, exportCounts, CSV_HEADER } = require('../src/utils/exportCsv')
const { PHASE3 } = require('../src/i18n/phase3')

const good = { v: 2, app: 'Bol-khata', at: '2026-10-18T00:00:00.000Z', s: { c: 1, t: 1, g: 250, p: 0 }, chk: 'x', c: [['Ram', '9876543210']], t: [[0, 0, 250, '', 1767600000000]] }

// ---------- reading pasted backup text ----------
test('backup text is found inside surrounding words', () => {
  const r = extractBackup('Bol-khata backup\n' + JSON.stringify(good) + '\n\nSent from my phone')
  assert.equal(r.ok, true)
  assert.deepEqual(r.backup, good)
})

test('typographic double quotes from some keyboards are repaired', () => {
  const r = extractBackup(JSON.stringify(good).replace(/"/g, (m, i) => (i % 2 ? '”' : '“')))
  // quotes alternate open/close only when every quote is structural, which holds for this sample
  assert.equal(r.ok, true)
  assert.equal(r.backup.c[0][0], 'Ram')
})

test('empty, non-JSON and cut-off text are rejected with a clear code', () => {
  assert.equal(extractBackup('').code, 'empty')
  assert.equal(extractBackup('   ').code, 'empty')
  assert.equal(extractBackup(null).code, 'empty')
  assert.equal(extractBackup('hello world').code, 'not_json')
  assert.equal(extractBackup(JSON.stringify(good).slice(0, 40)).code, 'not_json')
  assert.equal(extractBackup('[1,2,3]').code, 'not_json')
  assert.equal(extractBackup('{' + 'x'.repeat(3 * 1024 * 1024 + 5) + '}').code, 'too_big')
})

test('shape check: supported, old, new, empty and foreign backups', () => {
  assert.deepEqual(checkBackupShape(good), { code: null, customers: 1, entries: 1, version: 2 })
  assert.equal(checkBackupShape({ ...good, v: 1, app: 'V-Khatabook' }).code, null) // older versions stay readable
  assert.equal(checkBackupShape({ ...good, v: 3 }).code, 'backup_version')
  assert.equal(checkBackupShape({ ...good, v: 0 }).code, 'bad_backup')
  assert.equal(checkBackupShape({ ...good, app: 'Other' }).code, 'bad_backup')
  assert.equal(checkBackupShape({ ...good, c: [], t: [] }).code, 'backup_empty')
  assert.equal(checkBackupShape({ ...good, c: 'x' }).code, 'bad_backup')
  assert.equal(checkBackupShape(null).code, 'bad_backup')
  assert.equal(checkBackupShape({ ...good, t: new Array(20001).fill([0, 0, 1, '', 1]) }).code, 'too_big')
})

test('every error code has a message key; unknown codes fall back', () => {
  for (const code of ['empty', 'not_json', 'too_big', 'bad_backup', 'backup_version', 'backup_corrupt', 'backup_empty', 'preview_stale', 'network']) {
    assert.ok(PHASE3.hi[backupErrorKey(code)], code)
    assert.ok(PHASE3.en[backupErrorKey(code)], code)
  }
  assert.equal(backupErrorKey('weird'), 'p3Err_other')
})

// ---------- CSV export ----------
test('csv cells are quoted and spreadsheet formulas are neutralised', () => {
  assert.equal(csvCell('plain'), 'plain')
  assert.equal(csvCell('a,b'), '"a,b"')
  assert.equal(csvCell('say "hi"'), '"say ""hi"""')
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"')
  assert.equal(csvCell('=HYPERLINK("http://x")'), '"\'=HYPERLINK(""http://x"")"')
  assert.equal(csvCell('+91'), "'+91")
  assert.equal(csvCell('@sum'), "'@sum")
  assert.equal(csvCell(null), '')
})

test('dates are written in India time', () => {
  assert.equal(istStamp('2026-01-05T10:00:00.000Z'), '2026-01-05 15:30')
  assert.equal(istStamp('2026-01-05T20:00:00.000Z'), '2026-01-06 01:30') // crosses midnight
  assert.equal(istStamp('nonsense'), '')
})

test('ledger csv: one row per entry with the running balance', () => {
  const exp = {
    customers: [
      { name: 'Ramu', phone: '9876543210', transactions: [
        { at: '2026-01-05T10:00:00.000Z', type: 'udhar', amount: 500, reason: 'doodh, 2L' },
        { at: '2026-01-06T10:00:00.000Z', type: 'payment', amount: 650.5, reason: '' }
      ] },
      { name: 'Sita', phone: '', transactions: [
        { at: '2026-01-07T10:00:00.000Z', type: 'udhar', amount: 99.5, reason: '', items: [{ name: 'Atta', qty: 2, rate: 49.75, unit: 'kg' }] }
      ] },
      { name: 'Empty', phone: '', transactions: [] }
    ],
    accounts: []
  }
  const lines = ledgerCsv(exp).trim().split('\r\n')
  assert.equal(lines[0], CSV_HEADER.join(','))
  assert.equal(lines[1], 'Ramu,9876543210,2026-01-05 15:30,Credit given,500,"doodh, 2L",,500')
  assert.equal(lines[2], 'Ramu,9876543210,2026-01-06 15:30,Payment received,650.5,,,-150.5') // overpaid -> negative, never prefixed
  assert.equal(lines[3], 'Sita,,2026-01-07 15:30,Credit given,99.5,,Atta 2 kg x 49.75,99.5')
  assert.equal(lines[4], 'Empty,,,,,,,0')
  assert.deepEqual(exportCounts(exp), { customers: 3, entries: 3 })
})

test('a customer account export lists the shops', () => {
  const csv = ledgerCsv({ customers: [], accounts: [{ shopName: 'Gupta Store', transactions: [{ at: '2026-01-05T10:00:00.000Z', type: 'udhar', amount: 10, reason: '' }] }] })
  assert.match(csv, /Gupta Store,,2026-01-05 15:30,Credit given,10,,,10/)
})

// ---------- translations ----------
test('Hindi and English have exactly the same Phase 3 keys', () => {
  assert.deepEqual(Object.keys(PHASE3.hi).sort(), Object.keys(PHASE3.en).sort())
  for (const lang of ['hi', 'en']) for (const [k, v] of Object.entries(PHASE3[lang])) assert.ok(String(v).trim(), `${lang}.${k} is empty`)
})

test('every translation key used by the Phase 3 screens exists in both languages', () => {
  const main = fs.readFileSync(path.join(ROOT, 'src/i18n/index.js'), 'utf8')
  const files = ['BackupCard', 'DataSafetyCard', 'DeleteAccountCard'].map((f) => fs.readFileSync(path.join(ROOT, `src/components/${f}.js`), 'utf8'))
  const keys = new Set()
  for (const src of files) for (const m of src.matchAll(/\btr\('([A-Za-z0-9_]+)'/g)) keys.add(m[1])
  // keys picked from a lookup table / list
  for (const k of ['p3StNew', 'p3StFill', 'p3StSkip', 'p3StSame', 'p3Priv1', 'p3Priv2', 'p3Priv3', 'p3Priv4', 'p3Priv5', 'p3Priv6', 'p3Priv7']) keys.add(k)
  const missing = [...keys].filter((k) => !(k in PHASE3.hi && k in PHASE3.en) && !new RegExp(`[{,]\\s*${k}\\s*:`).test(main))
  assert.deepEqual(missing, [])
})

test('placeholders match between Hindi and English', () => {
  const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
  for (const k of Object.keys(PHASE3.hi)) assert.equal(vars(PHASE3.hi[k]), vars(PHASE3.en[k]), k)
})
