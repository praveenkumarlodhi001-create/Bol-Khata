import Icon from './Icon'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Modal, ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Input from './ui/Input'
import Button from './ui/Button'
import { usePopup, PopupHost } from './Popup'
import { radius, shadow } from '../theme/colors'
import { useTheme } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { fmt, fmtDate } from '../utils/format'
import { reminderText, reminderTexts, statementText, receiptText, sendWhatsApp, sendSms, shareText } from '../utils/messages'
import { sharePdfStatement, shareReceiptPdf } from '../utils/pdf'
import { buildStatement, withRunningBalance, parseDateInput, startOfDay, endOfDay } from '../utils/ledger'
import MessagePreview from './MessagePreview'
import { getHistory, editTransaction, deleteTransaction, editCustomer } from '../services/dataService'

import { BRAND_NAME } from '../config/brand'
const RANGES = [
  { key: 'all', labelKey: 'rangeAllLabel', days: 0 },
  { key: 'today', labelKey: 'rangeTodayLabel', days: 1 },
  { key: '7', labelKey: 'rangeSevenDaysLabel', days: 7 },
  { key: '30', labelKey: 'rangeThirtyDaysLabel', days: 30 }
]

// Date ranges include the current day and start at local midnight.
function sinceOf(days) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - (days - 1))
  return d.getTime()
}

// Customer details come from the server; onData refreshes the customer list and summary.
export default function CustomerDetail({ customer, shopName, upiId, onClose, onData, onDelete }) {
  const popup = usePopup()
  const { colors } = useTheme()
  const { tr, lang } = useT()
  const styles = makeStyles(colors)
  const [rows, setRows] = useState(null)
  const [range, setRange] = useState('all')
  const rangeName = range === 'custom' ? 'rangeCustomLabel' : (RANGES.find((item) => item.key === range)?.labelKey || 'rangeAllLabel')
  const [preview, setPreview] = useState(null) // message preview/edit overlay: reminder, receipt or statement
  const [showCustom, setShowCustom] = useState(false)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [customRange, setCustomRange] = useState(null) // { from, to } in ms
  const [msg, setMsg] = useState('')
  const [editEntry, setEditEntry] = useState(null) // { id, amount, reason, type }
  const [editCust, setEditCust] = useState(null) // { name, phone, lang: '' | 'hi' | 'en' }
  const [editDaily, setEditDaily] = useState(null) // { amount, reason } for a recurring transaction
  const [busy, setBusy] = useState(false)

  const id = customer && customer.id
  const custName = customer && customer.name

  const load = useCallback(async () => {
    try {
      setRows(await getHistory(id, custName))
    } catch (e) {
      setRows([])
      setMsg(e.message || tr('historyLoadFailed'))
    }
  }, [id, custName, tr])

  useEffect(() => {
    setRows(null)
    setRange('all')
    setEditEntry(null)
    setEditCust(null)
    setEditDaily(null)
    setPreview(null)
    setShowCustom(false)
    setCustomFrom('')
    setCustomTo('')
    setCustomRange(null)
    setMsg('')
    if (id) load()
  }, [id, load])

  // Everything below is derived from the real ledger rows, so statements and totals always agree with the entries.
  const bounds = useMemo(() => {
    if (range === 'custom' && customRange) return customRange
    const r = RANGES.find((x) => x.key === range)
    return r && r.days ? { from: sinceOf(r.days), to: null } : { from: null, to: null }
  }, [range, customRange])
  const stmt = useMemo(() => (rows && customer ? buildStatement(rows, customer, bounds) : null), [rows, customer, bounds])
  const withBalance = useMemo(() => (rows && customer ? withRunningBalance(rows, customer.balance) : []), [rows, customer])
  const shown = stmt ? stmt.rows : null

  if (!customer) return null
  const c = customer
  const isOwe = c.balance > 0
  const isClear = c.balance < 0
  const balText = isOwe ? `${fmt(c.balance)} ${tr('customerBalanceDue')}` : isClear ? `${fmt(Math.abs(c.balance))} ${tr('customerOverpaid')}` : tr('customerSettled')


  async function run(fn, okMsg) {
    setBusy(true)
    setMsg('')
    try {
      const data = await fn()
      if (data) onData(data)
      if (okMsg) setMsg(okMsg)
      return true
    } catch (e) {
      setMsg(e.message || tr('genericError'))
      return false
    } finally {
      setBusy(false)
    }
  }

  // Reminders, receipts and statements always open an editable preview first; nothing is sent silently.
  function remind(kind) {
    if (!(c.balance > 0)) return setMsg(tr('customerNoOutstanding'))
    const useLang = c.lang || lang // grahak ki apni bhasha, nahi to dukaan ki
    const text = reminderText(shopName, c, upiId, useLang)
    if (!text) return setMsg(tr('customerNoOutstanding'))
    if (!c.phone) setMsg(tr('customerPhoneNeeded'))
    const all = reminderTexts(shopName, c, upiId, useLang)
    setPreview({
      title: tr('previewReminderTitle'), text, phone: c.phone, primary: kind === 'sms' ? 'sms' : 'whatsapp', requestNote: true,
      tone: 'soft', tones: [{ key: 'soft', label: tr('toneSoft'), text: all.soft }, { key: 'direct', label: tr('toneDirect'), text: all.direct }, { key: 'final', label: tr('toneFinal'), text: all.final }]
    })
  }

  function openStatement() {
    if (!stmt) return
    if (!stmt.consistent) return setMsg(tr('statementInconsistent'))
    const label = range === 'custom' && customRange ? `${customFrom} – ${customTo}` : tr(rangeName)
    setPreview({
      title: tr('previewStatementTitle'),
      text: statementText(shopName, c, stmt.rows, label, stmt, lang),
      phone: c.phone,
      primary: 'whatsapp',
      requestNote: false,
      pdf: () => sharePdfStatement(shopName, c, stmt.rows, label, stmt, lang)
    })
  }

  function openReceipt(t) {
    const tx = withBalance.find((x) => x.id === t.id) || t
    setPreview({
      title: tr('previewReceiptTitle'),
      text: receiptText(shopName, c, tx, lang),
      phone: c.phone,
      primary: 'whatsapp',
      requestNote: false,
      pdf: () => shareReceiptPdf(shopName, c, tx, lang)
    })
  }

  function applyCustomRange() {
    const from = parseDateInput(customFrom)
    const to = parseDateInput(customTo)
    if (from === null || to === null) return setMsg(tr('dateInvalid'))
    if (from > to) return setMsg(tr('dateOrder'))
    setMsg('')
    setCustomRange({ from: startOfDay(from), to: endOfDay(to) })
    setRange('custom')
  }

  const previewActions = {
    onWhatsApp: (text) => sendWhatsApp(c.phone, text),
    onSms: (text) => sendSms(c.phone, text),
    onShare: (text) => shareText(text)
  }

  async function openEntry(t) {
    const udhar = t.type === 'udhar'
    const pick = await popup.choose({
      tone: udhar ? 'danger' : 'success',
      icon: udhar ? 'add-circle-outline' : 'checkmark-circle',
      title: `${udhar ? '+' : '−'}${fmt(t.amount)}`,
      message: t.reason || (udhar ? tr('giveCredit') : tr('receivePayment')),
      options: t.pending
        ? [{ key: 'receipt', label: tr('receiptShare'), icon: 'card-outline' }] // a not-yet-synced entry can be shared but not edited
        : [
          { key: 'receipt', label: tr('receiptShare'), icon: 'card-outline' },
          { key: 'edit', label: tr('editAction'), icon: 'create-outline' },
          { key: 'delete', label: tr('deleteAction'), icon: 'trash', tone: 'danger' }
        ],
      cancelText: tr('cancelAction')
    })
    if (pick === 'receipt') {
      openReceipt(t)
    } else if (pick === 'edit') {
      setEditEntry({ id: t.id, amount: String(t.amount), reason: t.reason, type: t.type })
    } else if (pick === 'delete') {
      const ok = await popup.confirm({
        tone: 'danger',
        icon: 'trash',
        title: tr('deleteEntryTitle'),
        message: tr('deleteEntryConfirm'),
        confirmText: tr('deleteAction'),
        cancelText: tr('cancelAction')
      })
      if (ok && (await run(() => deleteTransaction(t.id), tr('entryDeleted')))) load()
    }
  }

  async function saveEntry() {
    const amt = parseFloat(editEntry.amount)
    if (isNaN(amt) || amt <= 0) return setMsg(tr('invalidAmount'))
    const ok = await run(
      () => editTransaction(editEntry.id, { amount: amt, reason: editEntry.reason.trim(), type: editEntry.type }),
      tr('entryUpdated')
    )
    if (ok) {
      setEditEntry(null)
      load()
    }
  }

  async function saveCustomer() {
    const name = editCust.name.trim()
    const phone = editCust.phone.trim()
    if (!name) return setMsg(tr('customerNameRequired'))
    if (phone && !/^[6-9]\d{9}$/.test(phone)) return setMsg(tr('invalidPhone'))
    const ok = await run(() => editCustomer(c.id, { name, phone, lang: editCust.lang || null }), tr('customerUpdated'))
    if (ok) setEditCust(null)
  }

  async function saveDaily() {
    const amt = parseFloat(editDaily.amount)
    if (isNaN(amt) || amt <= 0) return setMsg(tr('dailyAmountInvalid'))
    const ok = await run(() => editCustomer(c.id, { daily: { amount: amt, reason: editDaily.reason.trim() } }), tr('dailyEntrySaved'))
    if (ok) setEditDaily(null)
  }

  async function clearDaily() {
    const ok = await run(() => editCustomer(c.id, { daily: null }), tr('dailyEntryDisabled'))
    if (ok) setEditDaily(null)
  }

  async function confirmDelete() {
    const ok = await popup.confirm({
      tone: 'danger',
      icon: 'trash',
      title: tr('deleteCustomerTitle'),
      message: tr('deleteCustomerConfirm', { name: c.name }),
      confirmText: tr('deleteAction'),
      cancelText: tr('cancelAction')
    })
    if (ok) onDelete(c.id)
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <View style={styles.top}>
            <TouchableOpacity onPress={onClose} style={styles.back} activeOpacity={0.7}>
              <Text style={styles.backText}>{`← ${tr('back')}`}</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.head, shadow]}>
            <View style={{flexDirection:'row',alignItems:'center',gap:5}}><Text style={styles.name}>{c.name}</Text>{c.linked ? <Icon name="checkmark-circle" size={16} color={colors.milk}/> : null}</View>
            <Text style={styles.phone}>{c.phone ? `${c.phone}` : tr('phoneNotLinked')}</Text>
            <Text style={[styles.bal, isOwe && { color: colors.alert }, isClear && { color: colors.milk }]}>{balText}</Text>
            <Text style={styles.sub}>
              {tr('creditTotalLabel')} {fmt(c.given)} · {tr('paidTotalLabel')} {fmt(c.paid)} · {c.count} {tr('entriesLabel')}
            </Text>
            {c.daily ? (
              <Text style={styles.sub}>
                {tr('dailyLabel')}: {fmt(c.daily.amount)}{c.daily.reason ? ` · ${c.daily.reason}` : ''}
              </Text>
            ) : null}
          </View>

          {msg ? <Text style={[styles.msg, !!msg.startsWith('त्रुटि') && styles.msgErr]}>{msg}</Text> : null}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.act} onPress={() => remind('wa')} activeOpacity={0.8}>
              <Text style={styles.actText}>{tr('remindWhatsApp')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.act} onPress={() => remind('sms')} activeOpacity={0.8}>
              <Text style={styles.actText}>{tr('sendSms')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.act}
              onPress={openStatement}
              activeOpacity={0.8}
            >
              <Text style={styles.actText}>{tr('statementShare')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.act}
              onPress={() => setEditCust({ name: c.name, phone: c.phone || '', lang: c.lang || '' })}
              activeOpacity={0.8}
            >
              <Text style={styles.actText}>{tr('editCustomerDetails')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.act}
              onPress={() => setEditDaily({ amount: c.daily ? String(c.daily.amount) : '', reason: c.daily ? c.daily.reason : '' })}
              activeOpacity={0.8}
            >
              <Text style={styles.actText}>{c.daily ? tr('changeDailyEntry') : tr('setDailyEntry')}</Text>
            </TouchableOpacity>
          </View>

          {editCust && (
            <View style={[styles.form, shadow]}>
              <Input label={tr('customerNameLabel')} value={editCust.name} onChangeText={(v) => setEditCust({ ...editCust, name: v })} maxLength={60} />
              <Input
                label={tr('phoneOptionalRemove')}
                keyboardType="phone-pad"
                maxLength={10}
                value={editCust.phone}
                onChangeText={(v) => setEditCust({ ...editCust, phone: v })}
              />
              <Text style={styles.langLabel}>{tr('customerLangLabel')}</Text>
              <View style={styles.langRow}>
                {[['', tr('customerLangDefault')], ['hi', 'हिंदी'], ['en', 'English']].map(([key, label]) => (
                  <TouchableOpacity key={key || 'default'} style={[styles.langChip, editCust.lang === key && styles.langChipOn]} onPress={() => setEditCust({ ...editCust, lang: key })} accessibilityRole="button" accessibilityState={{ selected: editCust.lang === key }}>
                    <Text style={[styles.langText, editCust.lang === key && styles.langTextOn]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.twoBtns}>
                <Button title={tr('cancelAction')} variant="ghost" onPress={() => setEditCust(null)} style={{ flex: 1 }} />
                <Button title={tr('saveAction')} icon="checkmark" onPress={saveCustomer} loading={busy} style={{ flex: 1 }} />
              </View>
            </View>
          )}

          {editDaily && (
            <View style={[styles.form, shadow]}>
              <Text style={styles.sub}>{tr('dailyEntryHelp')}</Text>
              <Input
                label={tr('dailyAmountLabel')}
                prefix="₹"
                keyboardType="numeric"
                value={editDaily.amount}
                onChangeText={(v) => setEditDaily({ ...editDaily, amount: v })}
              />
              <Input
                label={tr('optionalReasonLabel')}
                placeholder={tr('dailyReasonExample')}
                value={editDaily.reason}
                onChangeText={(v) => setEditDaily({ ...editDaily, reason: v })}
                maxLength={60}
              />
              <View style={styles.twoBtns}>
                <Button title={tr('cancelAction')} variant="ghost" onPress={() => setEditDaily(null)} style={{ flex: 1 }} />
                <Button title={tr('saveAction')} icon="checkmark" onPress={saveDaily} loading={busy} style={{ flex: 1 }} />
              </View>
              {c.daily ? <Button title={tr('disableDailyEntry')} variant="ghost" onPress={clearDaily} style={{ marginTop: 10 }} /> : null}
            </View>
          )}

          <Text style={styles.sec}>{tr('entriesSection')}</Text>
          <View style={styles.chips}>
            {RANGES.map((r) => (
              <TouchableOpacity
                key={r.key}
                style={[styles.chip, range === r.key && styles.chipOn]}
                onPress={() => setRange(r.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, range === r.key && styles.chipTextOn]}>{tr(r.labelKey)}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.chip, range === 'custom' && styles.chipOn]}
              onPress={() => { setShowCustom((v) => !v); if (customRange) setRange('custom') }}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, range === 'custom' && styles.chipTextOn]}>{tr('customDateRange')}</Text>
            </TouchableOpacity>
          </View>
          {showCustom ? (
            <View style={[styles.form, shadow]}>
              <Input label={tr('dateFrom')} value={customFrom} onChangeText={setCustomFrom} placeholder="01/10/2026" keyboardType="numbers-and-punctuation" maxLength={10} />
              <Input label={tr('dateTo')} value={customTo} onChangeText={setCustomTo} placeholder="31/10/2026" keyboardType="numbers-and-punctuation" maxLength={10} />
              <Button title={tr('applyRange')} icon="checkmark" onPress={applyCustomRange} />
            </View>
          ) : null}
          {range !== 'all' && stmt ? (
            <Text style={styles.rangeSum}>
              {tr(rangeName)}: {tr('openingBalanceLabel')} {fmt(stmt.opening)} · {tr('creditTotalLabel')} {fmt(stmt.given)} · {tr('paidTotalLabel')} {fmt(stmt.paid)} · {tr('closingBalanceLabel')} {fmt(stmt.closing)}
            </Text>
          ) : null}
          {stmt && stmt.truncated && stmt.from === null ? <Text style={styles.rangeSum}>{tr('statementTruncated')}</Text> : null}

          {editEntry && (
            <View style={[styles.form, shadow]}>
              <Input
                label={tr('amountLabelEdit')}
                prefix="₹"
                keyboardType="numeric"
                value={editEntry.amount}
                onChangeText={(v) => setEditEntry({ ...editEntry, amount: v })}
              />
              <View style={styles.typeRow}>
                <TouchableOpacity
                  style={[styles.typeBtn, editEntry.type === 'udhar' && styles.typeOwe]}
                  onPress={() => setEditEntry({ ...editEntry, type: 'udhar' })}
                >
                  <Text style={editEntry.type === 'udhar' ? styles.typeOn : styles.typeOff}>{tr('giveCredit')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeBtn, editEntry.type === 'payment' && styles.typePaid]}
                  onPress={() => setEditEntry({ ...editEntry, type: 'payment' })}
                >
                  <Text style={editEntry.type === 'payment' ? styles.typeOn : styles.typeOff}>{tr('receivePayment')}</Text>
                </TouchableOpacity>
              </View>
              <Input
                label={tr('optionalReasonLabel')}
                value={editEntry.reason}
                onChangeText={(v) => setEditEntry({ ...editEntry, reason: v })}
                maxLength={60}
              />
              <View style={styles.twoBtns}>
                <Button title={tr('cancelAction')} variant="ghost" onPress={() => setEditEntry(null)} style={{ flex: 1 }} />
                <Button title={tr('saveAction')} icon="checkmark" onPress={saveEntry} loading={busy} style={{ flex: 1 }} />
              </View>
            </View>
          )}

          <View style={[styles.list, shadow]}>
            {!shown ? (
              <Text style={styles.note}>{tr('entryLoading')}</Text>
            ) : shown.length === 0 ? (
              <Text style={styles.note}>{tr('noEntriesForPeriod')}</Text>
            ) : (
              shown.map((t, i) => {
                const udhar = t.type === 'udhar'
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.entry, i > 0 && styles.entryLine]}
                    onPress={() => openEntry(t)}
                    activeOpacity={0.6}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reason} numberOfLines={2}>
                        {t.reason || (udhar ? tr('reasonMissingCredit') : tr('reasonMissingPayment'))}
                      </Text>
                      <Text style={styles.date}>
                        {t.pending ? `${tr('pendingLabel')} · ` : ''}{udhar ? tr('entryCreditLabel') : tr('entryPaymentLabel')} · {fmtDate(t.at)}
                      </Text>
                    </View>
                    <Text style={[styles.amt, udhar ? { color: colors.alert } : { color: colors.milk }]}>
                      {udhar ? '+' : '−'}
                      {fmt(t.amount)}
                    </Text>
                  </TouchableOpacity>
                )
              })
            )}
          </View>
          <Text style={styles.hint}>{tr('entryHistoryHint')}</Text>

          <View style={styles.bottom}>
            <TouchableOpacity
              style={styles.act}
              onPress={() =>
                shareText(
                  tr('shareLedgerInvite', { shop: shopName || tr('defaultShopName'), brand: BRAND_NAME, code: c.inviteCode })
                ).catch(() => {})
              }
              activeOpacity={0.8}
            >
              <Text style={styles.actText}>{c.linked ? tr('accountLinkedStatus') : tr('sendInviteCode', { code: c.inviteCode })}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.act, styles.del]} onPress={confirmDelete} activeOpacity={0.8}>
              <Text style={[styles.actText, { color: colors.alert }]}>{`🗑 ${tr('deleteCustomerAction')}`}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        <MessagePreview request={preview} onClose={() => setPreview(null)} actions={previewActions} />
        <PopupHost />
      </SafeAreaView>
    </Modal>
  )
}

const makeStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { padding: 18, paddingBottom: 50 },
  top: { marginBottom: 10 },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { color: colors.milk, fontWeight: '700', fontSize: 15 },
  head: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: 18, marginBottom: 12 },
  name: { fontSize: 22, fontWeight: '800', color: colors.milkDark },
  phone: { color: colors.inkSoft, fontSize: 13, marginTop: 4 },
  bal: { fontSize: 20, fontWeight: '800', color: colors.inkSoft, marginTop: 10 },
  sub: { color: colors.inkSoft, fontSize: 12, marginTop: 4 },
  msg: { backgroundColor: colors.milkLight, color: colors.milkDark, padding: 10, borderRadius: radius.sm, fontSize: 13, marginBottom: 12 },
  msgErr: { backgroundColor: colors.alertLight, color: colors.alert },
  actions: { gap: 8, marginBottom: 14 },
  act: { backgroundColor: colors.milkLight, paddingVertical: 12, borderRadius: radius.sm, alignItems: 'center' },
  actText: { color: colors.milkDark, fontWeight: '700', fontSize: 13 },
  del: { backgroundColor: colors.alertLight },
  form: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: 16, marginBottom: 14 },
  twoBtns: { flexDirection: 'row', gap: 10 },
  langLabel: { color: colors.inkSoft, fontSize: 12, fontWeight: '700', marginTop: 4 },
  langRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  langChip: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  langChipOn: { backgroundColor: colors.milkLight, borderColor: colors.milk },
  langText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  langTextOn: { color: colors.milkDark, fontWeight: '800' },
  sec: { fontSize: 17, fontWeight: '800', color: colors.milkDark, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { backgroundColor: colors.panel, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.milk },
  chipText: { color: colors.inkSoft, fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#fff' },
  rangeSum: { color: colors.inkSoft, fontSize: 12, marginBottom: 8 },
  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  typeBtn: { flex: 1, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center' },
  typeOwe: { backgroundColor: colors.alert, borderColor: colors.alert },
  typePaid: { backgroundColor: colors.brand, borderColor: colors.milk },
  typeOff: { color: colors.ink, fontWeight: '600' },
  typeOn: { color: '#fff', fontWeight: '700' },
  list: { backgroundColor: colors.panel, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 4 },
  entry: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, gap: 10 },
  entryLine: { borderTopWidth: 1, borderTopColor: colors.line },
  reason: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  date: { color: colors.inkSoft, fontSize: 11, marginTop: 2 },
  amt: { fontWeight: '800', fontSize: 14 },
  note: { color: colors.inkSoft, fontSize: 12, paddingVertical: 12 },
  hint: { color: colors.inkSoft, fontSize: 11, textAlign: 'center', marginTop: 8 },
  bottom: { gap: 8, marginTop: 20 }
})
