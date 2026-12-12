const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const app = JSON.parse(fs.readFileSync(path.join(process.env.BK_ROOT || path.join(__dirname, '..'), 'app.json'), 'utf8')).expo
const plugin = (name) => (app.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name) || [])[1] || {}

test('microphone permission is declared and never blocked by another plugin', () => {
  assert.ok(app.android.permissions.includes('android.permission.RECORD_AUDIO'))
  // microphonePermission:false on expo-image-picker adds tools:node="remove" for RECORD_AUDIO and kills voice entry
  assert.notEqual(plugin('expo-image-picker').microphonePermission, false)
})
test('contacts permission is declared', () => {
  assert.ok(app.android.permissions.includes('android.permission.READ_CONTACTS'))
  assert.ok(app.plugins.some((p) => (Array.isArray(p) ? p[0] : p) === 'expo-contacts'))
})
test('speech service is visible to the app on Android 11+', () => {
  assert.ok((plugin('expo-speech-recognition').androidSpeechServicePackages || []).includes('com.google.android.googlequicksearchbox'))
})
