import AsyncStorage from '@react-native-async-storage/async-storage'
import { emptyState } from '../utils/collection'

// "Aaj ki vasooli" ki yaad (kisko reminder gaya, snooze, streak). Sirf is phone par; server nahi chahiye.
const KEY = 'vk_collect'

export async function readCollect() {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null')
    return v && typeof v === 'object' ? { ...emptyState(), ...v } : emptyState()
  } catch (e) { return emptyState() }
}
export async function saveCollect(state) { await AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}) }
