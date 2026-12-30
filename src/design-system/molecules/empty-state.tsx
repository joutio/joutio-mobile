import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import type { Icon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { ButtonAlignContext } from '../atoms/button'
import { Text } from '../atoms/text'

export interface EmptyStateProps {
  icon: Icon
  title: string
  description?: string
  action?: ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * Aucun contenu : pictogramme, titre, explication, action. Centré dans la place libre : l'écran ou la page donne à son
 * contenu `flexGrow: 1`, et rien ne défile.
 */
export function EmptyState({ icon: IconComponent, title, description, action, style }: EmptyStateProps) {
  const { colors, radius } = useTheme()
  return (
    <View
      style={[
        {
          flexGrow: 1,
          alignSelf: 'stretch',
          alignItems: 'center',
          justifyContent: 'center',
          gap: tokens.space[4],
          paddingHorizontal: tokens.space[5],
          paddingVertical: tokens.space[7],
        },
        style,
      ]}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radius.lg,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ rotate: '-6deg' }],
        }}
      >
        <IconComponent size={28} weight="fill" color={colors.onAccent} />
      </View>
      <Text variant="title2" align="center" accessibilityRole="header">
        {title}
      </Text>
      {description && (
        <Text color="muted" align="center" style={{ maxWidth: 300 }}>
          {description}
        </Text>
      )}
      {action && (
        <ButtonAlignContext.Provider value="center">
          <View style={{ alignSelf: 'stretch', marginTop: tokens.space[3] }}>{action}</View>
        </ButtonAlignContext.Provider>
      )}
    </View>
  )
}
