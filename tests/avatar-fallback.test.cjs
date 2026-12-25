'use strict'
// `design/specs/components/primitives.md` § Identité d'un joueur : un joueur sans avatar montre ses initiales, jamais une icône.
const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { join, resolve } = require('node:path')
const test = require('node:test')

const SRC = resolve(__dirname, '../src/design-system')

test('no design system component draws a player as a user icon', () => {
  const files = readdirSync(SRC, { recursive: true }).filter((file) => /\.tsx$/.test(file))
  const offenders = files.filter((file) => /<(UserIcon|UserCircleIcon)\b/.test(readFileSync(join(SRC, file), 'utf8')))
  assert.ok(files.length > 0)
  assert.deepEqual(offenders, [])
})
