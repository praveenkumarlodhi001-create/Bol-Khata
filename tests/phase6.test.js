const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const ROOT = process.env.BK_ROOT || path.join(__dirname, '..')
const { cleanReply, assistantErrorKey, CHIP_KEYS } = require('../src/services/assistantClient')
const { PHASE6 } = require('../src/i18n/phase6')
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
    [{ network: true }, 'p6Err_network'],
    [{ status: 429 }, 'p6Err_rate'],
    [{ status: 401 }, 'p6Err_session'],
    [{ code: 'seller_only', status: 403 }, 'p6Err_seller'],
    [new Error('The operation was aborted'), 'p6Err_timeout'],
    [new Error('boom'), 'p6Err_generic'],
    [null, 'p6Err_generic']
  ]
  for (const [err, key] of cases) {
    assert.equal(assistantErrorKey(err), key)
    assert.ok(PHASE6.hi[key] && PHASE6.en[key], key)
  }
})

test('Hindi and English have exactly the same Phase 6 keys and placeholders', () => {
  assert.deepEqual(Object.keys(PHASE6.hi).sort(), Object.keys(PHASE6.en).sort())
  const vars = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join()
  for (const k of Object.keys(PHASE6.hi)) {
    assert.ok(String(PHASE6.hi[k]).trim() && String(PHASE6.en[k]).trim(), k)
    assert.equal(vars(PHASE6.hi[k]), vars(PHASE6.en[k]), k)
  }
})

test('every translation key used by the assistant screen exists', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/AssistantTab.js'), 'utf8')
  const keys = new Set()
  for (const m of src.matchAll(/\btr\('([A-Za-z0-9_]+)'/g)) keys.add(m[1])
  for (const k of CHIP_KEYS) keys.add('p6Chip_' + k)
  const app = fs.readFileSync(path.join(ROOT, 'App.js'), 'utf8')
  assert.ok(app.includes("tr('p6Tab')"))
  keys.add('p6Tab')
  assert.deepEqual([...keys].filter((k) => k !== 'p6Chip_' && !(k in PHASE6.hi && k in PHASE6.en)), [])
})

test('every suggestion chip is a question the server answers with a real, verified answer', () => {
  const D = 86400000
  const now = Date.UTC(2026, 9, 18, 10, 0)
  const customers = [{ _id: 'a', name: 'Ramesh', given: 900, paid: 100, count: 2 }, { _id: 'b', name: 'Sita', given: 50, paid: 0, count: 1 }]
  const txns = [{ c: 'a', t: 0, a: 900, d: new Date(now - 50 * D) }, { c: 'a', t: 1, a: 100, d: new Date(now - 1000) }, { c: 'b', t: 0, a: 50, d: new Date(now - 1000) }]
  for (const lang of ['hi', 'en']) {
    for (const k of CHIP_KEYS) {
      const q = PHASE6[lang]['p6Chip_' + k]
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
