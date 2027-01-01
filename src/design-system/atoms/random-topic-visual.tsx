import { View } from 'react-native'
import { DiceFiveIcon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import type { CategoryCode } from '../tokens.generated'

const UNIVERSES: readonly CategoryCode[] = ['HISTORY', 'SCIENCE', 'MUSIC', 'SPORTS']

/** Visuel du sujet au hasard : quatre univers et un dé. Même place et même taille qu'un `TopicVisual` ; `round` : le disque d'une puce. */
export function RandomTopicVisual({ round = false }: { round?: boolean }) {
  const { colors, radius, categoryColor } = useTheme()
  const size = round ? 32 : 44
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: round ? radius.full : radius.md }}>
      {UNIVERSES.map((universe) => (
        <View key={universe} style={{ width: size / 2, height: size / 2, backgroundColor: categoryColor(universe) }} />
      ))}
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <DiceFiveIcon size={round ? 18 : 22} weight="fill" color={colors.onAccent} />
      </View>
    </View>
  )
}
