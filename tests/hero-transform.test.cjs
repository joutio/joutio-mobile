const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const module_ = { exports: {} }
const code = ts.transpileModule(fs.readFileSync(require.resolve('../src/design-system/mobile/hero-transform.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
new Function('module', 'exports', code)(module_, module_.exports)
const { HERO_MAX_SCALE, heroHold, heroImageTransform, heroPull, heroScroll } = module_.exports

const HEIGHT = 320
const read = (...args) => {
  const [{ translateY }, { scale }] = heroImageTransform(...args)
  // Bords de l'image par rapport au haut de la bannière.
  return { scale, top: translateY - ((scale - 1) * HEIGHT) / 2, bottom: translateY + HEIGHT + ((scale - 1) * HEIGHT) / 2 }
}

test('held content: the image stays within the maximum zoom and leaves no gap', () => {
  const held = heroHold(HEIGHT)
  const { scale, top, bottom } = read(-held, false, HEIGHT)
  assert.ok(scale <= HERO_MAX_SCALE && scale > 1.11)
  assert.ok(top <= -held + 1e-6 && bottom >= HEIGHT - 1e-6)
})

test('bounce: the image covers exactly the space, progressively, even under reduced motion', () => {
  for (const pull of [1, 40, 120, 200]) {
    for (const reduced of [false, true]) {
      const { scale, top, bottom } = read(-pull, reduced, HEIGHT)
      assert.equal(scale, 1 + pull / HEIGHT)
      assert.ok(Math.abs(top + pull) < 1e-6 && Math.abs(bottom - HEIGHT) < 1e-6)
    }
  }
})

test('unbounded pull: the content and the image stay within the maximum zoom', () => {
  assert.equal(heroScroll(50, 0, HEIGHT), 50)
  assert.equal(heroPull(0, HEIGHT), 0)
  for (const pull of [1, 72, 200, 10000]) {
    assert.ok(heroPull(pull, HEIGHT) < heroHold(HEIGHT))
    assert.ok(read(heroScroll(-pull, 0, HEIGHT), false, HEIGHT).scale <= HERO_MAX_SCALE)
  }
})

test('held while reading: continuous through a new pull and a scroll, never beyond the maximum', () => {
  const cap = heroHold(HEIGHT)
  let previous = heroScroll(-400, 1, HEIGHT)
  for (let y = -399; y <= 400; y++) {
    const next = heroScroll(y, 1, HEIGHT)
    assert.ok(next >= previous - 1e-9 && next - previous <= 1.6, `jump at ${y}`)
    assert.ok(next >= -cap - 1e-9)
    previous = next
  }
  assert.equal(heroScroll(0, 1, HEIGHT), -cap)
})

test('android stretch never exceeds the maximum zoom, and scrolling never zooms', () => {
  assert.ok(read(0, false, HEIGHT, 10000).scale <= HERO_MAX_SCALE)
  assert.equal(read(0, true, HEIGHT, 100).scale, 1)
  assert.equal(read(100, false, HEIGHT).scale, 1)
})
