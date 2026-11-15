// Subah / shaam ke notification ka plan — pure function (koi expo-notifications nahi), isliye test ho sakta hai.
// Aane wale 7 din ke liye (slot, samay, kaunsa text) nikalta hai. Asli schedule services/notify.js karta hai.
//
// settings = { on, hour, morningOn, morningHour }   (purana { on, hour } bhi chalta hai: subah band maana jaata hai)
// Aaj ka aankda (kitna udhar gaya / kitne se vasooli baaki) sirf aaj ke notification me jaata hai — aage ke dinon ke
// aankde abhi pata nahi hote, isliye wahan bina aankde ka reminder jaata hai.

export const EVENING_HOURS = [19, 20, 21]
export const MORNING_HOURS = [7, 8, 9, 10]
export const DEFAULT_NOTIFY = { on: false, hour: 20, morningOn: false, morningHour: 8 }
const HORIZON_DAYS = 7

export function normalizeNotify(v) {
  const s = { ...DEFAULT_NOTIFY, ...(v && typeof v === 'object' ? v : {}) }
  return {
    on: s.on === true,
    hour: EVENING_HOURS.includes(Number(s.hour)) ? Number(s.hour) : DEFAULT_NOTIFY.hour,
    morningOn: s.morningOn === true,
    morningHour: MORNING_HOURS.includes(Number(s.morningHour)) ? Number(s.morningHour) : DEFAULT_NOTIFY.morningHour
  }
}

/** -> [{ at: Date, slot: 'morning'|'evening', kind: 'eveningToday'|'generic'|'morningToday'|'morningGeneric' }] samay ke kram me */
export function planNotifications({ now = Date.now(), settings, todoCount = 0 } = {}) {
  const s = normalizeNotify(settings)
  const base = new Date(now)
  const out = []
  for (let i = 0; i < HORIZON_DAYS; i++) {
    if (s.morningOn) {
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, s.morningHour, 0, 0, 0)
      if (at.getTime() > now + 60000) out.push({ at, slot: 'morning', kind: i === 0 && todoCount > 0 ? 'morningToday' : 'morningGeneric' })
    }
    if (s.on) {
      const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, s.hour, 0, 0, 0)
      if (at.getTime() > now + 60000) out.push({ at, slot: 'evening', kind: i === 0 ? 'eveningToday' : 'generic' })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
