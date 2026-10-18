import { fmt, fmtDate } from './format'
import { shareText, statementText, receiptText, textsFor, balanceLine } from './messages'
import { BRAND_NAME } from '../config/brand'

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const STYLE = `<style>
body{font-family:sans-serif;padding:24px;color:#1E2A25}h1{margin:0;font-size:22px;color:#1F4D41}h2{margin:4px 0 16px;font-size:16px;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid #ddd;padding:8px 6px;text-align:left;vertical-align:top}th{background:#E3F1EC}
.r{text-align:right;white-space:nowrap}.d{color:#C24A3B}.c{color:#2E6E5E}.it{color:#59675F;font-size:11px;margin-top:3px}.sum{margin-top:16px;font-size:14px;line-height:1.7}
.box{border:1px solid #cfe0d8;border-radius:10px;padding:14px;margin-top:10px;font-size:14px;line-height:1.8}.foot{margin-top:24px;font-size:11px;color:#7B8A83}
</style>`
const wrap = (body) => `<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/>${STYLE}</head><body>${body}<div class="foot">${esc(BRAND_NAME)}</div></body></html>`

const itemLines = (t) => (t.items && t.items.length
  ? '<div class="it">' + t.items.map((x) => `${esc(x.name)} — ${x.qty}${x.unit ? ' ' + esc(x.unit) : ''} × ${fmt(x.rate)} = ${fmt(x.amount)}`).join('<br/>') + '</div>'
  : '')

// summary = buildStatement(...) from utils/ledger.js
export function statementHtml(shopName, customer, rows, rangeLabel, summary = null, lang = 'hi') {
  const T = textsFor(lang)
  const list = summary ? summary.rows : rows
  const ordered = [...list].reverse()
  let given = 0; let paid = 0
  const body = ordered.map((t) => {
    const u = t.type === 'udhar'
    if (u) given += t.amount; else paid += t.amount
    return `<tr><td>${esc(fmtDate(t.at))}</td><td>${esc(t.reason || (u ? T.creditWord : T.paymentWord))}${itemLines(t)}</td><td class="r ${u ? 'd' : 'c'}">${u ? '+' : '−'}${fmt(t.amount)}</td></tr>`
  }).join('')
  if (summary) { given = summary.given; paid = summary.paid }
  const closing = summary ? summary.closing : customer.balance
  const opening = summary ? `${esc(T.opening)}: ${fmt(summary.opening)}<br/>` : ''
  return wrap(`<h1>${esc(shopName || 'Bol-khata')}</h1><h2>${esc(customer.name)} — ${esc(rangeLabel)}</h2>
<table><tr><th>${lang === 'en' ? 'Date' : 'तारीख़'}</th><th>${lang === 'en' ? 'Details' : 'विवरण'}</th><th class="r">${lang === 'en' ? 'Amount' : 'रकम'}</th></tr>${body || '<tr><td colspan="3">—</td></tr>'}</table>
<div class="sum">${opening}${esc(T.credit)}: ${fmt(given)}<br/>${esc(T.paid)}: ${fmt(paid)}<br/><b>${esc(balanceLine(T, closing, summary ? T.closing : undefined))}</b></div>`)
}

export function receiptHtml(shopName, customer, tx, lang = 'hi') {
  const T = textsFor(lang)
  const u = tx.type === 'udhar'
  const no = String(tx.id || '').replace(/^p:/, '').slice(-8).toUpperCase()
  const bal = typeof tx.balanceAfter === 'number'
    ? `<br/><b>${esc(tx.balanceAfter < 0 ? `${T.rcAdvance}: ${fmt(tx.balanceAfter)}` : tx.balanceAfter === 0 ? T.settled : `${T.rcBalance}: ${fmt(tx.balanceAfter)}`)}</b>` : ''
  return wrap(`<h1>${esc(shopName || 'Bol-khata')}</h1><h2>${esc(T.rcTitle('').replace(/\s*—\s*$/, ''))}</h2>
<div class="box">${esc(T.rcNo)}: ${esc(no || '—')}<br/>${esc(T.rcCustomer)}: ${esc(customer.name)}<br/>${esc(T.rcDate)}: ${esc(fmtDate(tx.at))}<br/>${esc(T.rcType)}: ${esc(u ? T.rcCredit : T.rcPayment)}<br/>
${esc(T.rcAmount)}: <b class="${u ? 'd' : 'c'}">${u ? '+' : '−'}${fmt(tx.amount)}</b>${tx.reason ? `<br/>${esc(T.rcNote)}: ${esc(tx.reason)}` : ''}${itemLines(tx)}${bal}${tx.pending ? `<br/><i>${esc(T.rcPending)}</i>` : ''}</div>`)
}

function loadPdfModules() {
  try { return { Print: require('expo-print'), Sharing: require('expo-sharing') } } catch (e) { return null }
}

async function sharePdf(html, title, fallbackText) {
  const mods = loadPdfModules()
  if (!mods) return shareText(fallbackText) // native module missing (e.g. old build) — share plain text instead
  const { uri } = await mods.Print.printToFileAsync({ html })
  if (await mods.Sharing.isAvailableAsync()) await mods.Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' })
  else await shareText(fallbackText)
}

export const sharePdfStatement = (shopName, customer, rows, rangeLabel, summary = null, lang = 'hi') =>
  sharePdf(statementHtml(shopName, customer, rows, rangeLabel, summary, lang), customer.name, statementText(shopName, customer, rows, rangeLabel, summary, lang))

export const shareReceiptPdf = (shopName, customer, tx, lang = 'hi') =>
  sharePdf(receiptHtml(shopName, customer, tx, lang), customer.name, receiptText(shopName, customer, tx, lang))
