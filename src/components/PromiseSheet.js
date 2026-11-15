import { useState } from 'react'
import { View, Text, TouchableOpacity, Pressable, StyleSheet } from 'react-native'
import Icon from './Icon'
import PressScale from './anim/PressScale'
import FadeSlideIn from './anim/FadeSlideIn'
import { radius, shadow } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { fmt, fmtDay } from '../utils/format'
import { addDays, clampPromiseDay, dayKey, promiseOptions, MAX_PROMISE_DAYS } from '../utils/collection'

// "Kab dega?": aaj / kal / 3 din / 7 din ya +/- se koi bhi tareekh (aaj se 1 saal tak). Save karne par grahak us tareekh tak
// list se hat jaata hai aur us din wapas aata hai. Overlay hai (Modal nahi), taaki upar ka message-preview theek se dikhe.
//   item = { id, name, balance, promise }     onSave(day) / onClear() -> Promise     onClose()
export default function PromiseSheet({ item, onSave, onClear, onClose }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const today = dayKey(Date.now())
  const [day, setDay] = useState(() => clampPromiseDay(item.promise && item.promise >= today ? item.promise : promiseOptions()[1].day))
  const [busy, setBusy] = useState(false)
  const run = async (fn) => { if (busy) return; setBusy(true); try { await fn() } finally { setBusy(false) } }
  const atMin = day <= today
  const atMax = day >= addDays(today, MAX_PROMISE_DAYS)

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tr('promiseCancel')} />
      <FadeSlideIn distance={24} duration={220} style={styles.sheetWrap}>
        <View style={[styles.sheet, shadow]}>
          <Text style={styles.title}>{tr('promiseTitle', { name: item.name })}</Text>
          <Text style={styles.sub}>{tr('promiseSub', { amount: fmt(item.balance) })}</Text>

          <View style={styles.chips}>
            {promiseOptions().map((o) => (
              <TouchableOpacity key={o.key} style={[styles.chip, day === o.day && styles.chipOn]} onPress={() => setDay(o.day)} accessibilityRole="button" accessibilityState={{ selected: day === o.day }}>
                <Text style={[styles.chipText, day === o.day && styles.chipTextOn]}>{tr('promise_' + o.key)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.stepper}>
            <TouchableOpacity style={[styles.step, atMin && styles.stepOff]} disabled={atMin} onPress={() => setDay(clampPromiseDay(addDays(day, -1)))} accessibilityRole="button" accessibilityLabel={tr('promiseEarlier')}>
              <Icon name="remove" size={20} color={colors.milk} />
            </TouchableOpacity>
            <View style={styles.dateBox}>
              <Icon name="calendar" size={16} color={colors.milk} />
              <Text style={styles.date}>{fmtDay(day)}</Text>
            </View>
            <TouchableOpacity style={[styles.step, atMax && styles.stepOff]} disabled={atMax} onPress={() => setDay(clampPromiseDay(addDays(day, 1)))} accessibilityRole="button" accessibilityLabel={tr('promiseLater')}>
              <Icon name="add" size={20} color={colors.milk} />
            </TouchableOpacity>
          </View>
          <Text style={styles.note}>{tr(day === today ? 'promiseNoteToday' : 'promiseNote')}</Text>

          <PressScale innerStyle={[styles.save, busy && { opacity: 0.6 }]} onPress={() => run(() => onSave(day))} disabled={busy} accessibilityLabel={tr('promiseSave')}>
            <Text style={styles.saveText}>{tr('promiseSave')}</Text>
          </PressScale>
          <View style={styles.row}>
            {item.promise ? <TouchableOpacity style={styles.link} onPress={() => run(onClear)}><Text style={[styles.linkText, { color: colors.alert }]}>{tr('promiseClear')}</Text></TouchableOpacity> : null}
            <TouchableOpacity style={styles.link} onPress={onClose}><Text style={styles.linkText}>{tr('promiseCancel')}</Text></TouchableOpacity>
          </View>
        </View>
      </FadeSlideIn>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 55, elevation: 55, justifyContent: 'flex-end' },
  sheetWrap: { width: '100%' },
  sheet: { backgroundColor: c.panel, borderTopLeftRadius: radius.lg + 6, borderTopRightRadius: radius.lg + 6, padding: 18, paddingBottom: 26, gap: 12 },
  title: { color: c.ink, fontSize: 18, fontWeight: '800' },
  sub: { color: c.inkSoft, fontSize: 13, marginTop: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: c.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  chipOn: { backgroundColor: c.milkLight, borderColor: c.milk },
  chipText: { color: c.ink, fontWeight: '700', fontSize: 14 },
  chipTextOn: { color: c.milkDark, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 46, height: 46, borderRadius: 14, backgroundColor: c.milkLight, alignItems: 'center', justifyContent: 'center' },
  stepOff: { opacity: 0.35 },
  dateBox: { flex: 1, minHeight: 46, borderRadius: 14, borderWidth: 1.5, borderColor: c.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: c.bg },
  date: { color: c.ink, fontSize: 17, fontWeight: '800' },
  note: { color: c.inkSoft, fontSize: 12, lineHeight: 18 },
  save: { backgroundColor: c.brand, borderRadius: 14, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  link: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  linkText: { color: c.milk, fontWeight: '700', fontSize: 14 }
})
