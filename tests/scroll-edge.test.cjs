const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

const code = ts.transpileModule(fs.readFileSync(require.resolve('../src/design-system/lib/scroll-edge.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const mod = { exports: {} }
new Function('module', 'exports', code)(mod, mod.exports)
const { edgeCoverage, heroEdgeCoverage } = mod.exports

test('the blur is invisible while nothing is under the bar, then fades in over 24 points', () => {
  for (const under of [-52, -1, 0]) assert.equal(edgeCoverage(under), 0)
  assert.equal(edgeCoverage(12), 0.5)
  for (const under of [24, 400]) assert.equal(edgeCoverage(under), 1)
})

test('over a hero image the blur follows the image travel and is full before the bar is reached', () => {
  assert.equal(heroEdgeCoverage(0, 200), 0)
  assert.ok(heroEdgeCoverage(100, 200) > 0 && heroEdgeCoverage(100, 200) < 1)
  assert.equal(heroEdgeCoverage(160, 200), 1)
})
