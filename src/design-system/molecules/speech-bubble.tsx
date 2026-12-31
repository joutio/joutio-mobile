import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useT } from '@/lib/i18n'
import { Emote, type EmoteProps } from '../atoms/emote'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { timing, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'

export interface SpeechBubbleProps {
  /** Pseudonyme de l'auteur, lu avant le message. */
  author: string
  /** Côté de l'avatar : la pointe descend vers lui. */
  side: 'me' | 'opponent'
  /** Ce qui est dit : une réponse rapide, sur deux lignes au plus, ou le nom de l'emote. */
  text: string
  /** Montrée à la place du texte. */
  emote?: EmoteProps['code']
  /** Ouvre la discussion. */
  onOpen: () => void
}

const TIP = 12
/** Elle sort de l'avatar, depuis sa pointe (`jo-bubble` du lab). */
const APPEAR = timing('celebration', 280)

/** Bulle de bande dessinée posée au-dessus d'un avatar : la dernière parole du chat de partie. */
export function SpeechBubble({ author, side, text, emote, onOpen }: SpeechBubbleProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const mine = side === 'me'
  const shown = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    shown.value = reduced ? 1 : withTiming(1, APPEAR)
  }, [shown, reduced])
  const appear = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: 0.4 + 0.6 * shown.value }] }))
  return (
    <Animated.View style={[{ maxWidth: '100%', transformOrigin: mine ? 'bottom left' : 'bottom right' }, appear]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('chat.bubbleA11y', { name: author, message: text })}
        onPress={onOpen}
        style={{
          borderRadius: radius.lg,
          borderWidth: 2,
          borderColor: colors.text,
          backgroundColor: colors.surface,
          paddingHorizontal: emote ? 12 : 10,
          paddingVertical: emote ? 4 : 6,
        }}
      >
        {emote ? (
          <Emote code={emote} size={32} />
        ) : (
          <Text variant="caption" weight="600" align="center" numberOfLines={2}>
            {text}
          </Text>
        )}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: -7,
            [mine ? 'left' : 'right']: 20,
            width: TIP,
            height: TIP,
            borderRightWidth: 2,
            borderBottomWidth: 2,
            borderColor: colors.text,
            backgroundColor: colors.surface,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </PressableScale>
    </Animated.View>
  )
}
