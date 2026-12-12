import { View, Text, StyleSheet } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { radius, shadow } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import FadeSlideIn from './anim/FadeSlideIn'

// Top card of the home screen: greeting, name, role/business line and the profile photo. A plain gradient —
// no decorative shapes — so nothing competes with the content below it.
export default function HomeHeader({ name, line, children }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  return (
    <FadeSlideIn distance={8}>
      <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, shadow]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>{tr('greetHello')}</Text>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {line ? <View style={styles.chip}><Text style={styles.chipText} numberOfLines={1}>{line}</Text></View> : null}
        </View>
        <View style={styles.avatarRing}>{children}</View>
      </LinearGradient>
    </FadeSlideIn>
  )
}

const makeStyles = () => StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius.lg + 6, paddingVertical: 20, paddingHorizontal: 20, marginBottom: 18, marginTop: 4 },
  hello: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  name: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', marginTop: 2 },
  chip: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, marginTop: 10, maxWidth: '100%' },
  chipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  avatarRing: { borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', borderRadius: 34, padding: 2 }
})
