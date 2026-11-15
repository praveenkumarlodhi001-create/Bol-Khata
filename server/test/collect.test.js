// Bina database ke chalne wala test: "Aaj ki vasooli" ke server helper.
const test = require('node:test')
const assert = require('node:assert/strict')
const { istDayKey, istWeekStart, validPromiseDay, validLang, lastPaidOps } = require('../src/collect')

const at = (iso) => new Date(iso).getTime()

test('istDayKey: raat 11 baje UTC = agle din ka IST', () => {
  assert.equal(istDayKey(at('2026-11-05T18:29:00Z')), '2026-11-05')
  assert.equal(istDayKey(at('2026-11-05T18:31:00Z')), '2026-11-06') // 00:01 IST
})

test('istWeekStart: hafta Somvaar 00:00 IST se', () => {
  // 2026-11-06 Shukravaar hai -> Somvaar 2026-11-02 00:00 IST = 2026-11-01T18:30Z
  assert.equal(istWeekStart(at('2026-11-06T06:00:00Z')).toISOString(), '2026-11-01T18:30:00.000Z')
  // Somvaar subah 00:10 IST -> usi din se
  assert.equal(istWeekStart(at('2026-11-01T18:40:00Z')).toISOString(), '2026-11-01T18:30:00.000Z')
  // Itwaar raat -> usi hafte ka Somvaar
  assert.equal(istWeekStart(at('2026-11-08T12:00:00Z')).toISOString(), '2026-11-01T18:30:00.000Z')
  // UTC me abhi Itwaar hai par IST me Somvaar ho chuka (Itwaar 18:45Z = Somvaar 00:15 IST) -> naya hafta
  assert.equal(istWeekStart(at('2026-11-08T18:45:00Z')).toISOString(), '2026-11-08T18:30:00.000Z')
})

test('validPromiseDay: aaj se 1 saal ke andar ka sahi din hi chalta hai', () => {
  const now = at('2026-11-06T06:00:00Z') // 2026-11-06 IST
  assert.deepEqual(validPromiseDay('2026-11-06', now), { ok: true, day: '2026-11-06' })
  assert.equal(validPromiseDay('2026-11-09', now).ok, true)
  assert.equal(validPromiseDay('2027-11-06', now).ok, true) // theek 365 din
  for (const bad of ['2026-11-05', '2027-11-07', '2026-02-31', '2026-13-01', 'kal', '2026-1-5', '', null, undefined, 20261106, { $gt: '' }, ['2026-11-07']]) {
    assert.equal(validPromiseDay(bad, now).ok, false, JSON.stringify(bad))
  }
})

test('validLang: sirf hi / en', () => {
  assert.equal(validLang('hi'), true)
  assert.equal(validLang('en'), true)
  for (const bad of ['fr', '', null, undefined, 1, { $ne: 'x' }]) assert.equal(validLang(bad), false)
})

test('lastPaidOps: sirf purane (undefined) grahak, jinki entries hain', () => {
  const when = new Date('2026-10-30T10:00:00Z')
  const customers = [
    { _id: 'a', count: 3, lastPaidAt: undefined }, // purana, payment mili thi
    { _id: 'b', count: 2, lastPaidAt: undefined }, // purana, kabhi payment nahi
    { _id: 'c', count: 5, lastPaidAt: null }, // naya, kabhi payment nahi — dobara mat chhedo
    { _id: 'd', count: 4, lastPaidAt: new Date() }, // naya
    { _id: 'e', count: 0, lastPaidAt: undefined } // koi entry hi nahi
  ]
  const ops = lastPaidOps(customers, new Map([['a', when]]))
  assert.deepEqual(ops.map((o) => o._id), ['a', 'b'])
  assert.equal(ops[0]._at, when)
  assert.equal(ops[1]._at, null)
  assert.deepEqual(ops[0].updateOne.filter, { _id: 'a', lastPaidAt: { $exists: false } }) // doosre phone ne bhar diya ho to na badle
  assert.deepEqual(lastPaidOps(null, new Map()), [])
})
