# Bol-Khata v1.13.3 — professional fixes

## Main updates
- Improved voice-entry lifecycle handling: permission, startup, no-speech, unavailable language/device, network, and save-failure feedback.
- Uses the selected app language for Hindi/English speech recognition locale.
- Keeps recognized text available if saving fails so the user can retry.
- Improves spoken amount/name parsing, including multi-word names and comma-formatted amounts.
- Moves customer detail, contact-import, and transaction-history messages into the Hindi/English translation dictionaries.
- Keeps the app version at 1.13.3 and preserves the existing Android package ID and EAS project ID.

## Important
- Speech recognition uses a native module. Test it in an EAS development build or production build; Expo Go does not include this native module.
- The archive intentionally excludes `node_modules`, `.git`, the private `.jks` signing keystore, and `server/.env`. Keep the keystore and environment secrets in a secure place and never commit them to GitHub.
- No Android AAB build or real-device microphone test was performed in this environment.

## Run the app
From `bol-khata-rn`:
1. `npm install`
2. `npx expo install --check`
3. `npx expo start --clear`

For microphone testing, create/install a development build after dependencies and native configuration are verified.
