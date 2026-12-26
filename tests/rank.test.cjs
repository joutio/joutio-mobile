// Rang d'un Elo sur l'écran de résultat : seuils des jetons, rang suivant absent au sommet.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

function load(file, deps = {}) {
  const code = ts.transpileModule(fs.readFileSync(require.resolve(file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', code)((id) => deps[id], mod, mod.exports)
  return mod.exports
}

const { tokens } = load('../src/design-system/tokens.generated.ts')
const { rankOf } = load('../src/shared/utils/tier.ts', { '@/design-system': { tokens } })

test('le seuil du rang suivant fait changer de rang', () => {
  const at = tokens.tier.PLATINE.minElo
  assert.equal(rankOf(at).tier, 'PLATINE')
  assert.equal(rankOf(at - 1).tier, 'OR')
  assert.deepEqual(rankOf(at - 1).next, { tier: 'PLATINE', at })
  assert.equal(rankOf(at - 1).floor, tokens.tier.OR.minElo)
})

test('au rang maximal, ni rang suivant ni jauge', () => {
  const top = Object.keys(tokens.tier).at(-1)
  assert.equal(rankOf(tokens.tier[top].minElo + 500).next, undefined)
})
