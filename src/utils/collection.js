// "Aaj ki vasooli": roz kin-kin se paisa maangna hai, kisko yaad dila diya, kitne din lagatar (streak).
// Pure functions — koi React / storage nahi, isliye test ho sakte hain. Saare aankde grahak ke asli balance se aate hain.
//
// state = {
//   day, reminded: { [customerId]: true }, snoozed: { [customerId]: 'YYYY-MM-DD' }  (purana "kal" — ab bhi padha jaata hai),
//   streak, lastDay,
//   hist:     { [customerId]: { last: 'YYYY-MM-DD', at: ISO, count, bal } }   kisko kab / kitni baar reminder gaya
//   promises: { [customerId]: 'YYYY-MM-DD' | null }  server tak na pahunchi vaada-tareekh (null = hatani hai)
//   prefs:    { gap }                                  "har N din me ek baar"
// }
// Purane saved state (sirf day/reminded/snoozed/streak/lastDay) bina badlaav ke chalte hain.

export const LATE_DAYS = 7 // itne din se paisa nahi mila aur balance baaki = "der ho gayi"
export const ESCALATE_AFTER = 2 // itne reminder ke baad bhi paisa na aaye = "zyada der"
export const DEFAULT_GAP_DAYS = 3 // settings ka default: ek grahak ko har 3 din me ek baar
export const GAP_CHOICES = [1, 3, 7]
export const MAX_PAYMENT = 10000000
const HIST_KEEP_DAYS = 90

export const emptyState = () => ({ day: null, reminded: {}, snoozed: {}, streak: 0, lastDay: null, hist: {}, promises: {}, prefs: { gap: DEFAULT_GAP_DAYS } })

const pad = (n) => String(n).padStart(2, '0')
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const shiftKey = (ms, days) => { const d = new Date(ms); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime()) }
const midnight = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() }
const keyToMs = (key) => { const [y, m, d] = String(key).split('-').map(Number); return new Date(y, m - 1, d, 12).getTime() }
const validKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(keyToMs(k))
const round2 = (n) => Math.round(n * 100) / 100

/** 'YYYY-MM-DD' me n din jodo (n negative bhi ho sakta hai). */
export const addDays = (key, n) => shiftKey(keyToMs(key), n)

/** Kitne din pehle (calendar din) — aaj = 0. iso na ho ya galat ho to null. */
export function daysSince(iso, now = Date.now()) {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.round((midnight(now) - midnight(t)) / 86400000))
}

/** Do 'YYYY-MM-DD' ke beech ke din (b - a). */
const keyGap = (a, b) => Math.round((keyToMs(b) - keyToMs(a)) / 86400000)

/** Saved state ko sahi shape me lao (kharab / purana state bhi chalta hai). */
function normalize(state) {
  const s = { ...emptyState(), ...(state && typeof state === 'object' ? state : {}) }
  s.reminded = s.reminded && typeof s.reminded === 'object' ? s.reminded : {}
  s.snoozed = s.snoozed && typeof s.snoozed === 'object' ? s.snoozed : {}
  s.hist = s.hist && typeof s.hist === 'object' ? s.hist : {}
  s.promises = s.promises && typeof s.promises === 'object' ? s.promises : {}
  const gap = Number(s.prefs && s.prefs.gap)
  s.prefs = { ...(s.prefs || {}), gap: GAP_CHOICES.includes(gap) ? gap : DEFAULT_GAP_DAYS }
  return s
}

/** Naya din shuru ho to "aaj ke reminders" saaf, purane snooze / bahut purani history hata do. Streak yahan nahi toot-ti (activeStreak dekhta hai). */
export function rollState(state, now = Date.now()) {
  const s = normalize(state)
  const today = dayKey(now)
  const snoozed = {}
  for (const [id, until] of Object.entries(s.snoozed)) if (until > today) snoozed[id] = until
  const hist = {}
  for (const [id, h] of Object.entries(s.hist)) {
    if (h && validKey(h.last) && keyGap(h.last, today) <= HIST_KEEP_DAYS) hist[id] = h
  }
  const promises = {}
  for (const [id, day] of Object.entries(s.promises)) {
    if (day === null || (validKey(day) && keyGap(day, today) <= 60)) promises[id] = day // bahut purane ruke vaade saaf
  }
  if (s.day === today) return { ...s, snoozed, hist, promises }
  return { ...s, day: today, reminded: {}, snoozed, hist, promises }
}

/** Streak jo ab dikhana hai: aaj ya kal reminder bheja ho to chalu, warna 0. */
export function activeStreak(state, now = Date.now()) {
  const s = state || emptyState()
  return s.lastDay === dayKey(now) || s.lastDay === shiftKey(now, -1) ? s.streak || 0 : 0
}

/**
 * Is grahak ko aaj reminder bhej diya (ya bhejne ke liye khola).
 * balance = us samay ka baaki — isse baad me pata chalta hai ki beech me kuch paisa aaya (tab ginti 0 se shuru).
 * Ek din me do baar (WhatsApp + SMS) bhejne par ginti ek hi baar badhti hai.
 */
export function markReminded(state, id, now = Date.now(), balance = null) {
  const s = rollState(state, now)
  const today = dayKey(now)
  const snoozed = { ...s.snoozed }
  delete snoozed[id]
  let streak = s.streak || 0
  if (s.lastDay !== today) streak = s.lastDay === shiftKey(now, -1) ? streak + 1 : 1
  const prev = s.hist[id]
  const sameDay = prev && prev.last === today
  const count = sameDay ? prev.count : (prev ? prev.count : 0) + 1
  const bal = Number.isFinite(Number(balance)) && balance !== null ? round2(Number(balance)) : (prev ? prev.bal : null)
  return {
    ...s,
    reminded: { ...s.reminded, [id]: true },
    snoozed,
    hist: { ...s.hist, [id]: { last: today, at: new Date(now).toISOString(), count, bal } },
    streak,
    lastDay: today
  }
}

/** Purana "kal" button: aaj ki list se hata do, kal wapas dikhega. (Ab UI vaada-tareekh deta hai; ye purane state ke liye rakha hai.) */
export function snoozeToTomorrow(state, id, now = Date.now()) {
  const s = rollState(state, now)
  return { ...s, snoozed: { ...s.snoozed, [id]: shiftKey(now, 1) } }
}

/** Vaada-tareekh phone me rakho (server tak abhi nahi gayi). day = 'YYYY-MM-DD' ya null (hatani hai). */
export function setPendingPromise(state, id, day, now = Date.now()) {
  const s = rollState(state, now)
  return { ...s, promises: { ...s.promises, [id]: day === null ? null : day }, snoozed: Object.fromEntries(Object.entries(s.snoozed).filter(([k]) => k !== id)) }
}

/** Server ne vaada le liya — phone ka pending hata do. */
export function clearPendingPromise(state, id) {
  const s = normalize(state)
  const promises = { ...s.promises }
  delete promises[id]
  return { ...s, promises }
}

/** "Har N din me ek baar" (1 / 3 / 7). */
export function setGap(state, gap, now = Date.now()) {
  const s = rollState(state, now)
  const g = Number(gap)
  return { ...s, prefs: { ...s.prefs, gap: GAP_CHOICES.includes(g) ? g : s.prefs.gap } }
}

/** Vaada chunne ke buttons: aaj / kal / 3 din / 7 din. */
export function promiseOptions(now = Date.now()) {
  return [
    { key: 'today', days: 0, day: dayKey(now) },
    { key: 'tomorrow', days: 1, day: shiftKey(now, 1) },
    { key: 'three', days: 3, day: shiftKey(now, 3) },
    { key: 'week', days: 7, day: shiftKey(now, 7) }
  ]
}
export const MAX_PROMISE_DAYS = 365
/** Stepper (+/-) ke liye: aaj se pehle ya 365 din se aage nahi jaata. */
export function clampPromiseDay(day, now = Date.now()) {
  const today = dayKey(now)
  if (!validKey(day) || day < today) return today
  const max = shiftKey(now, MAX_PROMISE_DAYS)
  return day > max ? max : day
}

/** Kitni baar reminder gaya jab se paisa nahi aaya. Beech me payment aayi (lastPaidAt ya balance ghata) to 0. */
export function remindCountFor(h, c) {
  if (!h || !Number.isFinite(Number(h.count)) || h.count <= 0) return 0
  if (c && c.lastPaidAt && h.at && String(c.lastPaidAt) > String(h.at)) return 0
  if (c && h.bal !== null && h.bal !== undefined && Number(c.balance) < Number(h.bal) - 0.005) return 0
  return h.count
}

/** Reminder ka tone: pehli baar naram, doosri baar seedha, uske baad aakhri yaad. */
export const toneFor = (count) => (count >= 2 ? 'final' : count === 1 ? 'direct' : 'soft')

/**
 * Aaj ki list. Sirf wo grahak jinka asli balance baaki hai (>0) aur jo phone par hi nahi bane (localOnly nahi).
 * "Der" = aakhri PAYMENT (lastPaidAt) se din; purane data me wo na ho to aakhri entry (lastAt) se.
 * Chhupe hue (list me nahi): vaada-tareekh abhi aayi nahi / haal me reminder gaya (gap) / purana "kal".
 * Order: pehle jinko abhi yaad dilana baaki hai — zyada der, der wale, toota vaada, phir badi raqam; reminded sabse neeche.
 * prefs = { gap } — na ho to state.prefs.gap; state bhi na ho to 1 (koi gap nahi).
 */
export function buildCollection(customers, state, now = Date.now(), prefs = null) {
  const s = rollState(state, now)
  const today = dayKey(now)
  const gap = prefs && GAP_CHOICES.includes(Number(prefs.gap)) ? Number(prefs.gap) : state ? s.prefs.gap : 1
  const real = (customers || []).filter((c) => c && !c.localOnly)
  const all = real
    .filter((c) => Number(c.balance) > 0.005)
    .map((c) => {
      const paidAgo = daysSince(c.lastPaidAt, now)
      const days = paidAgo !== null ? paidAgo : daysSince(c.lastAt, now)
      const h = s.hist[c.id]
      const count = remindCountFor(h, c)
      const local = Object.prototype.hasOwnProperty.call(s.promises, c.id) ? s.promises[c.id] : undefined
      const promise = local !== undefined ? local : (validKey(c.promiseAt) ? c.promiseAt : null)
      const reminded = !!s.reminded[c.id]
      return {
        id: c.id, name: c.name, phone: c.phone || null, lang: c.lang || null, balance: Number(c.balance), days,
        daysFrom: paidAgo !== null ? 'paid' : 'entry',
        late: days !== null && days >= LATE_DAYS,
        reminded,
        remindCount: count,
        tone: toneFor(count),
        escalated: count >= ESCALATE_AFTER,
        promise: promise || null,
        promiseState: promise ? (promise > today ? 'future' : promise === today ? 'today' : 'broken') : null,
        promiseSynced: local === undefined,
        snoozed: !!(s.snoozed[c.id] && s.snoozed[c.id] > today),
        cooling: !reminded && !!h && validKey(h.last) && h.last !== today && keyGap(h.last, today) < gap
      }
    })
  const promised = all.filter((i) => i.promiseState === 'future')
  const oldSnoozed = all.filter((i) => i.snoozed && i.promiseState !== 'future')
  const cooling = all.filter((i) => i.cooling && i.promiseState !== 'future' && !i.snoozed)
  const hidden = new Set([...promised, ...oldSnoozed, ...cooling].map((i) => i.id))
  const items = all.filter((i) => !hidden.has(i.id)).sort((a, b) =>
    (a.reminded - b.reminded) || (b.escalated - a.escalated) || (b.late - a.late) ||
    ((b.promiseState === 'broken') - (a.promiseState === 'broken')) || (b.balance - a.balance) || String(a.name).localeCompare(String(b.name)))
  const todo = items.filter((i) => !i.reminded)
  const sum = (arr) => Math.round(arr.reduce((t, i) => t + i.balance, 0) * 100) / 100
  return {
    items,
    totalCount: items.length,
    todoCount: todo.length,
    doneCount: items.length - todo.length,
    totalAmount: sum(items),
    todoAmount: sum(todo),
    snoozedCount: oldSnoozed.length, // purana "kal" (purane state ke liye)
    promisedCount: promised.length,
    coolingCount: cooling.length,
    hiddenCount: hidden.size,
    ledgerCount: real.length, // server par bane hue grahak
    nothingOwed: real.length > 0 && all.length === 0, // sab hisaab barabar
    allDone: items.length > 0 && todo.length === 0,
    streak: activeStreak(s, now)
  }
}

/** "Is hafte ₹X vasool hue, ₹Y baaki": server ke summary se. weekPaid na ho (purana server / fail) to null — line chhupa do. */
export function weeklyLine(summary) {
  if (!summary || typeof summary.weekPaid !== 'number' || !Number.isFinite(summary.weekPaid)) return null
  return { paid: summary.weekPaid, owed: Number(summary.owed) || 0 }
}

/** "Paisa mila" ke jaldi buttons: poora / aadha. Paise wala balance ho to aadha 2 decimal tak. */
export function paymentChoices(balance) {
  const b = round2(Number(balance) || 0)
  if (!(b > 0)) return { full: 0, half: 0 }
  const half = b >= 2 ? Math.ceil(b / 2) : round2(b / 2)
  return { full: b, half: Math.min(half, b) }
}

/**
 * Likhi hui raqam jaanch. -> { ok, amount, over } ya { ok:false, error:'empty'|'bad'|'max' }
 * over = baaki se zyada (rokte nahi, bas pehle poochte hain).
 */
export function checkPayment(input, balance) {
  const raw = String(input === null || input === undefined ? '' : input).replace(/[₹,\s]/g, '')
  if (!raw) return { ok: false, error: 'empty' }
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return { ok: false, error: 'bad' }
  const amount = round2(Number(raw))
  if (!(amount > 0)) return { ok: false, error: 'bad' }
  if (amount > MAX_PAYMENT) return { ok: false, error: 'max' }
  return { ok: true, amount, over: amount > round2(Number(balance) || 0) + 0.005 }
}
