// Phase 6 client helpers (pure, no React): clean up the server's reply and turn failures into message keys.

const KINDS = ['answer', 'clarify', 'refuse', 'empty', 'unverified', 'error']
const str = (v) => (typeof v === 'string' ? v : '')

/** Never trust the shape blindly: the screen only ever renders text, rows and options that are plain strings. */
export function cleanReply(data) {
  const d = data && typeof data === 'object' ? data : {}
  const kind = KINDS.includes(d.kind) ? d.kind : 'error'
  const rows = (Array.isArray(d.rows) ? d.rows : [])
    .filter((r) => r && typeof r === 'object' && str(r.label))
    .slice(0, 12)
    .map((r) => ({ label: str(r.label), value: str(r.value), sub: str(r.sub) }))
  const options = (Array.isArray(d.options) ? d.options : [])
    .filter((o) => o && typeof o === 'object' && str(o.label) && str(o.question))
    .slice(0, 8)
    .map((o) => ({ label: str(o.label), question: str(o.question), customerId: str(o.customerId) || null }))
  return { kind, text: str(d.text), basis: str(d.basis), verified: d.verified !== false && kind !== 'unverified', rows, options }
}

/** ApiError (or anything thrown) -> translation key for a plain message. */
export function assistantErrorKey(e) {
  if (e && e.network) return 'p6Err_network'
  const status = e && e.status
  const code = e && e.code
  if (status === 429 || code === 'rate_limited') return 'p6Err_rate'
  if (status === 401 || code === 'bad_token') return 'p6Err_session'
  if (status === 403 || code === 'seller_only') return 'p6Err_seller'
  if (e && /abort|timeout/i.test(String(e.message || e.name))) return 'p6Err_timeout'
  return 'p6Err_generic'
}

export const CHIP_KEYS = ['top', 'total', 'today', 'given', 'count', 'month', 'inactive']
