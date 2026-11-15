const test = require('node:test')
const assert = require('node:assert/strict')
const { reminderText, reminderTexts, REMINDER_TONES } = require('../src/utils/messages')
const { applyPending } = require('../src/services/dataService')
const { planNotifications, normalizeNotify, DEFAULT_NOTIFY } = require('../src/utils/notifyPlan')

const cust = { name: 'Ramesh', balance: 450 }

test('reminder tone: naram text pehle jaisa hi; seedha aur aakhri alag', () => {
  const soft = reminderText('Sharma Store', cust, '', 'hi')
  assert.equal(soft, reminderText('Sharma Store', cust, '', 'hi', 'soft')) // purana tareeka badla nahi
  assert.match(soft, /जब सुविधा हो/)
  const direct = reminderText('Sharma Store', cust, '', 'hi', 'direct')
  const fin = reminderText('Sharma Store', cust, '', 'hi', 'final')
  assert.match(direct, /आज या कल/)
  assert.match(fin, /आख़िरी याद/)
  assert.equal(new Set([soft, direct, fin]).size, 3)
  for (const t of [soft, direct, fin]) { assert.match(t, /₹450/); assert.match(t, /Ramesh/) }
  assert.equal(reminderText('Sharma Store', cust, '', 'hi', 'koi-aur'), soft) // anjaan tone = naram
})

test('reminder tone English me; teeno ek saath; balance na ho to khaali', () => {
  const all = reminderTexts('Sharma Store', cust, '', 'en')
  assert.deepEqual(Object.keys(all), REMINDER_TONES)
  assert.match(all.soft, /Please pay when convenient/)
  assert.match(all.direct, /by today or tomorrow/)
  assert.match(all.final, /^Hello Ramesh,\nFinal reminder/)
  assert.equal(reminderText('S', { name: 'X', balance: 0 }, '', 'en', 'final'), '')
  assert.equal(reminderText('S', null, '', 'en'), '')
})

test('reminder text me UPI link sab tone me jaata hai', () => {
  for (const t of REMINDER_TONES) assert.match(reminderText('Shop', cust, 'shop@upi', 'hi', t), /UPI ID: shop@upi/)
})

test('phone me ruki payment: lastPaidAt aur is hafte ki payment badhti hai, udhar nahi', () => {
  const week = '2026-11-01T18:30:00.000Z'
  const base = {
    customers: [{ id: 'a', name: 'Asha', phone: null, given: 500, paid: 0, balance: 500, count: 1, lastAt: '2026-11-01T10:00:00.000Z', lastPaidAt: null, createdAt: '' }],
    summary: { customers: 1, given: 500, paid: 0, owed: 500, owingCount: 1, weekPaid: 100, weekStart: week }
  }
  const queue = [
    { k: '1', name: 'Asha', type: 'payment', amount: 200, at: '2026-11-05T10:00:00.000Z' },
    { k: '2', name: 'Asha', type: 'udhar', amount: 50, at: '2026-11-06T10:00:00.000Z' },
    { k: '3', name: 'Asha', type: 'payment', amount: 30, at: '2026-10-20T10:00:00.000Z' }, // is hafte se pehle ki
    { k: '4', name: 'Asha', type: 'payment', amount: 999, at: '2026-11-07T10:00:00.000Z', error: 'bad' } // fail wali nahi ginte
  ]
  const r = applyPending(base, queue)
  const a = r.customers[0]
  assert.equal(a.lastPaidAt, '2026-11-05T10:00:00.000Z')
  assert.equal(a.paid, 230)
  assert.equal(r.summary.weekPaid, 300) // 100 server + 200 ruki; 30 purani hafte ki, 999 fail
  assert.equal(r.summary.weekStart, week)
})

test('purana server (weekPaid nahi): summary me weekPaid nahi banta; naye grahak ka lastPaidAt bhi', () => {
  const r = applyPending({ customers: [], summary: { customers: 0, given: 0, paid: 0, owed: 0, owingCount: 0 } }, [
    { k: '1', name: 'Naya', type: 'payment', amount: 40, at: '2026-11-05T10:00:00.000Z' }
  ])
  assert.equal('weekPaid' in r.summary, false)
  assert.equal(r.customers[0].lastPaidAt, '2026-11-05T10:00:00.000Z')
  assert.equal(r.customers[0].localOnly, true)
})

test('notification plan: subah + shaam, aaj ka aankda sirf aaj ke liye, beeta samay chhoot jaata hai', () => {
  const now = new Date(2026, 10, 6, 7, 0).getTime() // subah 7 baje
  const s = { on: true, hour: 20, morningOn: true, morningHour: 8 }
  const plan = planNotifications({ now, settings: s, todoCount: 4 })
  assert.equal(plan.length, 14) // 7 din x 2
  assert.deepEqual([plan[0].slot, plan[0].kind, plan[0].at.getHours()], ['morning', 'morningToday', 8])
  assert.deepEqual([plan[1].slot, plan[1].kind, plan[1].at.getHours()], ['evening', 'eveningToday', 20])
  assert.ok(plan.slice(2).every((p) => p.kind === 'generic' || p.kind === 'morningGeneric'))
  assert.ok(plan.every((p, i) => !i || plan[i - 1].at <= p.at))
  // subah 9 baje: aaj ka subah wala nikal chuka
  const later = planNotifications({ now: new Date(2026, 10, 6, 9, 0).getTime(), settings: s, todoCount: 4 })
  assert.equal(later.length, 13)
  assert.equal(later[0].slot, 'evening')
  // koi baaki nahi to aaj ka subah wala bhi bina aankde ka
  assert.equal(planNotifications({ now, settings: s, todoCount: 0 })[0].kind, 'morningGeneric')
})

test('notification settings: purana { on, hour } chalta hai, galat ghante default par', () => {
  assert.deepEqual(normalizeNotify({ on: true, hour: 21 }), { on: true, hour: 21, morningOn: false, morningHour: 8 })
  assert.deepEqual(normalizeNotify(null), DEFAULT_NOTIFY)
  assert.deepEqual(normalizeNotify({ on: 'yes', hour: 3, morningOn: true, morningHour: 22 }), { on: false, hour: 20, morningOn: true, morningHour: 8 })
  assert.deepEqual(planNotifications({ now: Date.now(), settings: { on: false, morningOn: false } }), [])
  assert.deepEqual(planNotifications({ now: Date.now(), settings: { on: true, hour: 20 } }).map((p) => p.slot).filter((x) => x !== 'evening'), [])
})
