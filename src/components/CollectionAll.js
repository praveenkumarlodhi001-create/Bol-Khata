import { useMemo } from 'react'
import { View, Text, FlatList, TouchableOpacity, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native'
import Icon from './Icon'
import CollectRow from './CollectRow'
import { useThemedStyles } from '../theme/ThemeContext'
import { useT } from '../i18n'
import { fmt } from '../utils/format'
import { buildCollection } from '../utils/collection'

// "Sabhi dekhen": vasooli ki poori list, FlatList me — 200+ grahak par bhi smooth (sirf dikhne wali rows banti hain).
// Overlay hai (Modal nahi), taaki message-preview / vaada-sheet iske upar dikhein.
export default function CollectionAll({ customers, state, onClose, onRemind, onPromise, onPay, onOpen }) {
  const { colors, styles } = useThemedStyles(makeStyles)
  const { tr } = useT()
  const col = useMemo(() => buildCollection(customers, state), [customers, state])
  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{tr('collectTitle')}</Text>
            <Text style={styles.sub}>{tr('collectSub', { count: col.todoCount, amount: fmt(col.todoAmount) })}</Text>
          </View>
          <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={tr('collectShowLess')}>
            <Icon name="close" size={22} color={colors.ink} />
          </TouchableOpacity>
        </View>
        <FlatList
          data={col.items}
          keyExtractor={(i) => i.id}
          renderItem={({ item }) => <CollectRow card item={item} onRemind={onRemind} onPromise={onPromise} onPay={onPay} onOpen={onOpen} />}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          ListEmptyComponent={<Text style={styles.empty}>{tr('collectAllClear')}</Text>}
        />
      </KeyboardAvoidingView>
    </View>
  )
}

const makeStyles = (c) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: c.bg, zIndex: 40, elevation: 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  title: { color: c.milkDark, fontSize: 20, fontWeight: '800' },
  sub: { color: c.inkSoft, fontSize: 13, marginTop: 2 },
  close: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, paddingBottom: 120 },
  empty: { color: c.inkSoft, textAlign: 'center', marginTop: 40, fontSize: 14 }
})
