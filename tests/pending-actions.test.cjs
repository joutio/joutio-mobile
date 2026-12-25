const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

// `design/specs/components/button.md` § Attente d'une action : l'écran se ferme après la réponse, jamais dès l'appel.
const features = path.join(__dirname, '..', 'src', 'features')

const SEND = String.raw`\b\w+\.(run|mutate)\([^\n]*\)`
const LEAVE = String.raw`router\.(back|replace|dismiss\w*)\([^\n]*\)`
const EARLY_LEAVE = new RegExp(`${SEND}\\s*\\n\\s*${LEAVE}|${LEAVE}\\s*\\n\\s*${SEND}`)

test('no screen leaves before its command has answered', () => {
  const offenders = fs
    .readdirSync(features, { recursive: true })
    .filter((file) => file.endsWith('.tsx'))
    .filter((file) => EARLY_LEAVE.test(fs.readFileSync(path.join(features, file), 'utf8')))
  assert.deepEqual(offenders, [])
})
