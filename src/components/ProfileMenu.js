import { View, Text, TouchableOpacity, Pressable, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Icon from './Icon'
import FadeSlideIn from './anim/FadeSlideIn'
import { radius, shadow } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'

// Upar avatar dabane par khulne wala menu: Profile / Bhasha badlo / Kaise istemal karein / Logout.
// Overlay hai (Modal nahi). Bahar dabane par band.
export default function ProfileMenu({ onClose, onProfile, onGuide, onLogout }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr, lang, setLang } = useT()
  const insets = useSafeAreaInsets()
  const items = [
    { key: 'profile', icon: 'person', label: tr('menuProfile'), run: onProfile },
    { key: 'lang', icon: 'language', label: tr('menuLanguage'), run: () => { setLang(lang === 'hi' ? 'en' : 'hi'); onClose() } },
    { key: 'guide', icon: 'help-circle-outline', label: tr('menuGuide'), run: onGuide },
    { key: 'logout', icon: 'logout', label: tr('menuLogout'), run: onLogout, danger: true }
  ]
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tr('menuClose')} />
      <FadeSlideIn distance={-10} duration={180} style={[styles.menuWrap, { top: insets.top + 66 }]}>
        <View style={[styles.menu, shadow]}>
          {items.map((it, i) => (
            <TouchableOpacity key={it.key} style={[styles.item, i > 0 && styles.sep]} onPress={it.run} accessibilityRole="button">
              <Icon name={it.icon} size={20} color={it.danger ? colors.alert : colors.milk} />
              <Text style={[styles.label, it.danger && { color: colors.alert }]}>{it.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </FadeSlideIn>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 50 },
  menuWrap: { position: 'absolute', right: 16, minWidth: 230 },
  menu: { backgroundColor: c.panel, borderRadius: radius.lg, borderWidth: 1, borderColor: c.line, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  sep: { borderTopWidth: 1, borderTopColor: c.line },
  label: { color: c.ink, fontSize: 15, fontWeight: '700' }
})
