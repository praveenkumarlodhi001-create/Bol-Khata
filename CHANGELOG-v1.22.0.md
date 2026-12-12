# v1.22.0 — "Kaise istemal karein" guide + saral assistant naam

- **Welcome popup + ek-ek popup card:** app khulte hi "स्वागत है" popup, phir har step ek popup me.
- **Guide (Hindi + English):** pehli baar app kholne par, aur app delete karke dobara dalne par, step-by-step guide khulta hai ("kya karna hai" + "kaise karein"). Dukaandar ke 6 steps, grahak ke 4. Upar se हिन्दी/English badal sakte hain. Profile → "कैसे इस्तेमाल करें" se kabhi bhi dobara.
- **Reinstall:** onboarding me 4th slide ("pehle se khata hai?") + guide ka step: same number/email se login → hisaab wapas. `android.allowBackup: false` taaki reinstall par guide dobara dikhe (naya build chahiye).
- **Assistant naam saral:** tab "पूछो / Ask", title "हिसाब पूछो / Ask your khata", intro aur "ये पूछकर देखें" saral. Chips nahi badle.
- Naye text `src/i18n/phase22.js`; `vk_*` keys aur backup format same. Tests: 116 pass (+4).
- Verify nahi hua: phone par UI, aur reinstall par flag ka mitna (allowBackup naye build me).
- **Top menu:** upar avatar dabane par menu (Profile / Switch language / How to use / Logout). Bottom tab me Profile pehle jaisa.
- **Profile ke andar "About" section:** version, chhota intro, guide kholne ka button.
