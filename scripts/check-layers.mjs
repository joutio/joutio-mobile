// Atomic design (design-system/) : un niveau n'importe que le sien ou un niveau inférieur. Lancé par `npm run typecheck`.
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

if (errors.length) {
  console.error(`Imports vers un niveau supérieur :\n  ${errors.join('\n  ')}`)
  process.exit(1)
}
