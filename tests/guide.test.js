import test from 'node:test'
import assert from 'node:assert/strict'
import { DICT } from '../src/i18n/index.js'
import { GUIDE_STEPS, guideSteps, allGuideKeys, guideKey, needsGuide } from '../src/data/guide.js'
import { PHASE22 } from '../src/i18n/phase22.js'

const params = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',')

test('guide: har key Hindi aur English dono me hai, khaali nahi, params same', () => {
  for (const k of [...allGuideKeys(), ...Object.keys(PHASE22.hi)]) {
    assert.ok(DICT.hi[k] && DICT.hi[k].trim(), 'hi missing ' + k)
    assert.ok(DICT.en[k] && DICT.en[k].trim(), 'en missing ' + k)
    assert.equal(params(DICT.hi[k]), params(DICT.en[k]), 'params differ ' + k)
  }
  assert.deepEqual(Object.keys(PHASE22.hi).sort(), Object.keys(PHASE22.en).sort())
})

test('guide: dukaandar aur grahak dono ke steps, reinstall step maujood', () => {
  assert.equal(guideSteps(false), GUIDE_STEPS.seller)
  assert.equal(guideSteps(true), GUIDE_STEPS.buyer)
  assert.ok(GUIDE_STEPS.seller.some((s) => s.id === 'S6'))
  assert.ok(GUIDE_STEPS.buyer.some((s) => s.id === 'B4'))
  assert.ok(DICT.hi.ob4Title && DICT.en.ob4Title)
})

test('guide: flag key alag-alag aur sirf "1" par band', () => {
  assert.notEqual(guideKey('u1', false), guideKey('u1', true))
  assert.notEqual(guideKey('u1', false), guideKey('u2', false))
  assert.equal(needsGuide(null), true)
  assert.equal(needsGuide('1'), false)
})

test('assistant naam saral, chips nahi badle', () => {
  assert.equal(DICT.hi.p6Title, 'हिसाब पूछो')
  assert.equal(DICT.en.p6Title, 'Ask your khata')
  assert.ok(Object.keys(DICT.hi).filter((k) => k.startsWith('p6Chip_')).length > 0)
})
