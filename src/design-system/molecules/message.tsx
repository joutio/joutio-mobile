import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Emote, type EmoteProps } from '../atoms/emote'
import { Text } from '../atoms/text'

export interface MessageProps {
  /** Ce qui est dit : une réponse rapide, ou le nom de l'emote. */
  text: string
  /** Montrée sans fond, à la place du texte. */
  emote?: EmoteProps['code']
  from: 'me' | 'opp'
  meta?: string
  /** Pseudonyme de l'auteur, lu avant le texte : à l'écran, seul le côté le dit. */
  author?: string
  /** Appui long (Signaler). */
  onLongPress?: () => void
  style?: StyleProp<ViewStyle>
}

/** Bulle de discussion ou de commentaire : les miennes à droite, en accent. */
export function Message({ text, emote, from, meta, author, onLongPress, style }: MessageProps) {
  const { colors, radius } = useTheme()
  const mine = from === 'me'
  return (
    <View style={[{ alignSelf: 'stretch', gap: tokens.space[2], alignItems: mine ? 'flex-end' : 'flex-start' }, style]}>
      {emote ? (
        <View accessible accessibilityLabel={[author, text, meta].filter(Boolean).join(', ')} style={{ paddingHorizontal: tokens.space[2] }}>
          <Emote code={emote} size={48} />
        </View>
      ) : (
        <Text
          accessibilityLabel={[author, text, meta].filter(Boolean).join(', ')}
          onLongPress={onLongPress}
          color={mine ? 'onAccent' : 'text'}
          style={{
            maxWidth: '78%',
            paddingHorizontal: tokens.space[4],
            paddingVertical: tokens.space[3],
            borderRadius: radius.lg,
            [mine ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: radius.xs,
            backgroundColor: mine ? colors.accent : colors.raised,
            overflow: 'hidden',
          }}
        >
          {text}
        </Text>
      )}
      {meta && (
        <Text variant="caption" color="muted">
          {meta}
        </Text>
      )}
    </View>
  )
}
