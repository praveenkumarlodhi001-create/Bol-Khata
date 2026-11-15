import { Alert, Linking } from 'react-native'

// Asks for a runtime permission. `module` is an expo module exposing getPermissionsAsync/requestPermissionsAsync.
// Returns { granted, blocked }. blocked = Android/iOS will no longer show the system dialog, so the only way
// to allow it is the app's Settings page.
export async function ensurePermission(module) {
  let permission = typeof module.getPermissionsAsync === 'function' ? await module.getPermissionsAsync() : null
  if (permission?.granted || permission?.status === 'granted') return { granted: true, blocked: false }
  if (permission && permission.canAskAgain === false && permission.status === 'denied') return { granted: false, blocked: true }
  permission = await module.requestPermissionsAsync()
  const granted = Boolean(permission?.granted || permission?.status === 'granted')
  return { granted, blocked: !granted && permission?.canAskAgain === false }
}

export const openAppSettings = () => Linking.openSettings().catch(() => {})

// Alert that offers "Open Settings" when the permission can only be changed there.
export function permissionAlert(tr, title, message, blocked) {
  Alert.alert(title, message, blocked
    ? [{ text: tr('cancel'), style: 'cancel' }, { text: tr('openSettings'), onPress: openAppSettings }]
    : [{ text: 'OK' }])
}
