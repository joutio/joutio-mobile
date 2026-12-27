import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { MagnifyingGlassIcon } from '../icons'
import { TopicChip } from '../molecules/topic-chip'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import type { CategoryCode } from '../tokens.generated'
import { IntroStage, useCovered } from './intro-stage'
import { useHeldTimeline } from '../timeline'

/** Durée de la séquence, celle de `VersusIntro`, et position de sa scène tenue. */
const DURATION_MS = 4000
const HELD = 0.5

export interface SearchIntroProps {
  topic: string
  category: CategoryCode
  /** La page suivante peut être dévoilée : les volets restent fermés tant que c'est faux (réponse du serveur). */
  ready?: boolean
  /** Volets fermés : le moment de changer la page dessous. */
  onCovered?: () => void
  /** Volets rouverts : l'appelant démonte la transition. Appelé aussi en mouvement réduit. */
  onComplete?: () => void
}

/**
 * Transition de la fiche sujet vers la recherche d'adversaire (`matchmaking.md` § 1) : la scène de `VersusIntro`, sans
 * les joueurs et avec une loupe. Tant que la page suivante n'est pas prête, la séquence attend au milieu de la tenue.
 */
export function SearchIntro({ topic, category, ready = true, onCovered, onComplete }: SearchIntroProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const window = useWindowDimensions()
  const [height, setHeight] = useState(window.height)
  // Mouvement réduit : l'état tenu, sans mouvement, rendu dès que la suite est prête.
  const { t, waiting } = useHeldTimeline({ duration: DURATION_MS, elapsedMs: reduced ? DURATION_MS : 0, animated: !reduced, held: HELD, ready, onComplete })
  useCovered(t, onCovered)

  return (
    // Les volets prennent les touchers : rien ne se déclenche sous la transition.
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(event) => setHeight(event.nativeEvent.layout.height)} accessibilityViewIsModal>
      <IntroStage
        t={t}
        height={height}
        plain
        waiting={waiting && !reduced}
        mark={<MagnifyingGlassIcon size={34} weight="bold" color={colors.onAccent} />}
        chip={<TopicChip topic={topic} category={category} />}
      />
    </View>
  )
}
