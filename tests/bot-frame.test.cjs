'use strict'
// `design/specs/components/marque.md` § RankFrame : le robot porte le cadre du palier de sa difficulté.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const test = require('node:test')
const ts = require('typescript')

test('the bot frame follows its difficulty', () => {
  const source = readFileSync(resolve(__dirname, '../src/shared/utils/tier.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const module = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(module, module.exports, () => ({ tokens: { tier: {} } }))
  assert.deepEqual(['EASY', 'NORMAL', 'HARD'].map(module.exports.botTier), ['FER', 'OR', 'DIAMANT'])
})
