'use strict'
// `design/specs/foundations.md` § Thème : tous les écrans suivent la préférence de l'utilisateur, aucun sous-arbre ne la force.
const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { join, resolve } = require('node:path')
const test = require('node:test')

const SRC = resolve(__dirname, '../src')
const files = readdirSync(SRC, { recursive: true }).filter((file) => /\.tsx?$/.test(file))

test('no subtree forces a theme', () => {
  const offenders = files.filter((file) => /ForceDark|ThemeScope|forceDark|<StatusBar style="(light|dark)"/.test(readFileSync(join(SRC, file), 'utf8')))
  assert.ok(files.length > 0)
  assert.deepEqual(offenders, [])
})
