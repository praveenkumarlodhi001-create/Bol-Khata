import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import Icon from './Icon'
import CollectRow from './CollectRow'
import { radius, shadow } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { fmt } from '../utils/format'
import { buildCollection, weeklyLine, DEFAULT_GAP_DAYS } from '../utils/collection'
import FadeSlideIn from './anim/FadeSlideIn'

const SHOW = 5

// "Aaj ki vasooli": jinse paisa baaki hai unki chhoti list (pehle 5; baaki "sabhi dekhen" me). Har grahak par: yaad dilao
// (preview khulta hai, kuch chupke nahi jaata), paisa mila (yahin se entry), vaada (kab dega). Reminder sirf request hai —
// isse paisa mila nahi maana jaata. Upar: is hafte kitna aaya. Koi baaki na ho to "sab hisaab barabar".
export default function CollectionCard({ customers, summary, state, onRemind, onPromise, onPay, onOpen, onSeeAll }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const col = useMemo(() => buildCollection(customers, state), [customers, state])
  const week = weeklyLine(summary)
  if (!col.ledgerCount) return null
  const rows = col.items.slice(0, SHOW)
  const gap = (state && state.prefs && state.prefs.gap) || DEFAULT_GAP_DAYS

  return (
    <FadeSlideIn>
      <View style={[styles.card, shadow]}>
        <View style={styles.head}>
          <Icon name="cash" size={20} color={colors.milk} />
          <Text style={styles.title}>{tr('collectTitle')}</Text>
          {col.streak > 0 ? (
            <View style={styles.streak}><Icon name="repeat" size={12} color={colors.milkDark} /><Text style={styles.streakText}>{tr('collectStreak', { n: col.streak })}</Text></View>
          ) : null}
        </View>

        {week ? <Text style={styles.week} accessibilityLabel={tr('collectWeek', { paid: fmt(week.paid), owed: fmt(week.owed) })}>{tr('collectWeek', { paid: fmt(week.paid), owed: fmt(week.owed) })}</Text> : null}

        {col.nothingOwed ? (
          <View style={styles.clear}>
            <Icon name="checkmark-circle" size={22} color={colors.milk} cut={colors.panel} />
            <Text style={styles.clearText}>{tr('collectAllClear')}</Text>
          </View>
        ) : null}

        {col.totalCount > 0 ? (
          <>
            <Text style={styles.sub}>{tr('collectSub', { count: col.todoCount, amount: fmt(col.todoAmount) })}</Text>
            <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: col.totalCount, now: col.doneCount }}>
              <View style={[styles.fill, { width: `${Math.round((col.doneCount / col.totalCount) * 100)}%` }]} />
            </View>
            <Text style={styles.progress}>{tr('collectProgress', { done: col.doneCount, total: col.totalCount })}</Text>
          </>
        ) : null}

        {col.allDone ? <Text style={styles.done}>{tr('collectDone')}</Text> : null}
        {!col.nothingOwed && col.totalCount === 0 && col.hiddenCount > 0 ? <Text style={styles.done}>{tr('collectNoneToday')}</Text> : null}

        {rows.map((i) => <CollectRow key={i.id} item={i} onRemind={onRemind} onPromise={onPromise} onPay={onPay} onOpen={onOpen} />)}

        {col.items.length > SHOW ? (
          <TouchableOpacity onPress={onSeeAll} style={styles.more} accessibilityRole="button">
            <Text style={styles.moreText}>{tr('collectSeeAll', { count: col.items.length })}</Text>
          </TouchableOpacity>
        ) : null}
        {col.promisedCount > 0 ? <Text style={styles.hidden}>{tr('collectPromised', { count: col.promisedCount })}</Text> : null}
        {col.coolingCount > 0 ? <Text style={styles.hidden}>{tr('collectCooling', { count: col.coolingCount, gap })}</Text> : null}
        {col.snoozedCount > 0 ? <Text style={styles.hidden}>{tr('collectSnoozed', { count: col.snoozedCount })}</Text> : null}
      </View>
    </FadeSlideIn>
  )
}

const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.panel, borderRadius: radius.lg, padding: 16, marginBottom: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 16, fontWeight: '800', color: c.milkDark },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.milkLight, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  streakText: { color: c.milkDark, fontSize: 11, fontWeight: '800' },
  week: { color: c.milk, fontSize: 13, fontWeight: '700', marginTop: 8 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, backgroundColor: c.milkLight, borderRadius: radius.md, padding: 12 },
  clearText: { flex: 1, color: c.milkDark, fontWeight: '800', fontSize: 14 },
  sub: { color: c.ink, fontSize: 14, fontWeight: '700', marginTop: 8 },
  track: { height: 7, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden', marginTop: 8 },
  fill: { height: 7, borderRadius: 4, backgroundColor: c.milk },
  progress: { color: c.inkSoft, fontSize: 12, marginTop: 4, marginBottom: 4 },
  done: { color: c.milk, fontWeight: '700', fontSize: 13, marginTop: 6, marginBottom: 4 },
  more: { alignItems: 'center', paddingTop: 12 },
  moreText: { color: c.milk, fontWeight: '800', fontSize: 13 },
  hidden: { color: c.inkSoft, fontSize: 12, marginTop: 10, textAlign: 'center' }
})
