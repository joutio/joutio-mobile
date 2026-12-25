import type { MapPlayer } from '@/design-system'
import { avatarSvg } from '@/shared/utils/avatar'

const POOL = [
  ['Lucas', 'OR'],
  ['Ines', 'ARGENT'],
  ['Hugo', 'BRONZE'],
  ['Nora', 'PLATINE'],
  ['Yanis', 'OR'],
  ['Kenji', 'EMERAUDE'],
  ['Sofia', 'FER'],
  ['Amira', 'DIAMANT'],
  ['Leo', 'BRONZE'],
  ['Mateo', 'ARGENT'],
  ['Jade', 'OR'],
  ['Omar', 'FER'],
  ['Lina', 'PLATINE'],
  ['Theo', 'ARGENT'],
  ['Zoe', 'EMERAUDE'],
  ['Sami', 'BRONZE'],
] as const
/** Styles et fonds du lab (`MAP_PINS`), à tour de rôle ; `null` : avatar de base, les initiales. */
const STYLES = ['micah', null, 'lorelei', 'notionists'] as const
const BACKGROUNDS = ['#ffd9a0', '#c0e8ff', '#c0aede', '#ffd5dc', '#b6e3f4', '#d1d4f9']

const optionsAt = (index: number) => {
  const style = STYLES[index % STYLES.length]
  return style ? { style, backgroundColor: BACKGROUNDS[index % BACKGROUNDS.length] } : null
}

/** Joueurs décoratifs de la carte pendant la recherche (le BFF n'expose pas la file d'attente). */
export const searchPlayers = (): MapPlayer[] => POOL.map(([name, tier], index) => ({ name, tier, src: avatarSvg(optionsAt(index), name) ?? undefined }))
