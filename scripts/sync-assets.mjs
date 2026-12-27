// Reprend les actifs du lab (design/public) dans assets/.
// - Logo et carte du monde : SVG tels quels (react-native-svg-transformer).
// - Cadres Elo, médailles et rubans : rendus en PNG (3x), un SVG détaillé par avatar pèserait sur les listes.
// - Images de sujets : copiées telles quelles.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LAB = resolve(ROOT, '../../design/public')
const OUT = resolve(ROOT, 'assets')

/** Largeur des PNG rendus : 3x la plus grande taille d'affichage courante. */
const RASTER_WIDTH = { frame: 528, badge: 384, ruban: 480 }

const copy = (from, to) => {
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
}

/** SVG importé comme composant : sans les métadonnées C2PA, que le transformeur ne sait pas lire. */
const copySvg = (from, to) => {
  mkdirSync(dirname(to), { recursive: true })
  const svg = readFileSync(from, 'utf8')
    .replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
    .replace(/\s+xmlns:c2pa="[^"]*"/g, '')
  writeFileSync(to, svg)
}

copySvg(join(LAB, 'brand/logo-mark.svg'), join(OUT, 'brand/logo-mark.svg'))
copySvg(join(LAB, 'brand/world-map.svg'), join(OUT, 'brand/world-map.svg'))

// Logos des fournisseurs de connexion, ni recolorés ni redessinés. Le G de Google tient à des dégradés hérités
// (`xlink:href`) et à un flou que react-native-svg ne rend pas : PNG à 6x sa taille d'affichage.
copySvg(join(LAB, 'brand/provider/facebook.svg'), join(OUT, 'brand/provider/facebook.svg'))
mkdirSync(join(OUT, 'brand/provider'), { recursive: true })
writeFileSync(
  join(OUT, 'brand/provider/google.png'),
  new Resvg(readFileSync(join(LAB, 'brand/provider/google.svg'), 'utf8'), { fitTo: { mode: 'height', value: 120 } }).render().asPng(),
)

/** Rang verrouillé : le même dessin en gris (`grayscale(1)` du lab, qu'iOS n'applique pas en filtre). */
// Les couleurs sont grisées une à une : un filtre SVG posé sur un groupe perd les tranches décalées des rubans.
const grey = (svg) =>
  svg.replace(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (color) => {
    const full = color.length === 4 ? [...color.slice(1)].map((digit) => digit + digit).join('') : color.slice(1)
    const [red, green, blue] = [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16))
    const luma = Math.round(0.2126 * red + 0.7152 * green + 0.0722 * blue)
    return `#${luma.toString(16).padStart(2, '0').repeat(3)}`
  })

const raster = (svg, fitTo, file) => writeFileSync(file, new Resvg(svg, { fitTo }).render().asPng())

/** Les cadres ne se verrouillent pas : seules les médailles et les rubans ont une variante grise. */
const LOCKABLE = new Set(['badge', 'ruban'])

for (const [folder, width] of Object.entries(RASTER_WIDTH)) {
  const dir = join(LAB, 'brand', folder)
  mkdirSync(join(OUT, 'brand', folder), { recursive: true })
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.svg'))) {
    const svg = readFileSync(join(dir, file), 'utf8')
    const target = join(OUT, 'brand', folder, file.replace(/\.svg$/, ''))
    raster(svg, { mode: 'width', value: width }, `${target}.png`)
    if (LOCKABLE.has(folder)) raster(grey(svg), { mode: 'width', value: width }, `${target}-locked.png`)
  }
}

// Rasterize each slice at 3x its fixed display size. The center is tiled, never stretched.
mkdirSync(join(OUT, 'brand/ruban/parts'), { recursive: true })
for (const file of readdirSync(join(LAB, 'brand/ruban/parts')).filter((name) => name.endsWith('.svg'))) {
  const svg = readFileSync(join(LAB, 'brand/ruban/parts', file), 'utf8')
  const target = join(OUT, 'brand/ruban/parts', file.replace(/\.svg$/, ''))
  raster(svg, { mode: 'height', value: 168 }, `${target}.png`)
  raster(grey(svg), { mode: 'height', value: 168 }, `${target}-locked.png`)
}

for (const file of readdirSync(join(LAB, 'topics'))) copy(join(LAB, 'topics', file), join(OUT, 'topics', file))

console.log('Actifs synchronisés dans assets/.')
