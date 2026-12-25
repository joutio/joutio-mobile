const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

// `design/specs/components/formulaires.md` § FormScreen : un formulaire a son écran, jamais une feuille.
const src = path.join(__dirname, '..', 'src')

test('no form lives in a sheet', () => {
  const offenders = ['app', 'features']
    .flatMap((dir) => fs.readdirSync(path.join(src, dir), { recursive: true }).map((file) => path.join(dir, file)))
    .filter((file) => file.endsWith('.tsx'))
    .filter((file) => {
      const code = fs.readFileSync(path.join(src, file), 'utf8')
      return /<(MobileSheet|PersistentSheet)\b/.test(code) && /<(Field|CodeInput)\b|\buseForm\b/.test(code)
    })
  assert.deepEqual(offenders, [])
})
