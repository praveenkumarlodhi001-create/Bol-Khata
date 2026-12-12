const test = require('node:test')
const assert = require('node:assert/strict')
const { parseHindiSpeech, matchCustomers } = require('../src/services/parseHindiSpeech')
const { draftProblem } = require('../src/services/voiceDraft')
const { withRunningBalance, buildStatement, parseDateInput, delta } = require('../src/utils/ledger')
const { reminderText, statementText, receiptText } = require('../src/utils/messages')
const { statementHtml, receiptHtml } = require('../src/utils/pdf')

// ---------- Phase 1: speech parsing ----------
const speech = [
  ['राम के खाते में 250 रुपये उधार जोड़ो।', 'राम', 250, 'udhar'],
  ['सीता ने सौ रुपये जमा किए', 'सीता', 100, 'payment'],
  ['ढाई सौ रुपये मोहन को उधार', 'मोहन', 250, 'udhar'],
  ['साढ़े तीन सौ रुपये श्याम के खाते में जमा करो', 'श्याम', 350, 'payment'],
  ['डेढ़ हज़ार रुपये गीता ने जमा किए', 'गीता', 1500, 'payment'],
  ['राम को २५० रुपये उधार', 'राम', 250, 'udhar'],
  ['रामू ₹1,250 उधार', 'रामू', 1250, 'udhar'],
  ['राम जी को पाँच सौ रुपये उधार', 'राम', 500, 'udhar'],
  ['राम को 2 किलो आटा 250 रुपये उधार', 'राम', 250, 'udhar'],
  ['राम को 200 रुपये दिए', 'राम', 200, 'udhar'],
  ['राम ने 200 रुपये दिए', 'राम', 200, 'payment'],
  ['राम से 300 लिए', 'राम', 300, 'payment'],
  ['Add 250 credit to Ram', 'Ram', 250, 'udhar'],
  ['Sita paid 100 rupees', 'Sita', 100, 'payment'],
  ['received 100 from Sita', 'Sita', 100, 'payment'],
  ['two hundred and fifty rupees udhar Ramu', 'Ramu', 250, 'udhar'],
  ['gave Ram 200', 'Ram', 200, 'udhar'],
  ['Ram gave 200', 'Ram', 200, 'payment'],
  ['mohan ko 500 udhar', 'Mohan', 500, 'udhar']
]
for (const [text, name, amount, type] of speech) {
  test(`parse: ${text}`, () => {
    const r = parseHindiSpeech(text)
    assert.equal(r.name, name)
    assert.equal(r.amount, amount)
    assert.equal(r.type, type)
  })
}
test('parse: unclear type is never guessed', () => {
  assert.equal(parseHindiSpeech('राम 250').type, null)
  assert.equal(parseHindiSpeech('राम 250 उधार जमा').type, null)
})
test('parse: several amounts are not guessed', () => {
  const r = parseHindiSpeech('राम 100 200')
  assert.equal(r.amount, null)
  assert.ok(r.warnings.includes('multipleAmounts'))
})
test('parse: missing name or amount is reported', () => {
  assert.equal(parseHindiSpeech('250 रुपये उधार').name, null)
  assert.equal(parseHindiSpeech('राम उधार').amount, null)
  assert.equal(parseHindiSpeech('').name, null)
})
test('matchCustomers finds existing customers', () => {
  const list = [{ name: 'राम' }, { name: 'Ramesh' }, { name: 'सीता' }]
  assert.equal(matchCustomers('राम', list)[0].name, 'राम')
  assert.equal(matchCustomers('ramesh', list)[0].name, 'Ramesh')
  assert.equal(matchCustomers('कोई नहीं', list).length, 0)
})

// ---------- Phase 1: confirmation validation ----------
test('draft: needs name, amount, explicit type', () => {
  assert.equal(draftProblem({ name: '', amount: '10', type: 'udhar' }), 'voiceNameInvalid')
  assert.equal(draftProblem({ name: 'राम', amount: '0', type: 'udhar' }), 'voiceAmountInvalid')
  assert.equal(draftProblem({ name: 'राम', amount: '99999999', type: 'udhar' }), 'voiceAmountInvalid')
  assert.equal(draftProblem({ name: 'राम', amount: '10', type: null }), 'voiceTypeRequired')
  assert.equal(draftProblem({ name: 'राम', amount: '1,250', type: 'udhar' }), null)
})
test('draft: a payment is blocked until the shopkeeper confirms money was received', () => {
  assert.equal(draftProblem({ name: 'राम', amount: '100', type: 'payment' }), 'voiceConfirmPayment')
  assert.equal(draftProblem({ name: 'राम', amount: '100', type: 'payment', paymentConfirmed: true }), null)
})

// ---------- Phase 2: ledger-derived statements ----------
// newest first; credit 500 (1 Oct), paid 200 (5 Oct), credit 300 (10 Oct), paid 100 (20 Oct) -> balance 500
const at = (d) => new Date(2026, 9, d, 12, 0, 0).toISOString()
const rows = [
  { id: 'd', type: 'payment', amount: 100, at: at(20) },
  { id: 'c', type: 'udhar', amount: 300, at: at(10) },
  { id: 'b', type: 'payment', amount: 200, at: at(5) },
  { id: 'a', type: 'udhar', amount: 500, at: at(1) }
]
const customer = { name: 'राम', balance: 500, count: 4 }
test('running balance walks back from the real balance', () => {
  const r = withRunningBalance(rows, 500)
  assert.deepEqual(r.map((x) => x.balanceAfter), [500, 600, 300, 500])
  assert.equal(delta(rows[0]), -100)
})
test('statement for a date range: opening + credit - paid = closing', () => {
  const s = buildStatement(rows, customer, { from: new Date(2026, 9, 4).getTime(), to: new Date(2026, 9, 12, 23, 59).getTime() })
  assert.equal(s.opening, 500) // after the 1 Oct credit of 500
  assert.equal(s.given, 300) // 10 Oct credit
  assert.equal(s.paid, 200) // 5 Oct payment
  assert.equal(s.closing, 600) // 500 + 300 - 200
})
test('statement totals always reconcile', () => {
  for (const [from, to] of [[null, null], [new Date(2026, 9, 6).getTime(), null], [null, new Date(2026, 9, 6).getTime()], [new Date(2026, 9, 2).getTime(), new Date(2026, 9, 15).getTime()], [new Date(2026, 9, 25).getTime(), null]]) {
    const s = buildStatement(rows, customer, { from, to })
    assert.ok(s.consistent, JSON.stringify({ from, to, s }))
  }
  const all = buildStatement(rows, customer)
  assert.equal(all.opening, 0)
  assert.equal(all.given, 800)
  assert.equal(all.paid, 300)
  assert.equal(all.closing, 500)
})
test('statement with no entries in range keeps the balance', () => {
  const s = buildStatement(rows, customer, { from: new Date(2026, 9, 25).getTime(), to: null })
  assert.equal(s.rows.length, 0)
  assert.equal(s.opening, 500)
  assert.equal(s.closing, 500)
})
test('date input parsing', () => {
  assert.equal(parseDateInput('25/10/2026'), new Date(2026, 9, 25).getTime())
  assert.equal(parseDateInput('2026-10-25'), new Date(2026, 9, 25).getTime())
  assert.equal(parseDateInput('31/02/2026'), null)
  assert.equal(parseDateInput('abc'), null)
})

// ---------- Phase 2: messages ----------
test('reminder uses the real balance and is only for customers who owe', () => {
  const text = reminderText('मेरी दुकान', { name: 'राम', balance: 500 }, '', 'hi')
  assert.ok(text.includes('राम'))
  assert.ok(text.includes('₹500'))
  assert.ok(text.includes('मेरी दुकान'))
  assert.equal(reminderText('x', { name: 'राम', balance: 0 }, '', 'hi'), '')
  assert.equal(reminderText('x', { name: 'राम', balance: -50 }, '', 'hi'), '')
  assert.ok(reminderText('Shop', { name: 'Ram', balance: 500 }, '', 'en').includes('outstanding balance of ₹500'))
})
test('reminder never claims a payment was received', () => {
  const text = reminderText('दुकान', { name: 'राम', balance: 500 }, 'ram@okaxis', 'hi')
  assert.ok(!/received|मिल गए|जमा हो/.test(text))
  assert.ok(text.includes('ram@okaxis'))
})
test('statement text shows opening, credit, payments and closing', () => {
  const s = buildStatement(rows, customer)
  const t = statementText('दुकान', customer, rows, 'सभी', s, 'hi')
  for (const piece of ['शुरुआती बकाया: ₹0', 'उधार: ₹800', 'चुकाया: ₹300', 'अंतिम बकाया: ₹500']) assert.ok(t.includes(piece), piece)
  const h = statementHtml('दुकान', customer, rows, 'सभी', s, 'hi')
  assert.ok(h.includes('₹800') && h.includes('₹500'))
})
test('receipt text shows the entry and the balance after it', () => {
  const tx = withRunningBalance(rows, 500).find((x) => x.id === 'c')
  const t = receiptText('दुकान', customer, tx, 'hi')
  assert.ok(t.includes('₹300') && t.includes('उधार दिया') && t.includes('₹600'))
  assert.ok(receiptHtml('दुकान', customer, tx, 'en').includes('Receipt'))
})
