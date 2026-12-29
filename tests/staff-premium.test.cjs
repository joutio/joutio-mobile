const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

// `design/specs/screens/moderation.md` § 5 : les stores interdisent de donner Premium hors achat depuis l'app. Le staff le fait
// sur le web ; ici, le dossier d'un joueur montre son droit sans aucun bouton.
const src = path.join(__dirname, '..', 'src')

test('the app never grants nor revokes Premium', () => {
  const offenders = fs
    .readdirSync(src, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => /useGrantPremium|useRevokePremium|GRANT_PREMIUM|REVOKE_PREMIUM|\/api\/admin\/users\/[^'"`]*premium/.test(fs.readFileSync(path.join(src, file), 'utf8')))
  assert.deepEqual(offenders, [])
})
