import { View, Text, StyleSheet } from 'react-native'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import FadeSlideIn from './anim/FadeSlideIn'

// Empty-state guide: tells a brand-new user exactly what to do, in 3 numbered steps. role = 'seller' | 'buyer'.
export default function GettingStarted({ role = 'seller' }) {
  const { styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const p = role === 'buyer' ? 'guideBuyer' : 'guideSeller'
  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.title}>{tr(`${p}Title`)}</Text>
      <Text style={styles.sub}>{tr(`${p}Sub`)}</Text>
      {[1, 2, 3].map((n) => (
        <FadeSlideIn key={n} delay={n * 90} style={styles.step}>
          <View style={styles.num}><Text style={styles.numText}>{n}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>{tr(`${p}S${n}`)}</Text>
            <Text style={styles.stepDesc}>{tr(`${p}S${n}d`)}</Text>
          </View>
        </FadeSlideIn>
      ))}
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, borderRadius: radius.lg, padding: 16, marginVertical: 8 },
  title: { fontSize: 18, fontWeight: '800', color: c.milkDark },
  sub: { fontSize: 13, color: c.inkSoft, marginTop: 2, marginBottom: 10 },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 8, alignItems: 'flex-start' },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  stepTitle: { color: c.ink, fontWeight: '700', fontSize: 15 },
  stepDesc: { color: c.inkSoft, fontSize: 13, lineHeight: 19, marginTop: 2 }
})
