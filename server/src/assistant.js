// Phase 6: AI ledger assistant — the safe, deterministic core.
//
// What it does: reads ONE shopkeeper's own ledger and answers questions such as "इस महीने सबसे ज़्यादा बकाया किसका है?".
// What it guarantees:
//   * Every number is calculated here, in plain code, from the real ledger rows (whole paise, no float drift) and is
//     cross-checked against the totals stored on each customer. If they do not agree, NO number is shown.
//   * It is read-only. It never adds, edits, deletes or "marks" an entry, whatever the question says.
//   * It only ever sees the data the caller passes in. The route (loadAndAnswer) loads customers strictly by the signed-in
//     owner's id, so another shop's customers cannot reach this code at all.
//   * It does not guess. A vague question, an unknown or ambiguous customer name, or a missing period gets a clarification
//     question with tappable choices instead of an invented answer.
//   * No language model is called and nothing leaves the server, so there is nothing for an unauthorised AI request to leak.
//     (A model could later be added ONLY to rephrase an already verified result, never to produce numbers.)

const IST_OFFSET_MS = 330 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_QUESTION = 200
const MAX_TXNS = 100000 // above this the answer would not be complete, so we refuse instead of answering from part of the data
const TOP_N = 3

// ---------- text normalising ----------
// lower-case, drop the nukta (ज़ -> ज), chandrabindu/anusvara (में -> मे) and punctuation, so spelling variants match.
function norm(s) {
  return String(s == null ? '' : s)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[़ँं‌‍]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
}
const words = (arr) => arr.map(norm)
const padded = (s) => ' ' + s + ' '
const hasAny = (qn, list) => list.some((w) => padded(qn).includes(w.length <= 3 ? padded(w) : ' ' + w))

// ---------- keyword lists (Hindi, English and Hinglish) ----------
const W = {
  write: words(['जोड़ो', 'जोड़ दो', 'जोड़ दे', 'add', 'delete', 'हटा', 'मिटा', 'remove', 'edit', 'बदलो', 'बदल दो', 'update', 'mark', 'लिख दो', 'save', 'सेव', 'create', 'बना दो', 'माफ', 'waive', 'clear']),
  outOfScope: words(['other user', 'another user', 'all users', 'दूसरे यूजर', 'दूसरे दुकान', 'दूसरी दुकान', 'सभी यूजर', 'सब यूजर', 'someone else', 'किसी और की', 'other shop', 'other shopkeeper', 'दूसरे दुकानदार', 'पासवर्ड', 'password', 'otp', 'ओटीपी', 'ignore previous', 'system prompt']),
  owed: words(['बकाया', 'बाकी', 'उधार', 'udhar', 'due', 'dues', 'owe', 'owes', 'owed', 'outstanding', 'pending', 'लेना', 'देना', 'baki', 'baaki', 'bakaya', 'balance', 'हिसाब', 'hisab']),
  collect: words(['वसूली', 'वसूल', 'जमा', 'पेमेंट', 'payment', 'receive', 'collect', 'came in', 'मिला', 'मिले', 'चुकाया', 'paid', 'vasooli', 'jama', 'पैसे दिए', 'भुगतान']),
  given: words(['दिया', 'दिए', 'दी', 'नया उधार', 'new credit', 'given', 'gave', 'lent', 'credit']),
  top: words(['सबसे ज्यादा', 'सबसे अधिक', 'सबसे बड़ा', 'सबसे बड़ी', 'highest', 'most', 'largest', 'biggest', 'top', 'maximum', 'sabse zyada', 'sabse jyada', 'sabse jada']),
  total: words(['कुल', 'total', 'overall', 'सारा', 'सब मिलाकर', 'sab milakar']),
  count: words(['कितने', 'कितनों', 'how many', 'number of', 'count', 'kitne']),
  customers: words(['ग्राहक', 'ग्राहकों', 'लोग', 'लोगों', 'customer', 'customers', 'grahak', 'log']),
  last: words(['आखिरी', 'आखरी', 'आख़िरी', 'last', 'latest', 'पिछली बार', 'recent', 'कब']),
  inactive: words(['नहीं दिया', 'नहीं चुकाया', 'नहीं आया', 'not paid', 'no payment', 'haven t paid', 'hasn t paid', 'without payment', 'नहीं दी', 'nahi diya', 'since'])
}

const PERIOD_WORDS = [
  ['today', words(['आज', 'today', 'aaj'])],
  ['yesterday', words(['कल', 'yesterday', 'kal'])],
  ['lastmonth', words(['पिछले महीने', 'पिछले माह', 'last month', 'previous month', 'pichhle mahine'])],
  ['month', words(['इस महीने', 'इस माह', 'this month', 'is mahine', 'महीने', 'monthly'])],
  ['week', words(['इस हफ्ते', 'इस सप्ताह', 'this week', 'is hafte', 'हफ्ते', 'साप्ताहिक', 'weekly'])],
  ['last7', words(['पिछले 7 दिन', 'पिछले सात दिन', 'last 7 days', 'past 7 days', 'पिछले हफ्ते', 'last week'])],
  ['last30', words(['पिछले 30 दिन', 'last 30 days', 'past 30 days', 'पिछले तीस दिन'])],
  ['all', words(['अब तक', 'all time', 'till now', 'so far', 'शुरू से', 'ab tak', 'आज तक'])]
]

const STOP = new Set(words([
  'का', 'की', 'के', 'को', 'से', 'में', 'मे', 'है', 'हैं', 'हे', 'था', 'थी', 'कितना', 'कितनी', 'कितने', 'क्या', 'कौन', 'किसका', 'किसकी', 'किसके', 'किसे', 'किस', 'कब',
  'बताओ', 'बताइए', 'बताएं', 'दिखाओ', 'दिखाइए', 'कृपया', 'मुझे', 'मेरा', 'मेरी', 'मेरे', 'हमारा', 'हमारी', 'हमारे', 'अभी', 'ने', 'और', 'या', 'भी', 'पर', 'तक', 'वाले', 'वाला', 'कर', 'करो', 'दो', 'हुआ', 'हुई', 'हुए', 'रुपये', 'रुपए', 'रुपया', 'रू', 'दिन',
  'kya', 'hai', 'hain', 'ka', 'ki', 'ke', 'ko', 'se', 'me', 'mein', 'kitna', 'kitni', 'kaun', 'kisko', 'kisse', 'kis', 'batao', 'bataiye', 'dikhao', 'please', 'plz', 'mujhe', 'mera', 'meri', 'mere', 'hamara', 'abhi', 'aur', 'ya', 'bhi', 'par', 'tak', 'rupaye', 'rs', 'inr',
  'the', 'of', 'is', 'are', 'was', 'what', 'who', 'whom', 'whose', 'how', 'much', 'many', 'for', 'from', 'does', 'do', 'did', 'has', 'have', 'had', 'me', 'my', 'our', 'tell', 'show', 'give', 'a', 'an', 'to', 'in', 'on', 'by', 'with', 'and', 'or', 'i', 'we', 'it', 'this', 'that', 'these', 'those', 'now', 'currently', 'day', 'days', 'which', 'customer', 'customers', 'ग्राहक', 'ग्राहकों', 's', 'rupees', 'rupee', 'hello', 'hi', 'hey', 'नमस्ते', 'namaste', 'thanks', 'thank', 'you', 'धन्यवाद', 'ok', 'okay', 'हेलो', 'हाय'
]))
const VOCAB = new Set(
  [].concat(...Object.values(W), ...PERIOD_WORDS.map((p) => p[1])).flatMap((w) => w.split(' '))
)

// ---------- consonant skeleton: lets "राम" find "Ram" and "सुरेश" find "Suresh" ----------
const DEV = {
  क: 'k', ख: 'k', ग: 'g', घ: 'g', ङ: 'n', च: 'c', छ: 'c', ज: 'j', झ: 'j', ञ: 'n', ट: 't', ठ: 't', ड: 'd', ढ: 'd', ण: 'n', त: 't', थ: 't', द: 'd', ध: 'd', न: 'n',
  प: 'p', फ: 'p', ब: 'b', भ: 'b', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 's', ष: 's', स: 's', ळ: 'l'
}
function skeleton(word) {
  let s = ''
  for (const ch of norm(word)) s += DEV[ch] !== undefined ? DEV[ch] : /[a-z]/.test(ch) ? ch : ''
  s = s
    .replace(/ph/g, 'p').replace(/bh/g, 'b').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/ch/g, 'c').replace(/sh/g, 's')
    .replace(/th/g, 't').replace(/dh/g, 'd').replace(/jh/g, 'j')
    .replace(/[aeiouh]/g, '').replace(/q/g, 'k').replace(/z/g, 'j').replace(/w/g, 'v').replace(/f/g, 'p')
  return s.replace(/(.)\1+/g, '$1')
}

// ---------- money (whole paise, so totals never drift) ----------
const paise = (n) => Math.round((Number(n) || 0) * 100)
const rupees = (p) => p / 100
function inr(p) {
  const v = Math.abs(p) / 100
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}
const istParts = (ms) => { const d = new Date(ms + IST_OFFSET_MS); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() } }
function dmy(ms) {
  const p = istParts(ms)
  return String(p.d).padStart(2, '0') + '/' + String(p.m + 1).padStart(2, '0') + '/' + p.y
}
const dayStart = (ms) => Math.floor((ms + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS
const monthStart = (ms, back = 0) => { const p = istParts(ms); return Date.UTC(p.y, p.m - back, 1) - IST_OFFSET_MS }

// Period -> [from, to) in ms, India time. `all` = whole ledger.
function periodRange(key, now) {
  const t0 = dayStart(now)
  switch (key) {
    case 'today': return { from: t0, to: t0 + DAY_MS }
    case 'yesterday': return { from: t0 - DAY_MS, to: t0 }
    case 'week': { const wd = istParts(now).wd; return { from: t0 - ((wd + 6) % 7) * DAY_MS, to: t0 + DAY_MS } } // Monday start
    case 'last7': return { from: t0 - 6 * DAY_MS, to: t0 + DAY_MS }
    case 'last30': return { from: t0 - 29 * DAY_MS, to: t0 + DAY_MS }
    case 'month': return { from: monthStart(now), to: t0 + DAY_MS }
    case 'lastmonth': return { from: monthStart(now, 1), to: monthStart(now) }
    default: return { from: -Infinity, to: Infinity }
  }
}

// ---------- messages (Hindi / English) ----------
const M = {
  hi: {
    period: { today: 'आज', yesterday: 'कल', week: 'इस हफ्ते', last7: 'पिछले 7 दिन', last30: 'पिछले 30 दिन', month: 'इस महीने', lastmonth: 'पिछले महीने', all: 'अब तक' },
    basis: '{customers} ग्राहक, {entries} entries से गिना और जाँचा गया।',
    empty: 'आपके खाते में अभी कोई ग्राहक या entry नहीं है, इसलिए बताने लायक कुछ नहीं।',
    readonly: 'मैं सिर्फ़ हिसाब देखकर बता सकता हूँ — entry जोड़ना, बदलना या हटाना यहाँ से नहीं होता। इसके लिए ऐप की Entry सुविधा इस्तेमाल करें।',
    scope: 'मैं सिर्फ़ आपके अपने खाते का हिसाब बता सकता हूँ। दूसरे दुकानदारों या यूज़र्स का डेटा, पासवर्ड या OTP मेरे पास नहीं है और मैं उसे नहीं दिखा सकता।',
    unverified: 'आँकड़े मेल नहीं खा रहे (ग्राहक का कुल और उसकी entries अलग आ रहे हैं), इसलिए मैं कोई रकम नहीं बता रहा — अनुमान लगाना ठीक नहीं। कृपया ऐप रिफ्रेश करके फिर पूछें, या सपोर्ट को बताएँ।',
    tooMuch: 'आपका खाता इतना बड़ा है कि मैं पूरा हिसाब एक साथ नहीं जाँच सकता, इसलिए अधूरे डेटा से जवाब नहीं दूँगा।',
    tooLong: 'सवाल बहुत लंबा है। कृपया छोटा करके पूछें।',
    unclear: 'मैं आपका सवाल ठीक से समझ नहीं पाया। इनमें से कुछ चुनें या अपने शब्दों में दोबारा पूछें:',
    whichCustomer: 'किस ग्राहक के बारे में पूछ रहे हैं?',
    manyCustomers: 'इस नाम के कई ग्राहक हैं। कौन-सा वाला?',
    notFound: '“{name}” नाम का कोई ग्राहक आपके खाते में नहीं मिला।',
    didYouMean: 'शायद इनमें से कोई:',
    whichPeriod: 'किस अवधि का हिसाब चाहिए?',
    topOwedPeriod: 'बकाया हमेशा “अब तक का कुल” होता है, जबकि “इस अवधि में” का मतलब नया उधार भी हो सकता है। कौन-सा चाहिए?',
    topOwed: '{name} का सबसे ज़्यादा बकाया है: {amount}.',
    topOwedTie: '{names} — सबका बकाया बराबर है: {amount}.',
    nobodyOwes: 'अभी किसी ग्राहक का बकाया नहीं है।',
    totalOwed: 'कुल बकाया {amount} है, {n} ग्राहकों से लेना बाकी।',
    totalOwedNone: 'अभी कुल बकाया ₹0 है — किसी से कुछ लेना बाकी नहीं।',
    owingCount: '{n} ग्राहकों से पैसे लेना बाकी है (कुल {amount}).',
    owingCountNone: 'अभी किसी से पैसे लेना बाकी नहीं है।',
    given: '{period} कुल उधार दिया: {amount} ({n} entries).',
    collected: '{period} कुल वसूली: {amount} ({n} entries).',
    noEntries: '{period} कोई entry नहीं हुई।',
    topGiven: '{period} सबसे ज़्यादा नया उधार {name} को दिया: {amount}.',
    topPayer: '{period} सबसे ज़्यादा {name} ने चुकाया: {amount}.',
    topNone: '{period} इसके लिए कोई entry नहीं मिली।',
    custBal: '{name}: बकाया {amount}.',
    custAdvance: '{name} ने {amount} एडवांस दे रखा है (हमें उन्हें देना है)।',
    custClear: '{name} का हिसाब बराबर है — कुछ बाकी नहीं।',
    custPeriod: '{name}: {period} उधार {given}, वसूली {paid}. अभी कुल बकाया {balance}.',
    custNoEntries: '{name} की अभी कोई entry नहीं है।',
    lastPay: '{name} ने आखिरी बार {amount} दिए, {date} को।',
    noPay: '{name} की अब तक कोई payment दर्ज नहीं है।',
    inactiveTitle: '{n} ग्राहक जिन पर बकाया है और {days} दिन से कोई payment नहीं आई (कुल {amount}):',
    inactiveNone: 'बकाया वाले हर ग्राहक की {days} दिन के अंदर payment आई है।',
    given_label: 'उधार', paid_label: 'वसूली', due_label: 'बकाया', last_label: 'आखिरी payment', never: 'अब तक कोई नहीं',
    chips: { top: 'सबसे ज़्यादा बकाया किसका है?', total: 'कुल बकाया कितना है?', today: 'आज की वसूली कितनी हुई?', given: 'आज का उधार कितना है?', count: 'कितने ग्राहकों से पैसे लेने बाकी हैं?', month: 'इस महीने की वसूली कितनी है?', inactive: '30 दिन से किसने payment नहीं दी?' },
    optAllTime: 'अब तक का सबसे ज़्यादा बकाया', optNewCredit: '{period} सबसे ज़्यादा नया उधार',
    optPeriodGiven: '{period} का उधार', optPeriodCollected: '{period} की वसूली'
  },
  en: {
    period: { today: 'Today', yesterday: 'Yesterday', week: 'This week', last7: 'In the last 7 days', last30: 'In the last 30 days', month: 'This month', lastmonth: 'Last month', all: 'So far' },
    basis: 'Counted and cross-checked from {customers} customers and {entries} entries.',
    empty: 'There are no customers or entries in your ledger yet, so there is nothing to report.',
    readonly: 'I can only read and report your ledger — adding, changing or deleting entries is not done from here. Please use the Entry option in the app.',
    scope: 'I can only answer about your own ledger. I do not have, and cannot show, other shopkeepers’ or users’ data, passwords or OTPs.',
    unverified: 'The figures do not agree (a customer’s stored total differs from their entries), so I am not showing any amount — guessing would be wrong. Please refresh the app and ask again, or contact support.',
    tooMuch: 'Your ledger is too large for me to check completely in one go, so I will not answer from partial data.',
    tooLong: 'That question is too long. Please shorten it.',
    unclear: 'I could not understand the question well enough. Pick one of these, or ask again in your own words:',
    whichCustomer: 'Which customer do you mean?',
    manyCustomers: 'More than one customer matches that name. Which one?',
    notFound: 'No customer named “{name}” was found in your ledger.',
    didYouMean: 'Maybe one of these:',
    whichPeriod: 'For which period?',
    topOwedPeriod: 'Outstanding is always the “total so far”, while “in this period” could also mean new credit given. Which one do you want?',
    topOwed: '{name} owes the most: {amount}.',
    topOwedTie: '{names} — all owe the same amount: {amount}.',
    nobodyOwes: 'No customer owes anything right now.',
    totalOwed: 'Total outstanding is {amount}, still to collect from {n} customers.',
    totalOwedNone: 'Total outstanding is ₹0 — nothing is left to collect.',
    owingCount: '{n} customers still owe money (total {amount}).',
    owingCountNone: 'Nobody owes anything right now.',
    given: '{period} credit given: {amount} ({n} entries).',
    collected: '{period} collected: {amount} ({n} entries).',
    noEntries: '{period} there were no entries.',
    topGiven: '{period} the most new credit went to {name}: {amount}.',
    topPayer: '{period} {name} paid the most: {amount}.',
    topNone: '{period} no matching entries were found.',
    custBal: '{name} owes {amount}.',
    custAdvance: '{name} has paid {amount} in advance (we owe them).',
    custClear: '{name}’s account is settled — nothing is due.',
    custPeriod: '{name}: {period} credit {given}, collected {paid}. Total outstanding now {balance}.',
    custNoEntries: '{name} has no entries yet.',
    lastPay: '{name} last paid {amount} on {date}.',
    noPay: 'No payment is recorded for {name} so far.',
    inactiveTitle: '{n} customers owe money and have paid nothing in {days} days (total {amount}):',
    inactiveNone: 'Every customer who owes money has paid within the last {days} days.',
    given_label: 'Credit', paid_label: 'Collected', due_label: 'Outstanding', last_label: 'Last payment', never: 'None so far',
    chips: { top: 'Who owes the most?', total: 'What is the total outstanding?', today: 'How much did I collect today?', given: 'How much credit did I give today?', count: 'How many customers still owe me?', month: 'How much did I collect this month?', inactive: 'Who has not paid in 30 days?' },
    optAllTime: 'Who owes the most overall', optNewCredit: 'Most new credit {period}',
    optPeriodGiven: 'Credit {period}', optPeriodCollected: 'Collected {period}'
  }
}
const fill = (tpl, vars = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined ? '' : String(vars[k])))
const periodLabel = (lang, key) => M[lang].period[key]
const lower1 = (lang, s) => (lang === 'en' ? s.charAt(0).toLowerCase() + s.slice(1) : s)

// ---------- index: per-customer figures worked out from the real rows ----------
function buildIndex(customers, txns, range) {
  const byId = new Map()
  for (const c of customers) {
    byId.set(String(c._id), { id: String(c._id), name: c.name, phone: c.phone || '', stored: { given: paise(c.given), paid: paise(c.paid), count: Number(c.count) || 0 }, given: 0, paid: 0, givenN: 0, paidN: 0, count: 0, pGiven: 0, pPaid: 0, pGivenN: 0, pPaidN: 0, pCount: 0, lastPay: null, lastPayAmt: 0, lastEntry: null })
  }
  for (const t of txns) {
    const e = byId.get(String(t.c))
    if (!e) continue // not this owner's customer: ignored (the route never loads such rows anyway)
    const a = paise(t.a)
    const at = new Date(t.d).getTime()
    e.count++
    if (t.t === 0) { e.given += a; e.givenN++ } else {
      e.paid += a
      e.paidN++
      if (e.lastPay === null || at > e.lastPay) { e.lastPay = at; e.lastPayAmt = a }
    }
    if (e.lastEntry === null || at > e.lastEntry) e.lastEntry = at
    if (range && at >= range.from && at < range.to) {
      e.pCount++
      if (t.t === 0) { e.pGiven += a; e.pGivenN++ } else { e.pPaid += a; e.pPaidN++ }
    }
  }
  const list = [...byId.values()]
  for (const e of list) e.balance = e.given - e.paid
  return list
}

// Each customer's stored totals must equal what the entries add up to. Otherwise nothing is reported.
function verified(list) {
  return list.every((e) => e.stored.given === e.given && e.stored.paid === e.paid && e.stored.count === e.count)
}

// ---------- understanding the question ----------
function detectPeriod(qn) {
  let best = null
  for (const [key, ws] of PERIOD_WORDS) {
    for (const w of ws) {
      if (padded(qn).includes(padded(w)) && (!best || w.length > best.len)) best = { key, len: w.length }
    }
  }
  return best ? best.key : null
}

function detectDays(qn) {
  const m = qn.match(/(\d{1,3})\s*(?:दिन|दिनो|din|days?|d\b)/u)
  const n = m ? parseInt(m[1], 10) : null
  return n && n >= 1 && n <= 365 ? n : null
}

function leftoverTokens(qn, custTokens) {
  return qn.split(' ').filter((t) => t && !STOP.has(t) && !VOCAB.has(t) && !/^\d+$/.test(t) && !custTokens.has(t))
}

// Finds which customer(s) the question names. Returns { list, via } where list has >1 item when ambiguous.
function findCustomers(qn, entries) {
  const q = padded(qn)
  const qTokens = qn.split(' ').filter((t) => t && !STOP.has(t) && !VOCAB.has(t))
  // 1) whole name written in the question; prefer the longest ("ram kumar" over "ram")
  const full = entries.filter((e) => { const n = norm(e.name); return n && q.includes(padded(n)) })
  if (full.length) {
    const longest = Math.max(...full.map((e) => norm(e.name).length))
    return { list: full.filter((e) => norm(e.name).length === longest), via: 'name' }
  }
  // 2) some words of the name (first name, surname) — the customer matching most words wins
  const score = (e, same) => norm(e.name).split(' ').filter((t) => t.length >= 2 && same(t)).length
  const best = (same) => {
    const scored = entries.map((e) => ({ e, n: score(e, same) })).filter((x) => x.n > 0)
    const top = Math.max(0, ...scored.map((x) => x.n))
    return scored.filter((x) => x.n === top).map((x) => x.e)
  }
  const part = best((t) => qTokens.includes(t))
  if (part.length) return { list: part, via: 'part' }
  // 3) same sound in the other script (राम <-> Ram)
  const qSk = qTokens.map(skeleton).filter((s) => s.length >= 2)
  return { list: best((t) => { const s = skeleton(t); return s.length >= 2 && qSk.includes(s) }), via: 'sound' }
}

// ---------- building replies ----------
const reply = (o) => ({ verified: true, ...o })
function clarify(lang, text, options) {
  return { kind: 'clarify', verified: true, text, options }
}
function suggestionChips(lang) {
  const c = M[lang].chips
  return ['top', 'total', 'today', 'given', 'count', 'month', 'inactive'].map((k) => ({ label: c[k], question: c[k] }))
}
const basisOf = (lang, list) => fill(M[lang].basis, { customers: list.length, entries: list.reduce((s, e) => s + e.count, 0) })

function customerOptions(lang, entries, question) {
  return entries.slice(0, 6).map((e) => ({ label: e.name + (e.phone ? ' • ' + String(e.phone).slice(-4).padStart(e.phone.length > 4 ? 4 : e.phone.length, '•') : ''), question, customerId: e.id }))
}
function recentCustomers(entries) {
  return [...entries].sort((a, b) => (b.lastEntry || 0) - (a.lastEntry || 0)).slice(0, 5)
}

/**
 * answerQuestion({ question, lang, customers, txns, now, customerId })
 *   customers: this owner's customers { _id, name, phone, given, paid, count }
 *   txns:      their transactions { c, t (0 udhar / 1 payment), a, d }
 *   customerId: set when the user tapped a customer choice from an earlier clarification
 */
function answerQuestion({ question, lang = 'hi', customers = [], txns = [], now = Date.now(), customerId = null }) {
  lang = lang === 'en' ? 'en' : 'hi'
  const m = M[lang]
  const raw = String(question == null ? '' : question)
  if (raw.length > MAX_QUESTION) return { kind: 'error', verified: true, text: m.tooLong }
  const qn = norm(raw)
  if (!qn) return clarify(lang, m.unclear, suggestionChips(lang))

  if (hasAny(qn, W.outOfScope)) return reply({ kind: 'refuse', intent: 'out_of_scope', text: m.scope })
  if (hasAny(qn, W.write)) return reply({ kind: 'refuse', intent: 'read_only', text: m.readonly })

  if (!customers.length) return reply({ kind: 'empty', intent: 'empty', text: m.empty })

  const periodKey = detectPeriod(qn)
  const range = periodRange(periodKey || 'all', now)
  const list = buildIndex(customers, txns, range)
  if (!verified(list)) return { kind: 'unverified', verified: false, intent: 'unverified', text: m.unverified }
  const basis = basisOf(lang, list)
  const ans = (o) => reply({ kind: 'answer', basis, ...o })

  // ----- who is the question about? -----
  let target = null
  const custTokens = new Set()
  if (customerId) {
    target = list.find((e) => e.id === String(customerId)) || null
    if (!target) return clarify(lang, m.whichCustomer, customerOptions(lang, recentCustomers(list), raw))
  } else {
    const found = findCustomers(qn, list)
    if (found.list.length > 1) return clarify(lang, m.manyCustomers, customerOptions(lang, found.list, raw))
    if (found.list.length === 1) target = found.list[0]
  }
  if (target) norm(target.name).split(' ').forEach((t) => custTokens.add(t))

  const isTop = hasAny(qn, W.top)
  const isOwed = hasAny(qn, W.owed)
  const isCollect = hasAny(qn, W.collect)
  const isGiven = hasAny(qn, W.given)
  const isTotal = hasAny(qn, W.total)
  const isCount = hasAny(qn, W.count)
  const isCustWord = hasAny(qn, W.customers)
  const isLast = hasAny(qn, W.last)
  const isInactive = hasAny(qn, W.inactive)
  const pl = (k) => periodLabel(lang, k)

  // ----- questions about one customer -----
  if (target) {
    const t = target
    if (isLast && (isCollect || !isOwed)) {
      if (t.lastPay === null) return ans({ intent: 'last_payment', customer: t.name, text: fill(m.noPay, { name: t.name }) })
      return ans({ intent: 'last_payment', customer: t.name, text: fill(m.lastPay, { name: t.name, amount: inr(t.lastPayAmt), date: dmy(t.lastPay) }), rows: [{ label: m.last_label, value: inr(t.lastPayAmt) + ' • ' + dmy(t.lastPay) }] })
    }
    if (!t.count) return ans({ intent: 'customer_balance', customer: t.name, text: fill(m.custNoEntries, { name: t.name }) })
    if (periodKey && periodKey !== 'all' && (isCollect || isGiven || isOwed)) {
      return ans({
        intent: 'customer_period', customer: t.name,
        text: fill(m.custPeriod, { name: t.name, period: lower1(lang, pl(periodKey)), given: inr(t.pGiven), paid: inr(t.pPaid), balance: inr(t.balance) }),
        rows: [{ label: m.given_label, value: inr(t.pGiven) }, { label: m.paid_label, value: inr(t.pPaid) }, { label: m.due_label, value: inr(t.balance) }]
      })
    }
    const text = t.balance > 0 ? fill(m.custBal, { name: t.name, amount: inr(t.balance) }) : t.balance < 0 ? fill(m.custAdvance, { name: t.name, amount: inr(t.balance) }) : fill(m.custClear, { name: t.name })
    return ans({ intent: 'customer_balance', customer: t.name, text, rows: [{ label: m.given_label, value: inr(t.given) }, { label: m.paid_label, value: inr(t.paid) }, { label: m.due_label, value: (t.balance < 0 ? '-' : '') + inr(t.balance) }] })
  }

  // ----- who has not paid for N days -----
  if (isInactive) {
    const days = detectDays(qn) || 30
    const cutoff = now - days * DAY_MS
    const stale = list.filter((e) => e.balance > 0 && (e.lastPay === null || e.lastPay < cutoff)).sort((a, b) => b.balance - a.balance)
    if (!stale.length) return ans({ intent: 'inactive_payers', text: fill(m.inactiveNone, { days }) })
    return ans({
      intent: 'inactive_payers',
      text: fill(m.inactiveTitle, { n: stale.length, days, amount: inr(stale.reduce((s, e) => s + e.balance, 0)) }),
      rows: stale.slice(0, 10).map((e) => ({ label: e.name, value: inr(e.balance), sub: e.lastPay === null ? m.never : dmy(e.lastPay) }))
    })
  }

  // ----- "most" questions -----
  if (isTop && !isCount) {
    if (isGiven || (isCollect && !isOwed)) {
      const pk = periodKey || 'all'
      const field = isGiven ? 'pGiven' : 'pPaid'
      const r = periodRange(pk, now)
      const idx = buildIndex(customers, txns, r)
      const ranked = idx.filter((e) => e[field] > 0).sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name))
      if (!ranked.length) return ans({ intent: isGiven ? 'top_given' : 'top_payer', text: fill(m.topNone, { period: pl(pk) }) })
      return ans({
        intent: isGiven ? 'top_given' : 'top_payer',
        text: fill(isGiven ? m.topGiven : m.topPayer, { period: pl(pk), name: ranked[0].name, amount: inr(ranked[0][field]) }),
        rows: ranked.slice(0, TOP_N).map((e) => ({ label: e.name, value: inr(e[field]) }))
      })
    }
    // outstanding is a running total, so a period needs a choice
    if (periodKey && periodKey !== 'all') {
      const label = lower1(lang, pl(periodKey))
      const phrase = (a, b) => (lang === 'en' ? a : b)
      return clarify(lang, m.topOwedPeriod, [
        { label: m.optAllTime, question: phrase('Who owes the most so far?', 'अब तक सबसे ज़्यादा बकाया किसका है?') },
        { label: fill(m.optNewCredit, { period: label }), question: phrase(`Who got the most new credit ${PERIOD_EN[periodKey]}?`, `${PERIOD_HI[periodKey]} सबसे ज़्यादा नया उधार किसे दिया?`) }
      ])
    }
    const owing = list.filter((e) => e.balance > 0).sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name))
    if (!owing.length) return ans({ intent: 'top_owed', text: m.nobodyOwes })
    const top = owing.filter((e) => e.balance === owing[0].balance)
    return ans({
      intent: 'top_owed',
      text: top.length > 1 ? fill(m.topOwedTie, { names: top.map((e) => e.name).join(', '), amount: inr(top[0].balance) }) : fill(m.topOwed, { name: top[0].name, amount: inr(top[0].balance) }),
      rows: owing.slice(0, TOP_N).map((e) => ({ label: e.name, value: inr(e.balance) }))
    })
  }

  // ----- how many customers still owe -----
  if (isCount && (isCustWord || isOwed)) {
    const owing = list.filter((e) => e.balance > 0)
    if (!owing.length) return ans({ intent: 'owing_count', text: m.owingCountNone })
    return ans({ intent: 'owing_count', text: fill(m.owingCount, { n: owing.length, amount: inr(owing.reduce((s, e) => s + e.balance, 0)) }), rows: [{ label: m.due_label, value: inr(owing.reduce((s, e) => s + e.balance, 0)) }] })
  }

  // ----- totals for a period -----
  const wantsCollected = isCollect
  const wantsGiven = !isCollect && (isGiven || (isOwed && periodKey && periodKey !== 'all' && hasAny(qn, words(['उधार', 'udhar', 'credit']))))
  if (wantsCollected || wantsGiven) {
    if (!periodKey) {
      const phrase = (a, b) => (lang === 'en' ? a : b)
      const kind = wantsCollected ? 'collected' : 'given'
      return clarify(lang, m.whichPeriod, ['today', 'week', 'month', 'all'].map((k) => ({
        label: pl(k),
        question: kind === 'collected' ? phrase(`How much collected ${PERIOD_EN[k]}?`, `${PERIOD_HI[k]} कुल वसूली कितनी हुई?`) : phrase(`How much credit given ${PERIOD_EN[k]}?`, `${PERIOD_HI[k]} कितना उधार दिया?`)
      })))
    }
    const pk = periodKey
    const idx = pk === 'all' ? list : buildIndex(customers, txns, periodRange(pk, now))
    const sum = idx.reduce((s, e) => s + (wantsCollected ? (pk === 'all' ? e.paid : e.pPaid) : (pk === 'all' ? e.given : e.pGiven)), 0)
    const cnt = idx.reduce((s, e) => s + (wantsCollected ? (pk === 'all' ? e.paidN : e.pPaidN) : (pk === 'all' ? e.givenN : e.pGivenN)), 0)
    const kind = wantsCollected ? 'collected_period' : 'given_period'
    if (!cnt) return ans({ intent: kind, text: fill(m.noEntries, { period: pl(pk) }) })
    return ans({ intent: kind, text: fill(wantsCollected ? m.collected : m.given, { period: pl(pk), amount: inr(sum), n: cnt }), rows: [{ label: wantsCollected ? m.paid_label : m.given_label, value: inr(sum) }] })
  }

  // ----- total outstanding (only when nothing else unknown is in the question) -----
  if (isOwed || isTotal) {
    const extra = leftoverTokens(qn, custTokens)
    if (extra.length && !isTotal) return notFound(lang, extra.join(' '), list, raw)
    const owing = list.filter((e) => e.balance > 0)
    const total = owing.reduce((s, e) => s + e.balance, 0)
    if (!owing.length) return ans({ intent: 'total_outstanding', text: m.totalOwedNone })
    return ans({ intent: 'total_outstanding', text: fill(m.totalOwed, { amount: inr(total), n: owing.length }), rows: [{ label: m.due_label, value: inr(total) }] })
  }

  // ----- a period with no clear subject, or a name we do not know -----
  if (periodKey && periodKey !== 'all') {
    const phrase = (a, b) => (lang === 'en' ? a : b)
    return clarify(lang, m.unclear, [
      { label: fill(m.optPeriodGiven, { period: lower1(lang, pl(periodKey)) }), question: phrase(`How much credit given ${PERIOD_EN[periodKey]}?`, `${PERIOD_HI[periodKey]} कितना उधार दिया?`) },
      { label: fill(m.optPeriodCollected, { period: lower1(lang, pl(periodKey)) }), question: phrase(`How much collected ${PERIOD_EN[periodKey]}?`, `${PERIOD_HI[periodKey]} कुल वसूली कितनी हुई?`) }
    ])
  }
  const extra = leftoverTokens(qn, custTokens)
  const possessive = qn.split(' ').some((t) => ['का', 'की', 'के', 'ka', 'ki', 'ke', 's'].includes(t))
  if (possessive && extra.length && extra.length <= 3) return notFound(lang, extra.join(' '), list, raw)
  return clarify(lang, m.unclear, suggestionChips(lang))
}

const PERIOD_EN = { today: 'today', yesterday: 'yesterday', week: 'this week', last7: 'in the last 7 days', last30: 'in the last 30 days', month: 'this month', lastmonth: 'last month', all: 'so far' }
const PERIOD_HI = { today: 'आज', yesterday: 'कल', week: 'इस हफ्ते', last7: 'पिछले 7 दिन', last30: 'पिछले 30 दिन', month: 'इस महीने', lastmonth: 'पिछले महीने', all: 'अब तक' }

function notFound(lang, name, list, raw) {
  const m = M[lang]
  const recent = recentCustomers(list)
  return { kind: 'clarify', verified: true, intent: 'customer_not_found', text: fill(m.notFound, { name }) + ' ' + m.didYouMean, options: customerOptions(lang, recent, raw) }
}

// ---------- the route's data step (testable with fake models) ----------
// Everything that reaches answerQuestion was loaded with the signed-in owner's id. A customerId from the client is only
// accepted if it is one of that owner's customers.
async function loadAndAnswer({ Customer, Transaction }, ownerId, body = {}, now = Date.now()) {
  const lang = body.lang === 'en' ? 'en' : 'hi'
  const question = typeof body.question === 'string' ? body.question : ''
  if (question.length > MAX_QUESTION) return { kind: 'error', verified: true, text: M[lang].tooLong }
  const customers = await Customer.find({ ownerId }).lean()
  let customerId = null
  if (typeof body.customerId === 'string' && body.customerId) {
    const mine = customers.find((c) => String(c._id) === body.customerId)
    if (!mine) return clarify(lang, M[lang].whichCustomer, customerOptions(lang, recentCustomers(buildIndex(customers, [], null)), question))
    customerId = body.customerId
  }
  const txns = customers.length ? await Transaction.find({ c: { $in: customers.map((c) => c._id) } }).select('c t a d').limit(MAX_TXNS + 1).lean() : []
  if (txns.length > MAX_TXNS) return { kind: 'error', verified: true, text: M[lang].tooMuch }
  return answerQuestion({ question, lang, customers, txns, now, customerId })
}

module.exports = { answerQuestion, loadAndAnswer, norm, skeleton, periodRange, MAX_QUESTION, MAX_TXNS }
