# v1.21.0 — "Aaj ki vasooli" poori tarah rozmarra ke kaam ka (Part A, 9 sudhaar ek version me)

## Sahi ginti
- **"Der" ab aakhri PAYMENT se** (server ka naya `lastPaidAt`), aakhri koi bhi entry se nahi. Purane data me `lastPaidAt` na ho to
  server pehli baar customer list kholte hi use entries se bhar deta hai (migration nahi chahiye); phir bhi na mile to purana tareeka (`lastAt`).
  Card me likha aata hai "N din se paise nahi aaye".
  - *Dhyan:* kisi ne 100 din pehle paisa diya aur kal naya udhaar liya, to wo "bahut der" dikhega. Ye aapke bataye hisaab ke mutabik hai;
    chaho to agle version me "sabse purane baaki udhaar se" ginti kar sakte hain.
- **"Is hafte ₹X vasool hue, ₹Y baaki"** card ke upar — asli payment entries se (Somvaar 00:00 IST se hafta). Phone me ruki payments bhi judti hain.
- **"Sab hisaab barabar"** — koi baaki na ho to chhota message (aur "aaj ke liye koi nahi" jab baaki sab vaade/haal ke reminder par hon).

## Vaada ("Kal dunga")
- "Kal" button ki jagah **"Vaada"**: aaj / kal / 3 din / 7 din ya +/- se koi bhi tareekh (aaj se 1 saal tak). Us din tak naam list se hat jaata hai
  aur wahi din wapas aata hai; beet jaye to "Vaada toota (N din pehle)" laal nishan ke saath upar.
- Server par save hota hai (`promiseAt`), isliye doosre phone par bhi dikhta hai. Poora paisa chukne par apne aap hat jaata hai.
- Net na ho to vaada phone me rukta hai aur net aane par server ko jaata hai. Purane "kal" (snooze) wale saved state bhi chalte hain.

## Spam roko
- Settings -> Reminder me **"Yaad dilane ka antar": roz / har 3 din / har 7 din** (default 3). Reminder ke baad grahak itne din list se hat jaata hai
  ("N logon ko haal me yaad dilaya" likha aata hai).
- 2 reminder ke baad bhi paisa na aaye to **"Zyada der"** (laal) aur wo sabse upar. Beech me kuch paisa aaya (balance ghata / naya `lastPaidAt`) to ginti 0.
  Ek hi din me WhatsApp + SMS dono bhejne par ek hi reminder gina jaata hai.
- Reminder ka itihaas sirf is phone par rehta hai (doosre phone par alag).

## Reminder ka tone aur bhasha
- 3 text: **naram / seedha / aakhri yaad**. Pehli baar naram, doosri baar seedha, uske baad aakhri apne aap chuna jaata hai; preview me chip se badal sakte ho.
  Reminder phir bhi kabhi chupke nahi jaata: pehle editable preview, phir aapka tap. Reminder bheja gaya = paisa mila, aisa kabhi mark nahi hota.
- Har grahak ki **reminder ki bhasha** (Customer detail -> Edit: dukaan jaisi / हिंदी / English), server par `lang`.

## Jaldi "Paisa mila"
- Card se hi **"Paise mile"**: poora / aadha / apni raqam -> pehle poochta hai -> payment entry (offline bhi chalti hai, double-tap par double entry nahi).
  Baaki se zyada raqam par alag chetavani (rokta nahi). Poora chukne par naam list se hat jaata hai.
- **Naam par tap** karne se grahak ka poora khata (CustomerDetail) khulta hai.

## Notification
- **Subah (vasooli list) aur shaam (aaj ka hisaab) dono**, har ek ka apna time (subah 7-10, shaam 7-9).
- **Zaroori fix:** `expo-notifications` package `package.json` / `app.json` me tha hi nahi, isliye asli build me notification chalte hi nahi the
  (code chupchaap kuch nahi karta tha). Ab jod diya hai. **Naya `eas build` zaroori hai**; Expo Go / purane APK me settings me saaf likha aata hai.

## Bade list ke liye
- Vasooli card ke **"Sabhi dekhen" me FlatList** (sirf dikhne wali rows banti hain). Customer list me sirf shuru ke 12 cards animate hote hain.

## Bug fix (v1.20.0 me tha)
- `MyAccounts.js` me `Linking` do baar import tha ("already declared") — app bundle hi nahi banta. Ek import hata diya.

## Server (deploy zaroori nahi, par nayi cheezein tabhi chalengi)
- Customer: `lastPaidAt`, `promiseAt`, `lang`. `GET /api/customers` me har grahak ke saath aur `summary.weekPaid`, `summary.weekStart`.
  `PATCH /api/customers/:id` me `promise` (null / 'YYYY-MM-DD') aur `lang` (null / 'hi' / 'en').
- Naya ya purana app, naya ya purana server — dono ke bina bhi crash nahi: purana server ho to "is hafte" line chhupi rehti hai,
  vaada phone me rukta hai, der `lastAt` se ginti hoti hai. Backup format aur `vk_*` keys nahi badle.

## Files
Naye: `src/components/CollectRow.js`, `CollectionAll.js`, `PromiseSheet.js`, `src/utils/notifyPlan.js`, `src/i18n/phase21.js`,
`server/src/collect.js`, `tests/reminder.test.js`, `server/test/collect.test.js`.
Badle: `App.js`, `CollectionCard.js`, `NotifyCard.js`, `MessagePreview.js`, `CustomerDetail.js`, `ProfileTab.js`, `CustomerList.js`, `anim/FadeSlideIn.js`,
`MyAccounts.js`, `utils/collection.js`, `utils/messages.js`, `services/notify.js`, `services/dataService.js`, `i18n/index.js`, `server/src/{models,ledger}.js`,
`package.json`, `app.json`, `tests/run.js`.

## Tests
- `npm test`: **92 -> 112, sab pass** (der, vaada, spam gap, zyada der, tone, "paisa mila" jaanch, is hafte ki line, pending payment, notification plan, strings).
- Server bina database ke: 45 pass (naye 5: IST din/hafta, vaada jaanch, bhasha, `lastPaidAt` backfill).
- `npm install` ke baad `npx expo install --check` chala lena (expo-notifications ka version SDK 57 se milana).

## Verify NAHI hua (asli phone / asli MongoDB chahiye)
- Server ka integration test (`server/test/api.test.js` me naya "vasooli: ..." test) likha hai par **MongoDB na milne se yahan chala nahi** —
  `TEST_MONGODB_URI=... npm test` (server folder me) se chalao. Server ke `recompute` / `backfillLastPaid` / `weekPaid` ke asli database par chalne ki jaanch baaki hai.
- Naye screens (vaada sheet, paisa-mila panel, tone chips, FlatList list, settings) ka asli phone par dikhna / animation / keyboard.
- Notification ka asli phone par aana (naya build chahiye) aur Android 13+ ki permission.
- Poora app `esbuild` se bundle ho gaya aur lint me koi undefined/duplicate naam nahi, par Metro / `expo start` yahan nahi chala.
