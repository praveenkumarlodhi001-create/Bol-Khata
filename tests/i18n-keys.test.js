const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { DICT } = require('../src/i18n/index')

const ROOT = process.env.BK_ROOT || path.join(__dirname, '..')
const files = []
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p) } }
walk(path.join(ROOT, 'src')); files.push(path.join(ROOT, 'App.js'))

test('every literal tr(\'key\') used in the app exists in Hindi and English', () => {
  const missing = []
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8')
    for (const m of text.matchAll(/\btr\(\s*'([A-Za-z0-9_]+)'/g)) {
      for (const lang of ['hi', 'en']) if (!m[1].endsWith('_') && !DICT[lang][m[1]]) missing.push(`${lang}:${m[1]} (${path.relative(ROOT, f)})`)
    }
  }
  assert.deepEqual([...new Set(missing)], [])
})
test('assistant screen strings resolve (the screen showed raw p6Title / p6Chip_top keys)', () => {
  for (const k of ['p6Title', 'p6Intro', 'p6TryAsking', 'p6Privacy', 'p6Placeholder', 'p6Chip_top', 'p6Chip_inactive', 'p6Tab']) {
    assert.ok(DICT.hi[k] && DICT.en[k], k)
  }
})
