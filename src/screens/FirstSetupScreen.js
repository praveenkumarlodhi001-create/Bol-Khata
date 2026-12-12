import { useState } from 'react'
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native'
import AuthLayout from '../components/ui/AuthLayout'
import Button from '../components/ui/Button'
import { radius } from '../theme/colors'
import { useTheme } from '../theme/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { setRole, setActiveMode, logout, authErrorMessage } from '../services/authService'
import { useT, LANGS } from '../i18n'

// Shown once after login: pick the language and whether this phone is used as shopkeeper or customer.
// Both can be changed later from Menu. `onDone` stores the "already asked" flag (see App.js).
export default function FirstSetupScreen({ onDone }) {
  const { colors } = useTheme()
  const { tr, lang, setLang } = useT()
  const { user } = useAuth()
  const styles = makeStyles(colors)
  const [role, setChoice] = useState(user?.activeMode || user?.role || 'seller')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function save() {
    setError(''); setLoading(true)
    try {
      if (!user?.role) await setRole(role)
      else if ((user.activeMode || user.role) !== role) await setActiveMode(role)
      onDone()
    } catch (e) {
      setError(authErrorMessage(e) || tr('roleSaveFailed'))
      setLoading(false)
    }
  }

  const options = [
    { key: 'seller', title: tr('sellerRole'), desc: tr('sellerDesc') },
    { key: 'buyer', title: tr('buyerRole'), desc: tr('buyerDesc') }
  ]

  return (
    <AuthLayout
      title={tr('setupTitle')}
      subtitle={tr('setupSub')}
      footer={<TouchableOpacity onPress={() => logout()}><Text style={styles.link}>{tr('logoutAction')}</Text></TouchableOpacity>}
    >
      <Text style={styles.label}>1. {tr('setupLangTitle')}</Text>
      <View style={styles.langRow}>
        {LANGS.map((x) => (
          <TouchableOpacity key={x.key} onPress={() => setLang(x.key)} accessibilityRole="radio" accessibilityState={{ selected: lang === x.key }} style={[styles.lang, lang === x.key && styles.optionOn]}>
            <Text style={[styles.langText, lang === x.key && styles.optTitleOn]}>{x.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>2. {tr('setupRoleTitle')}</Text>
      {options.map((o) => (
        <TouchableOpacity key={o.key} onPress={() => setChoice(o.key)} activeOpacity={0.85} accessibilityRole="radio" accessibilityState={{ selected: role === o.key }} style={[styles.option, role === o.key && styles.optionOn]}>
          <Text style={[styles.optTitle, role === o.key && styles.optTitleOn]}>{o.title}</Text>
          <Text style={styles.optDesc}>{o.desc}</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.note}>{tr('setupLater')}</Text>
      {error ? <Text style={styles.formError}>{error}</Text> : null}
      <Button title={tr('continueAction')} onPress={save} loading={loading} />
    </AuthLayout>
  )
}

const makeStyles = (colors) => StyleSheet.create({
  label: { fontSize: 15, fontWeight: '800', color: colors.ink, marginBottom: 10, marginTop: 4 },
  langRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  lang: { flex: 1, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', minHeight: 48 },
  langText: { fontSize: 16, fontWeight: '700', color: colors.ink },
  option: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, padding: 14, marginBottom: 12 },
  optionOn: { borderColor: colors.milk, backgroundColor: colors.milkLight },
  optTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  optTitleOn: { color: colors.milkDark },
  optDesc: { fontSize: 13, color: colors.inkSoft, marginTop: 4, lineHeight: 18 },
  note: { fontSize: 12, color: colors.inkSoft, marginBottom: 12 },
  link: { color: colors.milk, fontWeight: '700', fontSize: 13 },
  formError: { color: colors.alert, backgroundColor: colors.alertLight, padding: 10, borderRadius: radius.sm, fontSize: 13, marginBottom: 12 }
})
