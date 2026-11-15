const test = require('node:test')
const assert = require('node:assert/strict')
const { buildCollection, markReminded, snoozeToTomorrow, rollState, activeStreak, daysSince, emptyState, dayKey, LATE_DAYS } = require('../src/utils/collection')
const { DICT } = require('../src/i18n/index')

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime() // local time
const NOW = at(2026, 11, 6)
const iso = (y, m, d) => new Date(y, m - 1, d, 9).toISOString()
const cust = (id, name, balance, lastAt, extra = {}) => ({ id, name, balance, lastAt, phone: '9876543210', ...extra })

test('sirf wo grahak aate hain jinka balance baaki hai aur jo server par hain', () => {
  const list = [cust('a', 'A', 500, iso(2026, 11, 5)), cust('b', 'B', 0, iso(2026, 11, 5)), cust('c', 'C', -50, null),
    cust('d', 'D', 300, iso(2026, 11, 5), { localOnly: true }), null]
  const col = buildCollection(list, emptyState(), NOW)
  assert.deepEqual(col.items.map((i) => i.id), ['a'])
  assert.equal(col.totalAmount, 500)
})

test('order: der wale pehle, phir badi raqam; reminded sabse neeche', () => {
  const list = [cust('small', 'S', 100, iso(2026, 11, 5)), cust('big', 'B', 900, iso(2026, 11, 5)),
    cust('late', 'L', 200, iso(2026, 10, 20)), cust('done', 'D', 5000, iso(2026, 10, 1))]
  const st = markReminded(emptyState(), 'done', NOW)
  assert.deepEqual(buildCollection(list, st, NOW).items.map((i) => i.id), ['late', 'big', 'small', 'done'])
})

test('der ki seema aur din ginti', () => {
  assert.equal(daysSince(iso(2026, 11, 6), NOW), 0)
  assert.equal(daysSince(iso(2026, 11, 3), NOW), 3)
  assert.equal(daysSince(null, NOW), null)
  assert.equal(daysSince('not a date', NOW), null)
  const col = buildCollection([cust('a', 'A', 10, iso(2026, 11, 6 - LATE_DAYS)), cust('b', 'B', 10, iso(2026, 11, 7 - LATE_DAYS))], emptyState(), NOW)
  assert.equal(col.items.find((i) => i.id === 'a').late, true)
  assert.equal(col.items.find((i) => i.id === 'b').late, false)
})

test('yaad dilane par progress badhta hai, sab ho jaye to allDone', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 5)), cust('b', 'B', 50, iso(2026, 11, 5))]
  let st = emptyState()
  let col = buildCollection(list, st, NOW)
  assert.deepEqual([col.todoCount, col.doneCount, col.todoAmount, col.allDone], [2, 0, 150, false])
  st = markReminded(st, 'a', NOW)
  col = buildCollection(list, st, NOW)
  assert.deepEqual([col.todoCount, col.doneCount, col.todoAmount], [1, 1, 50])
  st = markReminded(st, 'b', NOW)
  assert.equal(buildCollection(list, st, NOW).allDone, true)
})

test('snooze: aaj chhupta hai, kal wapas dikhta hai', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 5))]
  const st = snoozeToTomorrow(emptyState(), 'a', NOW)
  const today = buildCollection(list, st, NOW)
  assert.equal(today.totalCount, 0); assert.equal(today.snoozedCount, 1)
  const tomorrow = buildCollection(list, st, at(2026, 11, 7, 8))
  assert.equal(tomorrow.totalCount, 1); assert.equal(tomorrow.snoozedCount, 0)
})

test('naye din reminded saaf ho jaata hai', () => {
  const st = markReminded(emptyState(), 'a', NOW)
  const next = rollState(st, at(2026, 11, 7, 8))
  assert.deepEqual(next.reminded, {})
  assert.equal(next.day, dayKey(at(2026, 11, 7, 8)))
})

test('streak: lagatar din badhta hai, ek din chhootne par toot-ta hai, ek din me do baar nahi badhta', () => {
  let st = markReminded(emptyState(), 'a', at(2026, 11, 4))
  assert.equal(activeStreak(st, at(2026, 11, 4)), 1)
  st = markReminded(st, 'b', at(2026, 11, 4, 18)) // usi din dobara
  assert.equal(st.streak, 1)
  st = markReminded(st, 'a', at(2026, 11, 5))
  st = markReminded(st, 'a', at(2026, 11, 6))
  assert.equal(st.streak, 3)
  assert.equal(activeStreak(st, at(2026, 11, 7)), 3) // kal tak bacha hua (aaj abhi baaki)
  assert.equal(activeStreak(st, at(2026, 11, 8)), 0) // do din chhoota
  st = markReminded(st, 'a', at(2026, 11, 9))
  assert.equal(st.streak, 1)
})

test('markReminded snooze hata deta hai aur purana state bigadta nahi', () => {
  const base = snoozeToTomorrow(emptyState(), 'a', NOW)
  const frozen = JSON.stringify(base)
  const st = markReminded(base, 'a', NOW)
  assert.equal(JSON.stringify(base), frozen)
  assert.equal(st.snoozed.a, undefined)
  assert.equal(st.reminded.a, true)
})

test('kharab / purana saved state se crash nahi', () => {
  assert.doesNotThrow(() => buildCollection([cust('a', 'A', 5, null)], null, NOW))
  assert.doesNotThrow(() => buildCollection(undefined, { reminded: null, snoozed: null }, NOW))
  assert.equal(buildCollection([cust('a', 'A', 5, null)], {}, NOW).items[0].days, null)
})

test('vasooli card ke sab text Hindi aur English dono me hain', () => {
  const keys = ['collectTitle', 'collectSub', 'collectProgress', 'collectRemind', 'collectReminded', 'collectLater', 'collectLaterA11y', 'collectDays', 'collectToday', 'collectLate', 'collectNoPhone', 'collectDone', 'collectStreak', 'collectSeeAll', 'collectShowLess', 'collectSnoozed', 'notifyCollect']
  for (const k of keys) for (const l of ['hi', 'en']) assert.ok(DICT[l][k], `${l}:${k}`)
})

// ===== v1.21.0: sahi der, vaada-tareekh, spam roko, tone, jaldi payment, is hafte ki line =====
const C = require('../src/utils/collection')
const day = (y, m, d) => C.dayKey(at(y, m, d))

test('der: aakhri payment (lastPaidAt) se ginti; na ho to aakhri entry se', () => {
  const list = [
    cust('a', 'A', 100, iso(2026, 11, 5), { lastPaidAt: iso(2026, 10, 20) }), // kal ki entry, par payment 17 din pehle
    cust('b', 'B', 100, iso(2026, 11, 5), { lastPaidAt: null }), // purana data / kabhi payment nahi
    cust('c', 'C', 100, iso(2026, 11, 6), { lastPaidAt: iso(2026, 11, 6) })
  ]
  const col = buildCollection(list, emptyState(), NOW)
  const by = Object.fromEntries(col.items.map((i) => [i.id, i]))
  assert.deepEqual([by.a.days, by.a.daysFrom, by.a.late], [17, 'paid', true])
  assert.deepEqual([by.b.days, by.b.daysFrom, by.b.late], [1, 'entry', false])
  assert.deepEqual([by.c.days, by.c.daysFrom], [0, 'paid'])
})

test('vaada: aage ki tareekh tak list se hat jaata hai, us din wapas, beet jaye to "toota vaada" upar', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 5), { promiseAt: day(2026, 11, 9) }), cust('b', 'B', 900, iso(2026, 11, 5))]
  let col = buildCollection(list, emptyState(), NOW)
  assert.deepEqual(col.items.map((i) => i.id), ['b'])
  assert.equal(col.promisedCount, 1)
  col = buildCollection(list, emptyState(), at(2026, 11, 9, 8)) // vaade ka din
  assert.equal(col.items.find((i) => i.id === 'a').promiseState, 'today')
  col = buildCollection(list, emptyState(), at(2026, 11, 11, 8)) // 2 din upar
  const a = col.items.find((i) => i.id === 'a')
  assert.equal(a.promiseState, 'broken')
  assert.equal(col.items[0].id, 'a') // toota vaada, chhoti raqam hone par bhi, badi raqam se pehle
})

test('vaada: phone me ruka (pending) vaada server ke vaade se upar chalta hai; null = hatana', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 5), { promiseAt: day(2026, 11, 9) })]
  let st = C.setPendingPromise(emptyState(), 'a', null, NOW) // vaada hatana abhi server tak nahi gaya
  assert.equal(buildCollection(list, st, NOW).totalCount, 1)
  st = C.setPendingPromise(emptyState(), 'a', day(2026, 11, 20), NOW)
  assert.equal(buildCollection(list, st, NOW).totalCount, 0)
  st = C.clearPendingPromise(st, 'a') // server ne le liya
  assert.equal(st.promises.a, undefined)
  assert.equal(buildCollection(list, st, NOW).totalCount, 0) // ab server ka vaada (9 Nov) chalta hai
})

test('spam roko: reminder ke baad N din tak list se hat jaata hai', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 1))]
  let st = C.setGap(emptyState(), 3, NOW)
  st = markReminded(st, 'a', at(2026, 11, 6), 100)
  assert.equal(buildCollection(list, st, at(2026, 11, 6)).items[0].reminded, true) // usi din neeche "reminded" dikhta hai
  let col = buildCollection(list, st, at(2026, 11, 7, 8))
  assert.deepEqual([col.totalCount, col.coolingCount], [0, 1])
  assert.equal(buildCollection(list, st, at(2026, 11, 8, 8)).totalCount, 0)
  assert.equal(buildCollection(list, st, at(2026, 11, 9, 8)).totalCount, 1) // 3 din baad wapas
  st = C.setGap(st, 1, NOW) // "roz" chunne par agle din wapas
  assert.equal(buildCollection(list, st, at(2026, 11, 7, 8)).totalCount, 1)
  assert.equal(C.setGap(st, 5, NOW).prefs.gap, 1) // galat value nahi chalti
})

test('2 reminder ke baad bhi paisa na aaye to "zyada der"; ek din me do baar bhejne par ek hi gina jaata hai', () => {
  const list = [cust('a', 'A', 100, iso(2026, 11, 1))]
  let st = C.setGap(emptyState(), 1, NOW)
  st = markReminded(st, 'a', at(2026, 11, 4), 100)
  st = markReminded(st, 'a', at(2026, 11, 4, 18), 100) // WhatsApp ke baad SMS — usi din
  let it = buildCollection(list, st, at(2026, 11, 5)).items[0]
  assert.deepEqual([it.remindCount, it.escalated, it.tone], [1, false, 'direct'])
  st = markReminded(st, 'a', at(2026, 11, 5), 100)
  it = buildCollection(list, st, at(2026, 11, 6)).items[0]
  assert.deepEqual([it.remindCount, it.escalated, it.tone], [2, true, 'final'])
  assert.equal(C.toneFor(0), 'soft')
})

test('beech me paisa aaya (balance ghata ya lastPaidAt naya) to reminder ginti 0 se shuru', () => {
  const base = cust('a', 'A', 100, iso(2026, 11, 1))
  let st = C.setGap(emptyState(), 1, NOW)
  st = markReminded(st, 'a', at(2026, 11, 3), 100)
  st = markReminded(st, 'a', at(2026, 11, 4), 100)
  assert.equal(buildCollection([base], st, at(2026, 11, 5)).items[0].remindCount, 2)
  assert.equal(buildCollection([{ ...base, balance: 60 }], st, at(2026, 11, 5)).items[0].remindCount, 0) // aadha chuka
  assert.equal(buildCollection([{ ...base, lastPaidAt: new Date(2026, 10, 4, 20).toISOString() }], st, at(2026, 11, 5)).items[0].remindCount, 0)
  assert.equal(buildCollection([{ ...base, lastPaidAt: new Date(2026, 10, 2).toISOString() }], st, at(2026, 11, 5)).items[0].remindCount, 2) // reminder se pehle ki payment
})

test('sab hisaab barabar / koi grahak hi nahi / sab chhupe hue', () => {
  assert.equal(buildCollection([cust('a', 'A', 0, null)], emptyState(), NOW).nothingOwed, true)
  assert.equal(buildCollection([], emptyState(), NOW).nothingOwed, false)
  assert.equal(buildCollection([cust('d', 'D', 5, null, { localOnly: true })], emptyState(), NOW).ledgerCount, 0)
  const hidden = buildCollection([cust('a', 'A', 100, iso(2026, 11, 5), { promiseAt: day(2026, 11, 9) })], emptyState(), NOW)
  assert.deepEqual([hidden.nothingOwed, hidden.totalCount, hidden.hiddenCount], [false, 0, 1])
})

test('is hafte ki line sirf tab jab server weekPaid bheje', () => {
  assert.deepEqual(C.weeklyLine({ weekPaid: 1200, owed: 3400 }), { paid: 1200, owed: 3400 })
  assert.deepEqual(C.weeklyLine({ weekPaid: 0, owed: 10 }), { paid: 0, owed: 10 })
  for (const bad of [null, undefined, {}, { weekPaid: null, owed: 5 }, { weekPaid: 'x', owed: 5 }, { weekPaid: NaN }]) assert.equal(C.weeklyLine(bad), null)
})

test('paisa mila: poora / aadha aur raqam ki jaanch', () => {
  assert.deepEqual(C.paymentChoices(500), { full: 500, half: 250 })
  assert.deepEqual(C.paymentChoices(501), { full: 501, half: 251 })
  assert.deepEqual(C.paymentChoices(99.5), { full: 99.5, half: 50 })
  assert.deepEqual(C.paymentChoices(1.5), { full: 1.5, half: 0.75 })
  assert.deepEqual(C.paymentChoices(0), { full: 0, half: 0 })
  assert.deepEqual(C.checkPayment('250', 500), { ok: true, amount: 250, over: false })
  assert.deepEqual(C.checkPayment(' ₹1,250.5 ', 1000), { ok: true, amount: 1250.5, over: true })
  assert.deepEqual(C.checkPayment('500', 500), { ok: true, amount: 500, over: false }) // poora — zyada nahi
  assert.equal(C.checkPayment('', 5).error, 'empty')
  for (const bad of ['abc', '0', '-5', '1.234', '1e3', '12.', '.5']) assert.equal(C.checkPayment(bad, 5).error, 'bad', bad)
  assert.equal(C.checkPayment('10000001', 5).error, 'max')
})

test('vaada chunne ke buttons aur stepper ki seema', () => {
  const o = C.promiseOptions(NOW)
  assert.deepEqual(o.map((x) => x.day), [day(2026, 11, 6), day(2026, 11, 7), day(2026, 11, 9), day(2026, 11, 13)])
  assert.equal(C.clampPromiseDay(day(2026, 11, 1), NOW), day(2026, 11, 6)) // beeta hua -> aaj
  assert.equal(C.clampPromiseDay('kal', NOW), day(2026, 11, 6))
  assert.equal(C.clampPromiseDay(day(2030, 1, 1), NOW), C.addDays(day(2026, 11, 6), C.MAX_PROMISE_DAYS))
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(C.addDays('2026-03-01', -1), '2026-02-28')
})

test('rollState: purani history aur bahut purane ruke vaade saaf, naye bache rehte hain', () => {
  const st = { ...emptyState(), hist: { old: { last: '2026-01-01', count: 3, bal: 5 }, fresh: { last: day(2026, 11, 3), count: 1, bal: 5 } },
    promises: { stale: '2026-08-01', ok: day(2026, 11, 20), clear: null } }
  const r = rollState(st, NOW)
  assert.deepEqual(Object.keys(r.hist), ['fresh'])
  assert.deepEqual(Object.keys(r.promises).sort(), ['clear', 'ok'])
})

test('purana saved state (v1.20.0: sirf day/reminded/snoozed/streak/lastDay) bina badlaav ke chalta hai', () => {
  const old = { day: '2026-11-06', reminded: { a: true }, snoozed: { b: '2026-11-07' }, streak: 3, lastDay: '2026-11-06' }
  const list = [cust('a', 'A', 100, iso(2026, 11, 5)), cust('b', 'B', 50, iso(2026, 11, 5)), cust('c', 'C', 70, iso(2026, 11, 5))]
  const col = buildCollection(list, old, NOW)
  assert.deepEqual(col.items.map((i) => i.id), ['c', 'a'])
  assert.equal(col.snoozedCount, 1)
  assert.equal(col.streak, 3)
  assert.equal(rollState(old, NOW).prefs.gap, C.DEFAULT_GAP_DAYS)
})

test('naye vasooli strings (phase21) Hindi aur English dono me, {param} milte hain', () => {
  const { PHASE21 } = require('../src/i18n/phase21')
  const hi = Object.keys(PHASE21.hi).sort(), en = Object.keys(PHASE21.en).sort()
  assert.deepEqual(hi, en)
  assert.ok(hi.length >= 60)
  for (const k of hi) {
    assert.ok(PHASE21.hi[k] && PHASE21.en[k], k)
    assert.deepEqual((PHASE21.hi[k].match(/\{\w+\}/g) || []).sort(), (PHASE21.en[k].match(/\{\w+\}/g) || []).sort(), k)
  }
  for (const k of ['promise_today', 'promise_tomorrow', 'promise_three', 'promise_week']) for (const l of ['hi', 'en']) assert.ok(DICT[l][k], `${l}:${k}`)
  for (const l of ['hi', 'en']) assert.ok(DICT[l].collectTitle && DICT[l].collectEscalated) // purane + naye dono merge hue
})
