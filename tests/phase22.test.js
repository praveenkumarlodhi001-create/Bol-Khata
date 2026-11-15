const test = require('node:test')
const assert = require('node:assert/strict')
const { PHASE22 } = require('../src/i18n/phase22')
const { parseHindiSpeech } = require('../src/services/parseHindiSpeech')

test('phase22 has matching, non-empty Hindi and English keys', () => {
  assert.deepEqual(Object.keys(PHASE22.hi).sort(), Object.keys(PHASE22.en).sort())
  for (const lang of ['hi', 'en']) for (const [key, value] of Object.entries(PHASE22[lang])) assert.ok(String(value).trim(), `${lang}.${key}`)
})
test('all three spoken guide examples are understood by the real speech parser', () => {
  const cases = [
    ['रामू 250 उधार', 'रामू', 250, 'udhar'],
    ['सीमा ने 500 दिए', 'सीमा', 500, 'payment'],
    ['मोहन को 300 दिए', 'मोहन', 300, 'udhar']
  ]
  for (const [phrase, name, amount, type] of cases) {
    const result = parseHindiSpeech(phrase)
    assert.equal(result.name, name, phrase)
    assert.equal(result.amount, amount, phrase)
    assert.equal(result.type, type, phrase)
    assert.equal(result.warnings.length, 0, phrase)
  }
})
test('demo preview copy is clearly marked and describes no persistence or sending', () => {
  assert.match(PHASE22.hi.demoLabel, /डेमो/)
  assert.match(PHASE22.hi.demoIntro, /सेव|भेजा/)
  assert.match(PHASE22.en.demoLabel, /DEMO/)
  assert.match(PHASE22.en.demoIntro, /saved|sent/)
})

test('checklist ticks only from real account fields', () => {
  const { getGuideChecklistStatus } = require('../src/utils/guide')
  const empty = getGuideChecklistStatus({})
  assert.deepEqual(empty, { customer: false, entry: false, reminder: false, upi: false, backup: false })
  const actual = getGuideChecklistStatus({ customers: [{ id: 'c1' }], summary: { given: 250, paid: 100 }, reminded: true, upiId: 'shop@upi', backupDone: true })
  assert.deepEqual(actual, { customer: true, entry: true, reminder: true, upi: true, backup: true })
})
test('vk_guide malformed, old, and unexpected values safely normalize', () => {
  const { normalizeGuideState } = require('../src/utils/guide')
  assert.deepEqual(normalizeGuideState('{broken'), { checklistHidden: false, coachDone: false, congratsShown: false })
  assert.deepEqual(normalizeGuideState('1'), { checklistHidden: false, coachDone: false, congratsShown: false })
  assert.deepEqual(normalizeGuideState({ checklistHidden: true, coachDone: true, oldField: 'keep', congratsShown: true }), { checklistHidden: true, coachDone: true, oldField: 'keep', congratsShown: true })
})

test('guide state merge preserves coach completion when checklist is dismissed', () => {
 const { normalizeGuideState } = require('../src/utils/guide')
 const old = normalizeGuideState(JSON.stringify({ coachDone: true, congratsShown: true }))
 const next = { ...old, checklistHidden: true }
 assert.equal(next.coachDone, true)
 assert.equal(next.congratsShown, true)
 assert.equal(next.checklistHidden, true)
})

test('all GettingStarted descriptions use dedicated descriptive translation keys', () => {
 const src = require('fs').readFileSync(require('path').join(__dirname, '../src/components/GettingStarted.js'), 'utf8')
 for (const key of ['guideCustomerDesc','guideEntryDesc','guideReminderDesc','guideUpiDesc','guideBackupDesc','buyerGuideStep1Desc','buyerGuideStep2Desc']) assert.ok(src.includes(key), key)
})
