import { useEffect, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import { radius, shadow } from '../theme/colors'
import { useTheme } from '../theme/ThemeContext'
import { useT } from '../i18n'

// Full-screen overlay drawn INSIDE the parent screen (no nested Modal — those are unreliable on iOS).
// The shopkeeper can read and edit the text; nothing is sent until one of the buttons is pressed.
//   request: { title, text, phone, primary: 'whatsapp'|'sms', requestNote: bool, pdf?: () => Promise }
//   actions: { onWhatsApp(text), onSms(text), onShare(text) }  (each may throw — the error is shown)
export default function MessagePreview({ request, onClose, actions }) {
  const { colors } = useTheme()
  const { tr } = useT()
  const styles = makeStyles(colors)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [tone, setTone] = useState('')

  useEffect(() => { setText(request ? request.text : ''); setError(''); setBusy(''); setTone(request && request.tone ? request.tone : '') }, [request])
  // Tone badalne par text us tone ka ho jaata hai (aapka badla hua text hat jaata hai — neeche likha hai).
  const pickTone = (t) => { setTone(t.key); setText(t.text); setError('') }
  if (!request) return null

  const phone = String(request.phone || '').replace(/\D/g, '').slice(-10)
  const run = async (key, fn) => {
    if (busy) return
    if (key !== 'pdf' && !text.trim()) { setError(tr('previewEmpty')); return }
    setBusy(key); setError('')
    try { await fn() } catch (e) { setError(tr('shareFailed')) } finally { setBusy('') }
  }
  const waPrimary = request.primary !== 'sms'
  const btn = (key, label, onPress, primary) => (
    <TouchableOpacity key={key} style={[styles.btn, primary ? styles.btnPrimary : styles.btnGhost, !!busy && styles.btnOff]} disabled={!!busy} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {busy === key ? <ActivityIndicator color={primary ? '#fff' : colors.milkDark} /> : <Text style={[styles.btnText, primary ? { color: '#fff' } : { color: colors.milkDark }]}>{label}</Text>}
    </TouchableOpacity>
  )

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, shadow]}>
            <Text style={styles.title}>{request.title}</Text>
            <Text style={styles.hint}>{tr('previewEditHint')}</Text>
            <Text style={styles.to}>{phone.length === 10 ? tr('previewTo', { phone }) : tr('previewNoPhone')}</Text>
            <TextInput
              style={styles.input}
              multiline
              value={text}
              onChangeText={setText}
              maxLength={1800}
              textAlignVertical="top"
              accessibilityLabel={request.title}
            />
            {request.tones && request.tones.length ? (
              <View>
                <View style={styles.toneRow}>
                  {request.tones.map((t) => (
                    <TouchableOpacity key={t.key} style={[styles.toneChip, tone === t.key && styles.toneChipOn]} onPress={() => pickTone(t)} accessibilityRole="button" accessibilityState={{ selected: tone === t.key }} accessibilityLabel={t.label}>
                      <Text style={[styles.toneText, tone === t.key && styles.toneTextOn]}>{t.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.toneHint}>{tr('toneHint')}</Text>
              </View>
            ) : null}
            {request.requestNote ? <Text style={styles.note}>{tr('previewRequestNote')}</Text> : null}
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {btn('wa', tr('previewWhatsApp'), () => run('wa', () => actions.onWhatsApp(text)), waPrimary)}
            <View style={styles.row}>
              {btn('sms', tr('previewSms'), () => run('sms', () => actions.onSms(text)), !waPrimary)}
              {btn('share', tr('previewShare'), () => run('share', () => actions.onShare(text)), false)}
            </View>
            {request.pdf ? btn('pdf', tr('previewPdf'), () => run('pdf', request.pdf), false) : null}
            <View style={styles.row}>
              <TouchableOpacity style={styles.link} onPress={() => { setText(request.text); setTone(request.tone || ''); setError('') }}><Text style={styles.linkText}>{tr('previewReset')}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.link} onPress={onClose}><Text style={[styles.linkText, { fontWeight: '800' }]}>{tr('previewClose')}</Text></TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

const makeStyles = (colors) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 50, elevation: 50 },
  scroll: { padding: 18, paddingBottom: 40 },
  card: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: 16, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: colors.milkDark },
  hint: { fontSize: 12, color: colors.inkSoft, lineHeight: 18 },
  to: { fontSize: 12, fontWeight: '700', color: colors.ink },
  input: { minHeight: 200, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, padding: 12, color: colors.ink, fontSize: 14, lineHeight: 21, backgroundColor: colors.bg },
  note: { backgroundColor: colors.milkLight, color: colors.milkDark, padding: 10, borderRadius: radius.sm, fontSize: 12, lineHeight: 18 },
  error: { color: colors.alert, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  toneRow: { flexDirection: 'row', gap: 8 },
  toneChip: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  toneChipOn: { backgroundColor: colors.milkLight, borderColor: colors.milk },
  toneText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  toneTextOn: { color: colors.milkDark, fontWeight: '800' },
  toneHint: { color: colors.inkSoft, fontSize: 11, marginTop: 6 },
  btn: { flex: 1, minHeight: 46, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  btnPrimary: { backgroundColor: colors.brand },
  btnGhost: { backgroundColor: colors.milkLight },
  btnOff: { opacity: 0.6 },
  btnText: { fontWeight: '700', fontSize: 14, textAlign: 'center' },
  link: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  linkText: { color: colors.milk, fontSize: 13, textAlign: 'center' }
})
