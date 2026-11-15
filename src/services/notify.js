import AsyncStorage from '@react-native-async-storage/async-storage'
import { normalizeNotify, planNotifications } from '../utils/notifyPlan'

// Subah (vasooli ki list) aur shaam (aaj ka hisaab) ke reminder. Phone par schedule hote hain (server nahi chahiye).
// `expo-notifications` Expo Go me ya purane build me na ho to chupchaap kuch nahi karta (false lautaata hai).
// Aaj ke aankde sirf tab jaate hain jab app aaj khuli ho; aage ke dinon ka reminder bina aankde ka hota hai.
const KEY = 'vk_notify'
const lib = () => { try { return require('expo-notifications') } catch (e) { return null } }

export async function readNotify() {
  try { return normalizeNotify(JSON.parse((await AsyncStorage.getItem(KEY)) || 'null')) } catch (e) { return normalizeNotify(null) }
}
export async function saveNotify(v) { await AsyncStorage.setItem(KEY, JSON.stringify(normalizeNotify(v))).catch(() => {}) }

/** Kya is build me notification chal sakte hain (module maujood hai)? Settings me saaf sandesh dikhane ke liye. */
export const notificationsAvailable = () => !!lib()

export async function enableNotifications() {
  const N = lib(); if (!N) return false
  try {
    let p = await N.getPermissionsAsync()
    if (!p.granted) p = await N.requestPermissionsAsync()
    return !!p.granted
  } catch (e) { return false }
}

export async function cancelAll() { const N = lib(); if (N) try { await N.cancelAllScheduledNotificationsAsync() } catch (e) { /* ignore */ } }

// given = aaj ka udhar, owed = kul baaki, todoCount/todoAmount = aaj kitno ko yaad dilana baaki.
// text = { title, today(given, owed), generic, morningToday(count, amount), morningGeneric }
export async function scheduleReminders({ given = 0, owed = 0, todoCount = 0, todoAmount = 0, text }) {
  const N = lib(); if (!N) return false
  const s = await readNotify()
  if (!s.on && !s.morningOn) return false
  try {
    await N.cancelAllScheduledNotificationsAsync()
    for (const p of planNotifications({ settings: s, todoCount })) {
      const body = p.kind === 'eveningToday' ? text.today(given, owed)
        : p.kind === 'morningToday' ? text.morningToday(todoCount, todoAmount)
        : p.kind === 'morningGeneric' ? text.morningGeneric : text.generic
      await N.scheduleNotificationAsync({ content: { title: text.title, body }, trigger: { type: 'date', date: p.at } })
    }
    return true
  } catch (e) { return false }
}

// Purane naam se bhi chalta hai
export const scheduleEvening = scheduleReminders
