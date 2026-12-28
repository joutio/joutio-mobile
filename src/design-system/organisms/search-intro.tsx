import { useEffect, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { MagnifyingGlassIcon } from '../icons'
import { TopicChip } from '../molecules/topic-chip'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode } from '../tokens.generated'
import { IntroStage } from './intro-stage'
import { useHeldTimeline } from '../timeline'

/** Durée de la séquence, celle de `VersusIntro`, et position de sa scène tenue. */
const DURATION_MS = 4000
const HELD = 0.5

export interface SearchIntroProps {
  topic: string
  category: CategoryCode
  /** La page suivante peut être dévoilée : les volets restent fermés tant que c'est faux (réponse du serveur). */
  ready?: boolean
  /** Avancée du chargement, de 0 à 1, sur l'anneau autour de la loupe. */
  progress?: number
  /** Durée de fermeture et d'ouverture des volets (ms), jeton `shutter` par défaut ; au-delà de 700, le disque paraît avant la jonction. */
  shutterDuration?: number
  /** La scène est en place, la loupe attend : le moment de charger la suite, jamais avant (les volets resteraient figés). */
  onHeld?: () => void
  /** Volets rouverts : l'appelant démonte la transition. Appelé aussi en mouvement réduit. */
  onComplete?: () => void
}

/**
 * Transition de la fiche sujet vers la recherche d'adversaire (`matchmaking.md` § 1) : la scène de `VersusIntro`, sans
 * les joueurs et avec une loupe. Tant que la page suivante n'est pas prête, la séquence attend au milieu de la tenue.
 */
export function SearchIntro({ topic, category, ready = true, progress = 0, shutterDuration = tokens.motion.shutter.duration, onHeld, onComplete }: SearchIntroProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const window = useWindowDimensions()
  const [height, setHeight] = useState(window.height)
  // Mouvement réduit : l'état tenu, sans mouvement, rendu dès que la suite est prête.
  const { t, held, waiting } = useHeldTimeline({ duration: DURATION_MS, elapsedMs: reduced ? DURATION_MS : 0, animated: !reduced, held: HELD, ready, onComplete })
  // Après le rendu : la scène est en place quand le chargement commence.
  const load = useRef(onHeld)
  useEffect(() => {
    load.current = onHeld
  })
  useEffect(() => {
    if (held) load.current?.()
  }, [held])
  // L'anneau ne paraît que si la scène a dû attendre ; il reste alors jusqu'au repli, rempli.
  const [waited, setWaited] = useState(false)
  if (waiting && !waited) setWaited(true)

  return (
    // Les volets prennent les touchers : rien ne se déclenche sous la transition.
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(event) => setHeight(event.nativeEvent.layout.height)} accessibilityViewIsModal>
      <IntroStage
        t={t}
        shutter={shutterDuration / DURATION_MS}
        height={height}
        plain
        progress={waited ? progress : undefined}
        waiting={waiting}
        mark={<MagnifyingGlassIcon size={34} weight="bold" color={colors.onAccent} />}
        chip={<TopicChip topic={topic} category={category} />}
      />
    </View>
  )
}
