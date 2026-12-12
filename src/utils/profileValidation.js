// Pure checks for the Profile screen. They mirror the server rules (server/src/auth.js) so the user is told
// what is wrong before a request is sent. Each returns an i18n key, or null when the value is fine.
export const PHONE_RE = /^[6-9]\d{9}$/

export const digitsOnly = (v, max = 10) => String(v || '').replace(/\D/g, '').slice(0, max)

export function nameIssue(name, current = '') {
  const n = String(name || '').trim()
  if (n.length < 2) return 'nameTooShort'
  if (n.length > 60) return 'nameTooLong'
  if (n === String(current || '').trim()) return 'nameUnchanged'
  return null
}

export function phoneIssue(phone, current = '') {
  const p = String(phone || '')
  if (!PHONE_RE.test(p)) return 'phoneInvalid'
  if (p === String(current || '')) return 'phoneSame'
  return null
}

export function otpIssue(code) {
  return /^\d{6}$/.test(String(code || '')) ? null : 'otpInvalid'
}

// needOld=false is for accounts that signed up with a mobile OTP and never set a password.
export function passwordIssue(oldPw, newPw, confirmPw, needOld = true) {
  if (needOld && !String(oldPw || '')) return 'oldPasswordNeeded'
  const n = String(newPw || '')
  if (n.length < 6 || n.length > 64) return 'passwordLength'
  if (needOld && n === String(oldPw)) return 'passwordSame'
  if (n !== String(confirmPw || '')) return 'passwordMismatch'
  return null
}

// Share of profile items filled in. items: [{ key, done }]
export function completeness(items) {
  const total = items.length
  const done = items.filter((i) => i.done).length
  return { done, total, percent: total ? Math.round((done / total) * 100) : 100, missing: items.filter((i) => !i.done).map((i) => i.key) }
}
