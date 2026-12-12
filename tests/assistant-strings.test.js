const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const ROOT = process.env.BK_ROOT || path.join(__dirname, '..')
const { cleanReply, assistantErrorKey, CHIP_KEYS } = require('../src/services/assistantClient')
const { ASSISTANT_STRINGS } = require('../src/i18n/assistantStrings')
const { DICT } = require('../src/i18n')
const { answerQuestion } = require('../server/src/assistant')

test('cleanReply keeps only plain, well-formed fields', () => {
  const r = cleanReply({ kind: 'answer', text: 'ok', basis: 'b', rows: [{ label: 'A', value: '₹1' }, { label: '', value: 'x' }, null, { label: { x: 1 }, value: 'y' }], options: [{ label: 'L', question: 'Q', customerId: 'c1' }, { label: 'no question' }], verified: true, evil: '<script>' })
  assert.deepEqual(r, { kind: 'answer', text: 'ok', basis: 'b', verified: true, rows: [{ label: 'A', value: '₹1', sub: '' }], options: [{ label: 'L', question: 'Q', customerId: 'c1' }] })
})

test('cleanReply turns garbage into a safe error reply, and unverified is never shown as verified', () => {
  for (const bad of [null, undefined, 5, 'x', {}, { kind: 'hack' }]) {
    const r = cleanReply(bad)
    assert.equal(r.kind, 'error')
    assert.deepEqual(r.rows, [])
    assert.deepEqual(r.options, [])
  }
  assert.equal(cleanReply({ kind: 'unverified', text: 't', verified: true }).verified, false)
})

test('failures map to a plain message key that exists in both languages', () => {
  const cases = [
    [{ network: true }, 'assistantErrorNetwork'],
    [{ status: 429 }, 'assistantErrorRateLimited'],
    [{ status: 401 }, 'assistantErrorSession'],
    [{ code: 'seller_only', status: 403 }, 'assistantErrorSellerOnly'],
    [new Error('The operation was aborted'), 'assistantErrorTimeout'],
    [new Error('boom'), 'assistantErrorGeneric'],
    [null, 'assistantErrorGeneric']
  ]
  for (const [err, key] of cases) {
    assert.equal(assistantErrorKey(err), key)
    assert.ok(ASSISTANT_STRINGS.hi[key] && ASSISTANT_STRINGS.en[key], key)
  }
})

test('Hindi and English have exactly the same Phase 6 keys and placeholders', () => {
  assert.deepEqual(Object.keys(ASSISTANT_STRINGS.hi).sort(), Object.keys(ASSISTANT_STRINGS.en).sort())
  const vars = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join()
  for (const k of Object.keys(ASSISTANT_STRINGS.hi)) {
    assert.ok(String(ASSISTANT_STRINGS.hi[k]).trim() && String(ASSISTANT_STRINGS.en[k]).trim(), k)
    assert.equal(vars(ASSISTANT_STRINGS.hi[k]), vars(ASSISTANT_STRINGS.en[k]), k)
  }
})

test('every translation key used by the assistant screen exists', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/AssistantTab.js'), 'utf8')
  const keys = new Set()
  for (const m of src.matchAll(/\btr\('([A-Za-z0-9_]+)'/g)) keys.add(m[1])
  for (const k of CHIP_KEYS) keys.add('assistantQuestion_' + k)
  const app = fs.readFileSync(path.join(ROOT, 'App.js'), 'utf8')
  assert.ok(app.includes("tr('assistantTabLabel')"))
  keys.add('assistantTabLabel')
  assert.deepEqual([...keys].filter((k) => k !== 'assistantQuestion_' && !(k in DICT.hi && k in DICT.en)), [])
})

test('every suggestion chip is a question the server answers with a real, verified answer', () => {
  const D = 86400000
  const now = Date.UTC(2026, 9, 18, 10, 0)
  const customers = [{ _id: 'a', name: 'Ramesh', given: 900, paid: 100, count: 2 }, { _id: 'b', name: 'Sita', given: 50, paid: 0, count: 1 }]
  const txns = [{ c: 'a', t: 0, a: 900, d: new Date(now - 50 * D) }, { c: 'a', t: 1, a: 100, d: new Date(now - 1000) }, { c: 'b', t: 0, a: 50, d: new Date(now - 1000) }]
  for (const lang of ['hi', 'en']) {
    for (const k of CHIP_KEYS) {
      const q = ASSISTANT_STRINGS[lang]['assistantQuestion_' + k]
      const r = answerQuestion({ question: q, lang, customers, txns, now })
      assert.equal(r.kind, 'answer', `${lang}: ${q} -> ${r.kind} ${r.text}`)
      assert.equal(r.verified, true)
    }
  }
})

test('the server proposes follow-up questions it can itself answer', () => {
  const now = Date.UTC(2026, 9, 18, 10, 0)
  const customers = [{ _id: 'a', name: 'Ramesh Kumar', given: 10, paid: 0, count: 1 }, { _id: 'b', name: 'Ramesh Verma', given: 20, paid: 0, count: 1 }]
  const txns = [{ c: 'a', t: 0, a: 10, d: new Date(now - 1000) }, { c: 'b', t: 0, a: 20, d: new Date(now - 1000) }]
  for (const lang of ['hi', 'en']) {
    for (const q of ['रमेश का बकाया', 'कितनी वसूली हुई?', 'how much collected?', 'what are the dues this month', 'इस महीने सबसे ज़्यादा बकाया किसका है?', 'Mystery question']) {
      const first = answerQuestion({ question: q, lang, customers, txns, now })
      for (const o of first.options || []) {
        const next = answerQuestion({ question: o.question, lang, customers, txns, now, customerId: o.customerId })
        assert.notEqual(next.kind, 'error', `${q} -> ${o.label}`)
        if (first.intent !== 'customer_not_found' && !(first.options.length > 5)) assert.ok(['answer', 'clarify'].includes(next.kind), `${q} -> ${o.label}`)
      }
    }
  }
})
