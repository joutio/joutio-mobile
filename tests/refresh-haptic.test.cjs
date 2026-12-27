// Garde-fou : tout pull-to-refresh est celui de Joutio (jamais le `RefreshControl` système, qui laisse la liste décalée)
// et vibre (haptic('light')) via l'implémentation partagée. Aucun écran ne tient son propre verrou.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const SRC = path.join(__dirname, '..', 'src')
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : []
  })
const read = (file) => fs.readFileSync(path.join(SRC, file), 'utf8')

const offenders = []
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file)
  const code = fs.readFileSync(file, 'utf8')
  const systemControl = /\bRefreshControl\b[^\n]*from 'react-native|<RefreshControl|^\s+RefreshControl,$/m.test(code)
  const ownLock = !rel.startsWith('design-system') && /(refreshBusy|refreshingManually|setRefreshing)/.test(code)
  if (systemControl || ownLock) offenders.push(rel)
}
assert.deepEqual(offenders, [], `Pull-to-refresh hors du composant Joutio : ${offenders.join(', ')} (voir AGENTS.md § refresh)`)

// Les conteneurs partagés passent tous par le geste Joutio, lui-même gardé par useGuardedRefresh.
for (const f of ['design-system/organisms/pull-to-refresh.tsx', 'design-system/organisms/page-refresh.tsx']) {
  assert.match(read(f), /useGuardedRefresh/, `${f} doit utiliser useGuardedRefresh`)
}
assert.match(read('design-system/templates/screen.tsx'), /PullToRefresh|usePullRefresh/)
assert.match(read('design-system/templates/parallax-screen.tsx'), /usePullRefresh/)
assert.match(read('design-system/lib/guarded-refresh.ts'), /haptic\('light'\)/)
assert.match(read('design-system/lib/guarded-refresh.ts'), /MIN_PENDING_MS/)
// La montée en crans est partagée par le défilement et les onglets.
for (const f of ['design-system/organisms/pull-to-refresh.tsx', 'design-system/organisms/page-refresh.tsx']) {
  assert.match(read(f), /usePullHaptics/, `${f} doit utiliser usePullHaptics`)
}
console.log('refresh-haptic: ok')
