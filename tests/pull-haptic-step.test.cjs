// Montée en crans du tiré pour rafraîchir : pure, donc testée sans appareil.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const code = ts.transpileModule(fs.readFileSync(require.resolve('../src/design-system/mobile/pull-haptic-step.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const mod = { exports: {} }
new Function('module', 'exports', code)(mod, mod.exports)
const { pullHapticStep, PULL_HAPTIC_REST } = mod.exports

function play(...progresses) {
  let state = PULL_HAPTIC_REST
  const ticks = []
  for (const progress of progresses) {
    const next = pullHapticStep(state, progress)
    state = next.state
    if (next.tick) ticks.push(next.tick)
  }
  return ticks
}

test('the ramp rises in intensity up to one armed impact', () => {
  const all = Array.from({ length: 101 }, (_, index) => index / 100)
  assert.deepEqual(play(...all), ['selection', 'selection', 'selection', 'light', 'light', 'medium', 'medium', 'armed'])
  assert.deepEqual(play(...all, 1.2, 1.5), play(...all), 'nothing more once armed')
})

test('jitter around a step never ticks twice', () => {
  assert.deepEqual(play(0.21, 0.19, 0.22, 0.18, 0.21), ['selection'])
  assert.deepEqual(play(1, 0.97, 1.01, 0.91, 1), ['armed'])
})

test('a fast pull gives one tick per frame, the strongest crossed', () => {
  assert.deepEqual(play(0.8), ['light'])
  assert.deepEqual(play(1.4), ['armed'])
})

test('moving back disarms once, softly, and can arm again', () => {
  assert.deepEqual(play(1, 0.8, 0.5, 0.2), ['armed', 'disarm'])
  assert.deepEqual(play(1, 0.8, 1), ['armed', 'disarm', 'armed'])
})

test('returning to rest rearms the ramp', () => {
  assert.deepEqual(play(0.3, 0, 0.3), ['selection', 'selection'])
})
