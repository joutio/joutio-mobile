import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useT } from '@/lib/i18n'
import { PressableScale } from '../atoms/pressable-scale'
import { RandomTopicVisual } from '../atoms/random-topic-visual'
import { Spinner } from '../atoms/spinner'
import { Text } from '../atoms/text'
import { CaretRightIcon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export interface RandomTopicRowProps {
  /** À la place de « Tu le découvres au début de la partie ». */
  sub?: string
  /** Dernière ligne de la liste : sans filet. */
  last?: boolean
  disabled?: boolean
  /** Envoi déclenché par la ligne : spinner à la place du chevron, ligne désactivée. */
  loading?: boolean
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}

/** « Sujet au hasard », en tête d'une liste de `TopicRow` : même gabarit. */
export function RandomTopicRow({ sub, last = false, disabled = false, loading = false, onPress, style }: RandomTopicRowProps) {
  const t = useT()
  const { colors } = useTheme()
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${t('ds.randomTopic')}, ${sub ?? t('ds.randomTopicText')}`}
      accessibilityState={{ busy: loading }}
      disabled={disabled || loading}
      pressedScale={1}
      ripple
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 64,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space[4],
          paddingHorizontal: tokens.space[5],
          paddingVertical: tokens.space[3],
          backgroundColor: pressed ? colors.hover : 'transparent',
        },
        style,
      ]}
    >
      <RandomTopicVisual />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="headline" numberOfLines={1}>
          {t('ds.randomTopic')}
        </Text>
        <Text variant="caption" color="muted" numberOfLines={1}>
          {sub ?? t('ds.randomTopicText')}
        </Text>
      </View>
      {loading ? <Spinner size={20} color={colors.muted} /> : <CaretRightIcon size={20} color={colors.muted} />}
      {!last && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: HAIRLINE, backgroundColor: colors.border }} />}
    </PressableScale>
  )
}

/** Le `TopicChip` d'une recherche au hasard, tant que son sujet n'est pas tiré. */
export function RandomTopicChip({ glass = false }: { glass?: boolean }) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '100%',
        minHeight: 44,
        gap: tokens.space[3],
        paddingVertical: 6,
        paddingLeft: 6,
        paddingRight: tokens.space[5],
        borderRadius: radius.full,
        borderWidth: glass ? 0 : 1,
        borderColor: colors.border,
        backgroundColor: glass ? colors.glass : colors.surface,
      }}
    >
      <RandomTopicVisual round />
      <Text variant="callout" weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
        {t('ds.randomTopic')}
      </Text>
    </View>
  )
}
