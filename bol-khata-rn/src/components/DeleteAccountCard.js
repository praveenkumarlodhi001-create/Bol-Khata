import { useState } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import Button from './ui/Button'
import Input from './ui/Input'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { usePopup } from './Popup'
import { sendAccountDeleteOtp, removeAccount, authErrorMessage } from '../services/authService'

// Phase 3: deleting an account takes four deliberate steps — see what will be lost, type DELETE, prove it is you
// (password or OTP), confirm one last time. The server enforces the typed word and the password / OTP as well.
export default function DeleteAccountCard({ customers = 0, pending = 0 }) {
  const { styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const { user } = useAuth()
  const popup = usePopup()
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [devOtp, setDevOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const usesPassword = !!user?.email
  const typed = word.trim().toUpperCase() === 'DELETE'
  const proof = usesPassword ? password.length > 0 : /^\d{6}$/.test(otp)
  const seller = user?.role !== 'buyer'
  const close = () => { setOpen(false); setWord(''); setPassword(''); setOtp(''); setError('') }

  async function requestOtp() {
    setBusy(true); setError('')
    try { const r = await sendAccountDeleteOtp(); setDevOtp(r.devOtp || ''); setOtpSent(true) }
    catch (e) { setError(authErrorMessage(e)) }
    finally { setBusy(false) }
  }

  async function doDelete() {
    setError('')
    if (!typed) return setError(tr('p3DelType'))
    if (!proof) return setError(usesPassword ? tr('p3DelNeedPassword') : tr('p3DelNeedOtp'))
    const sure = await popup.confirm({ tone: 'danger', icon: 'trash', title: tr('p3DelFinalTitle'), message: tr('p3DelFinalMsg'), confirmText: tr('p3DelFinalYes') })
    if (!sure) return
    setBusy(true)
    try { await removeAccount({ password: usesPassword ? password : '', otp: usesPassword ? '' : otp, confirmText: word.trim() }) }
    catch (e) { setError(authErrorMessage(e)); setBusy(false) }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{tr('p3DelTitle')}</Text>
      {!open ? (
        <Button title={tr('p3DelStart')} tone="danger" variant="ghost" icon="trash" onPress={() => setOpen(true)} />
      ) : (
        <View>
          <Text style={styles.warn}>{seller ? tr('p3DelWhat', { customers }) : tr('p3DelWhatBuyer')}</Text>
          {pending > 0 ? <Text style={styles.warn}>{tr('p3DelPending', { n: pending })}</Text> : null}
          {seller ? <Text style={styles.hint}>{tr('p3DelBackupFirst')}</Text> : null}
          {!usesPassword && !user?.phone ? <Text style={styles.error}>{tr('deleteNeedsPhone')}</Text> : (
            <>
              <Input label={tr('p3DelType')} value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} placeholder="DELETE" />
              {usesPassword ? (
                <Input label={tr('confirmPassword')} value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••" />
              ) : (
                <>
                  <Button title={otpSent ? tr('resendOtp') : tr('sendOtp')} variant="ghost" loading={busy} onPress={requestOtp} />
                  {devOtp ? <Text style={styles.hint}>Test OTP: {devOtp}</Text> : null}
                  <Input label="OTP" value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} placeholder="6 digit OTP" />
                </>
              )}
            </>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.two}>
            <Button title={tr('p3DelCancel')} variant="ghost" onPress={close} style={{ flex: 1 }} />
            <Button title={tr('yesDelete')} tone="danger" icon="trash" loading={busy} disabled={!typed || !proof} onPress={doDelete} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  title: { fontSize: 15, fontWeight: '800', color: c.ink, marginBottom: 10 },
  warn: { color: c.alert, fontSize: 12, lineHeight: 18, marginBottom: 8, fontWeight: '600' },
  hint: { color: c.inkSoft, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  error: { color: c.alert, backgroundColor: c.alertLight, padding: 10, borderRadius: radius.md, marginVertical: 8, fontSize: 12 },
  two: { flexDirection: 'row', gap: 10, marginTop: 6 }
})
