import { useRef, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native'
import Icon from './Icon'
import PressScale from './anim/PressScale'
import { radius, shadow } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { fmt, fmtDay } from '../utils/format'
import { checkPayment, paymentChoices, daysSince } from '../utils/collection'

// Ek grahak ki vasooli-row: naam + kitni der + raqam, aur teen kaam — yaad dilao (preview khulta hai, kuch chupke nahi jaata),
// "paisa mila" (yahin se raqam daalo) aur "vaada" (kab tak dega). Naam par tap karne se grahak ka poora khata khulta hai.
//   item = buildCollection().items[i]
//   onPay(item, amount, over, opId) -> Promise<boolean>   (true = entry judi, panel band)
export default function CollectRow({ item, onRemind, onPromise, onPay, onOpen, card = false }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const [payOpen, setPayOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const opId = useRef(null)
  const choices = paymentChoices(item.balance)

  function openPay() {
    opId.current = `qp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` // dobara dabane par double entry nahi
    setAmount(''); setErr(''); setPayOpen(true)
  }
  async function submit() {
    if (busy) return
    const r = checkPayment(amount, item.balance)
    if (!r.ok) return setErr(tr(r.error === 'empty' ? 'collectPayEmpty' : r.error === 'max' ? 'collectPayMax' : 'collectPayBad'))
    setErr(''); setBusy(true)
    try { if (await onPay(item, r.amount, r.over, opId.current)) setPayOpen(false) } finally { setBusy(false) }
  }

  const paid = item.daysFrom === 'paid'
  const parts = []
  if (item.escalated) parts.push({ t: tr('collectEscalated', { n: item.remindCount }), bad: true })
  else if (item.late) parts.push({ t: tr('collectLate'), bad: true })
  if (item.days !== null) parts.push({ t: item.days === 0 ? tr(paid ? 'collectPaidToday' : 'collectToday') : tr(paid ? 'collectDaysPaid' : 'collectDays', { days: item.days }) })
  if (item.promiseState === 'today') parts.push({ t: tr('collectPromiseToday') })
  if (item.promiseState === 'broken') parts.push({ t: tr('collectPromiseBroken', { days: daysSince(`${item.promise}T12:00:00`) || 0 }), bad: true })
  if (!item.phone) parts.push({ t: tr('collectNoPhone') })

  return (
    <View style={[styles.row, card ? [styles.card, shadow] : styles.line]}>
      <View style={styles.top}>
        <TouchableOpacity style={{ flex: 1 }} onPress={() => onOpen && onOpen(item)} accessibilityRole="button" accessibilityLabel={tr('collectOpenA11y', { name: item.name })} hitSlop={6}>
          <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.meta} numberOfLines={2}>
            {parts.map((p, i) => <Text key={i} style={p.bad ? styles.bad : null}>{i ? ' · ' : ''}{p.t}</Text>)}
          </Text>
        </TouchableOpacity>
        <Text style={styles.amt}>{fmt(item.balance)}</Text>
      </View>

      <View style={styles.actions}>
        <PressScale style={{ flex: 1, minWidth: 110 }} innerStyle={[styles.btn, item.reminded ? styles.btnDone : styles.btnMain]} onPress={() => onRemind(item)} accessibilityLabel={`${tr('collectRemind')} ${item.name}`}>
          <Icon name={item.reminded ? 'checkmark-done' : 'chatbubble'} size={16} color={item.reminded ? colors.milkDark : '#FFFFFF'} cut={item.reminded ? colors.milkLight : colors.milk} />
          <Text style={[styles.btnText, { color: item.reminded ? colors.milkDark : '#FFFFFF' }]}>{item.reminded ? tr('collectReminded') : tr('collectRemind')}</Text>
        </PressScale>
        <PressScale innerStyle={[styles.btn, styles.btnGhost]} onPress={payOpen ? () => setPayOpen(false) : openPay} accessibilityLabel={tr('collectPaidA11y', { name: item.name })}>
          <Icon name="cash" size={16} color={colors.milk} />
          <Text style={[styles.btnText, { color: colors.milk }]}>{tr('collectPaid')}</Text>
        </PressScale>
        <PressScale innerStyle={[styles.btn, styles.btnGhost]} onPress={() => onPromise(item)} accessibilityLabel={tr('collectPromiseA11y', { name: item.name })}>
          <Icon name="calendar" size={16} color={colors.inkSoft} />
          <Text style={[styles.btnText, { color: colors.inkSoft }]}>{item.promise && item.promiseState !== 'broken' ? fmtDay(item.promise) : tr('collectPromise')}</Text>
        </PressScale>
      </View>

      {payOpen ? (
        <View style={styles.pay}>
          <View style={styles.chips}>
            <TouchableOpacity style={styles.chip} onPress={() => { setAmount(String(choices.full)); setErr('') }} accessibilityRole="button"><Text style={styles.chipText}>{tr('collectPayFull', { amount: fmt(choices.full) })}</Text></TouchableOpacity>
            {choices.half > 0 && choices.half !== choices.full ? <TouchableOpacity style={styles.chip} onPress={() => { setAmount(String(choices.half)); setErr('') }} accessibilityRole="button"><Text style={styles.chipText}>{tr('collectPayHalf', { amount: fmt(choices.half) })}</Text></TouchableOpacity> : null}
          </View>
          <View style={styles.payRow}>
            <Text style={styles.rupee}>₹</Text>
            <TextInput style={styles.input} value={amount} onChangeText={(v) => { setAmount(v); setErr('') }} keyboardType="numeric" placeholder={tr('collectPayPlaceholder')} placeholderTextColor={colors.inkSoft} maxLength={10} accessibilityLabel={tr('collectPayPlaceholder')} onSubmitEditing={submit} />
            <PressScale innerStyle={[styles.btn, styles.btnMain, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy} accessibilityLabel={tr('collectPayAdd')}>
              <Text style={[styles.btnText, { color: '#FFFFFF' }]}>{tr('collectPayAdd')}</Text>
            </PressScale>
          </View>
          {err ? <Text accessibilityRole="alert" style={styles.err}>{err}</Text> : <Text style={styles.hint}>{tr('collectPayHint')}</Text>}
        </View>
      ) : null}
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  row: {},
  card: { backgroundColor: c.panel, borderRadius: radius.lg, padding: 14, marginBottom: 10 },
  line: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, marginTop: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: c.ink, fontWeight: '700', fontSize: 15 },
  meta: { color: c.inkSoft, fontSize: 12, marginTop: 2 },
  bad: { color: c.alert, fontWeight: '700' },
  amt: { color: c.alert, fontWeight: '800', fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, minHeight: 40 },
  btnMain: { backgroundColor: c.milk },
  btnDone: { backgroundColor: c.milkLight },
  btnGhost: { borderWidth: 1, borderColor: c.line },
  btnText: { fontWeight: '800', fontSize: 13 },
  pay: { marginTop: 10, backgroundColor: c.bg, borderRadius: radius.md, padding: 10, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: c.milkLight, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { color: c.milkDark, fontWeight: '800', fontSize: 13 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rupee: { color: c.ink, fontWeight: '800', fontSize: 16 },
  input: { flex: 1, minHeight: 44, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 12, color: c.ink, fontSize: 16, backgroundColor: c.panel },
  err: { color: c.alert, fontSize: 12 },
  hint: { color: c.inkSoft, fontSize: 11 }
})
