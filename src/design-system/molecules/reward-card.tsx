import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Avatar } from '../atoms/avatar'
import { Badge, type BadgeVariant } from '../atoms/badge'
import { Button } from '../atoms/button'
import { PressableScale } from '../atoms/pressable-scale'
import { ProgressBar } from '../atoms/progress-bar'
import { Text } from '../atoms/text'
import { t } from '@/lib/i18n'

export type RewardState = 'unlocked' | 'active' | 'locked' | 'premium'

const STATES = (): Record<RewardState, { variant: BadgeVariant; label: string }> => ({
  unlocked: { variant: 'correct', label: t('ds.unlocked') },
  active: { variant: 'accent', label: t('ds.used') },
  locked: { variant: 'neutral', label: t('ds.locked') },
  premium: { variant: 'accent', label: t('pending.premium') },
})

export interface RewardCardProps {
  title: string
  rule?: string
  state?: RewardState
  image?: string
  /** Nom de l'avatar sans image (avatar de base) : ses initiales. Par défaut, le titre. */
  avatarName?: string
  /** Avancement vers le déblocage, de 0 à 100. */
  progress?: number
  progressLabel?: string
  cta?: { label: string; onPress?: () => void }
  /** Choix dans une liste (éditeur d'avatar) : toute la carte se touche, comme un bouton radio. */
  onSelect?: () => void
  style?: StyleProp<ViewStyle>
}

/** Style d'avatar à débloquer : aperçu, état, condition et avancement. */
export function RewardCard({ title, rule, state = 'unlocked', image, avatarName, progress, progressLabel, cta, onSelect, style }: RewardCardProps) {
  const { colors, radius } = useTheme()
  const { variant, label } = STATES()[state]
  const cardStyle: StyleProp<ViewStyle> = [
    {
      flexDirection: 'row',
      alignItems: 'center',
      gap: tokens.space[5],
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      padding: tokens.space[5],
      borderWidth: state === 'active' ? 2 : 0,
      borderColor: colors.accent,
    },
    style,
  ]
  const content = (
    <>
      <Avatar name={avatarName ?? title} src={image} size="xl" locked={state === 'locked' || state === 'premium'} />
      <View style={{ flex: 1, minWidth: 0, gap: tokens.space[2] }}>
        <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] }}>
          <Text variant="headline">{title}</Text>
          <Badge variant={variant}>{label}</Badge>
        </View>
        {rule && (
          <Text variant="callout" color="muted">
            {rule}
          </Text>
        )}
        {progress !== undefined && <ProgressBar value={progress} label={progressLabel} showValue />}
        {cta && (
          <View style={{ marginTop: tokens.space[2], flexDirection: 'row' }}>
            <Button size="S" variant={state === 'premium' ? 'filled' : 'gray'} tone={state === 'premium' ? 'accent' : 'neutral'} onPress={cta.onPress}>
              {cta.label}
            </Button>
          </View>
        )}
      </View>
    </>
  )
  if (onSelect)
    return (
      <PressableScale
        accessibilityRole="radio"
        accessibilityState={{ checked: state === 'active' }}
        accessibilityLabel={[title, STATES()[state].label, rule].filter(Boolean).join(', ')}
        haptic="selection"
        onPress={onSelect}
        style={cardStyle}
      >
        {content}
      </PressableScale>
    )
  return <View style={cardStyle}>{content}</View>
}
