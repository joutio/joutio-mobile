import { useEffect, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { MagnifyingGlassIcon } from '../icons'
import { TopicChip } from '../molecules/topic-chip'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import type { CategoryCode } from '../tokens.generated'
import { IntroStage, useCovered } from './intro-stage'

/** Durée de la séquence, celle de `VersusIntro`, et milieu de la tenue, où elle attend la page. */
const DURATION_MS = 4000
const HOLD = 0.5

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
  const [held, setHeld] = useState(false)
  // Mouvement réduit : l'état tenu, sans mouvement.
  const t = useSharedValue(reduced ? HOLD : 0)
  useCovered(t, onCovered)

  useEffect(() => {
    if (reduced) {
      setHeld(true)
      return
    }
    t.value = withTiming(HOLD, { duration: DURATION_MS * HOLD, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(setHeld, true)
    })
    // Une transition par montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!held || !ready) return
    if (reduced) {
      onComplete?.()
      return
    }
    t.value = withTiming(1, { duration: DURATION_MS * (1 - HOLD), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished && onComplete) scheduleOnRN(onComplete)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, ready])

  return (
    // Les volets prennent les touchers : rien ne se déclenche sous la transition.
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(event) => setHeight(event.nativeEvent.layout.height)} accessibilityViewIsModal>
      <IntroStage
        t={t}
        height={height}
        mark={<MagnifyingGlassIcon size={34} weight="bold" color={colors.onAccent} />}
        chip={<TopicChip topic={topic} category={category} />}
      />
    </View>
  )
}
