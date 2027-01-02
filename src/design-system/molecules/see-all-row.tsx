import type { StyleProp, ViewStyle } from 'react-native'
import { formatNumber, useT } from '@/lib/i18n'
import { EndRow } from '../atoms/end-row'
import { CaretRightIcon } from '../icons'

export interface SeeAllRowProps {
  /** Éléments de la liste complète, et ceux que l'aperçu montre déjà. S'il montre tout, la ligne n'existe pas. */
  total: number
  shown: number
  /** Ce que la page liste. */
  of: 'games' | 'titles' | 'rewards' | 'challenges'
  /** Dernière ligne d'une carte qui existe déjà. Sinon, la ligne est sa propre carte. */
  attached?: boolean
  onPress: () => void
  style?: StyleProp<ViewStyle>
}

/** Fin d'un aperçu : ouvre la page de la liste complète, « Voir les 1 255 parties ». La suite d'une liste, sur place, est `FeedFooter`. */
export function SeeAllRow({ total, shown, of, attached, onPress, style }: SeeAllRowProps) {
  const t = useT()
  if (total <= shown) return null
  return <EndRow opens label={t(`seeAll.${of}`, { count: formatNumber(total) })} icon={CaretRightIcon} attached={attached} onPress={onPress} style={style} />
}
