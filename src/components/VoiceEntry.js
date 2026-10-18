import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Animated, AccessibilityInfo, Easing, AppState, Linking } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Icon from './Icon'
import { parseHindiSpeech, matchCustomers, norm } from '../services/parseHindiSpeech'
import { draftProblem } from '../services/voiceDraft'
import { radius, shadow } from '../theme/colors'
import { useTheme } from '../theme/ThemeContext'
import { useT } from '../i18n'

// Speech recognition requires a native development/production build; Expo Go does not include it.
let ExpoSpeechRecognitionModule = null
let useSpeechRecognitionEvent = () => {}
let speechModuleAvailable = false
try {
  const speechLib = require('expo-speech-recognition')
  ExpoSpeechRecognitionModule = speechLib.ExpoSpeechRecognitionModule
  useSpeechRecognitionEvent = speechLib.useSpeechRecognitionEvent || useSpeechRecognitionEvent
  speechModuleAvailable = Boolean(
    ExpoSpeechRecognitionModule &&
    typeof ExpoSpeechRecognitionModule.requestPermissionsAsync === 'function' &&
    typeof ExpoSpeechRecognitionModule.start === 'function'
  )
} catch (error) {
  speechModuleAvailable = false
}

// The native hook may keep the first listener it was given; route events through a ref so handlers always see fresh state.
function useLatestEvent(name, handler) {
  const ref = useRef(handler)
  ref.current = handler
  useSpeechRecognitionEvent(name, (event) => ref.current(event))
}

const START_TIMEOUT_MS = 8000 // the recogniser must report "start" within this time
const LISTEN_TIMEOUT_MS = 20000 // stop listening after this long
const KEYWORD_HINTS = ['उधार', 'जमा', 'रुपये', 'खाते में', 'credit', 'payment', 'paid', 'rupees']

const newOpId = () => `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
const round2 = (n) => Math.round(n * 100) / 100

// With several recognition alternatives, prefer the one that gives name + amount + type.
function bestParse(alternatives) {
  let best = null
  let bestScore = -1
  for (const text of alternatives) {
    const parsed = parseHindiSpeech(text)
    const score = (parsed.name ? 1 : 0) + (parsed.amount ? 1 : 0) + (parsed.type ? 1 : 0)
    if (score > bestScore) { best = parsed; bestScore = score }
  }
  return best
}

export default function VoiceEntry({ onAdd, customers = [] }) {
  const { colors } = useTheme()
  const { tr, lang } = useT()
  const styles = makeStyles(colors)
  const [listening, setListening] = useState(false)
  const [starting, setStarting] = useState(false)
  const [draft, setDraft] = useState(null) // editable confirmation: { rawText, name, amount, type, reason, paymentConfirmed, warnings }
  const [error, setError] = useState(null) // i18n key
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [speechLang, setSpeechLang] = useState(lang === 'en' ? 'en-IN' : 'hi-IN')
  const resultReceived = useRef(false)
  const errorShown = useRef(false)
  const timedOut = useRef(false)
  const triedOnDevice = useRef(false)
  const startedRef = useRef(false)
  const busyRef = useRef(false) // guards repeated taps
  const savingRef = useRef(false)
  const attempt = useRef(null) // { opId, sig } of the last save attempt, so a retry does not create a duplicate
  const startTimer = useRef(null)
  const listenTimer = useRef(null)
  const pulse = useRef(new Animated.Value(0)).current
  const bars = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.35))).current
  const [reduceMotion, setReduceMotion] = useState(false)

  const clearTimers = useCallback(() => {
    if (startTimer.current) clearTimeout(startTimer.current)
    if (listenTimer.current) clearTimeout(listenTimer.current)
    startTimer.current = null
    listenTimer.current = null
  }, [])

  const abortSpeech = useCallback(() => {
    try { ExpoSpeechRecognitionModule?.abort?.() } catch (e) { /* already stopped */ }
  }, [])

  useEffect(() => {
    let alive = true
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (alive) setReduceMotion(value) }).catch(() => {})
    return () => {
      alive = false
      pulse.stopAnimation()
      bars.forEach((value) => value.stopAnimation())
    }
  }, [pulse, bars])

  // Stop the microphone when the screen closes or the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && (busyRef.current || startedRef.current)) {
        errorShown.current = true // an intentional stop, not a recognition failure
        clearTimers(); abortSpeech(); busyRef.current = false; startedRef.current = false
        setListening(false); setStarting(false)
      }
    })
    return () => { sub.remove(); clearTimers(); abortSpeech() }
  }, [abortSpeech, clearTimers])

  useEffect(() => {
    if (!listening || reduceMotion) {
      pulse.stopAnimation()
      pulse.setValue(0)
      bars.forEach((value) => { value.stopAnimation(); value.setValue(0.35) })
      return undefined
    }
    const ring = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 850, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true })
    ]))
    ring.start()
    const loops = bars.map((value, index) => Animated.loop(Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 220 + index * 35, useNativeDriver: true }),
      Animated.timing(value, { toValue: 0.25, duration: 220 + index * 35, useNativeDriver: true })
    ])))
    loops.forEach((animation) => animation.start())
    return () => { ring.stop(); loops.forEach((animation) => animation.stop()) }
  }, [listening, reduceMotion, pulse, bars])

  const fail = useCallback((key) => { errorShown.current = true; setError(key) }, [])

  const contextualStrings = useMemo(
    () => [...new Set([...(customers || []).map((c) => c?.name).filter(Boolean).slice(0, 80), ...KEYWORD_HINTS])],
    [customers]
  )

  // Starts the recogniser. onDevice=true is the offline retry after a network error.
  const beginRecognition = useCallback((onDevice) => {
    resultReceived.current = false
    errorShown.current = false
    timedOut.current = false
    startedRef.current = false
    clearTimers()
    startTimer.current = setTimeout(() => {
      if (!startedRef.current) {
        abortSpeech(); busyRef.current = false
        setStarting(false); setListening(false)
        fail('speechStartTimeout')
      }
    }, START_TIMEOUT_MS)
    ExpoSpeechRecognitionModule.start({
      lang: speechLang,
      interimResults: false,
      maxAlternatives: 3,
      continuous: false,
      addsPunctuation: false,
      contextualStrings,
      requiresOnDeviceRecognition: Boolean(onDevice),
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1800 }
    })
  }, [abortSpeech, clearTimers, contextualStrings, fail, speechLang])

  useLatestEvent('start', () => {
    startedRef.current = true
    if (startTimer.current) { clearTimeout(startTimer.current); startTimer.current = null }
    listenTimer.current = setTimeout(() => {
      timedOut.current = true
      try { ExpoSpeechRecognitionModule.stop() } catch (e) { abortSpeech() }
    }, LISTEN_TIMEOUT_MS)
    setStarting(false)
    setListening(true)
  })
  useLatestEvent('end', () => {
    clearTimers()
    startedRef.current = false
    busyRef.current = false
    setStarting(false)
    setListening(false)
    if (!resultReceived.current && !errorShown.current) fail(timedOut.current ? 'speechTimeout' : 'speechNoSpeech')
  })
  useLatestEvent('result', (event) => {
    const results = Array.isArray(event?.results) ? event.results : []
    const alternatives = results.map((r) => r?.transcript).filter((t) => typeof t === 'string' && t.trim())
    if (!alternatives.length) return
    resultReceived.current = true
    const parsed = bestParse(alternatives)
    attempt.current = null
    setSaveFailed(false)
    setDraft({
      rawText: parsed.rawText,
      name: parsed.name || '',
      amount: parsed.amount ? String(parsed.amount) : '',
      type: parsed.type, // null when unclear — the shopkeeper must choose
      reason: '',
      paymentConfirmed: false,
      warnings: parsed.warnings
    })
    setError(null)
  })
  useLatestEvent('error', (event) => {
    clearTimers()
    const code = event?.error
    startedRef.current = false
    // "aborted" is what we cause ourselves (backgrounding, speak-again, cancel) — not a user-facing error.
    if (code === 'aborted') { busyRef.current = false; setStarting(false); setListening(false); return }
    // Network error: retry once with the on-device recogniser, which can work offline.
    if (code === 'network' && !triedOnDevice.current && typeof ExpoSpeechRecognitionModule?.supportsOnDeviceRecognition === 'function') {
      let supported = false
      try { supported = Boolean(ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) } catch (e) { supported = false }
      if (supported) {
        triedOnDevice.current = true
        try { beginRecognition(true); return } catch (e) { /* fall through to the offline message */ }
      }
    }
    busyRef.current = false
    setStarting(false)
    setListening(false)
    fail(
      code === 'not-allowed' ? 'micPermission'
        : code === 'no-speech' || code === 'speech-timeout' ? 'speechNoSpeech'
          : code === 'language-not-supported' ? 'speechLanguageUnsupported'
            : code === 'network' ? 'speechOffline'
              : code === 'audio-capture' ? 'speechAudioCapture'
                : code === 'service-not-allowed' ? 'speechServiceDenied'
                  : code === 'busy' ? 'speechBusy'
                    : 'speechError'
    )
  })

  async function toggleListening() {
    if (!speechModuleAvailable) { setError('voiceUnavailable'); return }
    if (listening || starting) {
      // Tapping again stops listening; the recogniser then returns what it heard so far.
      try { ExpoSpeechRecognitionModule.stop() } catch (e) { abortSpeech(); busyRef.current = false; setListening(false); setStarting(false) }
      return
    }
    if (busyRef.current || saving) return // ignore repeated taps while a start is in progress
    busyRef.current = true
    setError(null)
    setStarting(true)
    triedOnDevice.current = false
    try {
      let permission = typeof ExpoSpeechRecognitionModule.getPermissionsAsync === 'function'
        ? await ExpoSpeechRecognitionModule.getPermissionsAsync()
        : null
      if (!permission?.granted) {
        if (permission && permission.canAskAgain === false && permission.status === 'denied') {
          busyRef.current = false; setStarting(false); fail('micDeniedForever'); return
        }
        permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
        if (!permission?.granted) {
          busyRef.current = false; setStarting(false)
          fail(permission?.canAskAgain === false ? 'micDeniedForever' : 'micPermission')
          return
        }
      }
      if (typeof ExpoSpeechRecognitionModule.isRecognitionAvailable === 'function' && !ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        busyRef.current = false; setStarting(false); fail('speechUnavailableOnDevice'); return
      }
      beginRecognition(false)
    } catch (e) {
      clearTimers()
      busyRef.current = false
      setStarting(false)
      setListening(false)
      fail('speechStartFailed')
    }
  }

  // ---- confirmation form ----
  const patch = (changes) => { setDraft((d) => (d ? { ...d, ...changes } : d)); setSaveFailed(false) }
  const problem = draft ? draftProblem(draft) : null
  const matches = useMemo(() => (draft ? matchCustomers(draft.name, customers) : []), [draft, customers])
  const exact = draft ? (customers || []).find((c) => norm(c?.name || '') === norm(String(draft.name || '').trim())) : null

  async function save() {
    if (!draft || savingRef.current) return
    const why = draftProblem(draft)
    if (why) { setError(why); return }
    const name = draft.name.trim()
    const amount = round2(Number.parseFloat(String(draft.amount).replace(/,/g, '')))
    const reason = (draft.reason || '').trim()
    // Same content as the previous failed attempt → reuse its operation id so a retry cannot double-save.
    const sig = `${name}|${amount}|${draft.type}|${reason}`
    if (!attempt.current || attempt.current.sig !== sig) attempt.current = { opId: newOpId(), sig }
    savingRef.current = true
    setSaving(true)
    setError(null)
    try {
      const saved = await onAdd(name, amount, draft.type, reason, '', null, attempt.current.opId)
      if (saved) { setDraft(null); setSaveFailed(false); attempt.current = null }
      else { setSaveFailed(true); setError('speechSaveFailed') } // the draft and transcript stay on screen
    } catch (e) {
      setSaveFailed(true)
      setError('speechSaveFailed')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function speakAgain() {
    setDraft(null); setError(null); setSaveFailed(false); attempt.current = null
    toggleListening()
  }

  const busy = listening || starting
  const warningKeys = draft ? [
    draft.warnings.includes('multipleAmounts') ? 'voiceMultipleAmounts' : null,
    draft.warnings.includes('noType') ? 'voiceNoType' : null,
    !draft.name || !draft.amount ? 'voiceParseFailed' : null
  ].filter(Boolean) : []

  return (
    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, shadow]}>
      <View style={styles.langRow} accessibilityRole="radiogroup" accessibilityLabel={tr('voiceLangLabel')}>
        {[{ code: 'hi-IN', label: tr('voiceLangHi') }, { code: 'en-IN', label: tr('voiceLangEn') }].map((item) => (
          <TouchableOpacity key={item.code} disabled={busy} onPress={() => setSpeechLang(item.code)} accessibilityRole="radio" accessibilityState={{ selected: speechLang === item.code }}
            style={[styles.langChip, speechLang === item.code && styles.langChipOn]}>
            <Text style={[styles.langText, speechLang === item.code && styles.langTextOn]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.micWrap}>
        {listening && !reduceMotion ? <Animated.View pointerEvents="none" style={[styles.pulseRing, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.65] }) }] }]} /> : null}
        <TouchableOpacity style={[styles.micBtn, busy && styles.micBtnListening]} onPress={toggleListening} disabled={saving} accessibilityRole="button" accessibilityLabel={tr('micButton')} accessibilityState={{ busy }} hitSlop={10}>
          <Icon name="mic" size={28} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      {listening && !reduceMotion ? <View style={styles.waveform} accessibilityElementsHidden>{bars.slice(1, 4).map((bar, index) => <Animated.View key={index} style={[styles.waveBar, { transform: [{ scaleY: bar }] }]} />)}</View> : null}
      <Text style={styles.hint}>{starting ? tr('voiceStarting') : listening ? tr('voiceListening') : tr('voiceHint')}</Text>
      <Text style={styles.example}>{tr('voiceExample')}</Text>
      {starting ? <ActivityIndicator color="#FFFFFF" style={{ marginTop: 8 }} /> : null}
      {error ? (
        <View accessibilityRole="alert">
          <Text style={styles.error}>{tr(error)}</Text>
          {error === 'micDeniedForever' ? (
            <TouchableOpacity style={styles.settingsBtn} onPress={() => Linking.openSettings().catch(() => {})} accessibilityRole="button">
              <Text style={styles.settingsText}>{tr('openSettings')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {draft ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{tr('voiceConfirmTitle')}</Text>
          <Text style={styles.heard}>{tr('voiceHeardLabel')}: “{draft.rawText}”</Text>
          {warningKeys.map((key) => <Text key={key} style={styles.warn}>{tr(key)}</Text>)}

          <Text style={styles.label}>{tr('voiceNameLabel')}</Text>
          <TextInput style={styles.input} value={draft.name} onChangeText={(v) => patch({ name: v })} maxLength={60} placeholder={tr('nameExample')} placeholderTextColor={colors.inkSoft} editable={!saving} />
          {matches.length > 0 && !exact ? (
            <View>
              <Text style={styles.small}>{tr('voiceExistingCustomers')}</Text>
              <View style={styles.chips}>
                {matches.map((c) => (
                  <TouchableOpacity key={c.id || c.name} style={styles.chip} onPress={() => patch({ name: c.name })} disabled={saving}><Text style={styles.chipText}>{c.name}</Text></TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}
          {draft.name.trim() ? <Text style={styles.small}>{exact ? tr('voiceExistingMatch', { name: exact.name }) : tr('voiceNewCustomer', { name: draft.name.trim() })}</Text> : null}

          <Text style={styles.label}>{tr('voiceAmountLabel')}</Text>
          <TextInput style={styles.input} value={draft.amount} onChangeText={(v) => patch({ amount: v.replace(/[^0-9.,]/g, '') })} keyboardType="decimal-pad" maxLength={11} placeholder="0" placeholderTextColor={colors.inkSoft} editable={!saving} />

          <Text style={styles.label}>{tr('voiceTypeLabel')}</Text>
          <View style={styles.typeRow}>
            <TouchableOpacity style={[styles.typeBtn, draft.type === 'udhar' && styles.typeOwe]} onPress={() => patch({ type: 'udhar' })} disabled={saving} accessibilityRole="radio" accessibilityState={{ selected: draft.type === 'udhar' }}>
              <Text style={draft.type === 'udhar' ? styles.typeOn : styles.typeOff}>{tr('giveCredit')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.typeBtn, draft.type === 'payment' && styles.typePaid]} onPress={() => patch({ type: 'payment' })} disabled={saving} accessibilityRole="radio" accessibilityState={{ selected: draft.type === 'payment' }}>
              <Text style={draft.type === 'payment' ? styles.typeOn : styles.typeOff}>{tr('receivePayment')}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>{tr('voiceReasonLabel')}</Text>
          <TextInput style={styles.input} value={draft.reason} onChangeText={(v) => patch({ reason: v })} maxLength={60} placeholder={tr('reasonExample')} placeholderTextColor={colors.inkSoft} editable={!saving} />

          {draft.type === 'payment' ? (
            <View>
              <Text style={styles.small}>{tr('voicePaymentNote')}</Text>
              <TouchableOpacity style={styles.checkRow} onPress={() => patch({ paymentConfirmed: !draft.paymentConfirmed })} disabled={saving} accessibilityRole="checkbox" accessibilityState={{ checked: !!draft.paymentConfirmed }}>
                <View style={[styles.checkBox, draft.paymentConfirmed && styles.checkBoxOn]}>{draft.paymentConfirmed ? <Icon name="checkmark" size={16} color="#fff" /> : null}</View>
                <Text style={styles.checkText}>{tr('voiceConfirmPayment')}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {problem && problem !== 'voiceConfirmPayment' ? <Text style={styles.problem}>{tr(problem)}</Text> : null}
          {saveFailed ? <Text style={styles.problem}>{tr('voiceTranscriptKept')}</Text> : null}

          <TouchableOpacity style={[styles.saveBtn, (!!problem || saving) && styles.btnDisabled]} onPress={save} disabled={!!problem || saving} accessibilityRole="button">
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{saveFailed ? tr('voiceRetrySave') : tr('voiceSave')}</Text>}
          </TouchableOpacity>
          <View style={styles.confirmRow}>
            <TouchableOpacity style={styles.btnGhost} onPress={speakAgain} disabled={saving}><Text style={styles.btnGhostText}>{tr('voiceSpeakAgain')}</Text></TouchableOpacity>
            <TouchableOpacity style={styles.btnGhost} onPress={() => { setDraft(null); setError(null); setSaveFailed(false); attempt.current = null }} disabled={saving}><Text style={styles.btnGhostText}>{tr('cancel')}</Text></TouchableOpacity>
          </View>
        </View>
      ) : null}
    </LinearGradient>
  )
}

const makeStyles = (colors) => StyleSheet.create({
  card: { borderRadius: radius.lg, padding: 24, alignItems: 'center', marginBottom: 16 },
  langRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  langChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  langChipOn: { backgroundColor: '#FFFFFF' },
  langText: { color: '#FFF9EC', fontSize: 12, fontWeight: '700' },
  langTextOn: { color: colors.milkDark },
  micWrap: { width: 104, height: 94, alignItems: 'center', justifyContent: 'center' },
  pulseRing: { position: 'absolute', width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: '#D9A441' },
  waveform: { height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginBottom: 8 },
  waveBar: { width: 4, height: 16, borderRadius: 2, backgroundColor: '#D9A441' },
  micBtn: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: 'rgba(255,255,255,0.5)', backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  micBtnListening: { backgroundColor: colors.alert, borderColor: '#FFFFFF' },
  hint: { color: '#FFF9EC', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  example: { color: '#FFF9EC', opacity: 0.85, fontSize: 12, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  error: { color: '#FFE1DB', fontSize: 13, marginTop: 10, textAlign: 'center', lineHeight: 19 },
  settingsBtn: { alignSelf: 'center', marginTop: 8, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.sm, minHeight: 40, justifyContent: 'center' },
  settingsText: { color: colors.milkDark, fontWeight: '700', fontSize: 13 },
  panel: { marginTop: 14, backgroundColor: colors.panel, borderRadius: radius.md, padding: 14, width: '100%' },
  panelTitle: { color: colors.milkDark, fontWeight: '800', fontSize: 15 },
  heard: { color: colors.inkSoft, fontSize: 12, lineHeight: 18, marginTop: 4 },
  warn: { color: colors.alert, backgroundColor: colors.alertLight, padding: 8, borderRadius: radius.sm, fontSize: 12, lineHeight: 17, marginTop: 8 },
  label: { color: colors.ink, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  input: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, height: 46, color: colors.ink, fontSize: 15, backgroundColor: colors.bg },
  small: { color: colors.inkSoft, fontSize: 11, lineHeight: 16, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { backgroundColor: colors.milkLight, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, minHeight: 34, justifyContent: 'center' },
  chipText: { color: colors.milkDark, fontWeight: '700', fontSize: 13 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeBtn: { flex: 1, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  typeOwe: { backgroundColor: colors.alert, borderColor: colors.alert },
  typePaid: { backgroundColor: colors.milk, borderColor: colors.milk },
  typeOff: { color: colors.ink, fontWeight: '600' },
  typeOn: { color: '#fff', fontWeight: '700' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: 40 },
  checkBox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.milk, alignItems: 'center', justifyContent: 'center' },
  checkBoxOn: { backgroundColor: colors.milk },
  checkText: { flex: 1, color: colors.ink, fontWeight: '600', fontSize: 13 },
  problem: { color: colors.alert, fontSize: 12, marginTop: 10, lineHeight: 17 },
  saveBtn: { marginTop: 14, backgroundColor: colors.milk, borderRadius: radius.sm, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  btnDisabled: { opacity: 0.45 },
  confirmRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  btnGhost: { flex: 1, backgroundColor: colors.milkLight, borderRadius: radius.sm, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  btnGhostText: { color: colors.milkDark, fontWeight: '700', fontSize: 13, textAlign: 'center' }
})
