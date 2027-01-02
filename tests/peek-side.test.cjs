// La direction choisie pendant l'appui prolongé sur l'éclair.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(path) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const mod = { exports: {} }
  new Function('module', 'exports', source)(mod, mod.exports)
  return mod.exports
}

const { peekSideOf } = load('src/design-system/lib/peek-side.ts')

test('nothing is chosen before 56 pt, nor downwards', () => {
  assert.equal(peekSideOf(0, 0), null)
  assert.equal(peekSideOf(55, 0), null)
  assert.equal(peekSideOf(0, -55), null)
  assert.equal(peekSideOf(0, 200), null)
})

test('each direction is chosen from 56 pt', () => {
  assert.equal(peekSideOf(-56, 0), 'left')
  assert.equal(peekSideOf(56, 0), 'right')
  assert.equal(peekSideOf(0, -56), 'up')
})

test('on a diagonal the longer axis wins', () => {
  assert.equal(peekSideOf(60, -90), 'up')
  assert.equal(peekSideOf(90, -60), 'right')
  assert.equal(peekSideOf(-90, -60), 'left')
})
