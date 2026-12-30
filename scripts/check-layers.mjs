// Règles que les types ne portent pas. Lancé par `npm run typecheck`.
// 1. Atomic design (src/design-system/) : un niveau n'importe que le sien ou un niveau inférieur.
// 2. Barre du haut (design/specs/components/navigation.md § Boutons de la barre) : `actions` et `header` n'admettent que `BarButton`.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../src/design-system')
const RANK = { atoms: 1, molecules: 2, organisms: 3, templates: 4 }
const rank = (path) => RANK[path.split('/')[0]] ?? 0

const errors = []
for (const level of Object.keys(RANK)) {
  for (const file of readdirSync(join(root, level))) {
    const path = join(root, level, file)
    for (const [, spec] of readFileSync(path, 'utf8').matchAll(/from '(\.[^']+)'/g)) {
      const target = relative(root, resolve(dirname(path), spec))
      if (rank(target) > RANK[level]) errors.push(`${level}/${file} importe ${target}`)
    }
  }
}

const features = resolve(root, '../features')
const bars = []
for (const file of readdirSync(features, { recursive: true })) {
  if (!file.endsWith('.tsx')) continue
  const source = readFileSync(join(features, file), 'utf8')
  for (const match of source.matchAll(/\b(?:actions|header)=\{/g)) {
    const start = match.index + match[0].length
    let end = start
    for (let depth = 1; depth > 0 && end < source.length; end++) depth += source[end] === '{' ? 1 : source[end] === '}' ? -1 : 0
    if (/<IconButton\b/.test(source.slice(start, end))) bars.push(`${file}:${source.slice(0, match.index).split('\n').length}`)
  }
}

if (bars.length) {
  console.error(`IconButton dans une barre du haut, à remplacer par BarButton :\n  ${bars.join('\n  ')}`)
  process.exit(1)
}

if (errors.length) {
  console.error(`Imports vers un niveau supérieur :\n  ${errors.join('\n  ')}`)
  process.exit(1)
}
