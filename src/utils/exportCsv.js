// Phase 3: "Export my data" — turns the server's export into a CSV the shopkeeper can open in Excel / Google Sheets.
// Pure functions, unit-tested.

const FORMULA = /^[=+\-@\t\r]/ // spreadsheet formula injection: a customer called "=HYPERLINK(…)" must stay text

export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value)
  if (FORMULA.test(s)) s = "'" + s
  if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"'
  return s
}
const num = (n) => String(Math.round((Number(n) || 0) * 100) / 100) // numbers are never prefixed (they may be negative)

// ISO time -> "2026-10-18 19:02" in India time (the app is for Indian shops; makes the file identical on every phone)
export function istStamp(iso) {
  const ms = new Date(iso).getTime()
  return Number.isFinite(ms) ? new Date(ms + 330 * 60000).toISOString().slice(0, 16).replace('T', ' ') : ''
}

const itemsText = (items) =>
  (items || []).map((x) => `${x.name} ${x.qty}${x.unit ? ' ' + x.unit : ''} x ${num(x.rate)}`).join('; ')

export const CSV_HEADER = ['Name', 'Mobile', 'Date (IST)', 'Type', 'Amount', 'Reason', 'Items', 'Balance after entry']

// exp = response of GET /api/export. A shop's file lists its customers; a customer's file lists the shops.
export function ledgerCsv(exp) {
  const people = [
    ...((exp && exp.customers) || []).map((c) => ({ name: c.name, phone: c.phone, rows: c.transactions })),
    ...((exp && exp.accounts) || []).map((a) => ({ name: a.shopName, phone: '', rows: a.transactions }))
  ]
  const lines = [CSV_HEADER.map(csvCell).join(',')]
  for (const p of people) {
    let balance = 0
    for (const t of p.rows || []) {
      balance = Math.round((balance + (t.type === 'udhar' ? t.amount : -t.amount)) * 100) / 100
      lines.push([
        csvCell(p.name), csvCell(p.phone), istStamp(t.at),
        t.type === 'udhar' ? 'Credit given' : 'Payment received',
        num(t.amount), csvCell(t.reason), csvCell(itemsText(t.items)), num(balance)
      ].join(','))
    }
    if (!(p.rows || []).length) lines.push([csvCell(p.name), csvCell(p.phone), '', '', '', '', '', '0'].join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

export const exportCounts = (exp) => ({
  customers: ((exp && exp.customers) || []).length + ((exp && exp.accounts) || []).length,
  entries: [...((exp && exp.customers) || []), ...((exp && exp.accounts) || [])].reduce((s, c) => s + (c.transactions || []).length, 0)
})
