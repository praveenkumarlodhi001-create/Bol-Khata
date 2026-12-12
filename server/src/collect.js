// "Aaj ki vasooli" ke server-side chhote helper (koi database nahi — isliye bina MongoDB ke test ho jaate hain).
//   - IST (India) din / hafta ki ginti
//   - vaada-tareekh (promise) aur grahak ki bhasha ki jaanch
//   - purane grahakon ke liye lastPaidAt ek baar bhar dena (migration ke bina)

const IST_OFFSET_MS = 330 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_PROMISE_DAYS = 365
const LANGS = ['hi', 'en']

/** IST ka din 'YYYY-MM-DD'. */
function istDayKey(ms) {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10)
}

/** Is hafte ka Somvaar 00:00 (IST) — Date. Hafta Somvaar se shuru maana gaya hai. */
function istWeekStart(ms) {
  const shifted = new Date(ms + IST_OFFSET_MS)
  const sinceMonday = (shifted.getUTCDay() + 6) % 7
  const midnight = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate())
  return new Date(midnight - sinceMonday * DAY_MS - IST_OFFSET_MS)
}

/** Vaada-tareekh: sahi calendar din, aaj se pehle nahi, 365 din se aage nahi. -> { ok, day } */
function validPromiseDay(value, now = Date.now()) {
  if (typeof value !== 'string' || !DAY_RE.test(value)) return { ok: false }
  const [y, m, d] = value.split('-').map(Number)
  const t = Date.UTC(y, m - 1, d)
  if (new Date(t).toISOString().slice(0, 10) !== value) return { ok: false } // jaise 2026-02-31
  const today = istDayKey(now)
  if (value < today) return { ok: false }
  if (t > Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) + MAX_PROMISE_DAYS * DAY_MS) return { ok: false }
  return { ok: true, day: value }
}

const validLang = (v) => typeof v === 'string' && LANGS.includes(v)

/**
 * Purane grahak (lastPaidAt kabhi bhara nahi gaya) ke liye update ops.
 * maxByCustomer: Map(String(customerId) -> Date) — sirf unke liye jinhone kabhi payment di. Baaki ko null milta hai.
 */
function lastPaidOps(customers, maxByCustomer) {
  return (customers || [])
    .filter((c) => c && c.lastPaidAt === undefined && c.count > 0)
    .map((c) => {
      const at = maxByCustomer.get(String(c._id)) || null
      return { updateOne: { filter: { _id: c._id, lastPaidAt: { $exists: false } }, update: { $set: { lastPaidAt: at } } }, _at: at, _id: c._id }
    })
}

module.exports = { IST_OFFSET_MS, DAY_MS, MAX_PROMISE_DAYS, LANGS, istDayKey, istWeekStart, validPromiseDay, validLang, lastPaidOps }
