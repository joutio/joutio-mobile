const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const babel = require('@babel/core')

// Par le plugin de Reanimated, comme dans l'app : un worklet capture ses fonctions là où il est déclaré, et une fonction
// déclarée plus bas y vaut `undefined`, ce que ni TypeScript ni un appel ordinaire ne montrent.
const load = (file, requireFn) => {
  const { code } = babel.transformFileSync(require.resolve(file), {
    babelrc: false,
    configFile: false,
    presets: [require.resolve('@babel/preset-typescript')],
    plugins: [require.resolve('react-native-worklets/plugin'), require.resolve('@babel/plugin-transform-modules-commonjs')],
  })
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)(requireFn, mod, mod.exports)
  return mod.exports
}
const threshold = load('../src/design-system/lib/pull-threshold.ts')
const { PULL_THRESHOLD } = threshold
const { collapseWidth, HERO_MAX_SCALE, heroDrop, heroHold, heroImageTransform, heroPull, heroReach, heroScroll } = load(
  '../src/design-system/lib/hero-transform.ts',
  () => threshold,
)

const HEIGHT = 320
const read = (...args) => {
  const [{ translateY }, { scale }] = heroImageTransform(...args)
  // Bords de l'image par rapport au haut de la bannière.
  return { scale, top: translateY - ((scale - 1) * HEIGHT) / 2, bottom: translateY + HEIGHT + ((scale - 1) * HEIGHT) / 2 }
}

test('held content: the image stays within the maximum zoom and leaves no gap', () => {
  const held = heroHold(HEIGHT)
  const { scale, top, bottom } = read(-held, false, HEIGHT)
  assert.ok(scale <= HERO_MAX_SCALE && scale > 1)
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
    assert.ok(heroPull(pull, HEIGHT) < heroReach(HEIGHT))
    assert.ok(read(heroScroll(-pull, 0, HEIGHT), false, HEIGHT).scale <= HERO_MAX_SCALE)
  }
})

test('held while reading: continuous through a new pull and a scroll, never beyond the hold', () => {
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

test('released past the threshold: the page only comes up to its hold, never down', () => {
  for (const height of [300, 320, 336]) {
    for (const pull of [PULL_THRESHOLD, 76, 120, 300]) {
      let previous = heroPull(pull, height)
      for (let step = 0; step <= 100; step++) {
        const next = heroDrop(pull, step / 100, 0, height)
        assert.ok(next <= previous + 1e-9, `down at ${pull}, ${step} %`)
        previous = next
      }
      assert.ok(Math.abs(previous - heroHold(height)) < 1e-9)
    }
  }
})

test('a braked pull never exceeds the maximum zoom, and scrolling never zooms', () => {
  assert.ok(read(-heroPull(10000, HEIGHT), false, HEIGHT).scale <= HERO_MAX_SCALE)
  assert.equal(read(100, false, HEIGHT).scale, 1)
})

test('a long title takes the full width, then shortens step by step down to the bar', () => {
  const [min, large, room] = [17 / 28, 320, 112]
  assert.equal(collapseWidth(1, min, large, room, large), large)
  assert.equal(collapseWidth(min, min, large, room, large), room / min)
  let previous = large
  const widths = new Set()
  for (let scale = 1; scale >= min; scale -= 0.002) {
    const next = collapseWidth(scale, min, large, room, large)
    assert.ok(next <= previous && previous - next <= 8, `jump at ${scale}`)
    widths.add(next)
    previous = next
  }
  assert.ok(widths.size > 10 && widths.size < 20)
})

test('a title truncated on the image grows to the room of the bar, and a short one never changes', () => {
  assert.ok(collapseWidth(0.8, 0.5, 320, 240, 320) > 320)
  assert.equal(collapseWidth(0.5, 0.5, 320, 240, 320), 480)
  for (const scale of [1, 0.8, 0.5]) assert.equal(collapseWidth(scale, 0.5, 320, 240, 90), 320)
})
