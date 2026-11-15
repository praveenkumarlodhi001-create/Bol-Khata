import { Linking, Platform, Share } from 'react-native'
import { fmt, fmtShort, fmtDate } from './format'
import { API_URL } from '../config'

import { BRAND_NAME } from '../config/brand'
// 10 अंक का mobile -> WhatsApp / SMS ke liye number
const cleanPhone = (p) => String(p || '').replace(/\D/g, '').slice(-10)

// "Yahan se pay karo" link. WhatsApp me `upi://` link aksar clickable nahi hota, `https://` hota hai —
// isliye deploy kiye hue server ka /pay page (https) jaata hai, jo seedha UPI app khol deta hai.
// Testing me (server http://laptop-ip par) seedha upi:// link banta hai.
export function payLink({ upiId, shopName, amount }) {
  if (!upiId) return ''
  const enc = encodeURIComponent
  const am = amount > 0 ? `&am=${Number(amount).toFixed(2)}` : ''
  const pn = shopName ? `&pn=${enc(String(shopName).slice(0, 40))}` : ''
  const tn = `&tn=${enc('Khata')}`
  if (/^https:\/\//i.test(API_URL || '')) return `${API_URL}/pay?pa=${enc(upiId)}${pn}${am}${tn}`
  return `upi://pay?pa=${enc(upiId).replace(/%40/g, '@')}${pn}${am}&cu=INR${tn}`
}

const TXT = {
  hi: {
    shop: 'हमारी दुकान',
    greet: (name) => `नमस्ते ${name} जी,`,
    due: (shop, amount) => `${shop} में आपका ${amount} बकाया है। कृपया जब सुविधा हो चुका दीजिए।`,
    dueDirect: (shop, amount) => `${shop} में आपका ${amount} काफ़ी दिन से बकाया है। कृपया आज या कल तक चुका दीजिए।`,
    dueFinal: (shop, amount) => `आख़िरी याद: ${shop} में आपका ${amount} अब भी बकाया है। कृपया आज ही चुका दीजिए, या बता दीजिए कि कब तक दे पाएँगे।`,
    payVia: 'UPI से भुगतान का लिंक',
    ignore: 'अगर आप पहले ही भुगतान कर चुके हैं तो कृपया हमें बता दीजिए।',
    thanks: 'धन्यवाद 🙏',
    stTitle: (shop, name) => `📒 ${shop} — ${name} का हिसाब`,
    period: 'अवधि', opening: 'शुरुआती बकाया', credit: 'उधार', paid: 'चुकाया', closing: 'अंतिम बकाया',
    noEntries: 'इस अवधि में कोई एंट्री नहीं।', owes: 'कुल बकाया', advance: 'आपने ज़्यादा दिए हैं', settled: 'हिसाब बराबर ✓',
    creditWord: 'उधार', paymentWord: 'जमा', truncated: 'ध्यान दें: बहुत पुरानी एंट्रियाँ इस विवरण में नहीं हैं।',
    rcTitle: (shop) => `🧾 रसीद — ${shop}`, rcNo: 'रसीद नं.', rcCustomer: 'ग्राहक', rcDate: 'तारीख', rcType: 'प्रकार',
    rcCredit: 'उधार दिया', rcPayment: 'पैसे मिले', rcAmount: 'रकम', rcNote: 'विवरण', rcBalance: 'इस एंट्री के बाद बकाया',
    rcAdvance: 'इस एंट्री के बाद आपने ज़्यादा दिए', rcPending: 'यह एंट्री अभी सर्वर से सिंक नहीं हुई है।', rcThanks: 'धन्यवाद 🙏'
  },
  en: {
    shop: 'our shop',
    greet: (name) => `Hello ${name},`,
    due: (shop, amount) => `You have an outstanding balance of ${amount} at ${shop}. Please pay when convenient.`,
    dueDirect: (shop, amount) => `Your balance of ${amount} at ${shop} has been pending for a while. Please pay by today or tomorrow.`,
    dueFinal: (shop, amount) => `Final reminder: your balance of ${amount} at ${shop} is still pending. Please pay today, or tell us when you can.`,
    payVia: 'Pay via UPI',
    ignore: 'If you have already paid, please let us know.',
    thanks: 'Thank you 🙏',
    stTitle: (shop, name) => `📒 ${shop} — statement for ${name}`,
    period: 'Period', opening: 'Opening balance', credit: 'Credit given', paid: 'Payments received', closing: 'Closing balance',
    noEntries: 'No entries in this period.', owes: 'Total outstanding', advance: 'Advance paid', settled: 'Settled ✓',
    creditWord: 'Credit', paymentWord: 'Payment', truncated: 'Note: very old entries are not included in this statement.',
    rcTitle: (shop) => `🧾 Receipt — ${shop}`, rcNo: 'Receipt no.', rcCustomer: 'Customer', rcDate: 'Date', rcType: 'Type',
    rcCredit: 'Credit given', rcPayment: 'Payment received', rcAmount: 'Amount', rcNote: 'Note', rcBalance: 'Balance after this entry',
    rcAdvance: 'Advance paid after this entry', rcPending: 'This entry has not synced to the server yet.', rcThanks: 'Thank you 🙏'
  }
}
export const textsFor = (lang) => TXT[lang === 'en' ? 'en' : 'hi']

// Balance wording used in statements and receipts: positive = customer owes, negative = advance.
export function balanceLine(T, balance, label) {
  if (balance > 0) return `${label || T.owes}: ${fmt(balance)}`
  if (balance < 0) return `${T.advance}: ${fmt(balance)}`
  return T.settled
}

// Reminder is a polite REQUEST to pay. The amount always comes from the customer's real balance; with no
// outstanding balance there is nothing to remind about, so the text is empty.
// tone: 'soft' (naram, pehle jaisa) | 'direct' (seedha) | 'final' (aakhri yaad). Anjaan tone naram maana jaata hai.
export const REMINDER_TONES = ['soft', 'direct', 'final']
export function reminderText(shopName, customer, upiId, lang = 'hi', tone = 'soft') {
  const T = textsFor(lang)
  if (!customer || !(customer.balance > 0)) return ''
  const shop = shopName || T.shop
  const link = payLink({ upiId, shopName, amount: customer.balance })
  const pay = link ? `\n💳 ${T.payVia}: ${link}\n(UPI ID: ${upiId})` : ''
  const due = tone === 'direct' ? T.dueDirect : tone === 'final' ? T.dueFinal : T.due
  return `${T.greet(customer.name)}\n${due(shop, fmt(customer.balance))}${pay}\n${T.ignore}\n${T.thanks}\n— ${BRAND_NAME}`
}

// Teeno tone ke text ek saath (preview me tone badalne ke liye). { soft, direct, final }
export function reminderTexts(shopName, customer, upiId, lang = 'hi') {
  const out = {}
  for (const t of REMINDER_TONES) out[t] = reminderText(shopName, customer, upiId, lang, t)
  return out
}

// summary = buildStatement(...) from utils/ledger.js (opening, given, paid, closing, rows). rows are newest first.
export function statementText(shopName, customer, rows, rangeLabel, summary = null, lang = 'hi') {
  const T = textsFor(lang)
  const shop = shopName || T.shop
  const list = summary ? summary.rows : rows
  const lines = [T.stTitle(shop, customer.name), `${T.period}: ${rangeLabel}`, '']
  if (summary) lines.push(`${T.opening}: ${fmt(summary.opening)}${summary.opening < 0 ? ` (${T.advance})` : ''}`, '')
  let given = 0
  let paid = 0
  for (const t of [...list].reverse()) { // oldest entry first
    const udhar = t.type === 'udhar'
    if (udhar) given += t.amount
    else paid += t.amount
    lines.push(`${fmtShort(t.at)}  ${udhar ? '+' : '−'}${fmt(t.amount)}  ${t.reason || (udhar ? T.creditWord : T.paymentWord)}${t.pending ? ' ⏳' : ''}`)
  }
  if (!list.length) lines.push(T.noEntries)
  if (summary) { given = summary.given; paid = summary.paid }
  lines.push('', `${T.credit}: ${fmt(given)}`, `${T.paid}: ${fmt(paid)}`)
  lines.push(summary ? balanceLine(T, summary.closing, T.closing) : balanceLine(T, customer.balance))
  if (summary && summary.truncated && summary.from === null) lines.push('', T.truncated)
  return lines.join('\n')
}

// One transaction receipt. tx.balanceAfter comes from withRunningBalance().
export function receiptText(shopName, customer, tx, lang = 'hi') {
  const T = textsFor(lang)
  const udhar = tx.type === 'udhar'
  const no = String(tx.id || '').replace(/^p:/, '').slice(-8).toUpperCase()
  const lines = [
    T.rcTitle(shopName || T.shop),
    `${T.rcNo}: ${no || '—'}`,
    `${T.rcCustomer}: ${customer.name}`,
    `${T.rcDate}: ${fmtDate(tx.at)}`,
    `${T.rcType}: ${udhar ? T.rcCredit : T.rcPayment}`,
    `${T.rcAmount}: ${udhar ? '+' : '−'}${fmt(tx.amount)}`
  ]
  if (tx.reason) lines.push(`${T.rcNote}: ${tx.reason}`)
  if (tx.items && tx.items.length) for (const x of tx.items) lines.push(`• ${x.name} — ${x.qty}${x.unit ? ' ' + x.unit : ''} × ${fmt(x.rate)} = ${fmt(x.amount)}`)
  if (typeof tx.balanceAfter === 'number') {
    lines.push(tx.balanceAfter < 0 ? `${T.rcAdvance}: ${fmt(tx.balanceAfter)}` : tx.balanceAfter === 0 ? T.settled : `${T.rcBalance}: ${fmt(tx.balanceAfter)}`)
  }
  if (tx.pending) lines.push('', T.rcPending)
  lines.push('', T.rcThanks, `— ${BRAND_NAME}`)
  return lines.join('\n')
}

// WhatsApp me bhejo; number na ho ya WhatsApp na khule to share sheet khulti hai
export async function sendWhatsApp(phone, text) {
  const p = cleanPhone(phone)
  if (p.length === 10) {
    try {
      await Linking.openURL(`https://wa.me/91${p}?text=${encodeURIComponent(text)}`)
      return 'whatsapp'
    } catch (e) {
      /* neeche share sheet */
    }
  }
  await Share.share({ message: text })
  return 'share'
}

export async function sendSms(phone, text) {
  const p = cleanPhone(phone)
  if (p.length !== 10) return Share.share({ message: text })
  const sep = Platform.OS === 'ios' ? '&' : '?'
  try {
    await Linking.openURL(`sms:${p}${sep}body=${encodeURIComponent(text)}`)
  } catch (e) {
    await Share.share({ message: text })
  }
}

export const shareText = (text) => Share.share({ message: text })

// UPI QR / app me kholne wala link (hamesha seedha upi://pay — QR scan ya UPI app ke liye). Naam lamba ho to chhota karte hain taaki QR chhota rahe.
export function upiUri({ upiId, name, amount }) {
  if (!upiId) return ''
  const enc = encodeURIComponent
  const am = amount > 0 ? `&am=${Number(amount).toFixed(2)}` : ''
  let pn = String(name || '').trim().slice(0, 30)
  const build = () => `upi://pay?pa=${enc(upiId).replace(/%40/g, '@')}${pn ? `&pn=${enc(pn)}` : ''}${am}&cu=INR`
  let uri = build()
  while (uri.length > 190 && pn) { pn = pn.slice(0, -1); uri = build() }
  return uri
}
