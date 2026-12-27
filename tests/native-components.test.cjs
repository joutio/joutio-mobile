// Garde-fou : uniquement des composants Joutio (`design/specs/platforms/README.md`). Ce qui n'a pas de composant Joutio
// reste natif : sélecteur de date, pager, partage, photothèque, permissions, connexion sociale, barre du clavier.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const SRC = path.join(__dirname, '..', 'src')
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : []
  })

const FORBIDDEN = {
  'barre d’onglets native': /native-tabs|NativeTabs\b/,
  'en-tête natif': /headerShown:\s*true|headerLargeTitle|nativeHeaderOptions/,
  'Switch, Alert ou ActionSheet de React Native': /import \{[^}]*\b(Switch|Alert|ActionSheetIOS|RefreshControl|ActivityIndicator)\b[^}]*\} from 'react-native'/,
  'contrôle Expo UI': /@expo\/ui\/(swift-ui|jetpack-compose)|@expo\/ui\/community\/segmented/,
  'Dialog en feuille': /showDialog\(\{[^}]*\bsheet:/,
  'onglets hors Segmented': /JoutioTabs/,
}

const offenders = []
for (const file of walk(SRC)) {
  const code = fs.readFileSync(file, 'utf8')
  for (const [name, pattern] of Object.entries(FORBIDDEN)) if (pattern.test(code)) offenders.push(`${path.relative(SRC, file)} : ${name}`)
}
// TrueSheet est le moteur des feuilles Joutio : lui seul les porte, et seules ces deux surcouches l'emploient.
const SHEETS = ['design-system/organisms/mobile-sheet.tsx', 'design-system/organisms/persistent-sheet.tsx']
const engines = walk(SRC)
  .filter((file) => /^\s*<TrueSheet$/m.test(fs.readFileSync(file, 'utf8')))
  .map((file) => path.relative(SRC, file).split(path.sep).join('/'))
assert.deepEqual(engines.sort(), SHEETS, 'TrueSheet : moteur de MobileSheet et PersistentSheet, et d’elles seules')
assert.deepEqual(offenders, [], offenders.join('\n'))
console.log('native-components: ok')
