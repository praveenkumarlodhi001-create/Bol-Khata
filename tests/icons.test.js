const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const Icon = require('../src/components/Icon').default
const { ICON_NAMES, hasIcon } = require('../src/components/Icon')

const ROOT = process.env.BK_ROOT || path.join(__dirname, '..')
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []))
const files = [...walk(path.join(ROOT, 'src')), path.join(ROOT, 'App.js')].filter((f) => !f.endsWith('Icon.js'))

// App me jahan bhi icon ka naam likha hai (name= / icon= / icon: / iconName) aur ternary ('a' : 'b') — sab nikaalo
function usedNames() {
  const out = new Map()
  const add = (n, f) => { if (/^[a-z]+(-[a-z]+)*$/.test(n)) out.set(n, f) }
  for (const f of files) {
    const t = fs.readFileSync(f, 'utf8')
    for (const m of t.matchAll(/<Icon[^>]*?name=(?:"([a-z-]+)"|\{([^}]*)\})/g)) {
      if (m[1]) add(m[1], f)
      else for (const q of m[2].matchAll(/[?:]\s*'([a-z-]+)'/g)) add(q[1], f)
    }
    for (const m of t.matchAll(/\bicon\s*[=:]\s*(?:"([a-z-]+)"|'([a-z-]+)')/g)) add(m[1] || m[2], f)
    for (const m of t.matchAll(/\bicon\s*[=:]\s*\{?[^,;\n]*\?\s*'([a-z-]+)'\s*:\s*'([a-z-]+)'/g)) { add(m[1], f); add(m[2], f) }
  }
  return out
}

test('app me use hone wala har icon naam Icon.js me maujood hai', () => {
  const used = usedNames()
  assert.ok(used.size >= 20, 'naam nikalne wala scan kaam nahi kar raha: ' + used.size)
  const missing = [...used].filter(([n]) => !hasIcon(n)).map(([n, f]) => `${n} (${path.basename(f)})`)
  assert.deepEqual(missing, [])
})

test('har icon bina error ke banta hai aur apne dabbe ke andar rehta hai', () => {
  assert.ok(ICON_NAMES.length >= 90)
  for (const size of [13, 24, 44]) {
    for (const name of ICON_NAMES) {
      const el = Icon({ name, size, color: '#123456', cut: '#ffffff' })
      const flat = []
      const walkEl = (n) => { if (Array.isArray(n)) n.forEach(walkEl); else if (n && n.props) { flat.push(n); walkEl(n.props.children) } }
      walkEl(el.props.children)
      assert.ok(flat.length > 0, `${name}: kuch bana hi nahi`)
      for (const n of flat) {
        const st = n.props.style || {}
        for (const k of ['left', 'top', 'width', 'height']) if (k in st) assert.ok(Number.isFinite(st[k]), `${name}.${k} = ${st[k]}`)
        const rotated = st.transform && st.transform.length
        if (!rotated && typeof st.left === 'number' && typeof st.top === 'number' && st.width > 0 && st.height > 0) {
          assert.ok(st.left >= -size * 0.06 && st.left + st.width <= size * 1.06, `${name}: bahar nikla (x)`)
          assert.ok(st.top >= -size * 0.06 && st.top + st.height <= size * 1.06, `${name}: bahar nikla (y)`)
        }
      }
    }
  }
})

test('galat naam par crash nahi, "?" icon banta hai', () => {
  const el = Icon({ name: 'no-such-icon', size: 24 })
  assert.ok(el.props.children.length > 0)
  assert.equal(hasIcon('no-such-icon'), false)
})

test('label dene par screen-reader ko icon dikhta hai, warna chhupa rehta hai', () => {
  assert.equal(Icon({ name: 'home', label: 'Home' }).props.accessibilityLabel, 'Home')
  assert.equal(Icon({ name: 'home' }).props.accessibilityElementsHidden, true)
})
