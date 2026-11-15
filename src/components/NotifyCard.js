import { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import Button from './ui/Button'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { readNotify, saveNotify, enableNotifications, cancelAll, notificationsAvailable } from '../services/notify'
import { EVENING_HOURS, MORNING_HOURS, DEFAULT_NOTIFY } from '../utils/notifyPlan'
import { GAP_CHOICES } from '../utils/collection'

const hourLabel = (h) => `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`

// Reminder settings: shaam ka hisaab, subah ki vasooli-list (dono ka time chuno), aur ek grahak ko kitne din me ek baar
// yaad dilana hai. gap / onGap na mile to sirf notification wala hissa dikhta hai.
export default function NotifyCard({ onToast, onChanged, gap, onGap }) {
  const { styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const [s, setS] = useState(DEFAULT_NOTIFY)
  const available = notificationsAvailable()
  useEffect(() => { readNotify().then(setS) }, [])

  async function toggle(slot) {
    const key = slot === 'morning' ? 'morningOn' : 'on'
    if (s[key]) {
      const n = { ...s, [key]: false }
      setS(n); await saveNotify(n)
      if (!n.on && !n.morningOn) await cancelAll(); else onChanged?.()
      return
    }
    if (!(await enableNotifications())) return onToast?.(tr('notifyDenied'), 'err')
    const n = { ...s, [key]: true }
    setS(n); await saveNotify(n); onChanged?.(); onToast?.(tr('notifyOn'))
  }
  async function pickHour(slot, h) {
    const key = slot === 'morning' ? 'morningHour' : 'hour'
    const n = { ...s, [key]: h }
    setS(n); await saveNotify(n)
    if (n.on || n.morningOn) onChanged?.()
  }

  const slot = (name, titleKey, helpKey, onKey, hourKey, hours) => (
    <View style={styles.block}>
      <Text style={styles.title}>{tr(titleKey)}</Text>
      <Text style={styles.hint}>{tr(helpKey)}</Text>
      {s[onKey] ? <View style={styles.row}>{hours.map((h) => (
        <TouchableOpacity key={h} onPress={() => pickHour(name, h)} style={[styles.chip, s[hourKey] === h && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: s[hourKey] === h }}>
          <Text style={[styles.chipText, s[hourKey] === h && styles.chipTextOn]}>{hourLabel(h)}</Text>
        </TouchableOpacity>
      ))}</View> : null}
      <Button title={s[onKey] ? tr('turnOff') : tr('turnOn')} variant={s[onKey] ? 'ghost' : 'primary'} onPress={() => toggle(name)} />
    </View>
  )

  return (
    <View style={styles.card}>
      {slot('morning', 'morningReminder', 'morningReminderHelp', 'morningOn', 'morningHour', MORNING_HOURS)}
      <View style={styles.sep} />
      {slot('evening', 'eveningReminder', 'eveningReminderHelp', 'on', 'hour', EVENING_HOURS)}
      {!available ? <Text style={styles.warn}>{tr('notifyUnavailable')}</Text> : null}
      {onGap ? (
        <>
          <View style={styles.sep} />
          <Text style={styles.title}>{tr('gapTitle')}</Text>
          <Text style={styles.hint}>{tr('gapHelp')}</Text>
          <View style={styles.row}>{GAP_CHOICES.map((g) => (
            <TouchableOpacity key={g} onPress={() => onGap(g)} style={[styles.chip, gap === g && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: gap === g }}>
              <Text style={[styles.chipText, gap === g && styles.chipTextOn]}>{g === 1 ? tr('gapDaily') : tr('gapEvery', { n: g })}</Text>
            </TouchableOpacity>
          ))}</View>
        </>
      ) : null}
    </View>
  )
}
const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  block: {},
  sep: { height: 1, backgroundColor: c.line, marginVertical: 14 },
  title: { fontSize: 15, fontWeight: '800', color: c.ink },
  hint: { color: c.inkSoft, fontSize: 12, marginTop: 4, marginBottom: 10, lineHeight: 18 },
  warn: { color: c.alert, fontSize: 12, marginTop: 12, lineHeight: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: c.milkLight, borderColor: c.milk },
  chipText: { color: c.ink, fontWeight: '600' },
  chipTextOn: { color: c.milkDark }
})
