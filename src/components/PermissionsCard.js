import { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import * as Contacts from 'expo-contacts'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { ensurePermission, openAppSettings } from '../utils/permissions'

// Voice needs a native build (not Expo Go). Load it defensively, same as VoiceEntry.
let Speech = null
try {
  const lib = require('expo-speech-recognition')
  const m = lib.ExpoSpeechRecognitionModule
  if (m && typeof m.requestPermissionsAsync === 'function' && typeof m.start === 'function') Speech = m
} catch (e) {
  Speech = null
}

const toState = (p) => (!p ? 'ask' : p.granted || p.status === 'granted' ? 'granted' : p.canAskAgain === false && p.status === 'denied' ? 'blocked' : 'ask')

// Shows WHY mic / contacts do not work on this phone and gives a one-tap fix.
export default function PermissionsCard() {
  const { styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const [st, setSt] = useState({ mic: 'loading', service: true, contacts: 'loading' })
  const [busy, setBusy] = useState('')

  const check = useCallback(async () => {
    const next = { mic: 'missing', service: true, contacts: 'ask' }
    if (Speech) {
      try { next.mic = toState(await Speech.getPermissionsAsync()) } catch (e) { next.mic = 'ask' }
      try { if (typeof Speech.isRecognitionAvailable === 'function') next.service = Boolean(await Speech.isRecognitionAvailable()) } catch (e) { /* assume available */ }
    }
    try { next.contacts = toState(await Contacts.getPermissionsAsync()) } catch (e) { next.contacts = 'ask' }
    setSt(next)
  }, [])
  useEffect(() => { check() }, [check])

  async function allow(key) {
    setBusy(key)
    try { await ensurePermission(key === 'mic' ? Speech : Contacts) } catch (e) { /* status re-read below */ }
    await check()
    setBusy('')
  }

  const label = (s) => (s === 'granted' ? tr('permGranted') : s === 'blocked' ? tr('permBlocked') : s === 'missing' ? tr('permMissing') : tr('permAsk'))
  const rows = [
    { key: 'mic', title: tr('permMic'), state: st.mic, note: st.mic === 'missing' ? tr('permVoiceMissing') : st.mic !== 'granted' || st.service ? '' : tr('permVoiceService') },
    { key: 'contacts', title: tr('permContacts'), state: st.contacts, note: '' }
  ]
  return (
    <View>
      <Text style={styles.help}>{tr('permHelp')}</Text>
      {rows.map((r) => {
        const ok = r.state === 'granted' && !r.note
        return (
          <View key={r.key} style={styles.item}>
            <View style={styles.head}>
              <Text style={styles.title}>{r.title}</Text>
              <Text style={[styles.badge, ok ? styles.ok : styles.bad]}>{r.state === 'loading' ? '…' : label(r.state)}</Text>
            </View>
            {r.note ? <Text style={styles.note}>{r.note}</Text> : null}
            {r.state === 'ask' ? (
              <TouchableOpacity style={styles.btn} disabled={busy === r.key} onPress={() => allow(r.key)} accessibilityRole="button">
                <Text style={styles.btnText}>{tr('permAllow')}</Text>
              </TouchableOpacity>
            ) : null}
            {r.state === 'blocked' ? (
              <TouchableOpacity style={styles.btn} onPress={openAppSettings} accessibilityRole="button">
                <Text style={styles.btnText}>{tr('openSettings')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )
      })}
      <TouchableOpacity onPress={check} style={{ alignSelf: 'flex-start', paddingVertical: 6 }} accessibilityRole="button">
        <Text style={styles.link}>{tr('permRecheck')}</Text>
      </TouchableOpacity>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  help: { fontSize: 12, color: c.inkSoft, marginBottom: 10, lineHeight: 18 },
  item: { borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 12, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: 14, fontWeight: '700', color: c.ink },
  badge: { fontSize: 12, fontWeight: '800' },
  ok: { color: c.milk },
  bad: { color: c.alert },
  note: { fontSize: 12, color: c.inkSoft, marginTop: 6, lineHeight: 18 },
  btn: { alignSelf: 'flex-start', marginTop: 10, borderWidth: 1, borderColor: c.milk, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  btnText: { color: c.milk, fontWeight: '800', fontSize: 13 },
  link: { color: c.milk, fontWeight: '700', fontSize: 13 }
})
