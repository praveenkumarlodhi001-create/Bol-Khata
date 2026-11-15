# v1.16.1 — microphone and contacts permission fix

## Root cause (microphone)
`app.json` had `"microphonePermission": false` on the `expo-image-picker` plugin. That setting makes the build
*block* `android.permission.RECORD_AUDIO` (`tools:node="remove"`), which strips it from the final manifest even though
`expo-speech-recognition` adds it. A permission that is not in the manifest is never shown in Android Settings and can
never be granted — exactly the symptom reported. Removed that line; `RECORD_AUDIO` is now also listed explicitly.

## Other changes
- Speech service package visibility (`androidSpeechServicePackages`) added so Android 11+ can find Google's recogniser.
- New `src/utils/permissions.js`: one flow for mic and contacts (check → ask → if Android will no longer show the dialog,
  an **Open Settings** button).
- Contacts: the "permission needed" alert now offers Open Settings; names fall back to first/last name or company.
- `tests/permissions.test.js` fails the build if the mic permission is ever blocked or missing again.

## You must do
This is a native manifest change: **make a new build** (`eas build`) — a JS update is not enough. Uninstall the old app
first (or clear app data), install the new build, then tap the mic / Contacts and press Allow.
