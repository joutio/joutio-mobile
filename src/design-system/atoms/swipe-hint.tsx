import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { CaretDownIcon, CaretUpIcon } from '../icons'
import { loop, useReducedMotion } from '../motion'
import { keyframe, type Stop } from '../timeline'
import { Text } from './text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { slopFor } from './pressable-scale'

/** Élan du caret (`jo-nudge` du lab) : deux élans dans le sens du geste, puis un temps de repos. */
const NUDGE_DURATION = 2400
const NUDGE_DISTANCE = 4
const NUDGE: readonly Stop[] = [
  [0, 0],
  [0.12, 1],
  [0.24, 0],
  [0.36, 1],
  [0.48, 0],
  [1, 0],
]

export interface SwipeHintProps {
  /** `up` : bandeau en bas d'une page qui en annonce une suivante ; `down` : miroir en haut de la page suivante. */
  direction: 'up' | 'down'
  /** Titre de la page annoncée (bandeau seulement), par exemple « Détails du duel ». */
  title?: string
  /** Geste à faire, par exemple « Glisse vers le haut pour revoir les questions ». Absent sur le miroir (caret seul). */
  hint?: string
  /** Nom accessible : l'action du toucher. */
  label: string
  /** Complète le nom accessible : ce que le toucher ouvre. */
  accessibilityHint?: string
  onPress?: () => void
  /** Marge basse du bandeau (safe area), 8 pt au moins. */
  bottomInset?: number
}

/**
 * Annonce d'une page voisine d'un pager vertical (`ResultPages`, `resultat.md` § 6) : caret, titre et geste
 * facultatifs (le miroir en haut de la page 2 n'a que le caret, 2026-11-12). Un toucher fait la même bascule que le
 * glissé. Port de `SwipeHint` du lab : `gap-0.5 px-4`, bandeau collé en bas (`pb` = safe area, 8 pt au moins,
 * 2026-11-14), miroir `pt-1 pb-1`.
 */
export function SwipeHint({ direction, title, hint, label, accessibilityHint, onPress, bottomInset = 0 }: SwipeHintProps) {
  const { colors } = useTheme()
  const Caret = direction === 'up' ? CaretUpIcon : CaretDownIcon
  const banner = direction === 'up'
  const reduced = useReducedMotion()
  const progress = useSharedValue(0)
  useEffect(() => loop(progress, 1, NUDGE_DURATION, reduced), [progress, reduced])
  const offset = banner ? -NUDGE_DISTANCE : NUDGE_DISTANCE
  const nudge = useAnimatedStyle(() => ({ transform: [{ translateY: offset * keyframe(progress.value, NUDGE) }] }), [offset])
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      hitSlop={banner ? undefined : slopFor(20 + tokens.space[2] * 2)}
      style={{
        alignSelf: 'stretch',
        alignItems: 'center',
        gap: tokens.space[1],
        paddingHorizontal: tokens.space[5],
        // Bandeau : l'écran pose l'écart avec les actions, auxquelles il est collé (2027-01-01).
        paddingTop: banner ? 0 : tokens.space[2],
        // Collé au plus bas : la safe area seule, sans marge en plus (2026-11-14).
        paddingBottom: banner ? Math.max(bottomInset, tokens.space[3]) : tokens.space[2],
      }}
    >
      <Animated.View style={nudge}>
        <Caret size={20} color={colors.muted} />
      </Animated.View>
      {title && <Text variant="headline">{title}</Text>}
      {hint && (
        <View style={{ maxWidth: '100%' }}>
          <Text variant="caption" color="muted" numberOfLines={1}>
            {hint}
          </Text>
        </View>
      )}
    </Pressable>
  )
}
