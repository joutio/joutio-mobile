const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const module_ = { exports: {} }
const code = ts.transpileModule(fs.readFileSync(require.resolve('../src/design-system/mobile/pull-threshold.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
new Function('module', 'exports', code)(module_, module_.exports)
const { pullAway, pullRemaining } = module_.exports

test('the indicator stays on a held page and leaves as the held space closes', () => {
  assert.equal(pullAway(-56, 1, 56), 0)
  assert.equal(pullAway(-20, 1, 56), 1)
  assert.equal(pullAway(-40, 0, 56), 0)
  assert.equal(pullAway(64, 0, 56), 1)
})

test('once the read ends, the indicator leaves at the pace of the content going back up', () => {
  assert.equal(pullRemaining(-56, 56), 1)
  assert.equal(pullRemaining(-28, 56), 0.5)
  assert.equal(pullRemaining(0, 56), 0)
  // Défilé pendant la lecture : plus rien à faire sortir.
  assert.equal(pullRemaining(120, 0), 0)
})
