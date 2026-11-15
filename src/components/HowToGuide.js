import { useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import PressScale from './anim/PressScale'
import FadeSlideIn from './anim/FadeSlideIn'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT, LANGS } from '../i18n'
import { guideSteps } from '../data/guide'

// Pehli baar / app dobara dalne par / Profile se: step-by-step "kya karna hai + kaise karein" guide, Hindi aur English dono (upar se badal sakte hain).
// Pehle "Swagat hai" popup, phir ek-ek karke popup cards. Overlay hai (Modal nahi). onClose() guide band karta hai (caller "dekh liya" flag save karta hai).
export default function HowToGuide({ isBuyer, onClose }) {
  const { styles } = useThemedStyles(makeStyles)
  const { tr, lang, setLang } = useT()
  const insets = useSafeAreaInsets()
  const steps = [{ id: 'W', icon: '👋', hows: 0, welcome: true }, ...guideSteps(isBuyer)]
  const [i, setI] = useState(0)
  const step = steps[i]
  const last = i === steps.length - 1

  return (
    <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 16) }]} accessibilityViewIsModal>
     <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.heading} accessibilityRole="header">{step.welcome ? '' : tr('gdTitle')}</Text>
        <View style={styles.langs}>
          {LANGS.map((x) => (
            <TouchableOpacity key={x.key} onPress={() => setLang(x.key)} style={[styles.langChip, lang === x.key && styles.langOn]} accessibilityRole="button" accessibilityState={{ selected: lang === x.key }}>
              <Text style={[styles.langText, lang === x.key && styles.langTextOn]}>{x.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel={tr('gdClose')} hitSlop={8}>
          <Text style={styles.skip}>{tr('gdSkip')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <FadeSlideIn key={step.id + lang} distance={14} duration={240}>
          <View style={styles.iconCircle}><Text style={styles.icon}>{step.icon}</Text></View>
          {step.welcome ? null : <Text style={styles.stepCount}>{tr('gdStep', { n: i, total: steps.length - 1 })}</Text>}
          <Text style={styles.title}>{step.welcome ? tr('gdWelcomeTitle') : tr(`gd${step.id}Title`)}</Text>

          {step.welcome ? <Text style={styles.welcome}>{tr('gdWelcomeText')}</Text> : (
          <View style={styles.whatBox}>
            <Text style={styles.label}>{tr('gdWhat')}</Text>
            <Text style={styles.what}>{tr(`gd${step.id}What`)}</Text>
          </View>)}

          {step.welcome ? null : <Text style={[styles.label, { marginTop: 18 }]}>{tr('gdHow')}</Text>}
          {Array.from({ length: step.hows }, (_, k) => (
            <View key={k} style={styles.howRow}>
              <View style={styles.num}><Text style={styles.numText}>{k + 1}</Text></View>
              <Text style={styles.how}>{tr(`gd${step.id}H${k + 1}`)}</Text>
            </View>
          ))}
          {last ? <Text style={styles.reopen}>{tr('gdReopen')}</Text> : null}
        </FadeSlideIn>
      </ScrollView>

      <View style={styles.dots}>{steps.map((s, k) => <View key={s.id} style={[styles.dot, k === i && styles.dotOn]} />)}</View>
      <View style={styles.nav}>
        {i > 0 ? (
          <TouchableOpacity style={styles.back} onPress={() => setI(i - 1)} accessibilityRole="button"><Text style={styles.backText}>{tr('gdBack')}</Text></TouchableOpacity>
        ) : <View style={{ width: 0 }} />}
        <PressScale innerStyle={styles.next} onPress={() => (last ? onClose() : setI(i + 1))} accessibilityLabel={last ? tr('gdDone') : step.welcome ? tr('gdStart') : tr('gdNext')}>
          <Text style={styles.nextText}>{last ? tr('gdDone') : step.welcome ? tr('gdStart') : tr('gdNext')}</Text>
        </PressScale>
      </View>
     </View>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 60, backgroundColor: 'rgba(10,25,20,0.62)', paddingHorizontal: 16, justifyContent: 'center' },
  card: { backgroundColor: c.bg, borderRadius: 24, padding: 16, maxHeight: '100%', flexShrink: 1 },
  welcome: { color: c.ink, fontSize: 16, lineHeight: 24, textAlign: 'center', marginBottom: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 8 },
  heading: { flex: 1, color: c.ink, fontSize: 18, fontWeight: '800' },
  langs: { flexDirection: 'row', gap: 6 },
  langChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.line, backgroundColor: c.panel },
  langOn: { backgroundColor: c.milk, borderColor: c.milk },
  langText: { color: c.ink, fontSize: 13, fontWeight: '700' },
  langTextOn: { color: '#fff' },
  skip: { color: c.inkSoft, fontSize: 14, fontWeight: '700', paddingHorizontal: 4 },
  body: { paddingVertical: 10, paddingBottom: 14 },
  iconCircle: { width: 76, height: 76, borderRadius: 38, backgroundColor: c.milkLight, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  icon: { fontSize: 36 },
  stepCount: { textAlign: 'center', color: c.inkSoft, fontSize: 12, fontWeight: '700', marginTop: 12 },
  title: { textAlign: 'center', color: c.ink, fontSize: 24, fontWeight: '800', marginTop: 4, marginBottom: 16 },
  whatBox: { backgroundColor: c.milkLight, borderRadius: radius.md, padding: 14 },
  label: { color: c.milk, fontSize: 12, fontWeight: '800', letterSpacing: 0.4, marginBottom: 6 },
  what: { color: c.ink, fontSize: 16, lineHeight: 24 },
  howRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: c.panel, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, padding: 12, marginTop: 8 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.milk, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  how: { flex: 1, color: c.ink, fontSize: 15, lineHeight: 22 },
  reopen: { color: c.inkSoft, fontSize: 13, lineHeight: 19, marginTop: 16, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, paddingVertical: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.line },
  dotOn: { width: 22, backgroundColor: c.milk },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.panel },
  backText: { color: c.ink, fontWeight: '700', fontSize: 15 },
  next: { flex: 1, backgroundColor: c.milk, borderRadius: radius.md, paddingVertical: 15, alignItems: 'center' },
  nextText: { color: '#fff', fontWeight: '800', fontSize: 16 }
})
