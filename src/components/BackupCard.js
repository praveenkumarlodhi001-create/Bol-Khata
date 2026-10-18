import Icon from './Icon'
import { useCallback, useEffect, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, Share, StyleSheet } from 'react-native'
import Button from './ui/Button'
import { radius, shadow } from '../theme/colors'
import { useTheme } from '../theme/ThemeContext'
import { getBackup, previewRestore, restoreBackup, noteBackupDone, getLastBackup } from '../services/dataService'
import { ApiError } from '../services/api'
import { extractBackup, checkBackupShape, backupErrorKey } from '../services/backupFormat'
import { fmt, fmtDate, fmtShort } from '../utils/format'
import { usePopup } from './Popup'
import { useT } from '../i18n'

import { BRAND_NAME } from '../config/brand'

// Backup = the whole khata as one short text (v2: with counts and a checksum). Share it to WhatsApp ("message yourself"),
// Gmail, Drive, Notes … and paste it back on a new phone.
// Restore is a 3-step flow and can never change what is already in the ledger:
//   1. paste  ->  2. the server checks the backup and shows a PREVIEW (nothing is written)  ->  3. shopkeeper confirms.
// A customer who already has entries is skipped; new / empty customers get their entries.
export default function BackupCard({ onData, onToast }) {
  const { colors } = useTheme()
  const { tr } = useT()
  const popup = usePopup()
  const styles = makeStyles(colors)
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState('idle') // idle | paste | preview
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pv, setPv] = useState(null) // { backup, preview } while the preview is shown
  const [last, setLast] = useState(null)

  const loadLast = useCallback(() => { getLastBackup().then(setLast).catch(() => {}) }, [])
  useEffect(() => { if (open) loadLast() }, [open, loadLast])

  const messageFor = (e) => {
    if (e instanceof ApiError) return tr(backupErrorKey(e.network ? 'network' : e.code))
    return tr('p3Err_other')
  }
  const reset = () => { setStage('idle'); setText(''); setPv(null); setError('') }

  async function doBackup() {
    setBusy(true)
    setError('')
    try {
      const data = await getBackup()
      if (!data.c.length) return onToast(tr('backupEmpty'), 'err')
      const r = await Share.share({ title: `${BRAND_NAME} backup`, message: JSON.stringify(data) })
      if (!r || r.action !== Share.dismissedAction) {
        await noteBackupDone({ customers: data.c.length, entries: data.t.length })
        loadLast()
      }
    } catch (e) {
      onToast(e instanceof ApiError && e.network ? tr('p3Err_network') : (e.message || tr('backupFailed')), 'err')
    } finally {
      setBusy(false)
    }
  }

  // Step 1 -> 2: check the pasted text, then ask the server what a restore would do. Nothing is written yet.
  async function doCheck() {
    setError('')
    const got = extractBackup(text)
    if (!got.ok) return setError(tr(backupErrorKey(got.code)))
    const shape = checkBackupShape(got.backup)
    if (shape.code) return setError(tr(backupErrorKey(shape.code)))
    setBusy(true)
    try {
      const preview = await previewRestore(got.backup)
      setPv({ backup: got.backup, preview })
      setStage('preview')
    } catch (e) {
      setError(messageFor(e))
    } finally {
      setBusy(false)
    }
  }

  // Step 3: the shopkeeper has seen the preview and confirms.
  async function doRestore() {
    if (!pv) return
    const { plan } = pv.preview
    const ok = await popup.confirm({
      tone: 'warn',
      icon: 'save-outline',
      title: tr('p3RestoreConfirmTitle'),
      message: tr('p3RestoreConfirmMsg', { entries: plan.entriesToAdd, newCustomers: plan.newCustomers }),
      confirmText: tr('p3Restore')
    })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      const r = await restoreBackup(pv.backup, pv.preview.digest)
      onData(r)
      onToast(r.added ? tr('p3RestoreDone', { added: r.added, skipped: r.skipped }) : tr('p3RestoreNothing'))
      reset()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'preview_stale') { setStage('paste'); setPv(null) }
      // A timeout / lost connection can happen after the server finished: say so, repeating is safe.
      setError(e instanceof ApiError && e.network ? tr('p3RestoreUnsure') : messageFor(e))
    } finally {
      setBusy(false)
    }
  }

  const warnLines = (w) => [
    w.duplicateEntries ? tr('p3WarnDupEntries', { n: w.duplicateEntries }) : '',
    w.duplicateCustomers ? tr('p3WarnDupCustomers', { n: w.duplicateCustomers }) : '',
    w.phonesDropped ? tr('p3WarnPhones', { n: w.phonesDropped }) : '',
    w.reasonsShortened ? tr('p3WarnReasons', { n: w.reasonsShortened }) : ''
  ].filter(Boolean)
  const statusText = { new: 'p3StNew', fill: 'p3StFill', skip: 'p3StSkip', same: 'p3StSame' }

  function renderPreview() {
    const { preview } = pv
    const b = preview.backup
    const plan = preview.plan
    const nothing = plan.entriesToAdd === 0 && plan.newCustomers === 0
    return (
      <View>
        <Text style={styles.pvTitle}>{tr('p3PreviewTitle')}</Text>
        <Text style={styles.pvLine}>{tr('p3PvBackup', { customers: b.customers, entries: b.entries })}</Text>
        {preview.backupAt ? <Text style={styles.small}>{tr('p3PvDate', { date: fmtDate(preview.backupAt) })}</Text> : null}
        {b.from ? <Text style={styles.small}>{tr('p3PvRange', { from: fmtShort(b.from), to: fmtShort(b.to) })}</Text> : null}
        <Text style={styles.small}>{tr('p3PvTotals', { given: fmt(b.given), paid: fmt(b.paid) })}</Text>

        <View style={styles.pvBox}>
          {nothing
            ? <Text style={styles.pvLine}>{tr('p3PvNothing')}</Text>
            : <Text style={[styles.pvLine, { color: colors.milkDark }]}>{tr('p3PvAdd', { entries: plan.entriesToAdd, newCustomers: plan.newCustomers, fillCustomers: plan.fillCustomers })}</Text>}
          {plan.entriesToSkip > 0 ? <Text style={styles.pvLine}>{tr('p3PvSkip', { entries: plan.entriesToSkip, customers: plan.skipCustomers })}</Text> : null}
          <Text style={styles.small}>{tr('p3PvSafe')}</Text>
        </View>

        {preview.legacy ? <Text style={styles.warn}>{tr('p3PvLegacy')}</Text> : null}
        {warnLines(preview.warnings).map((line) => <Text key={line} style={styles.warn}>{line}</Text>)}

        {preview.customers.map((c) => (
          <View key={c.name} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName} numberOfLines={1}>{c.name}</Text>
              <Text style={[styles.small, { marginVertical: 0 }, c.status === 'skip' && { color: colors.alert }]}>{tr(statusText[c.status])}</Text>
            </View>
            <Text style={styles.rowAmt}>{c.entries}</Text>
          </View>
        ))}
        {preview.moreCustomers > 0 ? <Text style={styles.small}>{tr('p3MoreCustomers', { n: preview.moreCustomers })}</Text> : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={[styles.two, { marginTop: 10 }]}>
          <Button title={tr('p3Back')} variant="ghost" onPress={() => { setStage('paste'); setPv(null); setError('') }} style={{ flex: 1 }} />
          <Button title={tr('p3Restore')} onPress={doRestore} loading={busy} disabled={nothing} style={{ flex: 1 }} />
        </View>
      </View>
    )
  }

  return (
    <View style={{ marginTop: 18 }}>
      <TouchableOpacity onPress={() => setOpen(!open)} style={styles.toggle} activeOpacity={0.7}>
        <Icon name={open ? 'close' : 'save-outline'} size={18} color={colors.milk} /><Text style={styles.toggleText}>{open ? tr('backupToggleClose') : tr('backupToggle')}</Text>
      </TouchableOpacity>

      {open && (
        <View style={[styles.box, shadow]}>
          <Text style={styles.help}>{tr('backupHelp')}</Text>
          <Text style={styles.small}>
            {last ? tr('p3LastBackup', { date: fmtDate(last.at), customers: last.customers, entries: last.entries }) : tr('p3NoBackupYet')}
          </Text>
          <Button title={tr('backupSend')} icon="save-outline" onPress={doBackup} loading={busy && stage === 'idle'} />
          <View style={{ height: 10 }} />
          {stage === 'idle' && (
            <>
              <Button title={tr('backupRestore')} variant="ghost" onPress={() => { setStage('paste'); setError('') }} />
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </>
          )}
          {stage === 'paste' && (
            <>
              <Text style={styles.small}>{tr('p3PasteHelp')}</Text>
              <TextInput
                style={styles.paste}
                multiline
                placeholder={tr('backupPaste')}
                placeholderTextColor={colors.inkSoft}
                value={text}
                onChangeText={(v) => { setText(v); if (error) setError('') }}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <View style={[styles.two, { marginTop: 8 }]}>
                <Button title={tr('cancelAction')} variant="ghost" onPress={reset} style={{ flex: 1 }} />
                <Button title={tr('p3Check')} onPress={doCheck} loading={busy} disabled={!text.trim()} style={{ flex: 1 }} />
              </View>
            </>
          )}
          {stage === 'preview' && pv ? renderPreview() : null}
        </View>
      )}
    </View>
  )
}

const makeStyles = (colors) => StyleSheet.create({
  toggle: { alignItems: 'center', paddingVertical: 4 },
  toggleText: { color: colors.milk, fontSize: 14, fontWeight: '600' },
  box: { backgroundColor: colors.panel, borderRadius: radius.lg, padding: 16, marginTop: 6 },
  help: { color: colors.inkSoft, fontSize: 12, marginBottom: 8, lineHeight: 18 },
  paste: {
    minHeight: 90,
    maxHeight: 160,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    color: colors.ink,
    fontSize: 12,
    textAlignVertical: 'top',
    backgroundColor: '#FBFCFB'
  },
  small: { color: colors.inkSoft, fontSize: 11, marginVertical: 6, lineHeight: 16 },
  two: { flexDirection: 'row', gap: 10 },
  error: { color: colors.alert, backgroundColor: colors.alertLight, padding: 10, borderRadius: radius.md, marginTop: 8, fontSize: 12, lineHeight: 18 },
  warn: { color: colors.inkSoft, fontSize: 11, lineHeight: 16, marginTop: 4 },
  pvTitle: { color: colors.ink, fontSize: 15, fontWeight: '800', marginBottom: 6 },
  pvLine: { color: colors.ink, fontSize: 13, lineHeight: 19, marginBottom: 2 },
  pvBox: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 10, marginVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  rowName: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  rowAmt: { color: colors.inkSoft, fontSize: 12, marginLeft: 10 }
})
