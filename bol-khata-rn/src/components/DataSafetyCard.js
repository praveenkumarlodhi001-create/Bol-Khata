import { useState } from 'react'
import { View, Text, TouchableOpacity, Share, StyleSheet } from 'react-native'
import Button from './ui/Button'
import Icon from './Icon'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { getExport } from '../services/dataService'
import { ApiError } from '../services/api'
import { ledgerCsv, exportCounts } from '../utils/exportCsv'
import { BRAND_NAME } from '../config/brand'

// Phase 3: account recovery status, "export my data" (CSV) and plain-language privacy information.
export default function DataSafetyCard({ onToast }) {
  const { styles, colors } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)

  // Recovery: a password account can only be recovered through a linked mobile (OTP); a mobile-only account logs in by OTP.
  const recovery = user?.phone
    ? { ok: true, text: user.email ? tr('p3RecEmailPhone', { last4: String(user.phone).slice(-4) }) : tr('p3RecPhoneOnly') }
    : { ok: false, text: tr('p3RecNone') }

  async function doExport() {
    setBusy(true)
    try {
      const data = await getExport()
      if (!exportCounts(data).entries) return onToast?.(tr('p3ExportEmpty'), 'err')
      await Share.share({ title: `${BRAND_NAME} export`, message: ledgerCsv(data) })
    } catch (e) {
      onToast?.(e instanceof ApiError && e.network ? tr('p3Err_network') : tr('p3ExportFail'), 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{tr('p3SafetyTitle')}</Text>

      <Text style={styles.sub}>{tr('p3RecTitle')}</Text>
      <View style={[styles.note, !recovery.ok && styles.noteWarn]}>
        <Icon name={recovery.ok ? 'checkmark-circle' : 'warning'} size={18} color={recovery.ok ? colors.milk : colors.alert} />
        <Text style={[styles.noteText, !recovery.ok && { color: colors.alert }]}>{recovery.text}</Text>
      </View>

      {user?.role ? (
        <>
          <Text style={styles.sub}>{tr('p3ExportTitle')}</Text>
          <Text style={styles.hint}>{tr('p3ExportHelp')}</Text>
          <Button title={tr('p3ExportBtn')} icon="save-outline" variant="ghost" onPress={doExport} loading={busy} />
        </>
      ) : null}

      <TouchableOpacity onPress={() => setShowPrivacy(!showPrivacy)} style={styles.toggle} accessibilityRole="button">
        <Text style={styles.toggleText}>{showPrivacy ? tr('p3PrivacyClose') : tr('p3PrivacyOpen')}</Text>
      </TouchableOpacity>
      {showPrivacy ? ['p3Priv1', 'p3Priv2', 'p3Priv3', 'p3Priv4', 'p3Priv5', 'p3Priv6', 'p3Priv7'].map((k) => (
        <Text key={k} style={styles.priv}>{'•  ' + tr(k)}</Text>
      )) : null}
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  title: { fontSize: 15, fontWeight: '800', color: c.ink, marginBottom: 6 },
  sub: { fontSize: 13, fontWeight: '700', color: c.ink, marginTop: 12, marginBottom: 6 },
  hint: { color: c.inkSoft, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: c.milkLight, borderRadius: radius.md, padding: 10 },
  noteWarn: { backgroundColor: c.alertLight },
  noteText: { flex: 1, color: c.ink, fontSize: 12, lineHeight: 18 },
  toggle: { paddingVertical: 12, alignItems: 'center' },
  toggleText: { color: c.milk, fontWeight: '700', fontSize: 13 },
  priv: { color: c.inkSoft, fontSize: 12, lineHeight: 19, marginBottom: 8 }
})
