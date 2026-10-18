# Bol-Khata v1.13.4 — configuration and roadmap update

- Aligned both app.json copies to the Bol-Khata app name and version 1.13.4.
- Set the Android package to `com.bolkhata.app` for the intended Play Console listing.
- Preserved the existing iOS bundle ID, API URL, EAS project ID, speech-recognition plugin, contacts plugin, image-picker plugin, and splash-screen configuration.
- Removed the unnecessary Android `WRITE_CONTACTS` permission; customer import only requires reading/selecting contacts.
- Updated app package metadata and release checklist.
- Added `IMPLEMENTATION-ROADMAP-v1.14.md`, covering voice reliability, WhatsApp reminders/statements, data safety, offline sync, reports, AI assistant, referral, and release gates.

## Important
This update does not claim that every roadmap feature is newly implemented or that a production AAB has been tested. Voice requires a native EAS build and real-device testing. Before publishing, confirm that the Google Play listing's package is exactly `com.bolkhata.app`.
