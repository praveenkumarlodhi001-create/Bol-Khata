// Spoken ledger instruction -> { name, amount, type, rawText, warnings }
//
// Examples that must work (Hindi and English):
//   "राम के खाते में 250 रुपये उधार जोड़ो।"   -> राम / 250 / udhar
//   "सीता ने सौ रुपये जमा किए"                -> सीता / 100 / payment
//   "ढाई सौ रुपये मोहन को उधार"                -> मोहन / 250 / udhar
//   "Add 250 credit to Ram"                   -> Ram / 250 / udhar
//   "Sita paid 100 rupees"                    -> Sita / 100 / payment
//
// The parser never guesses silently: when the transaction type is unclear `type` is null, and when several
// amounts are heard `amount` is null. The confirmation screen then forces the shopkeeper to choose.

const DEVANAGARI_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' }

// Normalise Devanagari spelling variants (nukta, chandrabindu) so "हज़ार"/"हजार" and "पाँच"/"पांच" compare equal.
export function norm(s) {
  let out = String(s || '')
  if (typeof out.normalize === 'function') out = out.normalize('NFD')
  return out.replace(/\u093C/g, '').replace(/\u0901/g, '\u0902').toLocaleLowerCase('en-IN')
}

const HI_UNITS = {
  शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, छः: 6, छे: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, तेरह: 13, चौदह: 14, पंद्रह: 15, पन्द्रह: 15, सोलह: 16, सत्रह: 17, अठारह: 18, उन्नीस: 19, बीस: 20,
  इक्कीस: 21, बाईस: 22, तेईस: 23, चौबीस: 24, पच्चीस: 25, छब्बीस: 26, सत्ताईस: 27, अट्ठाईस: 28, अठाईस: 28, उनतीस: 29, तीस: 30,
  इकतीस: 31, बत्तीस: 32, तैंतीस: 33, चौंतीस: 34, पैंतीस: 35, छत्तीस: 36, सैंतीस: 37, अड़तीस: 38, उनतालीस: 39, चालीस: 40,
  इकतालीस: 41, बयालीस: 42, तैंतालीस: 43, चौवालीस: 44, पैंतालीस: 45, छियालीस: 46, सैंतालीस: 47, अड़तालीस: 48, उनचास: 49, पचास: 50,
  इक्यावन: 51, बावन: 52, तिरपन: 53, चौवन: 54, पचपन: 55, छप्पन: 56, सत्तावन: 57, अट्ठावन: 58, उनसठ: 59, साठ: 60,
  इकसठ: 61, बासठ: 62, तिरसठ: 63, चौंसठ: 64, पैंसठ: 65, छियासठ: 66, सड़सठ: 67, अड़सठ: 68, उनहत्तर: 69, सत्तर: 70,
  इकहत्तर: 71, बहत्तर: 72, तिहत्तर: 73, चौहत्तर: 74, पचहत्तर: 75, छिहत्तर: 76, सतहत्तर: 77, अठहत्तर: 78, उनासी: 79, अस्सी: 80,
  इक्यासी: 81, बयासी: 82, तिरासी: 83, चौरासी: 84, पचासी: 85, छियासी: 86, सत्तासी: 87, अट्ठासी: 88, नवासी: 89, नब्बे: 90,
  इक्यानवे: 91, बानवे: 92, तिरानवे: 93, चौरानवे: 94, पंचानवे: 95, छियानवे: 96, सत्तानवे: 97, अट्ठानवे: 98, निन्यानवे: 99
}
const EN_UNITS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
}
const MULTIPLIERS = { सौ: 100, हजार: 1000, लाख: 100000, hundred: 100, thousand: 1000, lakh: 100000, lac: 100000 }
// ढाई सौ = 250, डेढ़ हज़ार = 1500, सवा सौ = 125. These only make sense in front of a multiplier.
const FRACTIONS = { ढाई: 2.5, अढ़ाई: 2.5, डेढ: 1.5, डेढ़: 1.5, सवा: 1.25 }
const HALF_MORE = ['साढ़े', 'साढे']

const unitMap = new Map()
for (const [k, v] of Object.entries({ ...HI_UNITS, ...EN_UNITS })) unitMap.set(norm(k), v)
const multMap = new Map(Object.entries(MULTIPLIERS).map(([k, v]) => [norm(k), v]))
const fracMap = new Map(Object.entries(FRACTIONS).map(([k, v]) => [norm(k), v]))
const halfSet = new Set(HALF_MORE.map(norm))
const setOf = (words) => new Set(words.map(norm))

const CURRENCY = setOf(['रुपये', 'रुपए', 'रुपया', 'रूपये', 'रुपैया', 'रु', 'रू', 'rs', 'rupees', 'rupee', 'rupaye', 'rupay', 'inr', '₹'])
const PARTICLES = setOf(['को', 'ने', 'से', 'के', 'की', 'का', 'में', 'पर', 'ko', 'ne', 'se', 'ke', 'ki', 'ka', 'mein'])
const UDHAR_STRONG = setOf(['उधार', 'उधारी', 'उधर', 'क्रेडिट', 'credit', 'udhar', 'udhaar', 'borrowed'])
const PAYMENT_STRONG = setOf([
  'जमा', 'भुगतान', 'पेमेंट', 'वापस', 'चुकाया', 'चुकाए', 'चुकाये', 'चुका', 'jama', 'wapas', 'mile', 'mila', 'मिले', 'मिला', 'मिली', 'लौटाए', 'लौटाया', 'लौटा',
  'paid', 'payment', 'received', 'receive', 'collected', 'collect', 'repaid', 'returned', 'deposit', 'deposited', 'settled'
])
// "add to the account" means credit unless a payment word is also present
const WEAK_ADD = setOf(['jodo', 'jod', 'जोड़ो', 'जोड़ें', 'जोड़', 'जोड़ना', 'चढ़ाओ', 'चढ़ा', 'चढ़ाएँ', 'चढ़ाएं'])
const GIVE_VERBS = setOf(['दिए', 'दिये', 'दिया', 'दी', 'दे', 'gave', 'give', 'given'])
const TAKE_VERBS = setOf(['लिए', 'लिये', 'लिया', 'ली', 'ले', 'took', 'take', 'taken', 'got'])

const FILLERS = setOf([
  'karo', 'kro', 'khate', 'khata', 'करो', 'करें', 'करना', 'कर', 'दो', 'किए', 'किये', 'किया', 'खाते', 'खाता', 'हिसाब', 'पैसे', 'पैसा', 'सामान', 'एंट्री', 'एन्ट्री',
  'कृपया', 'प्लीज़', 'प्लीज', 'और', 'लिखो', 'लिख', 'नोट',
  'please', 'add', 'record', 'enter', 'note', 'write', 'put', 'to', 'for', 'from', 'of', 'in', 'on', 'entry', 'account', 'ledger',
  'amount', 'and', 'the', 'a', 'an', 'worth', 'is', 'has', 'have'
])
const BOUNDARY = new Set([...PARTICLES, ...UDHAR_STRONG, ...PAYMENT_STRONG, ...WEAK_ADD, ...GIVE_VERBS, ...TAKE_VERBS, ...CURRENCY, ...FILLERS])
const EN_PREPOSITIONS = setOf(['to', 'for', 'from'])
const NAME_PARTICLES = setOf(['को', 'ने', 'से', 'के', 'की', 'ko', 'ne', 'se', 'ke', 'ki'])
const HONORIFICS = setOf(['जी', 'ji', 'भैया', 'bhaiya', 'bhai', 'भाई'])

const isDigitToken = (t) => /^\d+(?:\.\d+)?$/.test(t)

function tokenize(raw) {
  let s = String(raw || '')
  s = s.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d])
  s = s.replace(/(\d),(?=\d)/g, '$1') // 1,250 -> 1250
  s = s.replace(/(\d)\.(?=\d)/g, '$1§') // protect the decimal point
  s = s.replace(/₹/g, ' ₹ ')
  s = s.replace(/[।,.;:!?"“”'‘’()[\]{}\-–—/\\|]/g, ' ')
  s = s.replace(/§/g, '.')
  return s.split(/\s+/).filter(Boolean)
}

// What kind of number word is this token? (null = not a number)
function numericKind(token, nextToken) {
  if (token === undefined) return null
  const n = norm(token)
  if (isDigitToken(n)) return 'digit'
  if (unitMap.has(n)) return 'unit'
  if (multMap.has(n)) return 'mult'
  if (fracMap.has(n)) return multMap.has(norm(nextToken || '')) ? 'frac' : null
  if (halfSet.has(n)) return 'half'
  if (n === 'and' || n === 'और') return 'and'
  return null
}

function evalRun(tokens) {
  let total = 0
  let current = 0
  let half = false
  let sawNumber = false
  for (const token of tokens) {
    const n = norm(token)
    if (n === 'and' || n === 'और') continue
    if (halfSet.has(n)) { half = true; continue }
    if (fracMap.has(n)) { current = fracMap.get(n); sawNumber = true; continue }
    if (multMap.has(n)) {
      const mult = multMap.get(n)
      if (mult === 100) current = (current || 1) * 100
      else { total += (current || 1) * mult; current = 0 }
      sawNumber = true
      continue
    }
    let value = isDigitToken(n) ? Number.parseFloat(n) : unitMap.get(n)
    if (value === undefined || Number.isNaN(value)) return null
    if (half) { value += 0.5; half = false }
    current += value
    sawNumber = true
  }
  const result = Math.round((total + current) * 100) / 100
  return sawNumber && Number.isFinite(result) ? result : null
}

// Find runs of consecutive number tokens and choose the most likely amount.
function findAmount(tokens) {
  const runs = []
  let i = 0
  while (i < tokens.length) {
    const kind = numericKind(tokens[i], tokens[i + 1])
    if (!kind || kind === 'and' || kind === 'half' && !numericKind(tokens[i + 1], tokens[i + 2])) { i++; continue }
    let j = i
    while (j < tokens.length) {
      const k = numericKind(tokens[j], tokens[j + 1])
      if (!k) break
      if (k === 'digit' && j > i && numericKind(tokens[j - 1], tokens[j]) !== 'half') break // "100 200" are two amounts, not 300
      if (k === 'and') {
        const after = numericKind(tokens[j + 1], tokens[j + 2])
        if (!(j > i && after && after !== 'and')) break
      }
      j++
    }
    const slice = tokens.slice(i, j)
    const value = evalRun(slice)
    if (value && value > 0) {
      const before = i > 0 && CURRENCY.has(norm(tokens[i - 1]))
      const after = j < tokens.length && CURRENCY.has(norm(tokens[j]))
      const hasDigit = slice.some((t) => isDigitToken(norm(t)))
      const hasMult = slice.some((t) => multMap.has(norm(t)))
      const score = (before || after ? 3 : 0) + (hasDigit || hasMult ? 2 : 1)
      runs.push({ start: i, end: j, value, score, currency: before ? i - 1 : after ? j : -1 })
    }
    i = Math.max(j, i + 1)
  }
  if (!runs.length) return { amount: null, run: null, warnings: [] }
  const best = Math.max(...runs.map((r) => r.score))
  const top = runs.filter((r) => r.score === best)
  if (new Set(top.map((r) => r.value)).size > 1) return { amount: null, run: null, warnings: ['multipleAmounts'] }
  return { amount: top[0].value, run: top[0], warnings: [] }
}

function detectType(tokens) {
  const n = tokens.map(norm)
  const has = (set) => n.some((t) => set.has(t))
  const udhar = has(UDHAR_STRONG)
  const payment = has(PAYMENT_STRONG)
  if (udhar && payment) return null // conflicting words — let the shopkeeper decide
  if (udhar) return 'udhar'
  if (payment) return 'payment'

  // "को … दिए" (given to X) = credit; "ने … दिए" (X gave) = payment; "से … लिए" (taken from X) = payment.
  const idx = (set) => n.findIndex((t) => set.has(t))
  const giveAt = idx(GIVE_VERBS)
  const takeAt = idx(TAKE_VERBS)
  const koAt = n.indexOf(norm('को'))
  const neAt = n.indexOf(norm('ने'))
  const seAt = n.indexOf(norm('से'))
  if (giveAt >= 0) {
    if (['gave', 'give', 'given'].includes(n[giveAt])) {
      // English: "gave Ram 200" (credit) vs "Ram gave 200" (payment)
      const startsWithVerb = n.slice(0, giveAt).every((t) => BOUNDARY.has(t) || t === 'i' || t === 'we')
      return startsWithVerb ? 'udhar' : 'payment'
    }
    if (neAt >= 0 && neAt < giveAt) return 'payment'
    if (koAt >= 0 && koAt < giveAt) return 'udhar'
  }
  if (takeAt >= 0 && seAt >= 0 && seAt < takeAt) return 'payment'
  if (has(WEAK_ADD)) return 'udhar'
  return null
}

const capitalise = (word) => (/^[a-z]+$/i.test(word) ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word)

function pickName(tokens) {
  const lower = tokens.map(norm)
  const isBoundary = (i) => BOUNDARY.has(lower[i]) || numericKind(tokens[i], tokens[i + 1]) !== null

  // A) leading words before the first particle/keyword/number — "राम के खाते में…", "Sita paid…"
  let end = 0
  while (end < tokens.length && !isBoundary(end)) end++
  let picked = tokens.slice(0, end)

  // B) English "to / for / from <name>" — "add 250 credit to Ram", "received 100 from Sita"
  if (!picked.length) {
    const p = lower.findIndex((t) => EN_PREPOSITIONS.has(t))
    if (p >= 0) {
      const run = []
      for (let k = p + 1; k < tokens.length && !isBoundary(k); k++) run.push(tokens[k])
      picked = run
    }
  }

  // C) the word group followed by a Hindi particle ("उधार राम को 250"), else the first free word group
  if (!picked.length) {
    const groups = []
    let current = []
    tokens.forEach((token, i) => {
      if (isBoundary(i)) { if (current.length) groups.push({ words: current, next: lower[i] }); current = [] } else current.push(token)
    })
    if (current.length) groups.push({ words: current, next: null })
    const withParticle = groups.find((g) => g.next && NAME_PARTICLES.has(g.next))
    picked = (withParticle || groups[0] || { words: [] }).words
  }

  while (picked.length > 1 && HONORIFICS.has(norm(picked[picked.length - 1]))) picked = picked.slice(0, -1)
  return picked.slice(0, 4).map(capitalise).join(' ').trim()
}

/** Convert a spoken ledger instruction into a customer, amount, and transaction type. */
export function parseHindiSpeech(text) {
  const rawText = String(text || '').trim()
  const tokens = tokenize(rawText)
  const found = findAmount(tokens)
  const type = detectType(tokens)

  // Remove the chosen amount (and its currency word) before looking for the name.
  const remaining = tokens.filter((_, i) => !(found.run && ((i >= found.run.start && i < found.run.end) || i === found.run.currency)))
  let name = pickName(remaining)
  if (!name || /^\d+(?:[.,]\d+)?$/.test(name)) name = ''
  if (name.length > 60) name = name.slice(0, 60).trim()

  const warnings = [...found.warnings]
  if (!name) warnings.push('noName')
  if (found.amount === null && !warnings.includes('multipleAmounts')) warnings.push('noAmount')
  if (type === null) warnings.push('noType')
  return { name: name || null, amount: found.amount, type, rawText, warnings }
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return dp[a.length][b.length]
}

/** Existing customers whose name is the same as, or close to, the spoken name. Best matches first. */
export function matchCustomers(name, customers, limit = 4) {
  const q = norm(String(name || '').trim())
  if (!q || !Array.isArray(customers)) return []
  const scored = []
  for (const c of customers) {
    const cn = norm(c?.name || '')
    if (!cn) continue
    let score = 0
    if (cn === q) score = 100
    else if (cn.startsWith(q) || q.startsWith(cn)) score = 80
    else if (cn.includes(q) || q.includes(cn)) score = 60
    else if (Math.abs(cn.length - q.length) <= 2 && editDistance(cn, q) <= (q.length > 4 ? 2 : 1)) score = 50
    if (score) scored.push({ customer: c, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.customer)
}
