import { memo } from 'react'
import { View } from 'react-native'

// Font ke bina chalne wale icons — sirf View se bane hain, isliye icon-font load na ho tab bhi hamesha dikhte hain.
// Ionicons ke naam hi chalte hain, to purane code me sirf import badalna padta hai.
//   <Icon name="trash" size={22} color={colors.alert} cut={colors.panel} />
// cut = icon ke peeche ka rang (jahan icon me "khaali jagah" dikhani ho: camera ka lens, warning ka !, wallet ka clasp)
// label = (optional) screen-reader ke liye naam. Na do to icon sirf sajawat maana jaata hai (hidden).
//
// Naya icon jodna ho: neeche ICONS me ek entry daalo. Saare numbers 0..1 (icon box ke hisaab se).
// Saare icon ek saath dekhne ke liye: ICON_NAMES export hai (ek gallery screen bana sakte ho).

const CUT_DEFAULT = 'rgba(0,0,0,0.38)'

// ───────────────────────── drawing helpers ─────────────────────────
function makeHelpers(s, color, cutProp) {
  const cut = cutProp === undefined ? CUT_DEFAULT : cutProp
  const t = Math.max(1.7, s * 0.09) // line ki motai
  const abs = { position: 'absolute' }

  // line (x1,y1)->(x2,y2), saare numbers 0..1
  const seg = (k, x1, y1, x2, y2, c = color, w = t) => {
    const X1 = x1 * s, Y1 = y1 * s, X2 = x2 * s, Y2 = y2 * s
    const len = Math.hypot(X2 - X1, Y2 - Y1) + w
    const cx = (X1 + X2) / 2, cy = (Y1 + Y2) / 2
    const ang = (Math.atan2(Y2 - Y1, X2 - X1) * 180) / Math.PI
    return (
      <View key={k} style={{ ...abs, left: cx - len / 2, top: cy - w / 2, width: len, height: w, borderRadius: w / 2, backgroundColor: c, transform: [{ rotate: `${ang}deg` }] }} />
    )
  }
  const box = (k, x, y, w, h, st) => <View key={k} style={{ ...abs, left: x * s, top: y * s, width: w * s, height: h * s, ...st }} />
  // d = diameter (0..1)
  const dot = (k, cx, cy, d, c = color) => box(k, cx - d / 2, cy - d / 2, d, d, { borderRadius: (d * s) / 2, backgroundColor: c })
  const ring = (k, x, y, d, c = color, w = t) => box(k, x, y, d, d, { borderRadius: (d * s) / 2, borderWidth: w, borderColor: c })
  // chhota triangle: dir = 'left' | 'right' | 'up' | 'down'
  const tri = (k, cx, cy, size_, dir, c = color) => {
    const a = (size_ * s) / 2, b = size_ * s * 0.62
    const base = { ...abs, width: 0, height: 0, borderStyle: 'solid', borderColor: 'transparent' }
    const left = cx * s - (dir === 'left' ? b : dir === 'right' ? 0 : a)
    const top = cy * s - (dir === 'up' ? b : dir === 'down' ? 0 : a)
    const sides =
      dir === 'right' ? { borderTopWidth: a, borderBottomWidth: a, borderLeftWidth: b, borderLeftColor: c }
      : dir === 'left' ? { borderTopWidth: a, borderBottomWidth: a, borderRightWidth: b, borderRightColor: c }
      : dir === 'up' ? { borderLeftWidth: a, borderRightWidth: a, borderBottomWidth: b, borderBottomColor: c }
      : { borderLeftWidth: a, borderRightWidth: a, borderTopWidth: b, borderTopColor: c }
    return <View key={k} style={{ ...base, left, top, ...sides }} />
  }
  const check = (k, c, sc = 1, ox = 0, oy = 0) => [
    seg(k + 'a', 0.5 + (0.22 - 0.5) * sc + ox, 0.5 + (0.52 - 0.5) * sc + oy, 0.5 + (0.43 - 0.5) * sc + ox, 0.5 + (0.72 - 0.5) * sc + oy, c, t * 1.15),
    seg(k + 'b', 0.5 + (0.43 - 0.5) * sc + ox, 0.5 + (0.72 - 0.5) * sc + oy, 0.5 + (0.8 - 0.5) * sc + ox, 0.5 + (0.3 - 0.5) * sc + oy, c, t * 1.15)
  ]
  const cross = (k, c, r = 0.22, w = t) => [seg(k + 'a', 0.5 - r, 0.5 - r, 0.5 + r, 0.5 + r, c, w), seg(k + 'b', 0.5 + r, 0.5 - r, 0.5 - r, 0.5 + r, c, w)]
  // ghoomi hui patti: deg degree
  const rot = (k, x, y, w, h, deg, st) => box(k, x, y, w, h, { transform: [{ rotate: `${deg}deg` }], ...st })
  // insaan (head + body), cx = beech ka x, sc = chhota/bada
  const man = (k, cx = 0.5, sc = 1, c = color) => [
    dot(k + 'h', cx, 0.3, 0.4 * sc, c),
    box(k + 'b', cx - 0.41 * sc, 0.56, 0.82 * sc, 0.4, { backgroundColor: c, borderTopLeftRadius: s * 0.41 * sc, borderTopRightRadius: s * 0.41 * sc, borderBottomLeftRadius: s * 0.08, borderBottomRightRadius: s * 0.08 })
  ]
  return { s, t, color, cut, cutProp, abs, seg, box, dot, ring, tri, check, cross, rot, man }
}

// ───────────────────────── icons ─────────────────────────
const ICONS = {}
const alias = (names, target) => {
  if (typeof ICONS[target] !== 'function') throw new Error(`[Icon] alias target "${target}" pehle define karo`)
  names.forEach((n) => { ICONS[n] = ICONS[target] })
}

// — pehle se maujood (geometry bilkul wahi) —
ICONS.close = ({ cross, color, t }) => cross('x', color, 0.3, t * 1.1)
ICONS.add = ({ seg, color, t }) => [seg('h', 0.18, 0.5, 0.82, 0.5, color, t * 1.1), seg('v', 0.5, 0.18, 0.5, 0.82, color, t * 1.1)]
alias(['plus'], 'add')
ICONS.checkmark = ({ check, color }) => check('c', color)
ICONS['checkmark-circle'] = ({ box, check, s, color, cutProp }) => [
  box('bg', 0.03, 0.03, 0.94, 0.94, { borderRadius: s, backgroundColor: color }),
  ...check('c', cutProp === undefined ? '#FFFFFF' : cutProp, 0.62)
]
ICONS['add-circle-outline'] = ({ ring, seg }) => [ring('r', 0.05, 0.05, 0.9), seg('h', 0.3, 0.5, 0.7, 0.5), seg('v', 0.5, 0.3, 0.5, 0.7)]
ICONS['close-circle-outline'] = ({ ring, cross, color }) => [ring('r', 0.05, 0.05, 0.9), ...cross('x', color, 0.17)]
ICONS['alert-circle-outline'] = ({ ring, seg, dot, color, t, s }) => [ring('r', 0.05, 0.05, 0.9), seg('b', 0.5, 0.27, 0.5, 0.56, color, t * 1.1), dot('d', 0.5, 0.72, (t * 1.5) / s)]
alias(['alert'], 'alert-circle-outline')
ICONS.info = ({ ring, seg, dot, color, t, s }) => [ring('r', 0.05, 0.05, 0.9), dot('d', 0.5, 0.29, (t * 1.5) / s), seg('b', 0.5, 0.44, 0.5, 0.73, color, t * 1.1)]
ICONS['time-outline'] = ({ ring, seg }) => [ring('r', 0.05, 0.05, 0.9), seg('a', 0.5, 0.5, 0.5, 0.26), seg('b', 0.5, 0.5, 0.69, 0.6)]
alias(['time'], 'time-outline')
ICONS.warning = ({ s, abs, color, cut, seg, dot, t }) => [
  <View key="t" style={{ ...abs, left: 0.03 * s, top: 0.08 * s, width: 0, height: 0, borderStyle: 'solid', borderLeftWidth: 0.47 * s, borderRightWidth: 0.47 * s, borderBottomWidth: 0.8 * s, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color }} />,
  seg('b', 0.5, 0.42, 0.5, 0.64, cut, t * 1.2),
  dot('d', 0.5, 0.78, (t * 1.5) / s, cut)
]
ICONS['square-outline'] = ({ box, t, color, s }) => [box('b', 0.12, 0.12, 0.76, 0.76, { borderWidth: t, borderColor: color, borderRadius: s * 0.16 })]
ICONS['card-outline'] = ({ box, seg, t, color, s }) => [
  box('b', 0.05, 0.18, 0.9, 0.64, { borderWidth: t, borderColor: color, borderRadius: s * 0.13 }),
  seg('s', 0.06, 0.4, 0.94, 0.4, color, t * 1.5),
  seg('n', 0.2, 0.64, 0.4, 0.64, color, t)
]
alias(['card'], 'card-outline')
ICONS['create-outline'] = ({ s, abs, color, seg, t }) => [
  <View key="p" style={{ ...abs, left: 0.5 * s - 0.4 * s, top: 0.46 * s - 0.1 * s, width: 0.8 * s, height: 0.2 * s, flexDirection: 'row', alignItems: 'center', transform: [{ rotate: '-45deg' }] }}>
    <View style={{ width: 0, height: 0, borderStyle: 'solid', borderTopWidth: 0.1 * s, borderBottomWidth: 0.1 * s, borderRightWidth: 0.19 * s, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: color }} />
    <View style={{ width: 0.61 * s, height: 0.2 * s, backgroundColor: color, borderTopRightRadius: s * 0.06, borderBottomRightRadius: s * 0.06 }} />
  </View>,
  seg('l', 0.62, 0.88, 0.9, 0.88, color, t)
]
alias(['create', 'pencil', 'pencil-outline'], 'create-outline')
ICONS['save-outline'] = ({ box, t, color, s }) => [
  box('b', 0.1, 0.1, 0.8, 0.8, { borderWidth: t, borderColor: color, borderRadius: s * 0.12 }),
  box('l', 0.28, 0.1, 0.36, 0.26, { borderWidth: t, borderColor: color, borderTopWidth: 0 }),
  box('f', 0.28, 0.56, 0.44, 0.3, { backgroundColor: color, borderTopLeftRadius: s * 0.05, borderTopRightRadius: s * 0.05 })
]
alias(['save'], 'save-outline')
ICONS['bar-chart-outline'] = ({ box, color, s }) => [
  box('a', 0.14, 0.52, 0.18, 0.34, { backgroundColor: color, borderRadius: s * 0.05 }),
  box('b', 0.41, 0.2, 0.18, 0.66, { backgroundColor: color, borderRadius: s * 0.05 }),
  box('c', 0.68, 0.38, 0.18, 0.48, { backgroundColor: color, borderRadius: s * 0.05 })
]
alias(['bar-chart'], 'bar-chart-outline')
ICONS.repeat = ({ seg, tri }) => [
  seg('a', 0.2, 0.62, 0.2, 0.38), seg('b', 0.2, 0.38, 0.64, 0.38), tri('c', 0.74, 0.38, 0.26, 'right'),
  seg('d', 0.8, 0.38, 0.8, 0.62), seg('e', 0.8, 0.62, 0.36, 0.62), tri('f', 0.26, 0.62, 0.26, 'left')
]
alias(['refresh', 'sync'], 'repeat')
ICONS.mic = ({ box, seg, t, color, s }) => [
  box('m', 0.35, 0.06, 0.3, 0.5, { backgroundColor: color, borderRadius: s * 0.15 }),
  box('u', 0.21, 0.3, 0.58, 0.36, { borderWidth: t, borderColor: color, borderTopWidth: 0, borderBottomLeftRadius: s * 0.29, borderBottomRightRadius: s * 0.29 }),
  seg('s', 0.5, 0.66, 0.5, 0.86), seg('b', 0.34, 0.88, 0.66, 0.88)
]
ICONS.camera = ({ box, ring, cut, t, color, s }) => [
  box('t', 0.32, 0.16, 0.36, 0.16, { backgroundColor: color, borderRadius: s * 0.05 }),
  box('b', 0.05, 0.26, 0.9, 0.62, { backgroundColor: color, borderRadius: s * 0.13 }),
  ring('l', 0.34, 0.37, 0.32, cut, t * 1.15)
]
ICONS.image = ({ box, dot, tri, t, color, s }) => [
  box('b', 0.08, 0.14, 0.84, 0.72, { borderWidth: t, borderColor: color, borderRadius: s * 0.12 }),
  dot('s', 0.34, 0.37, 0.14),
  tri('m', 0.62, 0.64, 0.4, 'up')
]
ICONS.trash = ({ seg, box, color, t, s }) => [
  seg('l', 0.14, 0.26, 0.86, 0.26, color, t * 1.15),
  box('h', 0.36, 0.12, 0.28, 0.12, { borderWidth: t, borderColor: color, borderBottomWidth: 0, borderTopLeftRadius: s * 0.05, borderTopRightRadius: s * 0.05 }),
  box('b', 0.22, 0.32, 0.56, 0.58, { borderWidth: t, borderColor: color, borderBottomLeftRadius: s * 0.1, borderBottomRightRadius: s * 0.1 }),
  seg('a', 0.4, 0.46, 0.4, 0.74), seg('c', 0.6, 0.46, 0.6, 0.74)
]
alias(['trash-outline'], 'trash')
ICONS.logout = ({ box, seg, t, color, s }) => [
  box('d', 0.1, 0.12, 0.44, 0.76, { borderWidth: t, borderColor: color, borderRightWidth: 0, borderTopLeftRadius: s * 0.08, borderBottomLeftRadius: s * 0.08 }),
  seg('a', 0.36, 0.5, 0.88, 0.5), seg('b', 0.7, 0.32, 0.88, 0.5), seg('c', 0.7, 0.68, 0.88, 0.5)
]
alias(['log-out-outline', 'log-out'], 'logout')
ICONS.home = ({ tri, box, color, cut, s }) => [
  tri('r', 0.5, 0.5, 0.82, 'up'),
  box('b', 0.14, 0.46, 0.72, 0.46, { backgroundColor: color, borderBottomLeftRadius: s * 0.08, borderBottomRightRadius: s * 0.08 }),
  box('d', 0.4, 0.64, 0.2, 0.28, { backgroundColor: cut, borderTopLeftRadius: s * 0.1, borderTopRightRadius: s * 0.1 })
]
alias(['home-outline'], 'home')
ICONS.wallet = ({ box, seg, dot, color, cut, s }) => [
  box('b', 0, 0.16, 1, 0.68, { backgroundColor: color, borderRadius: s * 0.16 }),
  seg('l', 0.06, 0.3, 0.94, 0.3, cut, 2),
  box('c', 0.56, 0.42, 0.38, 0.26, { backgroundColor: cut, borderRadius: s * 0.1 }),
  dot('d', 0.67, 0.55, 0.1)
]
alias(['wallet-outline'], 'wallet')
ICONS.person = ({ man }) => man('p')
alias(['person-outline'], 'person')

// — NAYE: ye naam app me pehle se use ho rahe the par Icon.js me the hi nahi (sirf dot dikhta tha) —
// chat bubble (Ask tab + Assistant header). Teen bindi "cut" rang me.
ICONS.chatbubble = ({ box, tri, dot, color, cut, s }) => [
  box('b', 0.06, 0.1, 0.88, 0.66, { backgroundColor: color, borderRadius: s * 0.22 }),
  tri('t', 0.3, 0.7, 0.26, 'down'),
  dot('a', 0.3, 0.43, 0.1, cut), dot('b2', 0.5, 0.43, 0.1, cut), dot('c', 0.7, 0.43, 0.1, cut)
]
alias(['chatbubble-ellipses', 'chatbubble-outline', 'chatbubbles', 'chat'], 'chatbubble')
// send (paper plane) — Assistant ka send button
ICONS.send = ({ tri, cut }) => [
  tri('p', 0.2, 0.5, 0.9, 'right'),
  tri('n', 0.2, 0.5, 0.3, 'right', cut)
]
alias(['paper-plane'], 'send')
// swap-horizontal — ProfileTab (account badlo)
ICONS['swap-horizontal'] = ({ seg, tri }) => [
  seg('a', 0.12, 0.34, 0.78, 0.34), tri('b', 0.78, 0.34, 0.24, 'right'),
  seg('c', 0.88, 0.66, 0.22, 0.66), tri('d', 0.22, 0.66, 0.24, 'left')
]
alias(['swap-horizontal-outline'], 'swap-horizontal')

// — NAYE: khata/ledger app ke kaam ke icons —
ICONS.cash = ({ box, ring, dot, color, t, s }) => [
  box('b', 0.04, 0.24, 0.92, 0.52, { borderWidth: t, borderColor: color, borderRadius: s * 0.1 }),
  ring('c', 0.36, 0.36, 0.28, color, t),
  dot('l', 0.18, 0.5, 0.07), dot('r', 0.82, 0.5, 0.07)
]
alias(['cash-outline', 'money'], 'cash')
ICONS.call = ({ seg, color, t }) => [
  seg('a', 0.26, 0.74, 0.74, 0.26, color, t * 2.1),
  seg('b', 0.74, 0.26, 0.88, 0.4, color, t * 2.1),
  seg('c', 0.26, 0.74, 0.4, 0.88, color, t * 2.1)
]
alias(['call-outline', 'phone'], 'call')
ICONS.search = ({ ring, seg, t }) => [ring('r', 0.1, 0.1, 0.55), seg('h', 0.58, 0.58, 0.88, 0.88, undefined, t * 1.3)]
alias(['search-outline'], 'search')
ICONS.share = ({ seg, dot }) => [
  seg('a', 0.22, 0.5, 0.78, 0.2), seg('b', 0.22, 0.5, 0.78, 0.8),
  dot('p', 0.78, 0.2, 0.24), dot('q', 0.22, 0.5, 0.24), dot('r', 0.78, 0.8, 0.24)
]
alias(['share-social', 'share-outline', 'share-social-outline'], 'share')
ICONS.notifications = ({ box, dot, seg, color, t, s }) => [
  dot('k', 0.5, 0.11, 0.1),
  box('b', 0.22, 0.16, 0.56, 0.52, { backgroundColor: color, borderTopLeftRadius: s * 0.28, borderTopRightRadius: s * 0.28 }),
  box('f', 0.15, 0.58, 0.7, 0.14, { backgroundColor: color, borderRadius: s * 0.05 }),
  dot('c', 0.5, 0.86, 0.16)
]
alias(['notifications-outline', 'bell'], 'notifications')
ICONS['lock-closed'] = ({ box, seg, dot, color, cut, t, s }) => [
  box('s', 0.28, 0.1, 0.44, 0.5, { borderWidth: t, borderColor: color, borderBottomWidth: 0, borderTopLeftRadius: s * 0.22, borderTopRightRadius: s * 0.22 }),
  box('b', 0.18, 0.44, 0.64, 0.46, { backgroundColor: color, borderRadius: s * 0.1 }),
  dot('k', 0.5, 0.62, 0.12, cut), seg('h', 0.5, 0.62, 0.5, 0.75, cut, t * 0.9)
]
alias(['lock', 'lock-closed-outline'], 'lock-closed')
ICONS.eye = ({ box, dot, color, t, s }) => [
  box('o', 0.04, 0.28, 0.92, 0.44, { borderWidth: t, borderColor: color, borderRadius: s * 0.22 }),
  dot('p', 0.5, 0.5, 0.24)
]
alias(['eye-outline'], 'eye')
ICONS['eye-off'] = (h) => [...ICONS.eye(h), h.seg('x', 0.16, 0.86, 0.84, 0.14, h.color, h.t * 1.1)]
alias(['eye-off-outline'], 'eye-off')
ICONS['qr-code'] = ({ box, color, t, s }) => {
  const finder = (k, x, y) => [
    box(k + 'o', x, y, 0.3, 0.3, { borderWidth: t, borderColor: color, borderRadius: s * 0.05 }),
    box(k + 'i', x + 0.09, y + 0.09, 0.12, 0.12, { backgroundColor: color })
  ]
  return [
    ...finder('a', 0.08, 0.08), ...finder('b', 0.62, 0.08), ...finder('c', 0.08, 0.62),
    box('d1', 0.62, 0.62, 0.12, 0.12, { backgroundColor: color }), box('d2', 0.82, 0.62, 0.1, 0.1, { backgroundColor: color }),
    box('d3', 0.62, 0.82, 0.1, 0.1, { backgroundColor: color }), box('d4', 0.8, 0.8, 0.12, 0.12, { backgroundColor: color })
  ]
}
alias(['qr-code-outline', 'qr'], 'qr-code')
ICONS.download = ({ seg }) => [
  seg('a', 0.5, 0.1, 0.5, 0.62), seg('b', 0.3, 0.44, 0.5, 0.64), seg('c', 0.7, 0.44, 0.5, 0.64),
  seg('d', 0.15, 0.88, 0.85, 0.88), seg('e', 0.15, 0.74, 0.15, 0.88), seg('f', 0.85, 0.74, 0.85, 0.88)
]
alias(['download-outline'], 'download')
ICONS.upload = ({ seg }) => [
  seg('a', 0.5, 0.64, 0.5, 0.12), seg('b', 0.3, 0.32, 0.5, 0.12), seg('c', 0.7, 0.32, 0.5, 0.12),
  seg('d', 0.15, 0.88, 0.85, 0.88), seg('e', 0.15, 0.74, 0.15, 0.88), seg('f', 0.85, 0.74, 0.85, 0.88)
]
alias(['share-upload'], 'upload')
ICONS['cloud-upload'] = ({ dot, box, seg, color, cut, t }) => [
  dot('a', 0.3, 0.6, 0.34), dot('b', 0.52, 0.45, 0.46), dot('c', 0.72, 0.6, 0.34),
  box('f', 0.3, 0.6, 0.42, 0.18, { backgroundColor: color }),
  seg('s', 0.5, 0.74, 0.5, 0.48, cut, t), seg('l', 0.4, 0.58, 0.5, 0.47, cut, t), seg('r', 0.6, 0.58, 0.5, 0.47, cut, t)
]
alias(['cloud-upload-outline', 'backup'], 'cloud-upload')
ICONS.copy = ({ box, color, t, s }) => [
  box('a', 0.1, 0.1, 0.5, 0.5, { borderWidth: t, borderColor: color, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: s * 0.1 }),
  box('b', 0.34, 0.34, 0.56, 0.56, { borderWidth: t, borderColor: color, borderRadius: s * 0.1 })
]
alias(['copy-outline'], 'copy')

// — NAYE: arrows / chevrons —
ICONS['chevron-forward'] = ({ seg }) => [seg('a', 0.36, 0.18, 0.66, 0.5), seg('b', 0.66, 0.5, 0.36, 0.82)]
ICONS['chevron-back'] = ({ seg }) => [seg('a', 0.64, 0.18, 0.34, 0.5), seg('b', 0.34, 0.5, 0.64, 0.82)]
ICONS['chevron-up'] = ({ seg }) => [seg('a', 0.18, 0.64, 0.5, 0.34), seg('b', 0.5, 0.34, 0.82, 0.64)]
ICONS['chevron-down'] = ({ seg }) => [seg('a', 0.18, 0.36, 0.5, 0.66), seg('b', 0.5, 0.66, 0.82, 0.36)]
ICONS['arrow-forward'] = ({ seg }) => [seg('a', 0.15, 0.5, 0.85, 0.5), seg('b', 0.58, 0.24, 0.85, 0.5), seg('c', 0.58, 0.76, 0.85, 0.5)]
ICONS['arrow-back'] = ({ seg }) => [seg('a', 0.85, 0.5, 0.15, 0.5), seg('b', 0.42, 0.24, 0.15, 0.5), seg('c', 0.42, 0.76, 0.15, 0.5)]
ICONS['arrow-up'] = ({ seg }) => [seg('a', 0.5, 0.85, 0.5, 0.15), seg('b', 0.24, 0.42, 0.5, 0.15), seg('c', 0.76, 0.42, 0.5, 0.15)]
ICONS['arrow-down'] = ({ seg }) => [seg('a', 0.5, 0.15, 0.5, 0.85), seg('b', 0.24, 0.58, 0.5, 0.85), seg('c', 0.76, 0.58, 0.5, 0.85)]
ICONS['trending-up'] = ({ seg }) => [
  seg('a', 0.1, 0.7, 0.4, 0.42), seg('b', 0.4, 0.42, 0.58, 0.58), seg('c', 0.58, 0.58, 0.9, 0.26),
  seg('d', 0.9, 0.26, 0.68, 0.26), seg('e', 0.9, 0.26, 0.9, 0.48)
]
ICONS['trending-down'] = ({ seg }) => [
  seg('a', 0.1, 0.3, 0.4, 0.58), seg('b', 0.4, 0.58, 0.58, 0.42), seg('c', 0.58, 0.42, 0.9, 0.74),
  seg('d', 0.9, 0.74, 0.68, 0.74), seg('e', 0.9, 0.74, 0.9, 0.52)
]
ICONS.remove = ({ seg, color, t }) => [seg('h', 0.18, 0.5, 0.82, 0.5, color, t * 1.1)]
alias(['minus'], 'remove')
ICONS['checkmark-done'] = ({ check, color }) => [...check('a', color, 0.72, -0.1, 0), ...check('b', color, 0.72, 0.12, 0)]
ICONS.checkbox = ({ box, check, color, cutProp, s }) => [
  box('b', 0.1, 0.1, 0.8, 0.8, { backgroundColor: color, borderRadius: s * 0.18 }),
  ...check('c', cutProp === undefined ? '#FFFFFF' : cutProp, 0.62)
]
ICONS['radio-button-off'] = ({ ring }) => [ring('r', 0.08, 0.08, 0.84)]
ICONS['radio-button-on'] = ({ ring, dot }) => [ring('r', 0.08, 0.08, 0.84), dot('d', 0.5, 0.5, 0.42)]

// — NAYE: menu / settings / misc —
ICONS.menu = ({ seg, color, t }) => [seg('a', 0.16, 0.26, 0.84, 0.26, color, t * 1.1), seg('b', 0.16, 0.5, 0.84, 0.5, color, t * 1.1), seg('c', 0.16, 0.74, 0.84, 0.74, color, t * 1.1)]
ICONS['ellipsis-vertical'] = ({ dot }) => [dot('a', 0.5, 0.2, 0.15), dot('b', 0.5, 0.5, 0.15), dot('c', 0.5, 0.8, 0.15)]
ICONS['ellipsis-horizontal'] = ({ dot }) => [dot('a', 0.2, 0.5, 0.15), dot('b', 0.5, 0.5, 0.15), dot('c', 0.8, 0.5, 0.15)]
ICONS.list = ({ dot, seg }) => [
  dot('a', 0.14, 0.26, 0.12), seg('a2', 0.32, 0.26, 0.88, 0.26), dot('b', 0.14, 0.5, 0.12), seg('b2', 0.32, 0.5, 0.88, 0.5),
  dot('c', 0.14, 0.74, 0.12), seg('c2', 0.32, 0.74, 0.88, 0.74)
]
ICONS.settings = ({ rot, dot, color, cut, s }) => [
  rot('t0', 0.05, 0.43, 0.9, 0.14, 0, { backgroundColor: color, borderRadius: 2 }),
  rot('t1', 0.05, 0.43, 0.9, 0.14, 45, { backgroundColor: color, borderRadius: 2 }),
  rot('t2', 0.05, 0.43, 0.9, 0.14, 90, { backgroundColor: color, borderRadius: 2 }),
  rot('t3', 0.05, 0.43, 0.9, 0.14, 135, { backgroundColor: color, borderRadius: 2 }),
  dot('d', 0.5, 0.5, 0.7), dot('h', 0.5, 0.5, 0.28, cut)
]
alias(['settings-outline', 'cog'], 'settings')
ICONS['help-circle-outline'] = ({ ring, box, seg, dot, color, t, s }) => [
  ring('r', 0.05, 0.05, 0.9),
  box('q', 0.38, 0.24, 0.24, 0.22, { borderTopWidth: t, borderRightWidth: t, borderColor: color, borderTopLeftRadius: s * 0.12, borderTopRightRadius: s * 0.12, borderBottomRightRadius: s * 0.04 }),
  seg('s', 0.5, 0.46, 0.5, 0.55), dot('d', 0.5, 0.72, (t * 1.5) / s)
]
alias(['help-circle', 'help', 'question'], 'help-circle-outline')
ICONS.language = ({ ring, box, seg, color, t }) => [
  ring('r', 0.05, 0.05, 0.9),
  box('m', 0.3, 0.05, 0.4, 0.9, { borderWidth: t * 0.8, borderColor: color, borderRadius: 999 }),
  seg('h', 0.06, 0.5, 0.94, 0.5, color, t * 0.8)
]
alias(['globe', 'globe-outline'], 'language')
ICONS.calendar = ({ box, seg, dot, color, t, s }) => [
  box('b', 0.1, 0.18, 0.8, 0.72, { borderWidth: t, borderColor: color, borderRadius: s * 0.12 }),
  seg('l', 0.1, 0.4, 0.9, 0.4, color, t * 1.3),
  seg('r1', 0.32, 0.08, 0.32, 0.26), seg('r2', 0.68, 0.08, 0.68, 0.26),
  dot('a', 0.32, 0.58, 0.1), dot('b', 0.5, 0.58, 0.1), dot('c', 0.68, 0.58, 0.1), dot('d', 0.32, 0.76, 0.1), dot('e', 0.5, 0.76, 0.1)
]
alias(['calendar-outline'], 'calendar')
ICONS['document-text'] = ({ box, seg, color, t, s }) => [
  box('b', 0.2, 0.08, 0.6, 0.84, { borderWidth: t, borderColor: color, borderRadius: s * 0.1 }),
  seg('a', 0.34, 0.36, 0.66, 0.36), seg('b2', 0.34, 0.54, 0.66, 0.54), seg('c', 0.34, 0.72, 0.52, 0.72)
]
alias(['document', 'document-outline', 'document-text-outline', 'receipt'], 'document-text')
ICONS.mail = ({ box, seg, color, t, s }) => [
  box('b', 0.06, 0.2, 0.88, 0.62, { borderWidth: t, borderColor: color, borderRadius: s * 0.12 }),
  seg('a', 0.1, 0.28, 0.5, 0.58), seg('b2', 0.9, 0.28, 0.5, 0.58)
]
alias(['mail-outline', 'email'], 'mail')
ICONS.people = ({ man, color }) => [...man('b', 0.7, 0.8), ...man('a', 0.36, 1)]
alias(['people-outline', 'contacts'], 'people')
ICONS['person-add'] = ({ man, seg, color, t }) => [...man('p', 0.38, 0.9), seg('h', 0.68, 0.52, 0.94, 0.52, color, t), seg('v', 0.81, 0.39, 0.81, 0.65, color, t)]
ICONS['shield-checkmark'] = ({ box, check, color, t, s }) => [
  box('b', 0.16, 0.08, 0.68, 0.64, { borderWidth: t, borderColor: color, borderTopLeftRadius: s * 0.1, borderTopRightRadius: s * 0.1, borderBottomLeftRadius: s * 0.34, borderBottomRightRadius: s * 0.34 }),
  ...check('c', color, 0.5, 0, -0.06)
]
alias(['shield', 'shield-checkmark-outline', 'security'], 'shield-checkmark')
ICONS.location = ({ dot, tri, cut }) => [dot('a', 0.5, 0.38, 0.56), tri('b', 0.5, 0.58, 0.36, 'down'), dot('h', 0.5, 0.38, 0.2, cut)]
alias(['location-outline', 'pin'], 'location')
ICONS.storefront = ({ box, color, cut, t, s }) => [
  box('a', 0.06, 0.12, 0.88, 0.28, { backgroundColor: color, borderTopLeftRadius: s * 0.06, borderTopRightRadius: s * 0.06, borderBottomLeftRadius: s * 0.14, borderBottomRightRadius: s * 0.14 }),
  box('b', 0.14, 0.44, 0.72, 0.46, { borderWidth: t, borderColor: color, borderTopWidth: 0 }),
  box('d', 0.4, 0.6, 0.2, 0.3, { backgroundColor: color })
]
alias(['storefront-outline', 'store', 'shop'], 'storefront')

// ───────────────────────── component ─────────────────────────
export const ICON_NAMES = Object.keys(ICONS).sort()
export const hasIcon = (name) => Object.prototype.hasOwnProperty.call(ICONS, name) && typeof ICONS[name] === 'function'

const warned = new Set()
function Icon({ name, size = 24, color = '#000', cut: cutProp, label, style }) {
  const s = size
  const h = makeHelpers(s, color, cutProp)
  let draw = hasIcon(name) ? ICONS[name] : null
  if (!draw) {
    // naam galat/missing — app crash nahi hota, "?" wala icon dikhta hai, aur dev me ek baar warning aati hai
    if (typeof __DEV__ !== 'undefined' && __DEV__ && !warned.has(name)) {
      warned.add(name)
      console.warn(`[Icon] "${name}" naam ka icon nahi mila. Icon.js ke ICONS me jodo ya sahi naam likho.`)
    }
    draw = ICONS['help-circle-outline']
  }
  const hidden = !label
  return (
    <View
      style={[{ width: s, height: s }, style]}
      pointerEvents="none"
      accessible={!hidden}
      accessibilityRole={hidden ? undefined : 'image'}
      accessibilityLabel={hidden ? undefined : label}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'yes'}
    >
      {draw(h)}
    </View>
  )
}

export default memo(Icon)
