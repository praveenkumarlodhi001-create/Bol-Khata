import { useRef, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import Icon from './Icon'
import { radius } from '../theme/colors'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { askAssistant } from '../services/dataService'
import { cleanReply, assistantErrorKey, CHIP_KEYS } from '../services/assistantClient'

// Phase 6: ledger assistant. The server does all counting from the signed-in shop's own entries; this screen only shows the reply,
// the choices it asks for ("which customer?", "which period?") and plain error messages. Nothing is saved on the phone.
export default function AssistantTab({ pending = 0 }) {
  const { styles, colors } = useThemedStyles(makeStyles)
  const { tr, lang } = useT()
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)
  const busyRef = useRef(false)
  const nextId = () => String(++seq.current)

  async function ask(question, customerId = null) {
    const q = String(question || '').trim()
    if (!q || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setText('')
    // choices from an earlier reply are used up once the next question is asked
    setMessages((m) => [...m.map((x) => (x.options ? { ...x, options: [] } : x)), { id: nextId(), role: 'user', text: q }])
    try {
      const reply = cleanReply(await askAssistant(q, lang, customerId))
      setMessages((m) => [...m, { id: nextId(), role: 'bot', ...reply, notePending: reply.kind === 'answer' && pending > 0 }])
    } catch (e) {
      setMessages((m) => [...m, { id: nextId(), role: 'bot', kind: 'error', text: tr(assistantErrorKey(e)), rows: [], options: [], verified: true, basis: '' }])
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Icon name="chatbubble" size={22} color={colors.milk} />
          <Text style={styles.title}>{tr('p6Title')}</Text>
        </View>
        {messages.length ? (
          <TouchableOpacity onPress={() => setMessages([])} disabled={busy} accessibilityRole="button" accessibilityLabel={tr('p6New')} hitSlop={8}>
            <Text style={styles.link}>{tr('p6New')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {!messages.length ? (
        <View style={styles.card}>
          <Text style={styles.intro}>{tr('p6Intro')}</Text>
          <Text style={styles.tryLabel}>{tr('p6TryAsking')}</Text>
          <View style={styles.chips}>
            {CHIP_KEYS.map((k) => (
              <TouchableOpacity key={k} style={styles.chip} onPress={() => ask(tr('p6Chip_' + k))} disabled={busy} accessibilityRole="button" activeOpacity={0.8}>
                <Text style={styles.chipText}>{tr('p6Chip_' + k)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.privacy}>{tr('p6Privacy')}</Text>
        </View>
      ) : null}

      {messages.map((m) =>
        m.role === 'user' ? (
          <View key={m.id} style={styles.userRow}>
            <View style={styles.userBubble}><Text style={styles.userText}>{m.text}</Text></View>
          </View>
        ) : (
          <View key={m.id} style={styles.botRow}>
            <View style={[styles.botBubble, m.kind === 'unverified' && styles.botWarn]}>
              <Text style={[styles.botText, m.kind === 'unverified' && { color: colors.alert }]} selectable>{m.text}</Text>
              {m.rows.length ? (
                <View style={styles.rows}>
                  {m.rows.map((r, i) => (
                    <View key={i} style={styles.rowLine}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowLabel}>{r.label}</Text>
                        {r.sub ? <Text style={styles.rowSub}>{r.sub}</Text> : null}
                      </View>
                      <Text style={styles.rowValue}>{r.value}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {m.notePending ? <Text style={styles.pending}>{tr('p6Pending', { n: pending })}</Text> : null}
              {m.kind === 'answer' && m.basis ? (
                <View style={styles.basisRow}>
                  <Icon name="checkmark-circle" size={14} color={colors.milk} />
                  <Text style={styles.basis}>{tr('p6Verified')} • {m.basis}</Text>
                </View>
              ) : null}
            </View>
            {m.options.length ? (
              <View style={styles.chips}>
                {m.options.map((o, i) => (
                  <TouchableOpacity key={i} style={styles.chip} onPress={() => ask(o.question, o.customerId)} disabled={busy} accessibilityRole="button" activeOpacity={0.8}>
                    <Text style={styles.chipText}>{o.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </View>
        )
      )}

      {busy ? (
        <View style={styles.botRow}>
          <View style={[styles.botBubble, styles.typing]}>
            <ActivityIndicator color={colors.milk} size="small" />
            <Text style={styles.basis}>{tr('p6Asking')}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={tr('p6Placeholder')}
          placeholderTextColor={colors.inkSoft}
          maxLength={200}
          returnKeyType="send"
          onSubmitEditing={() => ask(text)}
          editable={!busy}
          accessibilityLabel={tr('p6Placeholder')}
        />
        <TouchableOpacity style={[styles.sendBtn, (!text.trim() || busy) && styles.sendOff]} onPress={() => ask(text)} disabled={!text.trim() || busy} accessibilityRole="button" accessibilityLabel={tr('p6Send')} activeOpacity={0.8}>
          <Icon name="send" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  wrap: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '800', color: c.ink },
  link: { color: c.milk, fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  intro: { color: c.ink, fontSize: 14, lineHeight: 21 },
  tryLabel: { color: c.inkSoft, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  privacy: { color: c.inkSoft, fontSize: 11, lineHeight: 17, marginTop: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { backgroundColor: c.milkLight, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, maxWidth: '100%' },
  chipText: { color: c.milkDark, fontSize: 13, fontWeight: '600' },
  userRow: { alignItems: 'flex-end' },
  userBubble: { backgroundColor: c.milk, borderRadius: radius.lg, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '86%' },
  userText: { color: '#fff', fontSize: 14, lineHeight: 20 },
  botRow: { alignItems: 'flex-start' },
  botBubble: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: radius.lg, borderBottomLeftRadius: 4, padding: 14, maxWidth: '94%' },
  botWarn: { backgroundColor: c.alertLight, borderColor: c.alert },
  botText: { color: c.ink, fontSize: 14, lineHeight: 21 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rows: { marginTop: 10, borderTopColor: c.line, borderTopWidth: 1 },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomColor: c.line, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { color: c.ink, fontSize: 13, fontWeight: '600' },
  rowSub: { color: c.inkSoft, fontSize: 11, marginTop: 1 },
  rowValue: { color: c.ink, fontSize: 14, fontWeight: '800' },
  pending: { color: c.alert, fontSize: 11, lineHeight: 16, marginTop: 8 },
  basisRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  basis: { flexShrink: 1, color: c.inkSoft, fontSize: 11, lineHeight: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  input: { flex: 1, minHeight: 48, backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderRadius: 24, paddingHorizontal: 16, color: c.ink, fontSize: 14 },
  sendBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.milk, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 }
})
