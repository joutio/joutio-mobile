import { type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Avatar } from '../atoms/avatar'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useT } from '@/lib/i18n'

export interface OptionTileProps {
  label: string
  /** Aperçu : URL ou SVG en ligne (avatar avec l'option appliquée). Absent : les initiales de `name`, l'avatar de base. */
  image?: string
  name?: string
  selected?: boolean
  /** Pas encore utilisable : grisée, avec un cadenas. La toucher ne choisit rien, elle appelle `onLocked`. */
  locked?: boolean
  onSelect?: () => void
  onLocked?: () => void
  style?: StyleProp<ViewStyle>
}

/** Choix visuel d'une option, dans un groupe à choix unique. Libellé sur deux lignes au plus : il reste lisible. */
export function OptionTile({ label, image, name = label, selected = false, locked = false, onSelect, onLocked, style }: OptionTileProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <PressableScale
      accessibilityRole={locked ? 'button' : 'radio'}
      accessibilityLabel={locked ? `${label}, ${t('common.locked')}` : label}
      accessibilityState={locked ? undefined : { checked: selected }}
      haptic="selection"
      onPress={locked ? onLocked : onSelect}
      style={[
        {
          alignItems: 'center',
          gap: tokens.space[2],
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          padding: tokens.space[3],
          borderWidth: 2,
          borderColor: selected ? colors.accent : 'transparent',
        },
        style,
      ]}
    >
      <Avatar name={name} src={image} size="xl" locked={locked} decorative style={{ width: '100%', height: undefined, aspectRatio: 1 }} />
      <Text
        variant="caption"
        weight={selected ? '600' : undefined}
        color={selected ? 'text' : 'muted'}
        numberOfLines={2}
        align="center"
        style={{ alignSelf: 'stretch' }}
      >
        {label}
      </Text>
    </PressableScale>
  )
}
