import { tokens } from '@/design-system'

/** Écarts d'une grille de vignettes (Sujets, Médias) : gouttières de 16 px, 12 px entre colonnes, 16 px entre rangées. */
export const TILE_GUTTER = tokens.space[5]
export const TILE_GAP_X = tokens.space[4]
export const TILE_GAP_Y = tokens.space[5]
/** Largeur minimale d'une colonne : 3 colonnes sur téléphone, 5 sur l'iPhone Duo ouvert. */
const MIN_COLUMN = 96

/** Autant de colonnes que la largeur en permet (pliable ouvert compris) ; la place restante va aux colonnes. */
export function tileGrid(width: number) {
  const columns = Math.max(1, Math.floor((width - TILE_GUTTER * 2 + TILE_GAP_X) / (MIN_COLUMN + TILE_GAP_X)))
  const tile = (width - TILE_GUTTER * 2 - TILE_GAP_X * (columns - 1)) / columns
  const cell = width / columns
  /** Cellules de largeur égale (`width / columns`) : le décalage place chaque vignette sur la grille gouttière + écarts. */
  const offsetOf = (index: number) => TILE_GUTTER + (index % columns) * (tile + TILE_GAP_X - cell)
  return { columns, tile, offsetOf }
}

/** Vignettes visées par page : environ 20 (`sujets.md`). */
const PAGE_SIZE = 20

/** Page en rangées pleines : environ 20 vignettes, arrondies au multiple du nombre de colonnes. */
export const pageSizeFor = (columns: number) => columns * Math.ceil(PAGE_SIZE / columns)
