const test = require('node:test')
const assert = require('node:assert/strict')
const { palettes, buildColors, ACCENT_KEYS } = require('../src/theme/palettes')
const { PHASEUX } = require('../src/i18n/phaseUx')
const base = { gradient: [], radius: 0 }

const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

for (const accent of ACCENT_KEYS) {
  test(`dark theme text is readable: ${accent}`, () => {
    const c = buildColors(base, accent, 'dark')
    assert.ok(contrast(c.milk, c.bg) >= 4.5, `milk on bg ${contrast(c.milk, c.bg)}`) // titles, links, icons
    assert.ok(contrast(c.milk, c.panel) >= 4.5, `milk on panel ${contrast(c.milk, c.panel)}`)
    assert.ok(contrast(c.milkDark, c.milkLight) >= 4.5, `chip text ${contrast(c.milkDark, c.milkLight)}`)
    assert.ok(contrast(c.ink, c.bg) >= 7 && contrast(c.inkSoft, c.panel) >= 4.5)
  })
  test(`light theme text and filled buttons are readable: ${accent}`, () => {
    const c = buildColors(base, accent, 'light')
    assert.ok(contrast(c.milk, c.panel) >= 4.5, `milk on white ${contrast(c.milk, c.panel)}`)
    assert.ok(contrast('#FFFFFF', c.brand) >= 4.5, `white on brand ${contrast('#FFFFFF', c.brand)}`)
    assert.ok(contrast(c.milkDark, c.milkLight) >= 4.5)
  })
}
test('dark mode keeps a deep brand colour for filled buttons (white text stays readable)', () => {
  for (const accent of ACCENT_KEYS) assert.ok(contrast('#FFFFFF', buildColors(base, accent, 'dark').brand) >= 4.5, accent)
})
test('Hindi and English guide strings match', () => {
  assert.deepEqual(Object.keys(PHASEUX.hi).sort(), Object.keys(PHASEUX.en).sort())
  for (const l of ['hi', 'en']) for (const [k, v] of Object.entries(PHASEUX[l])) assert.ok(String(v).trim(), `${l}.${k}`)
})
