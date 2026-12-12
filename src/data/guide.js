// "Kaise istemal karein" guide ka dhaancha (pure data — text phase22.js me, Hindi + English dono).
// Har step: id, icon (emoji), hows = "kaise karein" ki kitni line. Text ki keys: gd{id}Title, gd{id}What, gd{id}H1..H{hows}.
// Guide pehli baar (aur ap delete karke dobara dalne par) apne aap khulta hai; Profile -> "Kaise istemal karein" se kabhi bhi.

export const GUIDE_STEPS = {
  seller: [
    { id: 'S1', icon: '➕', hows: 3 }, // pehli entry
    { id: 'S2', icon: '🎤', hows: 3 }, // bolkar entry
    { id: 'S3', icon: '📲', hows: 3 }, // aaj ki vasooli / reminder
    { id: 'S4', icon: '💳', hows: 3 }, // UPI
    { id: 'S5', icon: '☁️', hows: 3 }, // hisaab surakshit, offline, backup
    { id: 'S6', icon: '🔁', hows: 3 }  // app dobara dala / naya phone
  ],
  buyer: [
    { id: 'B1', icon: '🔑', hows: 2 }, // code lo
    { id: 'B2', icon: '📒', hows: 3 }, // khata jodo
    { id: 'B3', icon: '💳', hows: 2 }, // dekho aur chukao
    { id: 'B4', icon: '🔁', hows: 2 }  // app dobara dala / naya phone
  ]
}

export const guideSteps = (isBuyer) => (isBuyer ? GUIDE_STEPS.buyer : GUIDE_STEPS.seller)

/** Ek step ki saari text keys. */
export const stepKeys = (step) => [`gd${step.id}Title`, `gd${step.id}What`, ...Array.from({ length: step.hows }, (_, i) => `gd${step.id}H${i + 1}`)]

/** Dono guide ki saari keys (test ke liye). */
export const allGuideKeys = () => [...GUIDE_STEPS.seller, ...GUIDE_STEPS.buyer].flatMap(stepKeys)

// Flag har account + mode ke liye alag: dukaandar aur grahak dono guide ek-ek baar dikhte hain.
// AsyncStorage app delete karne par saaf ho jaata hai (aur app.json me allowBackup band hai), isliye dobara dalne par guide phir dikhta hai.
export const guideKey = (uid, isBuyer) => `vk_guide_${uid}_${isBuyer ? 'buyer' : 'seller'}`
export const needsGuide = (stored) => stored !== '1'
