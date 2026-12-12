// Pure helpers used by statements and receipts. Everything is derived from the real ledger rows, never typed in.
//
// Rows are newest first (the order getHistory returns). `customer.balance` is the current outstanding amount:
// positive = customer owes the shop, negative = customer paid in advance.

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

// How much one entry moves the balance: credit given (+), payment received (−).
export const delta = (t) => (t.type === 'udhar' ? Number(t.amount) || 0 : -(Number(t.amount) || 0))

const timeOf = (t) => new Date(t.at).getTime()

/** Attach `balanceAfter` (balance right after that entry) to every row, working backwards from the current balance. */
export function withRunningBalance(rows, currentBalance) {
  let after = round2(currentBalance)
  return (rows || []).map((t) => {
    const row = { ...t, balanceAfter: after }
    after = round2(after - delta(t))
    return row
  })
}

/** Balance as it stood at time `ts` (ms). rows must come from withRunningBalance (newest first). */
export function balanceAt(rows, ts, currentBalance) {
  if (!rows || !rows.length) return round2(currentBalance)
  for (const t of rows) {
    if (timeOf(t) <= ts) return t.balanceAfter
  }
  const oldest = rows[rows.length - 1]
  return round2(oldest.balanceAfter - delta(oldest)) // before the first loaded entry
}

export const startOfDay = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime() }
export const endOfDay = (ms) => { const d = new Date(ms); d.setHours(23, 59, 59, 999); return d.getTime() }

/** "25/10/2026", "25-10-2026" or "2026-10-25" -> local midnight in ms, or null when it is not a real date. */
export function parseDateInput(text) {
  const s = String(text || '').trim()
  let y; let m; let d
  let hit = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/)
  if (hit) { d = +hit[1]; m = +hit[2]; y = +hit[3] } else {
    hit = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/)
    if (!hit) return null
    y = +hit[1]; m = +hit[2]; d = +hit[3]
  }
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return date.getTime()
}

/**
 * Statement for [from, to] (ms, either may be null = open ended).
 * Returns the entries in range plus opening balance, credit given, payments received and closing balance.
 * opening + given − paid === closing always holds; `consistent` reports it so callers can refuse to share bad numbers.
 */
export function buildStatement(rows, customer, { from = null, to = null } = {}) {
  const all = withRunningBalance(rows || [], customer.balance)
  const lo = from === null ? -Infinity : from
  const hi = to === null ? Infinity : to
  const inRange = all.filter((t) => { const at = timeOf(t); return at >= lo && at <= hi })
  const given = round2(inRange.filter((t) => t.type === 'udhar').reduce((s, t) => s + (Number(t.amount) || 0), 0))
  const paid = round2(inRange.filter((t) => t.type === 'payment').reduce((s, t) => s + (Number(t.amount) || 0), 0))
  const closing = hi === Infinity ? round2(customer.balance) : balanceAt(all, hi, customer.balance)
  const opening = lo === -Infinity
    ? (all.length ? round2(all[all.length - 1].balanceAfter - delta(all[all.length - 1])) : round2(customer.balance))
    : balanceAt(all, lo - 1, customer.balance)
  const consistent = Math.abs(round2(opening + given - paid) - closing) < 0.005
  const truncated = Number(customer.count) > (rows || []).filter((t) => !t.pending).length
  return { rows: inRange, opening, given, paid, closing, consistent, truncated, from, to }
}
