import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'

export interface ListGroupProps {
  /** `raised` dans une feuille (défaut), `surface` sur le fond d'un écran. */
  surface?: 'raised' | 'surface'
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Groupe de lignes (`ListRow`, `TopicRow`…) : carte aux coins `lg`, qui découpe les lignes et leurs filets —
 * le `overflow-hidden rounded-jo-lg bg-jo-raised` du lab. Pour un choix unique, y poser un `RadioGroup`.
 */
export function ListGroup({ surface = 'raised', style, children }: ListGroupProps) {
  const { colors, radius } = useTheme()
  return <View style={[{ overflow: 'hidden', borderRadius: radius.lg, backgroundColor: colors[surface] }, style]}>{children}</View>
}

export interface ListGroupCellProps extends ListGroupProps {
  /** Première ligne du groupe : coins du haut arrondis. */
  first: boolean
  /** Dernière ligne du groupe : coins du bas arrondis. */
  last: boolean
}

/**
 * Une ligne d'un `ListGroup` virtualisé (`TabFlashList`) : chaque cellule porte sa part de la carte, coins du haut
 * sur la première, du bas sur la dernière. Même rendu qu'un `ListGroup` dont les lignes seraient toutes montées.
 */
export function ListGroupCell({ surface = 'raised', first, last, style, children }: ListGroupCellProps) {
  const { colors, radius } = useTheme()
  return (
    <View
      style={[
        {
          overflow: 'hidden',
          backgroundColor: colors[surface],
          borderTopLeftRadius: first ? radius.lg : 0,
          borderTopRightRadius: first ? radius.lg : 0,
          borderBottomLeftRadius: last ? radius.lg : 0,
          borderBottomRightRadius: last ? radius.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}
